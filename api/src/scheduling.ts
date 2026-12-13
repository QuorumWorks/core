import type { Kysely } from 'kysely'
import type { Database } from './db/types.js'

export async function closeExpiredBallots(db: Kysely<Database>, now = new Date()) {
  const stamp = now.toISOString()
  const result = await db
    .updateTable('ballots')
    .set({ status: 'closed', closed_at: stamp })
    .where('status', '=', 'open')
    .where('close_at', 'is not', null)
    .where('close_at', '<=', stamp)
    .executeTakeFirst()
  return Number(result.numUpdatedRows)
}
