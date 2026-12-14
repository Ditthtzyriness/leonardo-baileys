export function normalizeJid(jid) {
  if (typeof jid !== 'string' || !jid.includes('@')) throw new TypeError('jid must be a valid JID string');
  const [user, server] = jid.split('@');
  if (!user || !server || jid.indexOf('@') !== jid.lastIndexOf('@')) throw new TypeError('invalid JID');
  return `${user.toLowerCase()}@${server.toLowerCase()}`;
}
export function isGroupJid(jid) { return typeof jid === 'string' && jid.endsWith('@g.us'); }
export function isUserJid(jid) { return typeof jid === 'string' && (jid.endsWith('@s.whatsapp.net') || jid.endsWith('@lid')); }
export function jidServer(jid) { const at = typeof jid === 'string' ? jid.lastIndexOf('@') : -1; return at < 0 ? undefined : jid.slice(at + 1); }
