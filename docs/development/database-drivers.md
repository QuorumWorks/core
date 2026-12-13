# Database drivers

The API defines its application schema in `api/src/db/types.ts` and runs typed queries through Kysely.

::: tip Default database
Node development and Docker deployments use SQLite by default. MySQL and PostgreSQL are optional alternatives; Cloudflare Worker deployments use D1.
:::

The current migration set is a single `0001_base.sql` for a fresh database. It replaces the prior incremental history and is not an upgrade path for databases created by those migrations; recreate an old database before running this version.

## Built-in database targets

| Target        | Configuration                                                     | Runtime            |
| ------------- | ----------------------------------------------------------------- | ------------------ |
| SQLite        | `DATABASE_DRIVER=sqlite`; `DATABASE_URL` is a file path           | Node and Docker    |
| MySQL 8       | `DATABASE_DRIVER=mysql`; `DATABASE_URL` is a `mysql://` URL       | Node and Docker    |
| PostgreSQL    | `DATABASE_DRIVER=postgres`; `DATABASE_URL` is a `postgres://` URL | Node and Docker    |
| Cloudflare D1 | `DB` binding in `api/wrangler.jsonc`                              | Cloudflare Workers |

The core migration and integration flow has been run against SQLite, MySQL 8, PostgreSQL, and local D1. See `IMPLEMENTATION_PLAN.md` for recorded coverage. Changing `DATABASE_DRIVER` does not copy existing data; plan a separate data migration when switching engines.

## Bring your own Node database driver

For a database that is not built in, add a Kysely dialect and its database client in the API workspace. Kysely needs a dialect that knows how to compile queries for that database and communicate through its driver. See [Kysely's dialect guide](https://kysely.dev/docs/dialects) and [getting-started guide](https://kysely.dev/docs/getting-started).

1. Add the dialect and client packages to `api/package.json`.
2. Add a branch to `createNodeDatabase()` in `api/src/db/factory.ts`. Instantiate the dialect and return a `Kysely<Database>` using the shared schema types. Load optional packages lazily, as the built-in Node drivers do.
3. Define a `DATABASE_DRIVER` name and the expected `DATABASE_URL` format. Document required configuration without putting credentials in source control. If local development needs a Compose service, add a service/profile and health check there too.
4. Check the engine's support for the SQL used by `migrations/*.sql`. The migration runner splits each migration file on semicolons and executes statements in order. Keep migrations portable where possible; if the engine needs different DDL, provide and document the necessary migration handling.
5. Confirm transaction behavior. The Node code uses Kysely transactions for atomic multi-statement work. A dialect must implement the transactions and query behavior this application relies on.
6. Extend the integration-test setup for any dialect-specific cleanup or configuration, then run the shared election flow against a **disposable database**. The API integration test drops and recreates application tables.

Example PowerShell configuration for an added driver:

```powershell
$env:TEST_DATABASE_DRIVER = 'your-driver'
$env:TEST_DATABASE_URL = 'your-driver://user:password@localhost:1234/quorumworks'
npm test --workspace @quorumworks/api
```

Replace the placeholders with the dialect's actual scheme and test credentials. Do not point the test at data you need to keep.

Cloudflare Workers use a separate adapter in `api/src/db/worker.ts`, which receives the `DB` binding. Adding a Node `DATABASE_DRIVER` does not add Worker support; a Worker-compatible binding and adapter are required. D1 has its own transaction constraints, including the use of `batch()` for applicable atomic writes.

## Test the built-in SQL database targets

Start the optional database with `docker compose --profile mysql up -d mysql` or `docker compose --profile postgres up -d postgres`, then set the test variables and run the API integration test:

```powershell
$env:TEST_DATABASE_DRIVER = 'mysql'
$env:TEST_DATABASE_URL = 'mysql://quorumworks:change-this-local-password@127.0.0.1:3307/quorumworks'
npm test --workspace @quorumworks/api

$env:TEST_DATABASE_DRIVER = 'postgres'
$env:TEST_DATABASE_URL = 'postgres://quorumworks:change-this-local-password@127.0.0.1:5433/quorumworks'
npm test --workspace @quorumworks/api
```

The test creates schema from the migration files, then runs the shared election flow. D1 uses Wrangler's local D1 migration and Worker workflows; it does not use `TEST_DATABASE_DRIVER`. Record actual migration and workflow coverage in `IMPLEMENTATION_PLAN.md` before describing an engine as verified.
