import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { rewriteTenantMigrationStatement, splitMigrationStatements } from './tenant-migrations.js'

const prefix = 'ab12cd_'

test('migration statement splitter keeps semicolons in strings and comments', () => {
  const statements = splitMigrationStatements(
    "CREATE TABLE elections (id TEXT); -- comment; stays\nINSERT INTO elections VALUES ('one;two');",
  )
  assert.equal(statements.length, 2)
  assert.match(statements[1]!, /'one;two'/)
})

test('tenant DDL rewrite handles table/index create, alter, drop, and foreign references', () => {
  assert.equal(
    rewriteTenantMigrationStatement(
      'CREATE TABLE IF NOT EXISTS elections (id TEXT PRIMARY KEY, ballot_id TEXT REFERENCES ballots(id))',
      prefix,
    ),
    'CREATE TABLE IF NOT EXISTS ab12cd_elections (id TEXT PRIMARY KEY, ballot_id TEXT REFERENCES ab12cd_ballots(id))',
  )
  assert.equal(
    rewriteTenantMigrationStatement(
      'CREATE UNIQUE INDEX IF NOT EXISTS elections_code_idx ON elections(code)',
      prefix,
    ),
    'CREATE UNIQUE INDEX IF NOT EXISTS ab12cd_elections_code_idx ON ab12cd_elections(code)',
  )
  assert.equal(
    rewriteTenantMigrationStatement('ALTER TABLE elections RENAME TO ballots', prefix),
    'ALTER TABLE ab12cd_elections RENAME TO ab12cd_ballots',
  )
  assert.equal(
    rewriteTenantMigrationStatement('DROP TABLE IF EXISTS elections', prefix),
    'DROP TABLE IF EXISTS ab12cd_elections',
  )
})

test('DDL rewriting leaves string literals and comments intact and rejects triggers/views', () => {
  const source =
    "CREATE TABLE elections (note TEXT DEFAULT 'elections;'); -- elections stays in comment"
  const rewritten = rewriteTenantMigrationStatement(source, prefix)
  assert.match(rewritten, /CREATE TABLE ab12cd_elections/)
  assert.match(rewritten, /DEFAULT 'elections;'/)
  assert.match(rewritten, /-- elections stays in comment/)
  assert.throws(
    () =>
      rewriteTenantMigrationStatement(
        'CREATE TRIGGER update_elections AFTER UPDATE ON elections BEGIN SELECT 1; END',
        prefix,
      ),
    /does not support triggers or views/,
  )
  assert.throws(
    () =>
      rewriteTenantMigrationStatement(
        'CREATE VIEW election_view AS SELECT * FROM elections',
        prefix,
      ),
    /does not support triggers or views/,
  )
})

test('every checked-in core migration can be split and tenant rewritten', () => {
  const migrationsDirectory = join(process.cwd(), '..', 'migrations')
  const files = readdirSync(migrationsDirectory)
    .filter((file) => file.endsWith('.sql'))
    .sort()
  assert.ok(files.length > 0, 'core migration catalog should not be empty')
  for (const file of files) {
    const statements = splitMigrationStatements(
      readFileSync(join(migrationsDirectory, file), 'utf8'),
    )
    assert.ok(statements.length > 0, `${file} should contain at least one SQL statement`)
    for (const statement of statements) {
      assert.doesNotThrow(
        () => rewriteTenantMigrationStatement(statement, prefix),
        `${file}: ${statement}`,
      )
    }
  }
})
