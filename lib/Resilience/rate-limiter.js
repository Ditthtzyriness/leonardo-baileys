export class TokenBucket {
  #tokens; #last;
  constructor({ capacity = 10, refillPerSecond = 1, now = Date.now } = {}) {
    if (capacity <= 0 || refillPerSecond < 0) throw new RangeError('invalid token bucket configuration');
    this.capacity = capacity; this.refillPerSecond = refillPerSecond; this.now = now; this.#tokens = capacity; this.#last = now();
  }
  #refill() { const current = this.now(); this.#tokens = Math.min(this.capacity, this.#tokens + Math.max(0, current - this.#last) / 1000 * this.refillPerSecond); this.#last = current; }
  take(cost = 1) { if (cost <= 0 || cost > this.capacity) throw new RangeError('invalid token cost'); this.#refill(); if (this.#tokens < cost) return false; this.#tokens -= cost; return true; }
  get available() { this.#refill(); return this.#tokens; }
}
