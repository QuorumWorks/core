import { Kysely } from 'kysely'
import { D1Dialect } from 'kysely-d1'
import type { Database } from './types.js'

export function createWorkerDatabase(binding: D1Database): Kysely<Database> {
  return new Kysely<Database>({ dialect: new D1Dialect({ database: binding }) })
}
