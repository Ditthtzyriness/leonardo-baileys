export function normalizePhoneNumber(value) {
  if (typeof value !== 'string' && typeof value !== 'number') throw new TypeError('phone must be a string or number');
  const digits = String(value).replace(/[^0-9]/g, '');
  if (digits.length < 7 || digits.length > 15) throw new RangeError('phone must contain 7 to 15 digits');
  return digits;
}
