import test from 'node:test';
import assert from 'node:assert/strict';
import * as Runtime from '../lib/Runtime/index.js';
import * as Validation from '../lib/Validation/index.js';
import * as Observability from '../lib/Observability/index.js';
import * as Resilience from '../lib/Resilience/index.js';
import * as Plugins from '../lib/Plugins/index.js';
import * as Middleware from '../lib/Middleware/index.js';
import * as Storage from '../lib/Storage/index.js';
import * as Diagnostics from '../lib/Diagnostics/index.js';
import { normalizeJid, isGroupJid } from '../lib/Utils/jid-tools.js';
import { AsyncQueue } from '../lib/Utils/async-queue.js';
import { chunk } from '../lib/Utils/chunk.js';

test('runtime deferred, once and disposable stack', async () => {
  const d = Runtime.deferred(); d.resolve(42); assert.equal(await d.promise, 42);
  let count = 0; const once = Runtime.onceAsync(async () => ++count);
  assert.equal(await once(), 1); assert.equal(await once(), 1);
  const order = []; const stack = new Runtime.DisposableStack();
  stack.defer(() => order.push(1)); stack.defer(() => order.push(2)); await stack.dispose();
  assert.deepEqual(order, [2, 1]);
});
test('validation helpers reject unsafe or malformed values', () => {
  assert.equal(Validation.normalizePhoneNumber('+62 812-3456-7890'), '6281234567890');
  assert.equal(Validation.validateHttpUrl('https://example.com').hostname, 'example.com');
  assert.throws(() => Validation.validateHttpUrl('file:///etc/passwd'));
  assert.equal(Validation.validateString('abc', { min: 2 }), 'abc');
});
test('observability metrics, redaction and ring buffer', () => {
  const metrics = new Observability.Metrics(); metrics.increment('messages'); metrics.increment('messages', 2);
  assert.equal(metrics.get('messages'), 3);
  assert.equal(Observability.redact({ apiKey: 'secret', ok: 1 }).apiKey, '[REDACTED]');
  const ring = new Observability.RingBuffer(2); ring.push(1); ring.push(2); ring.push(3);
  assert.deepEqual(ring.toArray(), [2, 3]);
});
test('resilience primitives', async () => {
  const semaphore = new Resilience.Semaphore(1); let active = 0, peak = 0;
  await Promise.all([1,2,3].map(() => semaphore.run(async () => { active++; peak = Math.max(peak, active); await new Promise(r => setTimeout(r, 2)); active--; })));
  assert.equal(peak, 1);
  const breaker = new Resilience.CircuitBreaker({ threshold: 1, resetAfter: 10000 });
  await assert.rejects(breaker.execute(async () => { throw new Error('fail'); }));
  await assert.rejects(breaker.execute(async () => 'nope'), /open/);
  let attempts = 0;
  assert.equal(await Resilience.retry(async () => { if (++attempts < 2) throw Error('retry'); return 'ok'; }, { retries: 1, minDelay: 0, jitter: 0 }), 'ok');
});
test('plugin hooks and middleware composition', async () => {
  const hooks = new Plugins.HookBus(); let seen = 0; hooks.on('message', () => ++seen); await hooks.emit('message', {});
  assert.equal(seen, 1);
  const run = Middleware.compose([async (ctx, next) => { ctx.value++; return next(); }, async ctx => ctx.value * 2]);
  assert.equal(await run({ value: 1 }), 4);
});
test('storage, diagnostics and general helpers', async () => {
  const store = new Storage.MemoryKeyValueStore(); await store.set('a', 1); assert.equal(await store.get('a'), 1);
  const cache = new Storage.TTLCache(); cache.set('x', 7); assert.equal(cache.get('x'), 7);
  const health = Diagnostics.createHealthRegistry(); health.register('ok', () => true); assert.equal((await health.run()).status, 'ok');
  assert.equal(normalizeJid('ABC@G.US'), 'abc@g.us'); assert.equal(isGroupJid('123@g.us'), true);
  assert.deepEqual(chunk([1,2,3], 2), [[1,2],[3]]);
  const queue = new AsyncQueue(); assert.deepEqual(await Promise.all([queue.add(() => 1), queue.add(() => 2)]), [1,2]);
});
