const SECRET_KEYS = /token|password|secret|authorization|cookie|api[-_]?key/i;
export function redact(value, { replacement = '[REDACTED]' } = {}) {
  if (Array.isArray(value)) return value.map(v => redact(v, { replacement }));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? replacement : redact(v, { replacement })]));
}
