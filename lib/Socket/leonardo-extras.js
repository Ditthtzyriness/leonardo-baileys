import fs from "fs";
import path from "path";

export function attachLeonardoFeatures(sock, config = {}) {
  const msgCache = new Map();
  const lidMap = new Map();
  const MAX_CACHE = config.maxMessageCache || 1500;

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

  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages || []) {
      try {
        rememberMessage(msg);

        // 1. Auto-View & Auto-React Status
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

        // 2. Auto-Read Chat
        if (config.autoReadChat && !msg?.key?.fromMe && msg?.key?.remoteJid && typeof sock.readMessages === "function") {
          await sock.readMessages([msg.key]);
        }

        // 3. Anti-Delete Message Interceptor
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

  // 4. Anti-Call Otomatis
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

  // 5. Humanizer Presence (Auto-Typing / Auto-Recording sebelum kirim pesan)
  if (config.humanizePresence && typeof sock.sendMessage === "function") {
    const origSend = sock.sendMessage.bind(sock);
    sock.sendMessage = async (jid, content, options = {}) => {
      try {
        if (jid && jid !== "status@broadcast" && typeof sock.sendPresenceUpdate === "function") {
          const mode = content?.audio ? "recording" : "composing";
          await sock.sendPresenceUpdate(mode, jid);
          await new Promise((r) => setTimeout(r, config.humanizeDelayMs || 1100));
          await sock.sendPresenceUpdate("paused", jid);
        }
      } catch {}
      return origSend(jid, content, options);
    };
  }

  // 6. Fake Verified Quoted Object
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

  // 7. Smart LID <-> JID Resolver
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

  // 8. Clean Group Member Hook (join, leave, promote, demote)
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

  // 9. Helper Hidetag
  sock.sendHidetag = async (jid, content, options = {}) => {
    const meta = await sock.groupMetadata(jid);
    const mentions = (meta?.participants || []).map((p) => p.id).filter(Boolean);
    const payload = typeof content === "string" ? { text: content, mentions } : { ...content, mentions };
    return sock.sendMessage(jid, payload, options);
  };

  // 10. Helper Interactive Buttons (Quick Reply, URL, Copy Code)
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
    }, { messageId: options.messageId });
  };

  // 11. Helper Single Select List Menu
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
    }, { messageId: options.messageId });
  };

  // 12. Helper Carousel Cards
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
    }, { messageId: options.messageId });
  };

  // 13. Profile & Avatar Shortcuts
  sock.setBio = async (statusText) => sock.updateProfileStatus(statusText);
  sock.getAvatar = async (jid) => {
    try {
      return await sock.profilePictureUrl(jid, "image");
    } catch {
      return null;
    }
  };

  // 14. Auto-Clean Session Guard
  if (config.autoCleanSessionDir) {
    const dir = config.autoCleanSessionDir;
    const maxAgeMs = config.sessionMaxAgeMs || 6 * 60 * 60 * 1000;
    const timer = setInterval(() => {
      try {
        if (!fs.existsSync(dir)) return;
        const now = Date.now();
        for (const file of fs.readdirSync(dir)) {
          if (file !== "creds.json" && (file.startsWith("pre-key-") || file.startsWith("sender-key-"))) {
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
