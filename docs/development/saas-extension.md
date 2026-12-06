# SaaS extension boundary

QuorumWorks core remains an open-source election application. A hosted product can consume the versioned API and Vue packages, but billing, organization administration, tenant routing, paid email, paid SMS, and provider credentials belong in the separate SaaS repository.

## Core extension contracts

- `createApp` accepts a request-context resolver for a request-scoped Kysely database and opaque tenant context.
- `CoreAuthAdapter` can authenticate a hosted identity and provide alternate auth routes. The default OSS email-link auth remains active when no adapter is supplied.
- `beforeElectionOpen` and `onElectionClosed` are generic lifecycle callbacks. Keep commercial billing decisions in the host application and preserve the default OSS behavior when the callbacks are absent.
- `createTenantTablePrefixPlugin` rewrites Kysely table nodes for known core tables. It also rewrites qualified references through Kysely's operation-node traversal. Raw SQL strings are opaque and require explicit safe table-name mapping.
- `rewriteTenantMigrationStatement` maps trusted core migration DDL table, index, and foreign-key identifiers into a tenant namespace. SQL literals and comments are preserved. It rejects triggers and views because their SQL bodies need a separate tenant-aware rewrite rule.
- The Vue package exports the shell and reusable views. `CoreAppShell` exposes brand, navigation, default content, and footer slots; `CoreElectionView` exposes an election-actions slot.
- `@quorumworks/api/worker` is the Worker-safe entrypoint. The general `@quorumworks/api` entrypoint also exports Node database setup and must not be bundled into a Cloudflare Worker.

These are generic integration mechanisms. Do not add Stripe, subscription, credits, entitlement, Mailgun, SignalWire, or organization-specific billing behavior to core.

## Tenant database rules

Tenant prefixes must be generated from immutable organization IDs and stored in the platform database. Resolve the organization from the request hostname, then authenticate membership for that organization before mounting authenticated core routes. Never accept a tenant prefix or organization ID from user input.

Keep Kysely query names logical. Use the tenant plugin on the Kysely instance for the request. Do not share a mutable `OperationNodeTransformer` across queries. Application DDL uses the migration mapper; platform tables remain unprefixed. Add new logical core tables to `CORE_TABLE_NAMES` and include the table in the core migration catalog.
