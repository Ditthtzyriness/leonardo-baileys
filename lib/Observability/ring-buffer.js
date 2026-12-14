export class RingBuffer {
  #items = []; #next = 0;
  constructor(capacity = 100) { if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError('capacity must be >= 1'); this.capacity = capacity; }
  push(value) { if (this.#items.length < this.capacity) this.#items.push(value); else { this.#items[this.#next] = value; this.#next = (this.#next + 1) % this.capacity; } }
  toArray() { return this.#items.length < this.capacity || this.#next === 0 ? [...this.#items] : [...this.#items.slice(this.#next), ...this.#items.slice(0, this.#next)]; }
  clear() { this.#items = []; this.#next = 0; }
  get size() { return this.#items.length; }
}
