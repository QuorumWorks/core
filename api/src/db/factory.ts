import { Kysely } from 'kysely'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Database } from './types.js'

export async function createNodeDatabase(driver: string, url?: string): Promise<Kysely<Database>> {
  if (driver === 'sqlite') {
    const [{ SqliteDialect }, { default: BetterSqlite3 }] = await Promise.all([
      import('kysely'), import('better-sqlite3'),
    ])
    const filename = url ?? './data/quorumworks.sqlite'
    if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true })
    const db = new BetterSqlite3(filename)
    db.pragma('foreign_keys = ON')
    return new Kysely<Database>({ dialect: new SqliteDialect({ database: db }) })
  }
  if (driver === 'mysql') {
    const [{ MysqlDialect }, mysql] = await Promise.all([import('kysely'), import('mysql2')])
    return new Kysely<Database>({ dialect: new MysqlDialect({ pool: mysql.createPool(url!) }) })
  }
  if (driver === 'postgres') {
    const [{ PostgresDialect }, pg] = await Promise.all([import('kysely'), import('pg')])
    return new Kysely<Database>({ dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString: url }) }) })
  }
  throw new Error(`Unsupported DATABASE_DRIVER: ${driver}`)
}
