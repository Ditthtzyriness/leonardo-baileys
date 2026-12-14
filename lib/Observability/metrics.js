export class Metrics {
  #values = new Map();
  increment(name, amount = 1) { this.#values.set(name, (this.#values.get(name) || 0) + amount); return this.get(name); }
  gauge(name, value) { if (!Number.isFinite(value)) throw new TypeError('gauge value must be finite'); this.#values.set(name, value); return value; }
  get(name) { return this.#values.get(name) ?? 0; }
  snapshot() { return Object.fromEntries(this.#values); }
  reset() { this.#values.clear(); }
}
