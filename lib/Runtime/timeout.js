export function withTimeout(promise, ms, message = `Timed out after ${ms}ms`, options = {}) {
  if (!Number.isFinite(ms) || ms < 0) throw new RangeError('ms must be a non-negative finite number');
  const { signal } = options;
  if (signal?.aborted) return Promise.reject(signal.reason || new Error('Aborted'));
  let timer, abort;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
    if (signal) { abort = () => reject(signal.reason || new Error('Aborted')); signal.addEventListener('abort', abort, { once: true }); }
  });
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => {
    clearTimeout(timer); if (abort) signal.removeEventListener('abort', abort);
  });
}
