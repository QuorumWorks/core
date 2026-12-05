# API agent guidance

- Keep route handlers small and delegate election rules to service functions.
- Validate all public request data and return stable JSON error responses.
- Put persistence behind Kysely and preserve compatibility with D1, SQLite, MySQL, and PostgreSQL.
- Enforce ballot state, property eligibility, and proxy precedence in the API, not the browser.
- Representative result endpoints must never return the address, property id, or another identifier that can be joined to a property.
- Use parameterized queries and do not log election codes, magic-link tokens, SMTP credentials, or ballot selections with voter identity.
- Log rejected requests with a request ID, route template, status, and stable error code. Do not log request bodies or query strings; include exception detail only after sensitive values are redacted.
- Add or update focused tests with each API feature slice.
