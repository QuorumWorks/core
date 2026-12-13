# Supported Databases

The API uses Kysely and supports these database targets:

::: tip Default database
Node and Docker deployments use SQLite by default. MySQL and PostgreSQL are optional alternatives; Cloudflare Worker deployments use D1.
:::

| Target        | Configuration                                                     | Runtime            |
| ------------- | ----------------------------------------------------------------- | ------------------ |
| SQLite        | `DATABASE_DRIVER=sqlite`, `DATABASE_URL` is a file path           | Node and Docker    |
| MySQL 8       | `DATABASE_DRIVER=mysql`, `DATABASE_URL` is a `mysql://` URL       | Node and Docker    |
| PostgreSQL    | `DATABASE_DRIVER=postgres`, `DATABASE_URL` is a `postgres://` URL | Node and Docker    |
| Cloudflare D1 | `DB` binding in the Worker configuration                          | Cloudflare Workers |

The project migration set and shared election integration flow have been exercised on SQLite, MySQL 8, PostgreSQL, and local D1. To repeat the MySQL/PostgreSQL integration flow, follow the disposable database instructions in [development database drivers](/development/database-drivers). That page also explains how to add a Kysely dialect for another Node database. The test drops and recreates application tables; never point it at data you need to keep.

Changing `DATABASE_DRIVER` does not copy existing election data to a different database. Back up the current database and plan a separate data migration before changing engines.
