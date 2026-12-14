import fs from "fs";
import path from "path";

export function attachLeonardoFeatures(sock, config = {}) {
  if (config.autoViewStatus || config.autoReactStatus) {
    sock.ev.on("messages.upsert", async ({ messages }) => {
      for (const msg of messages || []) {
        try {
          if (msg?.key?.remoteJid === "status@broadcast" && !msg.key.fromMe && msg.key.participant) {
            if (config.autoViewStatus && typeof sock.readMessages === "function") {
              await sock.readMessages([msg.key]);
            }
            if (config.autoReactStatus && typeof sock.sendMessage === "function") {
              const emoji = typeof config.autoReactStatus === "string" ? config.autoReactStatus : "🔥";
              await sock.sendMessage("status@broadcast", { react: { text: emoji, key: msg.key } }, { statusJidList: [msg.key.participant] });
            }
          }
        } catch {}
      }
    });
  }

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

  sock.sendHidetag = async (jid, content, options = {}) => {
    const meta = await sock.groupMetadata(jid);
    const mentions = (meta?.participants || []).map((p) => p.id).filter(Boolean);
    const payload = typeof content === "string" ? { text: content, mentions } : { ...content, mentions };
    return sock.sendMessage(jid, payload, options);
  };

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
