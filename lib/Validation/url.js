export function validateHttpUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new TypeError('A valid URL is required'); }
  if (!['http:', 'https:'].includes(url.protocol)) throw new TypeError('Only HTTP(S) URLs are supported');
  return url;
}
