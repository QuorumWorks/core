import { Hono } from 'hono'
import { sql } from 'kysely'
import { digest } from '../auth.js'
import type { AppBindings } from '../app.js'
import { CODE_PREFIXES, compactCode, groupCode } from '../code-formats.js'

type CheckInAttendanceEntry = {
  propertyId: string
  address: string
  ownerName: string | null
  helperName: string | null
  checkedInAt: string
  proxySubmittedAt: string | null
  proxyAddress: string | null
  proxyScope: 'voting' | 'quorum_only' | null
  isPresident: number
  source: 'check-in' | 'proxy' | 'both'
}

function makeCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(7))
  const payload = Array.from(bytes, (byte) => chars[byte % chars.length]).join('')
  return groupCode(`${CODE_PREFIXES.election}${payload}`)
}

function makeCheckInCode(): string {
  const bytes = new Uint8Array(7)
  let digits = ''
  while (digits.length < 7) {
    crypto.getRandomValues(bytes)
    for (const byte of bytes) {
      if (byte >= 250) continue
      digits += String(byte % 10)
      if (digits.length === 7) break
    }
  }
  return groupCode(`${CODE_PREFIXES.checkIn}${digits}`)
}

export function makeElectionRoutes(
  binding?: D1Database,
  onElectionClosed?: (
    event: { electionId: string; closedAt: string },
    tenant?: unknown,
  ) => Promise<void>,
  beforeElectionOpen?: (event: { electionId: string }, tenant?: unknown) => Promise<void>,
) {
  const routes = new Hono<AppBindings>()

  routes.get('/', async (c) => {
    const elections = await c
      .get('db')
      .selectFrom('elections')
      .select([
        'id',
        'name',
        'description',
        'entry_code',
        'status',
        'president_property_id',
        'quorum_percentage',
        'check_in_enabled',
        'proxies_enabled',
        'quorum_only_proxies_enabled',
        'ineligible_count_toward_quorum_enabled',
        'self_service_proxies_enabled',
        'created_at',
        'updated_at',
      ])
      .orderBy('created_at', 'desc')
      .execute()
    return c.json({ elections })
  })

  routes.post('/', async (c) => {
    const body = await c.req
      .json<{
        name?: string
        description?: string
        meetingLink?: string | null
        meetingAt?: string | null
        meetingLocation?: string | null
        hosted?: boolean
        proxiesEnabled?: boolean
        quorumOnlyProxiesEnabled?: boolean
        ineligibleCountTowardQuorumEnabled?: boolean
        selfServiceProxiesEnabled?: boolean
        checkInEnabled?: boolean
      }>()
      .catch(
        () =>
          ({}) as {
            name?: string
            description?: string
            meetingLink?: string | null
            meetingAt?: string | null
            meetingLocation?: string | null
            hosted?: boolean
            proxiesEnabled?: boolean
            quorumOnlyProxiesEnabled?: boolean
            ineligibleCountTowardQuorumEnabled?: boolean
            selfServiceProxiesEnabled?: boolean
            checkInEnabled?: boolean
          },
      )
    if (body.name !== undefined && typeof body.name !== 'string')
      return c.json(
        { error: 'invalid_name', message: 'Name is required and must be under 160 characters.' },
        400,
      )
    if (
      body.description !== undefined &&
      body.description !== null &&
      typeof body.description !== 'string'
    )
      return c.json(
        { error: 'invalid_description', message: 'Enter a valid election description.' },
        400,
      )
    const name = body.name?.trim()
    const description = body.description?.trim() || null
    if (!name || name.length > 160)
      return c.json(
        { error: 'invalid_name', message: 'Name is required and must be under 160 characters.' },
        400,
      )
    if (description && description.length > 2000)
      return c.json(
        { error: 'invalid_description', message: 'Description must be 2,000 characters or fewer.' },
        400,
      )
    if (
      [
        body.hosted,
        body.proxiesEnabled,
        body.quorumOnlyProxiesEnabled,
        body.ineligibleCountTowardQuorumEnabled,
        body.selfServiceProxiesEnabled,
        body.checkInEnabled,
      ].some((value) => value !== undefined && typeof value !== 'boolean')
    ) {
      return c.json(
        {
          error: 'invalid_election_settings',
          message: 'Choose valid proxy and check-in settings.',
        },
        400,
      )
    }
    const hosted = body.hosted !== false
    if (body.meetingLocation != null && typeof body.meetingLocation !== 'string')
      return c.json(
        { error: 'invalid_meeting_location', message: 'Enter a valid meeting location.' },
        400,
      )
    const meetingLocation = body.meetingLocation?.trim() || null
    if (meetingLocation && meetingLocation.length > 500)
      return c.json(
        {
          error: 'invalid_meeting_location',
          message: 'Meeting locations must be 500 characters or fewer.',
        },
        400,
      )
    if (body.meetingLink != null && typeof body.meetingLink !== 'string')
      return c.json(
        { error: 'invalid_meeting_link', message: 'Enter a valid HTTP or HTTPS meeting link.' },
        400,
      )
    const meetingLinkInput = body.meetingLink?.trim() ?? ''
    if (meetingLinkInput.length > 2048)
      return c.json(
        {
          error: 'invalid_meeting_link',
          message: 'Meeting links must be 2,048 characters or fewer.',
        },
        400,
      )
    let meetingLink: string | null = null
    if (meetingLinkInput) {
      try {
        const parsed = new URL(meetingLinkInput)
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password)
          throw new Error('invalid_url')
        meetingLink = parsed.toString()
      } catch {
        return c.json(
          { error: 'invalid_meeting_link', message: 'Enter a valid HTTP or HTTPS meeting link.' },
          400,
        )
      }
    }
    if (body.meetingAt != null && typeof body.meetingAt !== 'string')
      return c.json(
        { error: 'invalid_meeting_time', message: 'Choose a valid meeting date and time.' },
        400,
      )
    let meetingAt: string | null = null
    if (typeof body.meetingAt === 'string' && body.meetingAt.trim()) {
      const date = new Date(body.meetingAt)
      if (!Number.isFinite(date.getTime()))
        return c.json(
          { error: 'invalid_meeting_time', message: 'Choose a valid meeting date and time.' },
          400,
        )
      meetingAt = date.toISOString()
    }
    const now = new Date().toISOString()
    const election = {
      id: crypto.randomUUID(),
      name,
      description,
      entry_code: makeCode(),
      status: 'draft' as const,
      president_property_id: null,
      quorum_percentage: 100,
      check_in_enabled: hosted
        ? body.checkInEnabled === undefined
          ? 1
          : Number(body.checkInEnabled)
        : 0,
      proxies_enabled: hosted
        ? body.proxiesEnabled === undefined
          ? 1
          : Number(body.proxiesEnabled)
        : 0,
      quorum_only_proxies_enabled: hosted
        ? body.quorumOnlyProxiesEnabled === undefined
          ? 1
          : Number(body.quorumOnlyProxiesEnabled)
        : 0,
      ineligible_count_toward_quorum_enabled:
        body.ineligibleCountTowardQuorumEnabled === undefined
          ? 1
          : Number(body.ineligibleCountTowardQuorumEnabled),
      self_service_proxies_enabled: hosted
        ? body.selfServiceProxiesEnabled === undefined
          ? 1
          : Number(body.selfServiceProxiesEnabled)
        : 0,
      meeting_link: hosted ? meetingLink : null,
      meeting_at: hosted ? meetingAt : null,
      meeting_location: hosted ? meetingLocation : null,
      created_at: now,
      updated_at: now,
    }
    await c.get('db').insertInto('elections').values(election).execute()
    return c.json({ election }, 201)
  })

  routes.get('/:id', async (c) => {
    const db = c.get('db')
    const election = await db
      .selectFrom('elections')
      .select([
        'id',
        'name',
        'description',
        'entry_code',
        'status',
        'president_property_id',
        'quorum_percentage',
        'check_in_enabled',
        'proxies_enabled',
        'quorum_only_proxies_enabled',
        'ineligible_count_toward_quorum_enabled',
        'self_service_proxies_enabled',
        'created_at',
        'updated_at',
      ])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    const ballots = await db
      .selectFrom('ballots')
      .selectAll()
      .where('election_id', '=', election.id)
      .orderBy('created_at')
      .execute()
    return c.json({ election, ballots })
  })

  routes.post('/:id/open', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed') return c.json({ error: 'election_closed' }, 409)
    if (election.status === 'active') return c.json({ status: 'active', unchanged: true })
    await beforeElectionOpen?.({ electionId }, c.get('tenantContext'))
    const now = new Date().toISOString()
    await db
      .updateTable('elections')
      .set({ status: 'active', updated_at: now })
      .where('id', '=', electionId)
      .where('status', '=', 'draft')
      .execute()
    return c.json({ status: 'active' })
  })

  routes.post('/:id/close', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)

    const now = new Date().toISOString()
    const update = await db
      .updateTable('elections')
      .set({ status: 'closed', updated_at: now })
      .where('id', '=', electionId)
      .where((eb) =>
        eb.not(
          eb.exists(
            eb
              .selectFrom('ballots')
              .select('id')
              .where('election_id', '=', electionId)
              .where('status', '!=', 'closed'),
          ),
        ),
      )
      .executeTakeFirst()
    if (Number(update.numUpdatedRows) === 0) {
      const unfinishedBallots = await db
        .selectFrom('ballots')
        .select('id')
        .where('election_id', '=', electionId)
        .where('status', '!=', 'closed')
        .execute()
      if (unfinishedBallots.length) {
        return c.json(
          {
            error: 'ballots_not_closed',
            message: 'Close every ballot before closing the election.',
          },
          409,
        )
      }
      return c.json({ error: 'election_not_found' }, 404)
    }
    await onElectionClosed?.({ electionId, closedAt: now }, c.get('tenantContext'))
    return c.json({ status: 'closed' })
  })

  routes.put('/:id/quorum', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ percentage?: number }>()
      .catch(() => ({}) as { percentage?: number })
    if (!Number.isInteger(body.percentage) || body.percentage! < 1 || body.percentage! > 100) {
      return c.json(
        {
          error: 'invalid_quorum_percentage',
          message: 'Quorum must be a whole number from 1 to 100.',
        },
        400,
      )
    }
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Quorum settings cannot be changed after the election closes.',
        },
        409,
      )
    await db
      .updateTable('elections')
      .set({ quorum_percentage: body.percentage! })
      .where('id', '=', electionId)
      .execute()
    return c.json({ saved: true, percentage: body.percentage })
  })

  routes.post('/:id/check-in-code', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status', 'check_in_enabled'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Check-in access cannot be changed after the election closes.',
        },
        409,
      )
    if (election.check_in_enabled !== 1)
      return c.json(
        { error: 'check_in_disabled', message: 'Check-in is disabled for this election.' },
        409,
      )
    const code = makeCheckInCode()
    await db
      .updateTable('elections')
      .set({ check_in_code_hash: await digest(compactCode(code)) })
      .where('id', '=', electionId)
      .execute()
    return c.json({ code })
  })

  routes.put('/:id/check-in-enabled', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ enabled?: boolean }>()
      .catch(() => ({}) as { enabled?: boolean })
    if (typeof body.enabled !== 'boolean')
      return c.json(
        { error: 'invalid_check_in_setting', message: 'Choose whether check-in is enabled.' },
        400,
      )
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Settings cannot be changed after the election closes.',
        },
        409,
      )
    await db
      .updateTable('elections')
      .set({
        check_in_enabled: body.enabled ? 1 : 0,
        ...(body.enabled ? {} : { check_in_code_hash: null }),
        updated_at: new Date().toISOString(),
      })
      .where('id', '=', electionId)
      .execute()
    return c.json({ saved: true, enabled: body.enabled })
  })

  routes.put('/:id/proxies-enabled', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ enabled?: boolean }>()
      .catch(() => ({}) as { enabled?: boolean })
    if (typeof body.enabled !== 'boolean') return c.json({ error: 'invalid_proxy_setting' }, 400)
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Settings cannot be changed after the election closes.',
        },
        409,
      )
    await db
      .updateTable('elections')
      .set({ proxies_enabled: body.enabled ? 1 : 0, updated_at: new Date().toISOString() })
      .where('id', '=', electionId)
      .execute()
    return c.json({ saved: true, enabled: body.enabled })
  })

  routes.put('/:id/self-service-proxies-enabled', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ enabled?: boolean }>()
      .catch(() => ({}) as { enabled?: boolean })
    if (typeof body.enabled !== 'boolean') return c.json({ error: 'invalid_proxy_setting' }, 400)
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Settings cannot be changed after the election closes.',
        },
        409,
      )
    await db
      .updateTable('elections')
      .set({
        self_service_proxies_enabled: body.enabled ? 1 : 0,
        updated_at: new Date().toISOString(),
      })
      .where('id', '=', electionId)
      .execute()
    return c.json({ saved: true, enabled: body.enabled })
  })

  routes.put('/:id/quorum-only-proxies-enabled', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ enabled?: boolean }>()
      .catch(() => ({}) as { enabled?: boolean })
    if (typeof body.enabled !== 'boolean') return c.json({ error: 'invalid_proxy_setting' }, 400)
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Settings cannot be changed after the election closes.',
        },
        409,
      )
    await db
      .updateTable('elections')
      .set({
        quorum_only_proxies_enabled: body.enabled ? 1 : 0,
        updated_at: new Date().toISOString(),
      })
      .where('id', '=', electionId)
      .execute()
    return c.json({ saved: true, enabled: body.enabled })
  })

  routes.put('/:id/ineligible-count-toward-quorum-enabled', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ enabled?: boolean }>()
      .catch(() => ({}) as { enabled?: boolean })
    if (typeof body.enabled !== 'boolean') return c.json({ error: 'invalid_quorum_setting' }, 400)
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Settings cannot be changed after the election closes.',
        },
        409,
      )
    await db
      .updateTable('elections')
      .set({
        ineligible_count_toward_quorum_enabled: body.enabled ? 1 : 0,
        updated_at: new Date().toISOString(),
      })
      .where('id', '=', electionId)
      .execute()
    return c.json({ saved: true, enabled: body.enabled })
  })

  routes.put('/:id/meeting-link', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ meetingLink?: string | null }>()
      .catch(() => ({}) as { meetingLink?: string | null })
    if (body.meetingLink !== null && typeof body.meetingLink !== 'string') {
      return c.json(
        { error: 'invalid_meeting_link', message: 'Enter a valid HTTP or HTTPS meeting link.' },
        400,
      )
    }
    const input = body.meetingLink?.trim() ?? ''
    if (input.length > 2048)
      return c.json(
        {
          error: 'invalid_meeting_link',
          message: 'Meeting links must be 2,048 characters or fewer.',
        },
        400,
      )
    let meetingLink: string | null = null
    if (input) {
      try {
        const parsed = new URL(input)
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password)
          throw new Error('invalid_url')
        meetingLink = parsed.toString()
      } catch {
        return c.json(
          { error: 'invalid_meeting_link', message: 'Enter a valid HTTP or HTTPS meeting link.' },
          400,
        )
      }
    }
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Settings cannot be changed after the election closes.',
        },
        409,
      )
    await db
      .updateTable('elections')
      .set({ meeting_link: meetingLink, updated_at: new Date().toISOString() })
      .where('id', '=', electionId)
      .execute()
    return c.json({ saved: true, meetingLink })
  })

  routes.put('/:id/meeting-time', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ meetingAt?: string | null }>()
      .catch(() => ({}) as { meetingAt?: string | null })
    if (body.meetingAt !== null && typeof body.meetingAt !== 'string') {
      return c.json(
        { error: 'invalid_meeting_time', message: 'Choose a valid meeting date and time.' },
        400,
      )
    }
    let meetingAt: string | null = null
    if (typeof body.meetingAt === 'string' && body.meetingAt.trim()) {
      const date = new Date(body.meetingAt)
      if (!Number.isFinite(date.getTime()))
        return c.json(
          { error: 'invalid_meeting_time', message: 'Choose a valid meeting date and time.' },
          400,
        )
      meetingAt = date.toISOString()
    }
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Settings cannot be changed after the election closes.',
        },
        409,
      )
    await db
      .updateTable('elections')
      .set({ meeting_at: meetingAt, updated_at: new Date().toISOString() })
      .where('id', '=', electionId)
      .execute()
    return c.json({ saved: true, meetingAt })
  })

  routes.put('/:id/meeting-location', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ meetingLocation?: string | null }>()
      .catch(() => ({}) as { meetingLocation?: string | null })
    if (body.meetingLocation !== null && typeof body.meetingLocation !== 'string') {
      return c.json(
        { error: 'invalid_meeting_location', message: 'Enter a valid meeting location.' },
        400,
      )
    }
    const meetingLocation = body.meetingLocation?.trim() || null
    if (meetingLocation && meetingLocation.length > 500) {
      return c.json(
        {
          error: 'invalid_meeting_location',
          message: 'Meeting locations must be 500 characters or fewer.',
        },
        400,
      )
    }
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Settings cannot be changed after the election closes.',
        },
        409,
      )
    await db
      .updateTable('elections')
      .set({ meeting_location: meetingLocation, updated_at: new Date().toISOString() })
      .where('id', '=', electionId)
      .execute()
    return c.json({ saved: true, meetingLocation })
  })

  routes.get('/:id/quorum', async (c) => {
    c.header('Cache-Control', 'private, no-store, max-age=0')
    const db = c.get('db')
    const electionId = c.req.param('id')
    const election = await db
      .selectFrom('elections')
      .select([
        'id',
        'quorum_percentage',
        'proxies_enabled',
        'quorum_only_proxies_enabled',
        'ineligible_count_toward_quorum_enabled',
      ])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    const homeowners = await db
      .selectFrom('properties')
      .select(['id', 'in_good_standing'])
      .where('properties.election_id', '=', electionId)
      .execute()
    const eligibleProperties = homeowners.filter(
      (property) =>
        election.ineligible_count_toward_quorum_enabled === 1 || property.in_good_standing === 1,
    )
    const eligibleIds = new Set(eligibleProperties.map((property) => property.id))
    const votedProperties = await db
      .selectFrom('votes')
      .innerJoin('ballots', 'ballots.id', 'votes.ballot_id')
      .select('votes.property_id')
      .distinct()
      .where('ballots.election_id', '=', electionId)
      .execute()
    const proxyRepresentedProperties = await db
      .selectFrom('proxy_assignments')
      .innerJoin(
        'properties as principal',
        'principal.id',
        'proxy_assignments.principal_property_id',
      )
      .select('proxy_assignments.principal_property_id')
      .where('proxy_assignments.election_id', '=', electionId)
      .where(sql<boolean>`(
        (${Number(election.proxies_enabled === 1)} = 1
          AND proxy_scope = 'voting')
        OR (${Number(election.quorum_only_proxies_enabled === 1)} = 1
          AND proxy_scope = 'quorum_only')
      )`)
      .where(
        sql<boolean>`${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR principal.in_good_standing = 1`,
      )
      .execute()
    const checkedInProperties = await db
      .selectFrom('election_checkins')
      .innerJoin(
        'properties as checked_in_property',
        'checked_in_property.id',
        'election_checkins.property_id',
      )
      .select('election_checkins.property_id')
      .where('election_checkins.election_id', '=', electionId)
      .where(
        sql<boolean>`${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR checked_in_property.in_good_standing = 1`,
      )
      .execute()
    const represented = new Set<string>()
    for (const property of votedProperties)
      if (eligibleIds.has(property.property_id)) represented.add(property.property_id)
    for (const property of proxyRepresentedProperties)
      if (eligibleIds.has(property.principal_property_id))
        represented.add(property.principal_property_id)
    for (const property of checkedInProperties)
      if (eligibleIds.has(property.property_id)) represented.add(property.property_id)
    const eligibleCount = eligibleIds.size
    const requiredCount = Math.ceil((eligibleCount * election.quorum_percentage) / 100)
    return c.json({
      quorum: {
        percentage: election.quorum_percentage,
        homeownerCount: homeowners.length,
        eligibleCount,
        representedCount: represented.size,
        representedPercentage: eligibleCount
          ? Math.floor((represented.size / eligibleCount) * 100)
          : 0,
        requiredCount,
        reached: eligibleCount > 0 && represented.size >= requiredCount,
      },
    })
  })

  routes.get('/:id/check-in-summary', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const election = await db
      .selectFrom('elections')
      .select([
        'id',
        'quorum_percentage',
        'check_in_enabled',
        'proxies_enabled',
        'quorum_only_proxies_enabled',
        'ineligible_count_toward_quorum_enabled',
      ])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    const [homeowners, checkedIns, votedProperties, proxyAssignments] = await Promise.all([
      db
        .selectFrom('properties')
        .select('id')
        .where('election_id', '=', electionId)
        .where(
          sql<boolean>`${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR in_good_standing = 1`,
        )
        .execute(),
      db
        .selectFrom('election_checkins')
        .innerJoin('properties', 'properties.id', 'election_checkins.property_id')
        .select([
          'properties.id as propertyId',
          'properties.address',
          'properties.owner_name as ownerName',
          'election_checkins.helper_name as helperName',
          'election_checkins.checked_in_at as checkedInAt',
        ])
        .where('election_checkins.election_id', '=', electionId)
        .where(
          sql<boolean>`${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR in_good_standing = 1`,
        )
        .execute(),
      db
        .selectFrom('votes')
        .innerJoin('ballots', 'ballots.id', 'votes.ballot_id')
        .select('votes.property_id')
        .distinct()
        .where('ballots.election_id', '=', electionId)
        .execute(),
      db
        .selectFrom('proxy_assignments')
        .innerJoin(
          'properties as principal',
          'principal.id',
          'proxy_assignments.principal_property_id',
        )
        .leftJoin('properties as proxy', 'proxy.id', 'proxy_assignments.proxy_property_id')
        .select([
          'principal.id as propertyId',
          'principal.address',
          'principal.owner_name as ownerName',
          'proxy_assignments.proxy_scope as proxyScope',
          'proxy_assignments.is_president as isPresident',
          'proxy.address as proxyAddress',
          'proxy_assignments.created_at as proxySubmittedAt',
        ])
        .where('proxy_assignments.election_id', '=', electionId)
        .where(
          sql<boolean>`${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR principal.in_good_standing = 1`,
        )
        .where(sql<boolean>`(
            (${Number(election.proxies_enabled === 1)} = 1
              AND proxy_scope = 'voting')
            OR (${Number(election.quorum_only_proxies_enabled === 1)} = 1
              AND proxy_scope = 'quorum_only')
          )`)
        .execute(),
    ])
    const homeownersCount = homeowners.length
    const eligibleIds = new Set(homeowners.map((property) => property.id))
    const represented = new Set<string>()
    for (const property of checkedIns)
      if (eligibleIds.has(property.propertyId)) represented.add(property.propertyId)
    for (const property of votedProperties)
      if (eligibleIds.has(property.property_id)) represented.add(property.property_id)
    for (const assignment of proxyAssignments)
      if (eligibleIds.has(assignment.propertyId)) represented.add(assignment.propertyId)
    const requiredCount = Math.ceil((homeownersCount * election.quorum_percentage) / 100)
    const attendance = new Map<string, CheckInAttendanceEntry>(
      checkedIns.map((entry) => [
        entry.propertyId,
        {
          ...entry,
          source: 'check-in',
          proxySubmittedAt: null,
          proxyAddress: null,
          proxyScope: null,
          isPresident: 0,
        },
      ]),
    )
    for (const assignment of proxyAssignments) {
      const existing = attendance.get(assignment.propertyId)
      if (existing) {
        existing.source = 'both'
        existing.proxySubmittedAt = assignment.proxySubmittedAt
        existing.proxyAddress = assignment.proxyAddress
        existing.proxyScope = assignment.proxyScope
        existing.isPresident = assignment.isPresident
      } else {
        attendance.set(assignment.propertyId, {
          propertyId: assignment.propertyId,
          address: assignment.address,
          ownerName: assignment.ownerName,
          helperName: null,
          checkedInAt: assignment.proxySubmittedAt,
          proxySubmittedAt: assignment.proxySubmittedAt,
          source: 'proxy',
          proxyAddress: assignment.proxyAddress,
          proxyScope: assignment.proxyScope,
          isPresident: assignment.isPresident,
        })
      }
    }
    return c.json({
      summary: {
        checkedInCount: attendance.size,
        homeownersCount,
        proxySubmittedCount: proxyAssignments.length,
        quorumRemainingCount: Math.max(0, requiredCount - represented.size),
        quorumReached: homeownersCount > 0 && represented.size >= requiredCount,
        entries: [...attendance.values()],
      },
    })
  })

  routes.post('/:id/check-in/search', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req.json<{ query?: string }>().catch(() => ({}) as { query?: string })
    const query = body.query?.trim().replace(/\s+/g, ' ') ?? ''
    if (query.length === 1 || query.length > 255)
      return c.json(
        {
          error: 'invalid_search',
          message: 'Enter at least two characters of the property address.',
        },
        400,
      )
    const election = await db
      .selectFrom('elections')
      .select(['id', 'check_in_enabled', 'ineligible_count_toward_quorum_enabled'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.check_in_enabled !== 1)
      return c.json(
        { error: 'check_in_disabled', message: 'Check-in is disabled for this election.' },
        409,
      )
    const properties = await db
      .selectFrom('properties')
      .select(['id', 'election_id', 'address', 'owner_name', 'emails', 'phone_numbers'])
      .where('election_id', '=', electionId)
      .where(
        sql<boolean>`${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR in_good_standing = 1`,
      )
      .where(
        sql<boolean>`${Number(query.length === 0)} OR LOWER(address) LIKE ${`%${query.toLowerCase()}%`}`,
      )
      .orderBy('address')
      .limit(25)
      .execute()
    const checkedIns = properties.length
      ? await db
          .selectFrom('election_checkins')
          .select('property_id')
          .where('election_id', '=', electionId)
          .where(
            'property_id',
            'in',
            properties.map((property) => property.id),
          )
          .execute()
      : []
    const checkedInIds = new Set(checkedIns.map((item) => item.property_id))
    return c.json({
      properties: properties.map((property) => ({
        ...property,
        checkedIn: checkedInIds.has(property.id),
      })),
    })
  })

  routes.post('/:id/check-in', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ propertyId?: string }>()
      .catch(() => ({}) as { propertyId?: string })
    if (!body.propertyId)
      return c.json(
        { error: 'invalid_check_in', message: 'Confirm a homeowner address to check it in.' },
        400,
      )
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status', 'check_in_enabled', 'ineligible_count_toward_quorum_enabled'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.check_in_enabled !== 1)
      return c.json(
        { error: 'check_in_disabled', message: 'Check-in is disabled for this election.' },
        409,
      )
    if (election.status === 'closed')
      return c.json({ error: 'election_closed', message: 'This election is closed.' }, 409)
    const property = await db
      .selectFrom('properties')
      .select(['id', 'in_good_standing'])
      .where('id', '=', body.propertyId)
      .where('election_id', '=', electionId)
      .executeTakeFirst()
    if (
      !property ||
      (property.in_good_standing !== 1 && election.ineligible_count_toward_quorum_enabled !== 1)
    )
      return c.json(
        { error: 'property_not_eligible', message: 'This address is not eligible for check-in.' },
        403,
      )
    const alreadyCheckedIn = await db
      .selectFrom('election_checkins')
      .select('id')
      .where('election_id', '=', electionId)
      .where('property_id', '=', property.id)
      .executeTakeFirst()
    if (alreadyCheckedIn)
      return c.json(
        { error: 'already_checked_in', message: 'This address has already been checked in.' },
        409,
      )
    try {
      await db
        .insertInto('election_checkins')
        .values({
          id: crypto.randomUUID(),
          election_id: electionId,
          property_id: property.id,
          helper_name: c.get('admin')?.email ?? 'Admin',
          checked_in_at: new Date().toISOString(),
        })
        .execute()
    } catch {
      return c.json(
        { error: 'already_checked_in', message: 'This address has already been checked in.' },
        409,
      )
    }
    return c.json({ checkedIn: true })
  })

  routes.get('/:id/proxy-audit', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const election = await db
      .selectFrom('elections')
      .select('id')
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    const events = await db
      .selectFrom('proxy_audit_log')
      .selectAll()
      .where('election_id', '=', electionId)
      .orderBy('created_at', 'desc')
      .limit(500)
      .execute()
    return c.json({ events })
  })

  routes.get('/:id/proxies', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    const assignments = await db
      .selectFrom('proxy_assignments')
      .innerJoin(
        'properties as principal',
        'principal.id',
        'proxy_assignments.principal_property_id',
      )
      .leftJoin('properties as proxy', 'proxy.id', 'proxy_assignments.proxy_property_id')
      .select([
        'proxy_assignments.id',
        'proxy_assignments.principal_property_id',
        'proxy_assignments.proxy_property_id',
        'proxy_assignments.is_president',
        'proxy_assignments.proxy_scope',
        'principal.address as principal_address',
        'proxy.address as proxy_address',
      ])
      .where('proxy_assignments.election_id', '=', electionId)
      .orderBy('principal.address')
      .execute()
    return c.json({ assignments })
  })

  routes.delete('/:electionId/proxies/:propertyId', async (c) => {
    const db = c.get('db')
    const { electionId, propertyId } = c.req.param()
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status', 'proxies_enabled', 'president_property_id'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status !== 'draft') {
      const openedBallot = await db
        .selectFrom('ballots')
        .select('id')
        .where('election_id', '=', electionId)
        .where('opened_at', 'is not', null)
        .executeTakeFirst()
      if (election.status !== 'active' || election.president_property_id || openedBallot) {
        return c.json({ error: 'proxy_assignment_locked' }, 409)
      }
    }
    const principal = await db
      .selectFrom('properties')
      .select(['id', 'address'])
      .where('id', '=', propertyId)
      .where('election_id', '=', electionId)
      .executeTakeFirst()
    if (!principal) return c.json({ error: 'proxy_assignment_not_found' }, 404)
    const assignment = await db
      .selectFrom('proxy_assignments')
      .leftJoin('properties as proxy', 'proxy.id', 'proxy_assignments.proxy_property_id')
      .select([
        'proxy_assignments.is_president',
        'proxy_assignments.proxy_scope',
        'proxy.address as proxy_address',
      ])
      .where('proxy_assignments.election_id', '=', electionId)
      .where('proxy_assignments.principal_property_id', '=', propertyId)
      .executeTakeFirst()
    if (!assignment) return c.json({ error: 'proxy_assignment_not_found' }, 404)
    const admin = c.get('admin')
    const event = {
      id: crypto.randomUUID(),
      election_id: electionId,
      principal_property_id: propertyId,
      principal_address: principal.address,
      action: 'revoked' as const,
      actor_type: 'admin' as const,
      actor_admin_id: admin?.id ?? null,
      actor_admin_email: admin?.email ?? null,
      previous_proxy:
        assignment.proxy_scope === 'quorum_only'
          ? 'Quorum only (no voting rights)'
          : assignment.is_president
            ? 'HOA president'
            : assignment.proxy_address,
      new_proxy: null,
      created_at: new Date().toISOString(),
    }
    if (binding) {
      const remove = db
        .deleteFrom('proxy_assignments')
        .where('election_id', '=', electionId)
        .where('principal_property_id', '=', propertyId)
        .compile()
      const insert = db.insertInto('proxy_audit_log').values(event).compile()
      await binding.batch([
        binding.prepare(remove.sql).bind(...remove.parameters),
        binding.prepare(insert.sql).bind(...insert.parameters),
      ])
    } else {
      await db.transaction().execute(async (trx) => {
        await trx
          .deleteFrom('proxy_assignments')
          .where('election_id', '=', electionId)
          .where('principal_property_id', '=', propertyId)
          .execute()
        await trx.insertInto('proxy_audit_log').values(event).execute()
      })
    }
    return c.json({ deleted: true })
  })

  routes.post('/:id/ballots', async (c) => {
    const body = await c.req.json<{ name?: string }>().catch(() => ({}) as { name?: string })
    const name = body.name?.trim()
    if (!name || name.length > 160)
      return c.json(
        { error: 'invalid_name', message: 'Name is required and must be under 160 characters.' },
        400,
      )
    const db = c.get('db')
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        { error: 'election_closed', message: 'Ballots cannot be added to a closed election.' },
        409,
      )
    const ballot = {
      id: crypto.randomUUID(),
      election_id: election.id,
      name,
      status: 'draft' as const,
      close_at: null,
      timezone: null,
      opened_at: null,
      closed_at: null,
      created_at: new Date().toISOString(),
    }
    await db.insertInto('ballots').values(ballot).execute()
    return c.json({ ballot }, 201)
  })

  routes.put('/:id/president', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('id')
    const body = await c.req
      .json<{ propertyId?: string | null; override?: boolean }>()
      .catch(() => ({}) as { propertyId?: string | null; override?: boolean })
    if (typeof body.propertyId !== 'string' || !body.propertyId.trim())
      return c.json(
        { error: 'property_required', message: 'Select a property address for the HOA president.' },
        400,
      )
    if (body.override !== undefined && typeof body.override !== 'boolean')
      return c.json({ error: 'invalid_override' }, 400)
    const election = await db
      .selectFrom('elections')
      .select(['id', 'president_property_id', 'status', 'proxies_enabled'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.proxies_enabled !== 1)
      return c.json(
        { error: 'proxies_disabled', message: 'Proxy assignments are disabled for this election.' },
        409,
      )
    if (election.status !== 'draft')
      return c.json(
        {
          error: 'election_locked',
          message: 'The president property can only be changed before the election opens.',
        },
        409,
      )
    if (
      election.president_property_id &&
      election.president_property_id !== body.propertyId &&
      body.override !== true
    ) {
      return c.json(
        {
          error: 'president_property_locked',
          message: 'Confirm an override before changing the president property.',
        },
        409,
      )
    }
    const property = await db
      .selectFrom('properties')
      .select('id')
      .where('id', '=', body.propertyId)
      .where('election_id', '=', electionId)
      .executeTakeFirst()
    if (!property) return c.json({ error: 'property_not_found' }, 404)
    await db
      .updateTable('elections')
      .set({ president_property_id: body.propertyId, updated_at: new Date().toISOString() })
      .where('id', '=', electionId)
      .execute()
    return c.json({ saved: true })
  })

  return routes
}
