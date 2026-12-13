import type { Kysely } from 'kysely'
import type { Database } from './db/types.js'

const ADDRESS_CODE_ALPHABET = '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function createAddressCode(usedCodes: Set<string>): string {
  for (let attempt = 0; attempt < 1000; attempt++) {
    let code = ''
    while (code.length < 4) {
      const bytes = crypto.getRandomValues(new Uint8Array(8))
      for (const byte of bytes) {
        // 245 is the largest multiple of 35 below 256, avoiding modulo bias.
        if (byte >= 245) continue
        code += ADDRESS_CODE_ALPHABET[byte % ADDRESS_CODE_ALPHABET.length]
        if (code.length === 4) break
      }
    }
    if (!usedCodes.has(code)) {
      usedCodes.add(code)
      return code
    }
  }
  throw new Error('Could not allocate a unique property access code.')
}

export async function loadUsedAddressCodes(
  db: Kysely<Database>,
  electionId: string,
): Promise<Set<string>> {
  const properties = await db
    .selectFrom('properties')
    .select('access_code')
    .where('election_id', '=', electionId)
    .execute()
  return new Set(
    properties.flatMap((property) => (property.access_code ? [property.access_code] : [])),
  )
}

export async function ensureAddressCodes(
  db: Kysely<Database>,
  electionId: string,
  binding?: D1Database,
): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const properties = await db
      .selectFrom('properties')
      .select(['id', 'access_code'])
      .where('election_id', '=', electionId)
      .execute()
    const missing = properties.filter((property) => !property.access_code)
    if (!missing.length) return
    const usedCodes = new Set(
      properties.flatMap((property) => (property.access_code ? [property.access_code] : [])),
    )
    const updates = missing.map((property) => ({
      id: property.id,
      code: createAddressCode(usedCodes),
    }))
    try {
      if (binding) {
        for (let offset = 0; offset < updates.length; offset += 100) {
          const statements = updates.slice(offset, offset + 100).map(({ id, code }) => {
            const query = db
              .updateTable('properties')
              .set({ access_code: code })
              .where('id', '=', id)
              .where('access_code', 'is', null)
              .compile()
            return binding.prepare(query.sql).bind(...query.parameters)
          })
          await binding.batch(statements)
        }
      } else {
        for (const { id, code } of updates) {
          await db
            .updateTable('properties')
            .set({ access_code: code })
            .where('id', '=', id)
            .where('access_code', 'is', null)
            .execute()
        }
      }
    } catch (cause) {
      const remaining = await db
        .selectFrom('properties')
        .select('id')
        .where('election_id', '=', electionId)
        .where('access_code', 'is', null)
        .execute()
      if (!remaining.length) return
      if (attempt === 19) throw cause
    }
  }
  throw new Error('Could not assign unique homeowner codes.')
}
