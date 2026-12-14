# NewBails architecture

NewBails keeps the existing Baileys-derived WhatsApp protocol implementation under `lib/Socket`,
`lib/Signal`, `lib/WABinary`, `lib/WAProto`, and `lib/WAUSync`. The Next-Gen toolkit is additive:
it is exposed as namespaces from the package root and does not replace the socket implementation.

## Additive namespaces

- `Runtime`: deferred promises, timeouts, sleep, once-only async work and disposal.
- `Validation`: input validation for strings, plain objects, phone numbers and HTTP(S) URLs.
- `Observability`: in-memory metrics, timers, secret redaction and ring buffers.
- `Resilience`: retry policy, circuit breaker, semaphore and token bucket.
- `Plugins`: plugin registry and async hook bus.
- `Middleware`: onion-style async middleware composition.
- `Storage`: small in-memory key-value store and TTL cache.
- `Diagnostics`: composable asynchronous health checks.

## Compatibility

Existing default export and named exports are retained. New helpers are additive and opt-in.
No protocol behavior, encryption, WhatsApp server compatibility, or delivery guarantee is
claimed by these general-purpose helpers. Validate protocol changes against a controlled test
account and the upstream protocol implementation before production rollout.
