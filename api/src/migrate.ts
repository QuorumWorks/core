import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { sql } from 'kysely'
import { createNodeDatabase } from './db/factory.js'

const driver = process.env.DATABASE_DRIVER ?? 'sqlite'
const db = await createNodeDatabase(driver, process.env.DATABASE_URL)
const migrationsDirectory = fileURLToPath(new URL('../../../migrations/', import.meta.url))
await sql`CREATE TABLE IF NOT EXISTS qw_migrations (name VARCHAR(255) PRIMARY KEY, applied_at VARCHAR(40) NOT NULL)`.execute(
  db,
)
const applied = new Set(
  (await db.selectFrom('qw_migrations').select('name').execute()).map((row) => row.name),
)
const migrationNames = (await readdir(migrationsDirectory))
  .filter((name) => /^\d+_[a-z0-9_-]+\.sql$/i.test(name))
  .sort()
let appliedAny = false
for (const name of migrationNames) {
  if (applied.has(name)) {
    if (name === '0006_proxy_assignment_property.sql') {
      const tables = await db.introspection.getTables()
      const assignments = tables.find((table) => table.name === 'proxy_assignments')
      if (!assignments?.columns.some((column) => column.name === 'proxy_property_id')) {
        const contents = await readFile(
          new URL(`../../../migrations/${name}`, import.meta.url),
          'utf8',
        )
        for (const statement of contents
          .split(';')
          .map((part) => part.trim())
          .filter(Boolean))
          await sql.raw(statement).execute(db)
        console.info(JSON.stringify({ event: 'migration_schema_repaired', migration: name }))
      }
    }
    if (name === '0005_ineligible_properties_count_toward_quorum.sql') {
      const tables = await db.introspection.getTables()
      const elections = tables.find((table) => table.name === 'elections')
      if (
        !elections?.columns.some(
          (column) => column.name === 'ineligible_count_toward_quorum_enabled',
        )
      ) {
        const contents = await readFile(
          new URL(`../../../migrations/${name}`, import.meta.url),
          'utf8',
        )
        for (const statement of contents
          .split(';')
          .map((part) => part.trim())
          .filter(Boolean))
          await sql.raw(statement).execute(db)
        console.info(JSON.stringify({ event: 'migration_schema_repaired', migration: name }))
      }
    }
    continue
  }
  const contents = await readFile(new URL(`../../../migrations/${name}`, import.meta.url), 'utf8')
  let statements = contents
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
  if (name === '0004_proxy_assignment_scope.sql') {
    const tables = await db.introspection.getTables()
    const assignments = tables.find((table) => table.name === 'proxy_assignments')
    if (assignments?.columns.some((column) => column.name === 'proxy_scope')) statements = []
  }
  if (name === '0005_ineligible_properties_count_toward_quorum.sql') {
    const tables = await db.introspection.getTables()
    const elections = tables.find((table) => table.name === 'elections')
    if (
      elections?.columns.some((column) => column.name === 'ineligible_count_toward_quorum_enabled')
    )
      statements = []
  }
  if (name === '0006_proxy_assignment_property.sql') {
    const tables = await db.introspection.getTables()
    const assignments = tables.find((table) => table.name === 'proxy_assignments')
    if (assignments?.columns.some((column) => column.name === 'proxy_property_id')) statements = []
  }
  for (const statement of statements) await sql.raw(statement).execute(db)
  await db
    .insertInto('qw_migrations')
    .values({ name, applied_at: new Date().toISOString() })
    .execute()
  console.info(JSON.stringify({ event: 'migration_applied', migration: name }))
  appliedAny = true
}
if (!appliedAny) console.info(JSON.stringify({ event: 'migrations_current' }))
await db.destroy()
