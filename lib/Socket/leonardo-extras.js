import fs from "fs";
import path from "path";
import { downloadContentFromMessage } from "../Utils/messages-media.js";

export function unwrapAnyMessage(input) {
  let m = input?.message || input || {};
  const wrappers = [
    "ephemeralMessage",
    "viewOnceMessage",
    "viewOnceMessageV2",
    "viewOnceMessageV2Extension",
    "documentWithCaptionMessage",
    "associatedChildMessage",
    "groupStatusMentionMessage",
    "botInvokeMessage"
  ];
  let depth = 0;
  while (m && typeof m === "object" && depth < 10) {
    depth++;
    if (m.editedMessage?.message) {
      m = m.editedMessage.message;
      continue;
    }
    if (m.protocolMessage?.editedMessage) {
      m = m.protocolMessage.editedMessage;
      continue;
    }
    let unwrapped = false;
    for (const w of wrappers) {
      if (m[w]?.message) {
        m = m[w].message;
        unwrapped = true;
        break;
      }
    }
    if (!unwrapped) break;
  }
  return m;
}

export function extractBodyText(unwrapped) {
  if (!unwrapped || typeof unwrapped !== "object") return "";
  return (
    unwrapped.conversation ||
    unwrapped.extendedTextMessage?.text ||
    unwrapped.imageMessage?.caption ||
    unwrapped.videoMessage?.caption ||
    unwrapped.documentMessage?.caption ||
    unwrapped.buttonsResponseMessage?.selectedButtonId ||
    unwrapped.listResponseMessage?.singleSelectReply?.selectedRowId ||
    unwrapped.templateButtonReplyMessage?.selectedId ||
    unwrapped.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson ||
    ""
  );
}

