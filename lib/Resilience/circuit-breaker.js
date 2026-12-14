export class CircuitBreaker {
  #state = 'closed'; #failures = 0; #openedAt = 0; #halfOpenInFlight = false;
  constructor({ threshold = 5, resetAfter = 30000, now = Date.now } = {}) {
    if (threshold < 1 || resetAfter < 0) throw new RangeError('invalid circuit breaker settings');
    this.threshold = threshold; this.resetAfter = resetAfter; this.now = now;
  }
  get state() { if (this.#state === 'open' && this.now() - this.#openedAt >= this.resetAfter) return 'half-open'; return this.#state; }
  async execute(fn) {
    const state = this.state;
    if (state === 'open') throw new Error('Circuit breaker is open');
    if (state === 'half-open' && this.#halfOpenInFlight) throw new Error('Circuit breaker is half-open');
    if (state === 'half-open') this.#halfOpenInFlight = true;
    try { const result = await fn(); this.#failures = 0; this.#state = 'closed'; return result; }
    catch (error) { this.#failures++; if (this.#failures >= this.threshold || state === 'half-open') { this.#state = 'open'; this.#openedAt = this.now(); } throw error; }
    finally { this.#halfOpenInFlight = false; }
  }
  reset() { this.#state = 'closed'; this.#failures = 0; this.#openedAt = 0; this.#halfOpenInFlight = false; }
}
