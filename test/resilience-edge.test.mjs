import test from 'node:test';
import assert from 'node:assert/strict';
import * as Resilience from '../lib/Resilience/index.js';
import * as Storage from '../lib/Storage/index.js';
import * as Observability from '../lib/Observability/index.js';
import * as Middleware from '../lib/Middleware/index.js';

test('token bucket refills based on injected clock', () => {
  let now = 0; const bucket = new Resilience.TokenBucket({ capacity: 2, refillPerSecond: 1, now: () => now });
  assert.equal(bucket.take(), true); assert.equal(bucket.take(), true); assert.equal(bucket.take(), false);
  now = 1000; assert.equal(bucket.take(), true);
});
test('TTL cache expires values and sweeps', () => {
  let now = 10; const cache = new Storage.TTLCache({ ttl: 5, now: () => now });
  cache.set('k', 'v'); assert.equal(cache.get('k'), 'v'); now = 15; assert.equal(cache.get('k'), undefined);
});
test('circuit breaker recovers after reset window', async () => {
  let now = 0; const breaker = new Resilience.CircuitBreaker({ threshold: 1, resetAfter: 10, now: () => now });
  await assert.rejects(breaker.execute(() => { throw Error('x'); }));
  now = 11; assert.equal(await breaker.execute(() => 'recovered'), 'recovered');
});
test('middleware rejects calling next twice', async () => {
  const fn = Middleware.compose([async (_ctx, next) => { await next(); return next(); }]);
  await assert.rejects(fn({}), /multiple times/);
});
test('ring buffer preserves insertion order after wrap', () => {
  const ring = new Observability.RingBuffer(3); [1,2,3,4,5].forEach(x => ring.push(x));
  assert.deepEqual(ring.toArray(), [3,4,5]);
});
