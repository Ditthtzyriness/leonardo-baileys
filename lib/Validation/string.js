export function validateString(value, { name = 'value', min = 0, max = Infinity, trim = false } = {}) {
  if (typeof value !== 'string') throw new TypeError(`${name} must be a string`);
  const result = trim ? value.trim() : value;
  if (result.length < min || result.length > max) throw new RangeError(`${name} length must be between ${min} and ${max}`);
  return result;
}
