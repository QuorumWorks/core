import { Hono } from 'hono'
import type { AppBindings } from '../app.js'
import { digest } from '../auth.js'
import { CODE_PREFIXES, groupCode } from '../code-formats.js'

function makeResultOfficialCode(): string {
  const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(11))
  const payload = Array.from(bytes, (byte) => characters[byte & 31]).join('')
  return groupCode(`${CODE_PREFIXES.resultVerification}${payload}`)
}

export function makeBallotRoutes(binding?: D1Database) {
  const routes = new Hono<AppBindings>()

  routes.get('/:id', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .selectAll()
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    const questions = await db
      .selectFrom('questions')
      .selectAll()
      .where('ballot_id', '=', ballot.id)
      .orderBy('position')
      .execute()
    const withOptions = await Promise.all(
      questions.map(async (question) => ({
        ...question,
        options: await db
          .selectFrom('options')
          .selectAll()
          .where('question_id', '=', question.id)
          .orderBy('position')
          .execute(),
      })),
    )
    return c.json({ ballot, questions: withOptions })
  })

  routes.get('/:id/voters', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .select(['id', 'election_id', 'status'])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    if (ballot.status !== 'open' && ballot.status !== 'closed')
      return c.json({ error: 'ballot_not_available' }, 409)

    const rows = await db
      .selectFrom('votes')
      .innerJoin('properties', 'properties.id', 'votes.property_id')
      .select(['properties.id', 'properties.address', 'votes.submitted_by_proxy'])
      .where('votes.ballot_id', '=', ballot.id)
      .where('properties.election_id', '=', ballot.election_id)
      .execute()
    const voters = new Map<string, { address: string; submittedByProxy: boolean }>()
    for (const row of rows)
      voters.set(row.id, { address: row.address, submittedByProxy: row.submitted_by_proxy === 1 })
    return c.json({
      voters: [...voters.values()].sort((left, right) => left.address.localeCompare(right.address)),
    })
  })

  routes.post('/:id/result-official-code', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .select(['id', 'status'])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    if (ballot.status !== 'closed')
      return c.json(
        {
          error: 'ballot_not_closed',
          message: 'Election-official access codes are available after the ballot closes.',
        },
        409,
      )

    const code = makeResultOfficialCode()
    const codeRecord = {
      id: crypto.randomUUID(),
      ballot_id: ballot.id,
      code_hash: await digest(code),
      created_at: new Date().toISOString(),
    }
    if (binding) {
      const remove = db
        .deleteFrom('result_official_codes')
        .where('ballot_id', '=', ballot.id)
        .compile()
      const insert = db.insertInto('result_official_codes').values(codeRecord).compile()
      await binding.batch([
        binding.prepare(remove.sql).bind(...remove.parameters),
        binding.prepare(insert.sql).bind(...insert.parameters),
      ])
    } else {
      await db.transaction().execute(async (trx) => {
        await trx.deleteFrom('result_official_codes').where('ballot_id', '=', ballot.id).execute()
        await trx.insertInto('result_official_codes').values(codeRecord).execute()
      })
    }
    return c.json({ code })
  })

  routes.put('/:id/questions', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .selectAll()
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    if (ballot.status !== 'draft')
      return c.json(
        { error: 'ballot_frozen', message: 'Questions cannot be changed after a ballot opens.' },
        409,
      )
    const body = await c.req
      .json<{
        questions?: Array<{ prompt?: string; options?: string[]; maxSelections?: number }>
      }>()
      .catch(
        () =>
          ({}) as {
            questions?: Array<{ prompt?: string; options?: string[]; maxSelections?: number }>
          },
      )
    const questions = body.questions
    if (!Array.isArray(questions) || questions.length === 0)
      return c.json({ error: 'questions_required' }, 400)
    if (
      questions.some(
        (q) =>
          !q.prompt?.trim() ||
          !Array.isArray(q.options) ||
          q.options.length < 2 ||
          q.options.some((x) => !x.trim()),
      )
    ) {
      return c.json(
        {
          error: 'invalid_questions',
          message: 'Every question needs a prompt and at least two non-empty options.',
        },
        400,
      )
    }
    await db.deleteFrom('questions').where('ballot_id', '=', ballot.id).execute()
    for (const [index, question] of questions.entries()) {
      const questionId = crypto.randomUUID()
      await db
        .insertInto('questions')
        .values({
          id: questionId,
          ballot_id: ballot.id,
          prompt: question.prompt!.trim(),
          position: index,
          max_selections: Math.max(
            1,
            Math.min(question.maxSelections ?? 1, question.options!.length),
          ),
        })
        .execute()
      await db
        .insertInto('options')
        .values(
          question.options!.map((label, position) => ({
            id: crypto.randomUUID(),
            question_id: questionId,
            label: label.trim(),
            position,
          })),
        )
        .execute()
    }
    return c.json({ saved: true })
  })

  routes.post('/:id/open', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .selectAll()
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', ballot.election_id)
      .executeTakeFirst()
    if (!election || election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'This election is closed and ballots can no longer be opened.',
        },
        409,
      )
    if (ballot.status !== 'draft') return c.json({ error: 'invalid_ballot_state' }, 409)
    if (ballot.close_at && Date.parse(ballot.close_at) <= Date.now())
      return c.json(
        { error: 'invalid_schedule', message: 'The scheduled close time must be in the future.' },
        409,
      )
    const question = await db
      .selectFrom('questions')
      .select('id')
      .where('ballot_id', '=', ballot.id)
      .executeTakeFirst()
    if (!question)
      return c.json(
        { error: 'questions_required', message: 'Add ballot questions before opening.' },
        409,
      )
    const now = new Date().toISOString()
    await db
      .updateTable('ballots')
      .set({ status: 'open', opened_at: now })
      .where('id', '=', ballot.id)
      .execute()
    await db
      .updateTable('elections')
      .set({ status: 'active', updated_at: now })
      .where('id', '=', ballot.election_id)
      .execute()
    return c.json({ status: 'open', opened_at: now })
  })

  routes.post('/:id/close', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .selectAll()
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    if (ballot.status !== 'open') return c.json({ error: 'invalid_ballot_state' }, 409)
    const now = new Date().toISOString()
    await db
      .updateTable('ballots')
      .set({ status: 'closed', closed_at: now })
      .where('id', '=', ballot.id)
      .execute()
    return c.json({ status: 'closed', closed_at: now })
  })

  routes.post('/:id/close-countdown', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .select(['id', 'status'])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    if (ballot.status !== 'open') return c.json({ error: 'invalid_ballot_state' }, 409)
    const closeAt = new Date(Date.now() + 5 * 60_000).toISOString()
    await db
      .updateTable('ballots')
      .set({ close_at: closeAt })
      .where('id', '=', ballot.id)
      .where('status', '=', 'open')
      .execute()
    return c.json({ status: 'open', close_at: closeAt })
  })

  routes.post('/:id/cancel-close-countdown', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .select(['id', 'status', 'close_at'])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    if (ballot.status !== 'open') return c.json({ error: 'invalid_ballot_state' }, 409)
    const now = new Date()
    const stamp = now.toISOString()
    if (ballot.close_at && Date.parse(ballot.close_at) <= now.getTime()) {
      await db
        .updateTable('ballots')
        .set({ status: 'closed', closed_at: stamp })
        .where('id', '=', ballot.id)
        .where('status', '=', 'open')
        .where('close_at', '<=', stamp)
        .execute()
      return c.json({ error: 'close_countdown_elapsed' }, 409)
    }
    await db
      .updateTable('ballots')
      .set({ close_at: null })
      .where('id', '=', ballot.id)
      .where('status', '=', 'open')
      .execute()
    return c.json({ status: 'open', close_at: null })
  })

  routes.put('/:id/schedule', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .selectAll()
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    if (ballot.status !== 'draft') return c.json({ error: 'ballot_frozen' }, 409)
    const body = await c.req
      .json<{ closeAt?: string | null; timezone?: string | null }>()
      .catch(() => ({}) as { closeAt?: string | null; timezone?: string | null })
    if (body.closeAt && (!Number.isFinite(Date.parse(body.closeAt)) || !body.timezone))
      return c.json(
        { error: 'invalid_schedule', message: 'Provide a valid closeAt and IANA timezone.' },
        400,
      )
    if (body.timezone) {
      try {
        new Intl.DateTimeFormat('en', { timeZone: body.timezone })
      } catch {
        return c.json({ error: 'invalid_timezone' }, 400)
      }
    }
    await db
      .updateTable('ballots')
      .set({ close_at: body.closeAt ?? null, timezone: body.timezone ?? null })
      .where('id', '=', ballot.id)
      .execute()
    return c.json({ saved: true })
  })

  return routes
}
