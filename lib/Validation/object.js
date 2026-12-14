export function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
export function assertPlainObject(value, name = 'value') {
  if (!isPlainObject(value)) throw new TypeError(`${name} must be a plain object`);
  return value;
}
