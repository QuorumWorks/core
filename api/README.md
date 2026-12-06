# @quorumworks/api

Publishable QuorumWorks election API package.

- Import `@quorumworks/api` for the general API package, including Node database adapters.
- Import `@quorumworks/api/worker` from Cloudflare Workers. This entrypoint excludes Node filesystem and database-driver imports.
- `createApp` accepts generic host integration hooks for request-scoped databases, authentication, election-open validation, and election-close notification. Defaults preserve the standalone OSS behavior.
- Optional tenant table prefixing maps the logical OSS schema to prefixed physical table names. Tenant ownership, billing, and provisioning remain the responsibility of the host application.

The host must publish a new version when the package API or core migration catalog changes. Existing migration files are immutable; add a new migration for schema changes.
