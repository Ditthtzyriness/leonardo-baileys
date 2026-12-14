import { sleep } from '../Runtime/sleep.js';
export async function retry(fn, { retries = 3, minDelay = 100, maxDelay = 5000, factor = 2, jitter = 0.2, shouldRetry = () => true, signal } = {}) {
  if (!Number.isInteger(retries) || retries < 0) throw new RangeError('retries must be >= 0');
  let attempt = 0;
  while (true) {
    if (signal?.aborted) throw signal.reason || new Error('Aborted');
    try { return await fn({ attempt }); }
    catch (error) {
      if (attempt >= retries || !shouldRetry(error, attempt)) throw error;
      const base = Math.min(maxDelay, minDelay * factor ** attempt);
      const delay = Math.max(0, base * (1 + (Math.random() * 2 - 1) * jitter));
      await sleep(delay, { signal }); attempt++;
    }
  }
}
