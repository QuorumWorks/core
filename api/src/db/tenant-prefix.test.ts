import assert from 'node:assert/strict'
import test from 'node:test'
import BetterSqlite3 from 'better-sqlite3'
import { Kysely, SqliteDialect, sql } from 'kysely'
import {
  createTenantTablePrefixPlugin,
  tenantTableName,
  validateTenantTablePrefix,
} from './tenant-prefix.js'

const prefix = 'ab12cd_'

test('tenant prefix validation accepts generated identifiers and rejects unsafe values', () => {
  assert.equal(validateTenantTablePrefix(prefix), prefix)
  for (const invalid of [
    '',
    '1bad_',
    'UPPER_',
    'ab_',
    'unsafe-name_',
    'a'.repeat(25) + '_',
    'x_; DROP TABLE elections;--',
  ]) {
    assert.throws(() => validateTenantTablePrefix(invalid), /Invalid tenant table prefix/)
  }
})

test('tenant table name helper only maps known core tables', () => {
  assert.equal(tenantTableName('elections', prefix), 'ab12cd_elections')
  assert.throws(() => tenantTableName('organizations', prefix), /Unknown core table/)
})

test('Kysely plugin maps select, join, insert, update, and delete query trees', async () => {
  const sqlite = new BetterSqlite3(':memory:')
  sqlite.exec(`
    CREATE TABLE ${prefix}elections (id TEXT PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE ${prefix}ballots (id TEXT PRIMARY KEY, election_id TEXT NOT NULL);
    INSERT INTO ${prefix}elections VALUES ('e1', 'Annual');
    INSERT INTO ${prefix}ballots VALUES ('b1', 'e1');
  `)
  const db = new Kysely<any>({
    dialect: new SqliteDialect({ database: sqlite }),
    plugins: [createTenantTablePrefixPlugin(prefix)],
  })

  try {
    const joined = await db
      .selectFrom('elections')
      .innerJoin('ballots', 'ballots.election_id', 'elections.id')
      .select(['elections.name as election', 'ballots.id as ballot'])
      .execute()
    assert.deepEqual(joined, [{ election: 'Annual', ballot: 'b1' }])

    await db.insertInto('elections').values({ id: 'e2', name: 'Special' }).execute()
    await db.updateTable('elections').set({ name: 'Updated' }).where('id', '=', 'e2').execute()
    await db.deleteFrom('elections').where('id', '=', 'e2').execute()
    assert.equal(
      await db
        .selectFrom('elections')
        .select(sql<number>`count(*)`.as('count'))
        .executeTakeFirstOrThrow()
        .then((row: any) => row.count),
      1,
    )

    const compiled = db.selectFrom('elections').selectAll().compile()
    assert.match(compiled.sql, /"ab12cd_elections"/)
    assert.doesNotMatch(compiled.sql, /FROM\s+"elections"/)

    const tenantCheckInQuery = db
      .selectFrom('election_checkins')
      .innerJoin('properties', 'properties.id', 'election_checkins.property_id')
      .select(['properties.address'])
      .where(sql<boolean>`1 = 1 OR in_good_standing = 1`)
      .compile()
    assert.match(tenantCheckInQuery.sql, /inner join "ab12cd_properties"/)
    assert.doesNotMatch(tenantCheckInQuery.sql, /properties\.in_good_standing/)
  } finally {
    await db.destroy()
  }
})
