# QuorumWorks agent guidance

- Work in vertical feature slices. Each slice should deliver a useful behavior across the UI, API, persistence, docs, and tests as needed.
- Keep frontend view files small and easy to follow. Split each distinct page tab or workflow into a focused component; move one-page components into that view's `components/` folder and put genuinely shared components in `site/src/components/`.
- Give each dialog its own component file. Do not combine unrelated dialogs into one modal container component.
- Avoid large single-file Vue components. Keep route wrappers as layout and navigation containers only. Each admin tab component owns loading, saving, validation, and error handling for its feature; do not put tab data requests or mutations in the election wrapper. Keep component props/events explicit.
- Before moving to another slice, run its focused checks and update `IMPLEMENTATION_PLAN.md` with the exact result.
- Keep behavior shared between the Cloudflare Worker and Node/container entrypoints. Keep runtime-specific bindings and database drivers in their adapters.
- Use Kysely for typed queries. Keep database migrations portable across SQLite, D1, MySQL, and PostgreSQL, and explicitly test dialect differences.
- Never expose address-to-vote linkage through representative endpoints or exports. Apply owner-over-proxy precedence internally.
- Do not put secrets in tracked files. Document environment variables and provide safe example values only.
- Keep API logs structured and useful for request diagnosis. Never log request bodies, credentials, voter choices, session cookies, email addresses, or magic-link tokens.
- Preserve the requested folder layout and keep user-facing setup instructions in `docs/getting-started/`.

## Checks

- `npm run check`
- `npm test`
- `npm run build`
- For database changes, use the database matrix in `docs/development/database-drivers.md` and update the tracker with actual coverage.
- Format Vue 3 single-file components with `npm run format:vue`; verify with `npm run format:vue:check`. Keep template tags intact: never put template text on a line with a detached `>` or `<` (for example, `>text<`), and never split a closing tag. Oxfmt's `bracketSameLine: false` and single-attribute-per-line settings define the standard; when the format script moves single-line text content below a multiline opening tag, it must preserve the element indentation and indent the content one level.
