import { Kysely } from 'kysely'
import { D1Dialect } from 'kysely-d1'
import type { Database } from './types.js'
import { createTenantTablePrefixPlugin } from './tenant-prefix.js'

export function createWorkerDatabase(binding: D1Database, tenantPrefix?: string): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new D1Dialect({ database: binding }),
    ...(tenantPrefix ? { plugins: [createTenantTablePrefixPlugin(tenantPrefix)] } : {}),
  })
}
