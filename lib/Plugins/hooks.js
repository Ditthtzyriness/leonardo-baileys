export class HookBus {
  #hooks = new Map();
  on(name, handler) { if (typeof handler !== 'function') throw new TypeError('handler must be a function'); const set = this.#hooks.get(name) || new Set(); set.add(handler); this.#hooks.set(name, set); return () => { set.delete(handler); if (!set.size) this.#hooks.delete(name); }; }
  async emit(name, payload) { const results = []; for (const fn of this.#hooks.get(name) || []) results.push(await fn(payload)); return results; }
  clear(name) { if (name) this.#hooks.delete(name); else this.#hooks.clear(); }
}
