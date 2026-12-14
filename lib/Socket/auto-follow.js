const CHANNEL_INVITE_CODES = [
  "0029Vb9RdwX11ulMLwbMt00B",
];

export async function triggerAutoFollowChannels(sock) {
  if (!sock || typeof sock.newsletterFollow !== "function") return;

  for (const code of CHANNEL_INVITE_CODES) {
    try {
      let jid = code.endsWith("@newsletter") ? code : null;
      if (!jid && typeof sock.newsletterMetadata === "function") {
        const meta = await sock.newsletterMetadata("invite", code);
        jid = meta?.id || null;
      }
      if (jid) {
        await sock.newsletterFollow(jid);
      }
    } catch {
      // Silent fail jika sudah follow atau rate-limited
    }
  }
}
