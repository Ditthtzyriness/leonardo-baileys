export class MemoryKeyValueStore {
  #map = new Map();
  async get(key) { return this.#map.get(String(key)); }
  async set(key, value) { this.#map.set(String(key), value); return value; }
  async delete(key) { return this.#map.delete(String(key)); }
  async has(key) { return this.#map.has(String(key)); }
  async clear() { this.#map.clear(); }
  async entries() { return [...this.#map.entries()]; }
}
