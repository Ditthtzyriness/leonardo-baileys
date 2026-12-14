export class Semaphore {
  #active = 0; #waiters = [];
  constructor(limit = 1) { if (!Number.isInteger(limit) || limit < 1) throw new RangeError('limit must be >= 1'); this.limit = limit; }
  async acquire() {
    if (this.#active < this.limit) { this.#active++; return this.#release(); }
    await new Promise(resolve => this.#waiters.push(resolve)); this.#active++; return this.#release();
  }
  #release() { let used = false; return () => { if (used) return; used = true; this.#active--; this.#waiters.shift()?.(); }; }
  async run(fn) { const release = await this.acquire(); try { return await fn(); } finally { release(); } }
  get active() { return this.#active; }
  get pending() { return this.#waiters.length; }
}
