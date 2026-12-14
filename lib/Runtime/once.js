export function onceAsync(fn) {
  if (typeof fn !== 'function') throw new TypeError('fn must be a function');
  let promise;
  return (...args) => promise ||= Promise.resolve().then(() => fn(...args));
}
