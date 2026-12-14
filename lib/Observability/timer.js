export function createTimer(now = () => performance.now()) {
  const start = now(); let ended = false;
  return { elapsed: () => now() - start, end: () => { if (ended) return 0; ended = true; return now() - start; } };
}
