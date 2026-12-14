export function sleep(ms, { signal } = {}) {
  if (!Number.isFinite(ms) || ms < 0) return Promise.reject(new RangeError('ms must be non-negative'));
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason || new Error('Aborted'));
    const timer = setTimeout(done, ms);
    function done() { signal?.removeEventListener('abort', abort); resolve(); }
    function abort() { clearTimeout(timer); reject(signal.reason || new Error('Aborted')); }
    signal?.addEventListener('abort', abort, { once: true });
  });
}
