export class DisposableStack {
  #items = [];
  #disposed = false;
  defer(fn) {
    if (this.#disposed) throw new Error('DisposableStack already disposed');
    if (typeof fn !== 'function') throw new TypeError('disposer must be a function');
    this.#items.push(fn); return fn;
  }
  use(resource) {
    if (!resource) return resource;
    const fn = resource[Symbol.asyncDispose] || resource[Symbol.dispose] || resource.close || resource.destroy;
    if (typeof fn === 'function') this.defer(() => fn.call(resource));
    return resource;
  }
  async dispose() {
    if (this.#disposed) return;
    this.#disposed = true;
    const errors = [];
    for (const fn of this.#items.reverse()) { try { await fn(); } catch (e) { errors.push(e); } }
    this.#items = [];
    if (errors.length) throw new AggregateError(errors, 'One or more resources failed to dispose');
  }
}
