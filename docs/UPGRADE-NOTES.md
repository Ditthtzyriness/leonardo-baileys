# Next-Gen 2.1.0 upgrade notes

- Package identity and repository metadata now match the documented `@senzystur/newbails` package.
- Importing the package no longer prints a decorative banner to stdout.
- Existing Baileys-derived socket and protocol exports are retained.
- Added opt-in Runtime, Validation, Observability, Resilience, Plugins, Middleware, Storage and
  Diagnostics namespaces.
- Test scripts now use Node's built-in test runner, matching the repository's `.mjs` test files.
- The syntax-check script scans the actual `lib/` source tree rather than a missing `src/` folder.

This release does not claim an update to WhatsApp's private wire protocol. Review and test that
layer separately before deploying.
