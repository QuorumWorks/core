import { tenantTableName, validateTenantTablePrefix } from './tenant-prefix.js'

type Token = { start: number; end: number; kind: 'word' | 'quoted' | 'string' | 'other' | 'trivia' }

function tokenizeSql(sql: string): Token[] {
  const tokens: Token[] = []
  let index = 0
  while (index < sql.length) {
    const start = index
    const current = sql[index]!
    if (/\s/.test(current)) {
      while (index < sql.length && /\s/.test(sql[index]!)) index++
      tokens.push({ start, end: index, kind: 'trivia' })
      continue
    }
    if (current === '-' && sql[index + 1] === '-') {
      index += 2
      while (index < sql.length && sql[index] !== '\n') index++
      tokens.push({ start, end: index, kind: 'trivia' })
      continue
    }
    if (current === '/' && sql[index + 1] === '*') {
      index += 2
      while (index < sql.length && !(sql[index] === '*' && sql[index + 1] === '/')) index++
      index = Math.min(sql.length, index + 2)
      tokens.push({ start, end: index, kind: 'trivia' })
      continue
    }
    if (current === "'" || current === '"' || current === '`' || current === '[') {
      const closing = current === '[' ? ']' : current
      index++
      while (index < sql.length) {
        if (sql[index] === closing) {
          if (sql[index + 1] === closing && closing !== ']') {
            index += 2
            continue
          }
          index++
          break
        }
        index++
      }
      tokens.push({ start, end: index, kind: current === "'" ? 'string' : 'quoted' })
      continue
    }
    if (/[A-Za-z_]/.test(current)) {
      index++
      while (index < sql.length && /[A-Za-z0-9_$]/.test(sql[index]!)) index++
      tokens.push({ start, end: index, kind: 'word' })
      continue
    }
    index++
    tokens.push({ start, end: index, kind: 'other' })
  }
  return tokens
}

function tokenText(sql: string, token: Token): string {
  const value = sql.slice(token.start, token.end)
  if (token.kind !== 'quoted') return value
  return value[0] === '[' ? value.slice(1, -1) : value.slice(1, -1).replaceAll(value[0]!, value[0]!)
}

function identifierValue(sql: string, token: Token | undefined): string | null {
  if (!token || (token.kind !== 'word' && token.kind !== 'quoted')) return null
  return tokenText(sql, token)
}

function quoteLike(sql: string, token: Token, value: string): string {
  const opening = sql[token.start]
  if (token.kind !== 'quoted') return value
  if (opening === '[') return `[${value}]`
  return `${opening}${value.replaceAll(opening!, opening!)}${opening}`
}

/** Split a migration file without treating semicolons in strings/comments as delimiters. */
export function splitMigrationStatements(sql: string): string[] {
  const tokens = tokenizeSql(sql)
  const statements: string[] = []
  let start = 0
  for (const token of tokens) {
    if (token.kind === 'other' && sql.slice(token.start, token.end) === ';') {
      const statement = sql.slice(start, token.start).trim()
      if (statement) statements.push(statement)
      start = token.end
    }
  }
  const trailing = sql.slice(start).trim()
  if (trailing) statements.push(trailing)
  return statements
}

/**
 * Map DDL identifiers from the core migration catalog to one tenant namespace.
 * Only known DDL identifier positions are rewritten; literals and comments are
 * copied byte-for-byte.
 */
export function rewriteTenantMigrationStatement(statement: string, prefix: string): string {
  const safePrefix = validateTenantTablePrefix(prefix)
  const tokens = tokenizeSql(statement)
  const replacements = new Map<number, string>()
  const sig: number[] = []
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!
    if (token.kind !== 'trivia') sig.push(i)
  }
  const at = (position: number) =>
    sig[position] === undefined ? undefined : tokens[sig[position]!]!
  const word = (position: number, expected: string) =>
    at(position)?.kind === 'word' &&
    statement.slice(at(position)!.start, at(position)!.end).toUpperCase() === expected
  const afterOptionalExists = (position: number) => {
    if (!word(position, 'IF')) return position
    if (word(position + 1, 'NOT') && word(position + 2, 'EXISTS')) return position + 3
    if (word(position + 1, 'EXISTS')) return position + 2
    return position
  }
  const tableAt = (position: number) => {
    const token = at(position)
    const name = identifierValue(statement, token)
    if (!token || !name) return
    replacements.set(token.start, quoteLike(statement, token, tenantTableName(name, safePrefix)))
  }
  const indexAt = (position: number) => {
    const token = at(position)
    const name = identifierValue(statement, token)
    if (!token || !name || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return
    replacements.set(token.start, quoteLike(statement, token, `${safePrefix}${name}`))
  }

  if (word(0, 'CREATE')) {
    let objectPosition = 1
    if (word(objectPosition, 'TEMP') || word(objectPosition, 'TEMPORARY')) objectPosition++
    if (word(objectPosition, 'TABLE')) {
      tableAt(afterOptionalExists(objectPosition + 1))
    } else {
      if (word(objectPosition, 'TRIGGER') || word(objectPosition, 'VIEW')) {
        throw new Error('Tenant migration DDL does not support triggers or views')
      }
      if (word(objectPosition, 'UNIQUE')) objectPosition++
      if (word(objectPosition, 'INDEX')) {
        const namePosition = afterOptionalExists(objectPosition + 1)
        indexAt(namePosition)
        const onPosition = sig.findIndex(
          (tokenIndex, position) =>
            position > namePosition &&
            tokens[tokenIndex]!.kind === 'word' &&
            statement.slice(tokens[tokenIndex]!.start, tokens[tokenIndex]!.end).toUpperCase() ===
              'ON',
        )
        if (onPosition >= 0) tableAt(onPosition + 1)
      }
    }
  } else if (word(0, 'DROP')) {
    let objectPosition = 1
    if (word(objectPosition, 'TRIGGER') || word(objectPosition, 'VIEW')) {
      throw new Error('Tenant migration DDL does not support triggers or views')
    }
    if (word(objectPosition, 'TABLE') || word(objectPosition, 'INDEX')) {
      const isTable = word(objectPosition, 'TABLE')
      const namePosition = afterOptionalExists(objectPosition + 1)
      if (isTable) tableAt(namePosition)
      else indexAt(namePosition)
    }
  } else if (word(0, 'ALTER') && word(1, 'TABLE')) {
    tableAt(2)
    for (let position = 3; position < sig.length; position++) {
      if (word(position, 'RENAME') && word(position + 1, 'TO')) tableAt(position + 2)
    }
  }

  for (let position = 0; position < sig.length; position++) {
    if (word(position, 'REFERENCES')) tableAt(position + 1)
  }

  let output = ''
  let cursor = 0
  for (const token of tokens) {
    const replacement = replacements.get(token.start)
    if (replacement === undefined) continue
    output += statement.slice(cursor, token.start) + replacement
    cursor = token.end
  }
  return output + statement.slice(cursor)
}
