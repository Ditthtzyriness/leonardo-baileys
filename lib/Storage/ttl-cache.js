export class TTLCache {
  #map = new Map();
  constructor({ ttl = 60000, now = Date.now } = {}) { if (ttl < 0) throw new RangeError('ttl must be >= 0'); this.ttl = ttl; this.now = now; }
  set(key, value, ttl = this.ttl) { this.#map.set(key, { value, expiresAt: this.now() + ttl }); return this; }
  get(key) { const item = this.#map.get(key); if (!item) return undefined; if (item.expiresAt <= this.now()) { this.#map.delete(key); return undefined; } return item.value; }
  has(key) { return this.get(key) !== undefined; }
  delete(key) { return this.#map.delete(key); }
  sweep() { let removed = 0; for (const [k, v] of this.#map) if (v.expiresAt <= this.now()) { this.#map.delete(k); removed++; } return removed; }
  clear() { this.#map.clear(); }
  get size() { this.sweep(); return this.#map.size; }
}
