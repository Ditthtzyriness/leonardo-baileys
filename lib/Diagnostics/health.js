export function createHealthRegistry() {
  const checks = new Map();
  return {
    register(name, check) { if (typeof check !== 'function') throw new TypeError('check must be a function'); checks.set(name, check); return () => checks.delete(name); },
    async run() {
      const results = {};
      await Promise.all([...checks].map(async ([name, check]) => {
        const started = performance.now();
        try { const detail = await check(); results[name] = { status: 'ok', durationMs: performance.now() - started, detail }; }
        catch (error) { results[name] = { status: 'error', durationMs: performance.now() - started, error: error?.message || String(error) }; }
      }));
      return { status: Object.values(results).every(x => x.status === 'ok') ? 'ok' : 'degraded', checks: results };
    }
  };
}
