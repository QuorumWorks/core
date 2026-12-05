# Contributing

Contributions to code and documentation are welcome. For a larger change, open an issue in the [QuorumWorks repository](https://github.com/QuorumWorks/quorum-works-core) first to discuss the scope.

## Before you start

- Read the repository guidance in `AGENTS.md`, `api/AGENTS.md`, and `site/AGENTS.md` for the area you are changing.
- Follow the project's vertical-slice approach: deliver a coherent behavior across the UI, API, persistence, docs, and focused checks as applicable.
- Keep the Worker and Node/container behavior aligned. Keep runtime-specific bindings and database drivers in their adapters.
- Keep secrets, real homeowner data, voter choices, and sign-in tokens out of commits, logs, and examples.

## Prepare a change

1. Make a focused change and update the relevant user or developer documentation.
2. For database work, keep migrations compatible with SQLite, D1, MySQL, and PostgreSQL, and run the applicable database matrix. Never run destructive integration tests against data you need to keep.
3. Run the relevant checks from the repository root:

   ```sh
   npm run check
   npm test
   npm run build
   npm run docs:build
   ```

   Include the exact checks run and their results in the pull request. If a check could not run, say why.

4. Open a pull request against the QuorumWorks repository. Describe the user-visible behavior, any migration or configuration changes, and how the change was checked.

