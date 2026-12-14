export class AsyncQueue {
  #tail = Promise.resolve(); #pending = 0;
  add(task) {
    if (typeof task !== 'function') return Promise.reject(new TypeError('task must be a function'));
    this.#pending++;
    const result = this.#tail.then(task);
    this.#tail = result.catch(() => {}).finally(() => { this.#pending--; });
    return result;
  }
  get pending() { return this.#pending; }
  idle() { return this.#tail; }
}
