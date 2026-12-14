# Reliability and operations

1. Use a persistent auth-state implementation appropriate for your deployment. The in-memory
   store is not durable across process restarts.
2. Treat credentials, pairing codes, session keys and message payloads as secrets. Do not log
   raw auth state. `Observability.redact()` is a convenience, not a complete data-loss-prevention
   system; review custom fields before exporting logs.
3. Apply retry only to operations known to be safe to repeat. Message sends are not automatically
   idempotent; retries can duplicate user-visible messages.
4. Configure bounded concurrency and rate limits according to WhatsApp policy and your use case.
5. Run the test suite on every supported Node.js version. A passing unit suite does not prove
   compatibility with current WhatsApp Web servers.
6. Keep dependencies patched and review the lockfile in the consuming application.