export function attachLeonardoFeatures(sock, config = {}) {
  const msgCache = new Map();
  const seenMsgIds = new Map();
  const groupMetaCache = new Map();
  const lidMap = new Map();
  const MAX_CACHE = config.maxMessageCache || 1500;

  // Expose Universal Unwrapper & Extractor
  sock.unwrapMessage = unwrapAnyMessage;
  sock.extractText = (msg) => extractBodyText(unwrapAnyMessage(msg));

  // 1. Anti-Crash Guard untuk Bad MAC / Session Decrypt Error
  if (config.antiCrashGuard !== false && !globalThis.__leonardoAntiCrashAttached) {
    globalThis.__leonardoAntiCrashAttached = true;
    process.on("unhandledRejection", (err) => {
      const msg = String(err?.message || err || "");
      if (msg.includes("Bad MAC") || msg.includes("MessageCounterError") || msg.includes("No session found")) {
        return;
      }
      console.error("[leonardo-baileys] UnhandledRejection:", err);
    });
  }

  // 2. Auto-Backup & Restore creds.json
  const sessionDir = config.autoCleanSessionDir || config.sessionBackupDir;
  if (sessionDir) {
    const credsPath = path.join(sessionDir, "creds.json");
    const backupPath = path.join(sessionDir, "creds.json.bak");
    try {
      if (fs.existsSync(credsPath)) {
        const raw = fs.readFileSync(credsPath, "utf8").trim();
        if ((!raw || raw === "{}") && fs.existsSync(backupPath)) {
          fs.copyFileSync(backupPath, credsPath);
        }
      } else if (fs.existsSync(backupPath)) {
        fs.copyFileSync(backupPath, credsPath);
      }
    } catch {}

    sock.ev.on("creds.update", () => {
      try {
        if (fs.existsSync(credsPath)) {
          const raw = fs.readFileSync(credsPath, "utf8").trim();
          if (raw && raw.length > 50) {
            JSON.parse(raw);
            fs.copyFileSync(credsPath, backupPath);
          }
        }
      } catch {}
    });
  }

  // 3. Built-in Group Metadata Cache (Anti Rate-Overlimit 429)
  if (config.useMemoryCache !== false && typeof sock.groupMetadata === "function") {
    const origGroupMeta = sock.groupMetadata.bind(sock);
    const ttlMs = config.groupCacheTtlMs || 5 * 60 * 1000;
    sock.groupMetadata = async (jid) => {
      const cached = groupMetaCache.get(jid);
      if (cached && Date.now() - cached.ts < ttlMs) {
        return cached.data;
      }
      const data = await origGroupMeta(jid);
      groupMetaCache.set(jid, { data, ts: Date.now() });
      return data;
    };
    sock.ev.on("groups.update", (updates) => {
      for (const u of updates || []) {
        if (u?.id) groupMetaCache.delete(u.id);
      }
    });
    sock.ev.on("group-participants.update", (u) => {
      if (u?.id) groupMetaCache.delete(u.id);
    });
  }

  const rememberMessage = (msg) => {
    if (!msg?.key?.id || !msg?.message) return;
    msgCache.set(msg.key.id, msg);
    if (msgCache.size > MAX_CACHE) {
      const oldest = msgCache.keys().next().value;
      msgCache.delete(oldest);
    }
    const rJid = msg.key.remoteJid;
    const rAlt = msg.key.remoteJidAlt;
    if (rJid && rAlt) {
      lidMap.set(rJid, rAlt);
      lidMap.set(rAlt, rJid);
    }
    const pJid = msg.key.participant;
    const pAlt = msg.key.participantAlt;
    if (pJid && pAlt) {
      lidMap.set(pJid, pAlt);
      lidMap.set(pAlt, pJid);
    }
  };

  // 4. Anti-Connection Closed (Smart Keep-Alive Heartbeat)
  if (config.antiConnectionClosed !== false) {
    const intervalMs = config.keepAliveIntervalMs || 25000;
    const heartbeat = setInterval(async () => {
      try {
        if (sock?.ws?.isOpen && typeof sock.sendPresenceUpdate === "function") {
          await sock.sendPresenceUpdate("available");
        }
      } catch {}
    }, intervalMs);
    if (typeof heartbeat.unref === "function") heartbeat.unref();

    sock.ev.on("connection.update", ({ connection, lastDisconnect }) => {
      if (connection === "close") {
        const code = lastDisconnect?.error?.output?.statusCode;
        sock.ev.emit("connection.recovered.hint", {
          statusCode: code || 0,
          shouldReconnect: code !== 401 && code !== 403
        });
      }
    });
  }

  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages || []) {
      try {
        const msgId = msg?.key?.id;
        // 5. Duplicate Message Filter
        if (config.dedupMessages !== false && msgId) {
          if (seenMsgIds.has(msgId)) continue;
          seenMsgIds.set(msgId, Date.now());
          if (seenMsgIds.size > 3000) {
            const oldestId = seenMsgIds.keys().next().value;
            seenMsgIds.delete(oldestId);
          }
        }

        // Attach Universal Unwrapped Message & Extracted Body
        if (msg?.message) {
          const clean = unwrapAnyMessage(msg);
          msg.unwrapped = clean;
          msg.bodyText = extractBodyText(clean);
        }

        rememberMessage(msg);

        // 6. Auto-View & Auto-React Status
        if (msg?.key?.remoteJid === "status@broadcast" && !msg.key.fromMe && msg.key.participant) {
          if (config.autoViewStatus && typeof sock.readMessages === "function") {
            await sock.readMessages([msg.key]);
          }
          if (config.autoReactStatus && typeof sock.sendMessage === "function") {
            const emoji = typeof config.autoReactStatus === "string" ? config.autoReactStatus : "🔥";
            await sock.sendMessage(
              "status@broadcast",
              { react: { text: emoji, key: msg.key } },
              { statusJidList: [msg.key.participant] }
            );
          }
          continue;
        }

        // 7. Auto-Read Chat
        if (config.autoReadChat && !msg?.key?.fromMe && msg?.key?.remoteJid && typeof sock.readMessages === "function") {
          await sock.readMessages([msg.key]);
        }

        // 8. Anti-Tag / Mass Mention Guard
        if (config.antiTagAll && msg?.key?.remoteJid?.endsWith("@g.us") && !msg.key.fromMe) {
          const inner = unwrapAnyMessage(msg);
          const ctx = Object.values(inner).find((v) => v && typeof v === "object" && v.contextInfo)?.contextInfo;
          const mentioned = ctx?.mentionedJid || [];
          const limit = config.maxMentions || 15;
          if (mentioned.length >= limit) {
            sock.ev.emit("group.spam.mention", {
              groupJid: msg.key.remoteJid,
              sender: msg.key.participant,
              mentionCount: mentioned.length,
              key: msg.key
            });
            if (config.antiTagAutoDelete && typeof sock.sendMessage === "function") {
              await sock.sendMessage(msg.key.remoteJid, { delete: msg.key });
            }
          }
        }

        // 9. Anti-Delete Message Interceptor
        const proto = msg?.message?.protocolMessage;
        if (config.antiDelete && proto && proto.type === 0 && proto.key?.id) {
          const original = msgCache.get(proto.key.id);
          if (original) {
            sock.ev.emit("messages.delete.recovered", {
              key: proto.key,
              deletedBy: msg.key.participant || msg.key.remoteJid,
              originalMessage: original
            });
            if (config.antiDeleteForwardTo && typeof sock.sendMessage === "function") {
              await sock.sendMessage(config.antiDeleteForwardTo, {
                text: "🗑️ *Anti-Delete Detected*
Dari: " + (msg.key.participant || msg.key.remoteJid)
              });
              await sock.sendMessage(config.antiDeleteForwardTo, { forward: original });
            }
          }
        }
      } catch {}
    }
  });

  // 10. Anti-Call Otomatis
  if (config.antiCall) {
    sock.ev.on("call", async (calls) => {
      for (const call of calls || []) {
        try {
          if (call.status === "offer" && typeof sock.rejectCall === "function") {
            await sock.rejectCall(call.id, call.from);
            if (config.antiCallMessage && typeof sock.sendMessage === "function") {
              await sock.sendMessage(call.from, { text: config.antiCallMessage });
            }
          }
        } catch {}
      }
    });
  }

  // 11. Universal Message Normalizer + Rate Limiter + Humanizer Presence
  if (typeof sock.sendMessage === "function") {
    const origSend = sock.sendMessage.bind(sock);
    let sendChain = Promise.resolve();

    const normalizeOutgoing = (content) => {
      if (typeof content === "string") return { text: content };
      if (!content || typeof content !== "object") return content;
      const out = { ...content };
      if (out.viewOnce && (out.image || out.video || out.audio)) {
        out.viewOnce = true;
      }
      return out;
    };

    sock.sendMessage = (jid, content, options = {}) => {
      const normalized = normalizeOutgoing(content);
      const task = async () => {
        try {
          if (config.rateLimitMs) {
            await new Promise((r) => setTimeout(r, config.rateLimitMs));
          }
          if (config.humanizePresence && jid && jid !== "status@broadcast" && typeof sock.sendPresenceUpdate === "function") {
            const mode = normalized?.audio ? "recording" : "composing";
            await sock.sendPresenceUpdate(mode, jid);
            await new Promise((r) => setTimeout(r, config.humanizeDelayMs || 900));
            await sock.sendPresenceUpdate("paused", jid);
          }
        } catch {}
        return origSend(jid, normalized, options);
      };
      const result = sendChain.then(task, task);
      sendChain = result.catch(() => {});
      return result;
    };

    sock.sendUniversal = async (jid, payload, options = {}) => {
      if (typeof payload === "string") return sock.sendMessage(jid, { text: payload }, options);
      if (Array.isArray(payload?.cards)) return sock.sendCarousel(jid, payload.cards, options);
      if (Array.isArray(payload?.sections)) return sock.sendList(jid, payload, options);
      if (Array.isArray(payload?.buttons)) return sock.sendButton(jid, payload, options);
      return sock.sendMessage(jid, payload, options);
    };
  }

  // 12. Safe Send with Auto-Retry
  sock.sendSafeMessage = async (jid, content, options = {}, retries = 3) => {
    let lastErr;
    for (let i = 0; i < retries; i++) {
      try {
        return await sock.sendMessage(jid, content, options);
      } catch (err) {
        lastErr = err;
        await new Promise((r) => setTimeout(r, 800 * (i + 1)));
      }
    }
    throw lastErr;
  };

  // 13. Quick Media Downloader dengan Universal Unwrapper + Size Guard
  sock.downloadMedia = async (msg, maxMb = config.maxMediaDownloadMb || 25) => {
    const raw = unwrapAnyMessage(msg);
    const types = ["imageMessage", "videoMessage", "audioMessage", "documentMessage", "stickerMessage"];
    for (const t of types) {
      if (raw?.[t]) {
        const sizeBytes = Number(raw[t].fileLength || 0);
        if (sizeBytes > maxMb * 1024 * 1024) {
          throw new Error("Media melebihi batas maksimal " + maxMb + "MB");
        }
        const stream = await downloadContentFromMessage(raw[t], t.replace("Message", ""));
        const chunks = [];
        let total = 0;
        for await (const chunk of stream) {
          total += chunk.length;
          if (total > maxMb * 1024 * 1024) {
            throw new Error("Stream media melebihi batas " + maxMb + "MB");
          }
          chunks.push(chunk);
        }
        return Buffer.concat(chunks);
      }
    }
    return null;
  };

  // 14. Fake Verified Quoted Object
  sock.fakeVerified = (text = "Leonardo Baileys Verified", title = "WhatsApp Official") => ({
    key: {
      fromMe: false,
      participant: "0@s.whatsapp.net",
      remoteJid: "0@s.whatsapp.net"
    },
    message: {
      extendedTextMessage: {
        text,
        title
      }
    }
  });

  sock.sendFakeQuoted = async (jid, content, verifyText = "Leonardo Verified", options = {}) => {
    const payload = typeof content === "string" ? { text: content } : content;
    return sock.sendMessage(jid, payload, { ...options, quoted: sock.fakeVerified(verifyText) });
  };

  // 15. Smart LID <-> JID Resolver
  sock.resolveJid = async (jid, groupJid = null) => {
    if (!jid) return jid;
    if (lidMap.has(jid)) return lidMap.get(jid);
    if (groupJid && typeof sock.groupMetadata === "function") {
      try {
        const meta = await sock.groupMetadata(groupJid);
        for (const p of meta?.participants || []) {
          if (p.id && p.lid) {
            lidMap.set(p.id, p.lid);
            lidMap.set(p.lid, p.id);
          }
        }
        if (lidMap.has(jid)) return lidMap.get(jid);
      } catch {}
    }
    return jid;
  };

  // 16. Clean Group Member Hook & Invite Shortcuts
  sock.onGroupMember = (handler) => {
    sock.ev.on("group-participants.update", async (update) => {
      try {
        const actionMap = { add: "join", remove: "leave", promote: "promote", demote: "demote" };
        await handler({
          groupJid: update.id,
          action: actionMap[update.action] || update.action,
          rawAction: update.action,
          actor: update.author || null,
          participants: update.participants || []
        });
      } catch {}
    });
  };

  sock.getInviteCode = async (groupJid) => {
    const code = await sock.groupInviteCode(groupJid);
    return "https://chat.whatsapp.com/" + code;
  };

  sock.revokeInvite = async (groupJid) => {
    const code = await sock.groupRevokeInvite(groupJid);
    return "https://chat.whatsapp.com/" + code;
  };

  // 17. Helper Hidetag
  sock.sendHidetag = async (jid, content, options = {}) => {
    const meta = await sock.groupMetadata(jid);
    const mentions = (meta?.participants || []).map((p) => p.id).filter(Boolean);
    const payload = typeof content === "string" ? { text: content, mentions } : { ...content, mentions };
    return sock.sendMessage(jid, payload, options);
  };

  // 18. Helper Interactive Buttons (Quick Reply, URL, Copy Code)
  sock.sendButton = async (jid, { text = "", footer = "", title = "", buttons = [] } = {}, options = {}) => {
    const mapped = buttons.map((b) => {
      if (b.type === "url") {
        return { name: "cta_url", buttonParamsJson: JSON.stringify({ display_text: b.text, url: b.url, merchant_url: b.url }) };
      }
      if (b.type === "copy") {
        return { name: "cta_copy", buttonParamsJson: JSON.stringify({ display_text: b.text, copy_code: b.code }) };
      }
      return { name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: b.text, id: b.id || b.text }) };
    });

    return sock.relayMessage(jid, {
      viewOnceMessage: {
        message: {
          interactiveMessage: {
            header: { title, hasMediaAttachment: false },
            body: { text },
            footer: { text: footer },
            nativeFlowMessage: { buttons: mapped }
          }
        }
      }
    }, {
      messageId: options.messageId,
      additionalNodes: [{
        tag: "biz",
        attrs: {},
        content: [{
          tag: "interactive",
          attrs: { type: "native_flow", v: "1" },
          content: [{ tag: "native_flow", attrs: { name: "quick_reply" } }]
        }]
      }]
    });
  };

  // 19. Helper Single Select List Menu
  sock.sendList = async (jid, { text = "", footer = "", title = "", buttonText = "Pilih Menu", sections = [] } = {}, options = {}) => {
    return sock.relayMessage(jid, {
      viewOnceMessage: {
        message: {
          interactiveMessage: {
            header: { title, hasMediaAttachment: false },
            body: { text },
            footer: { text: footer },
            nativeFlowMessage: {
              buttons: [{
                name: "single_select",
                buttonParamsJson: JSON.stringify({ title: buttonText, sections })
              }]
            }
          }
        }
      }
    }, {
      messageId: options.messageId,
      additionalNodes: [{
        tag: "biz",
        attrs: {},
        content: [{
          tag: "interactive",
          attrs: { type: "native_flow", v: "1" },
          content: [{ tag: "native_flow", attrs: { name: "single_select" } }]
        }]
      }]
    });
  };

  // 20. Helper Carousel Cards
  sock.sendCarousel = async (jid, cards = [], options = {}) => {
    const formattedCards = cards.map((card) => ({
      header: {
        title: card.title || "",
        subtitle: card.subtitle || "",
        hasMediaAttachment: Boolean(card.imageMessage || card.videoMessage),
        ...(card.imageMessage ? { imageMessage: card.imageMessage } : {}),
        ...(card.videoMessage ? { videoMessage: card.videoMessage } : {})
      },
      body: { text: card.body || "" },
      footer: { text: card.footer || "" },
      nativeFlowMessage: {
        buttons: (card.buttons || []).map((btn) => ({
          name: btn.name || "quick_reply",
          buttonParamsJson: typeof btn.buttonParamsJson === "string" ? btn.buttonParamsJson : JSON.stringify(btn.params || {})
        }))
      }
    }));

    return sock.relayMessage(jid, {
      viewOnceMessage: {
        message: {
          interactiveMessage: {
            body: { text: options.body || "" },
            footer: { text: options.footer || "" },
            carouselMessage: { cards: formattedCards }
          }
        }
      }
    }, {
      messageId: options.messageId,
      additionalNodes: [{
        tag: "biz",
        attrs: {},
        content: [{
          tag: "interactive",
          attrs: { type: "native_flow", v: "1" },
          content: [{ tag: "native_flow", attrs: { name: "carousel" } }]
        }]
      }]
    });
  };

  // 21. Profile & Avatar Shortcuts
  sock.setBio = async (statusText) => sock.updateProfileStatus(statusText);
  sock.getAvatar = async (jid) => {
    try {
      return await sock.profilePictureUrl(jid, "image");
    } catch {
      return null;
    }
  };

  // 22. Auto-Clean Session Guard
  if (config.autoCleanSessionDir) {
    const dir = config.autoCleanSessionDir;
    const maxAgeMs = config.sessionMaxAgeMs || 6 * 60 * 60 * 1000;
    const timer = setInterval(() => {
      try {
        if (!fs.existsSync(dir)) return;
        const now = Date.now();
        for (const file of fs.readdirSync(dir)) {
          if (file !== "creds.json" && file !== "creds.json.bak" && (file.startsWith("pre-key-") || file.startsWith("sender-key-"))) {
            const full = path.join(dir, file);
            if (now - fs.statSync(full).mtimeMs > maxAgeMs) fs.unlinkSync(full);
          }
        }
      } catch {}
    }, 60 * 60 * 1000);
    if (typeof timer.unref === "function") timer.unref();
  }

  return sock;
}
