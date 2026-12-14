export class PluginRegistry {
  #plugins = new Map();
  register(plugin) {
    if (!plugin || typeof plugin.name !== 'string' || !plugin.name.trim()) throw new TypeError('plugin.name is required');
    if (this.#plugins.has(plugin.name)) throw new Error(`Plugin already registered: ${plugin.name}`);
    this.#plugins.set(plugin.name, plugin); return () => this.unregister(plugin.name);
  }
  unregister(name) { return this.#plugins.delete(name); }
  get(name) { return this.#plugins.get(name); }
  list() { return [...this.#plugins.values()]; }
  async initialize(context) { const started = []; try { for (const p of this.#plugins.values()) { await p.start?.(context); started.push(p); } return started; } catch (error) { for (const p of started.reverse()) await p.stop?.(context).catch?.(() => {}); throw error; } }
  async dispose(context) { for (const p of [...this.#plugins.values()].reverse()) await p.stop?.(context); }
}
