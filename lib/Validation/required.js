export function required(value, name = 'value') {
  if (value === undefined || value === null || value === '') throw new TypeError(`${name} is required`);
  return value;
}
