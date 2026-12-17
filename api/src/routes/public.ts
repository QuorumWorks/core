import { Hono } from 'hono'
import { sql } from 'kysely'
import { digest } from '../auth.js'
import { getElectionQuorum } from '../election-quorum.js'
import type { AppBindings } from '../app.js'
import {
  groupCode,
  normalizeCheckInCode,
  normalizeElectionEntryCode,
  normalizeResultOfficialCode,
} from '../code-formats.js'
import {
  renderProxyAssignmentConfirmation,
  renderVoteSubmissionConfirmation,
  sendEmail,
  type EmailConfig,
  type EmailSender,
  type WorkerEmailBinding,
} from '../email/index.js'
import { buildInfo as defaultBuildInfo, type BuildInfo } from '../build-info.generated.js'
import { errorLogFields, logEvent } from '../logging.js'

type VoteSelection = { questionId: string; optionIds: string[] }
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

function contactValues(value: string | null): string[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value) as unknown
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}

function contactMatches(
  contact: string,
  emails: string | null,
  phoneNumbers: string | null,
): boolean {
  const normalized = contact.trim()
  if (normalized.includes('@')) {
    const email = normalized.toLowerCase()
    return contactValues(emails).some((value) => value.trim().toLowerCase() === email)
  }
  const phone = normalized.replace(/\D/g, '')
  return (
    phone.length >= 7 &&
    phone.length <= 15 &&
    contactValues(phoneNumbers).some((value) => value.replace(/\D/g, '') === phone)
  )
}

export function makePublicRoutes(
  binding?: D1Database,
  buildInfo: BuildInfo = defaultBuildInfo,
  emailConfig: EmailConfig = {},
  emailBinding?: WorkerEmailBinding,
  smtpSender?: EmailSender,
) {
  const routes = new Hono<AppBindings>()

  routes.post('/check-in/resolve', async (c) => {
    const body = await c.req.json<{ code?: string }>().catch(() => ({}) as { code?: string })
    const code = normalizeCheckInCode(body.code)
    if (!code)
      return c.json({ error: 'invalid_check_in_code', message: 'Enter a valid access code.' }, 400)
    const activeElections = await c
      .get('db')
      .selectFrom('elections')
      .select(['id', 'status', 'check_in_enabled', 'check_in_code_hash'])
      .where('check_in_enabled', '=', 1)
      .where('check_in_code_hash', 'is not', null)
      .where('status', '!=', 'closed')
      .execute()
    const codeHash = await digest(code)
    const matches = activeElections.filter((election) => election.check_in_code_hash === codeHash)
    if (matches.length !== 1)
      return c.json(
        {
          error: matches.length ? 'ambiguous_check_in_code' : 'check_in_code_not_found',
          message: 'That code could not be used. Check it and try again.',
        },
        matches.length ? 409 : 404,
      )
    return c.json({ electionId: matches[0]!.id })
  })

  routes.get('/elections/code/:code', async (c) => {
    const compactCode = normalizeElectionEntryCode(c.req.param('code'))
    if (!compactCode) return c.json({ error: 'invalid_entry_code' }, 400)
    const electionCode = groupCode(compactCode.slice(0, 8))
    const election = await c
      .get('db')
      .selectFrom('elections')
      .select([
        'id',
        'name',
        'description',
        'entry_code',
        'status',
        'ineligible_count_toward_quorum_enabled',
      ])
      .where('entry_code', '=', electionCode)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'draft' && c.get('admin')?.role !== 'admin') {
      return c.json(
        { error: 'election_not_open', message: 'This election is not open to homeowners yet.' },
        409,
      )
    }
    if (compactCode.length === 8) return c.json({ election })
    const property = await c
      .get('db')
      .selectFrom('properties')
      .select(['id', 'address', 'in_good_standing'])
      .where('election_id', '=', election.id)
      .where('access_code', '=', compactCode.slice(8))
      .executeTakeFirst()
    if (!property) return c.json({ error: 'homeowner_code_not_found' }, 404)
    return c.json({
      election,
      property: { id: property.id, address: property.address, access_code: compactCode.slice(8) },
    })
  })

  routes.get('/elections/:id/property-code/:code', async (c) => {
    const election = await c
      .get('db')
      .selectFrom('elections')
      .select(['status'])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'draft' && c.get('admin')?.role !== 'admin')
      return c.json({ error: 'election_not_found' }, 404)
    const code = c.req.param('code').toUpperCase()
    if (!/^[1-9A-Z]{4}$/.test(code)) return c.json({ error: 'invalid_homeowner_code' }, 400)
    const property = await c
      .get('db')
      .selectFrom('properties')
      .select(['id', 'address', 'in_good_standing'])
      .where('election_id', '=', c.req.param('id'))
      .where('access_code', '=', code)
      .executeTakeFirst()
    if (!property) return c.json({ error: 'homeowner_code_not_found' }, 404)
    return c.json({ property: { id: property.id, address: property.address } })
  })

  routes.get('/elections/:id', async (c) => {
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
        'meeting_link',
        'meeting_at',
        'meeting_location',
      ])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'draft' && c.get('admin')?.role !== 'admin')
      return c.json({ error: 'election_not_found' }, 404)
    const ballots = await db
      .selectFrom('ballots')
      .select(['id', 'name', 'status', 'opened_at', 'close_at', 'timezone'])
      .where('election_id', '=', election.id)
      .orderBy('created_at')
      .execute()
    const properties = await db
      .selectFrom('properties')
      .select(['id', 'address'])
      .where('election_id', '=', election.id)
      .where(
        sql<boolean>`(${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR in_good_standing = 1)`,
      )
      .orderBy('address')
      .execute()
    return c.json({ election, ballots, properties })
  })

  routes.get('/elections/:electionId/check-in/settings', async (c) => {
    c.header('Cache-Control', 'private, no-store, max-age=0')
    const election = await c
      .get('db')
      .selectFrom('elections')
      .select(['check_in_enabled'])
      .where('id', '=', c.req.param('electionId'))
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    return c.json({ election })
  })

  routes.post('/elections/:electionId/check-in/verify', async (c) => {
    c.header('Cache-Control', 'private, no-store, max-age=0')
    const db = c.get('db')
    const body = await c.req.json<{ code?: string }>().catch(() => ({}) as { code?: string })
    const code = normalizeCheckInCode(body.code)
    if (!code)
      return c.json({ error: 'invalid_check_in_code', message: 'Enter a valid access code.' }, 400)
    const election = await db
      .selectFrom('elections')
      .select([
        'id',
        'status',
        'check_in_enabled',
        'proxies_enabled',
        'quorum_only_proxies_enabled',
        'ineligible_count_toward_quorum_enabled',
        'check_in_code_hash',
      ])
      .where('id', '=', c.req.param('electionId'))
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.check_in_enabled !== 1)
      return c.json(
        { error: 'check_in_disabled', message: 'Check-in is disabled for this election.' },
        409,
      )
    if (election.status === 'closed')
      return c.json({ error: 'election_closed', message: 'This election is closed.' }, 409)
    if (!election.check_in_code_hash || (await digest(code)) !== election.check_in_code_hash) {
      return c.json(
        {
          error: 'invalid_check_in_code',
          message: 'That code could not be used. Check it and try again.',
        },
        403,
      )
    }
    return c.json({ valid: true })
  })

  routes.post('/elections/:electionId/check-in/status', async (c) => {
    c.header('Cache-Control', 'private, no-store, max-age=0')
    const db = c.get('db')
    const electionId = c.req.param('electionId')
    const body = await c.req.json<{ code?: string }>().catch(() => ({}) as { code?: string })
    const code = normalizeCheckInCode(body.code)
    if (!code)
      return c.json({ error: 'invalid_check_in_code', message: 'Enter a valid access code.' }, 400)
    const election = await db
      .selectFrom('elections')
      .select([
        'id',
        'status',
        'check_in_enabled',
        'proxies_enabled',
        'quorum_only_proxies_enabled',
        'ineligible_count_toward_quorum_enabled',
        'check_in_code_hash',
      ])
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
    if (!election.check_in_code_hash || (await digest(code)) !== election.check_in_code_hash) {
      return c.json(
        {
          error: 'invalid_check_in_code',
          message: 'That code could not be used. Check it and try again.',
        },
        403,
      )
    }
    const quorum = await getElectionQuorum(db, electionId)
    if (!quorum) return c.json({ error: 'election_not_found' }, 404)
    const [checkIns, proxyAssignments] = await Promise.all([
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
        .where('properties.election_id', '=', electionId)
        .where(
          sql<boolean>`(${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR in_good_standing = 1)`,
        )
        .orderBy('election_checkins.checked_in_at', 'desc')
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
        .where('principal.election_id', '=', electionId)
        .where(sql<boolean>`(proxy_property_id IS NULL OR proxy.election_id = ${electionId})`)
        .where(
          sql<boolean>`(${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR principal.in_good_standing = 1)`,
        )
        .where(sql<boolean>`(
          (${Number(election.proxies_enabled === 1)} = 1
            AND proxy_scope = 'voting')
          OR (${Number(election.quorum_only_proxies_enabled === 1)} = 1
            AND proxy_scope = 'quorum_only')
        )`)
        .execute(),
    ])
    const attendance = new Map<string, CheckInAttendanceEntry>(
      checkIns.map((entry) => [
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
      checkedInCount: attendance.size,
      homeownersCount: quorum.eligibleCount,
      proxySubmittedCount: proxyAssignments.length,
      entries: [...attendance.values()],
      quorum,
    })
  })

  routes.post('/elections/:electionId/check-in/search', async (c) => {
    c.header('Cache-Control', 'private, no-store, max-age=0')
    const db = c.get('db')
    const electionId = c.req.param('electionId')
    const body = await c.req
      .json<{ code?: string; query?: string }>()
      .catch(() => ({}) as { code?: string; query?: string })
    const code = normalizeCheckInCode(body.code)
    const query = body.query?.trim().replace(/\s+/g, ' ') ?? ''
    if (!code)
      return c.json({ error: 'invalid_check_in_code', message: 'Enter a valid access code.' }, 400)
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
      .select([
        'id',
        'status',
        'check_in_enabled',
        'check_in_code_hash',
        'ineligible_count_toward_quorum_enabled',
      ])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.check_in_enabled !== 1)
      return c.json(
        { error: 'check_in_disabled', message: 'Check-in is disabled for this election.' },
        409,
      )
    if (!election.check_in_code_hash || (await digest(code)) !== election.check_in_code_hash)
      return c.json(
        { error: 'invalid_check_in_code', message: 'The check-in code is invalid.' },
        403,
      )
    if (election.status === 'closed')
      return c.json({ error: 'election_closed', message: 'This election is closed.' }, 409)
    const matches = await db
      .selectFrom('properties')
      .select(['id', 'address', 'owner_name', 'emails', 'phone_numbers'])
      .where('election_id', '=', electionId)
      .where(
        sql<boolean>`(${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR in_good_standing = 1)`,
      )
      .where(
        sql<boolean>`(${Number(query.length === 0)} = 1 OR LOWER(address) LIKE ${`%${query.toLowerCase()}%`})`,
      )
      .orderBy('address')
      .limit(25)
      .execute()
    const checkedIns = matches.length
      ? await db
          .selectFrom('election_checkins')
          .select('property_id')
          .where('election_id', '=', electionId)
          .where(
            'property_id',
            'in',
            matches.map((property) => property.id),
          )
          .execute()
      : []
    const checkedInIds = new Set(checkedIns.map((item) => item.property_id))
    return c.json({
      properties: matches.map((property) => ({
        ...property,
        checkedIn: checkedInIds.has(property.id),
      })),
    })
  })

  routes.post('/elections/:electionId/check-in', async (c) => {
    c.header('Cache-Control', 'private, no-store, max-age=0')
    const db = c.get('db')
    const electionId = c.req.param('electionId')
    const body = await c.req
      .json<{ code?: string; propertyId?: string; helperName?: string }>()
      .catch(() => ({}) as { code?: string; propertyId?: string; helperName?: string })
    const code = normalizeCheckInCode(body.code)
    const helperName = body.helperName?.trim()
    if (!code || !body.propertyId || !helperName || helperName.length > 120)
      return c.json(
        {
          error: 'invalid_check_in',
          message: 'Enter your name and confirm a homeowner address to check it in.',
        },
        400,
      )
    const election = await db
      .selectFrom('elections')
      .select([
        'id',
        'status',
        'check_in_enabled',
        'ineligible_count_toward_quorum_enabled',
        'check_in_code_hash',
      ])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.check_in_enabled !== 1)
      return c.json(
        { error: 'check_in_disabled', message: 'Check-in is disabled for this election.' },
        409,
      )
    if (!election.check_in_code_hash || (await digest(code)) !== election.check_in_code_hash)
      return c.json(
        { error: 'invalid_check_in_code', message: 'The check-in code is invalid.' },
        403,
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
          helper_name: helperName,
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

  routes.post('/elections/:electionId/address-verification', async (c) => {
    const db = c.get('db')
    const { electionId } = c.req.param()
    const body = await c.req
      .json<{ propertyId?: string; contact?: string }>()
      .catch(() => ({}) as { propertyId?: string; contact?: string })
    if (
      !body.propertyId ||
      typeof body.contact !== 'string' ||
      !body.contact.trim() ||
      body.contact.trim().length > 320
    ) {
      return c.json(
        {
          error: 'invalid_verification',
          message: 'Enter the email address or phone number listed for this property.',
        },
        400,
      )
    }
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election || election.status !== 'active')
      return c.json(
        {
          error: 'election_not_open',
          message: 'This election is not open for voter verification.',
        },
        409,
      )
    const property = await db
      .selectFrom('properties')
      .select(['id', 'emails', 'phone_numbers', 'in_good_standing'])
      .where('id', '=', body.propertyId)
      .where('election_id', '=', electionId)
      .executeTakeFirst()
    if (!property || !contactMatches(body.contact, property.emails, property.phone_numbers)) {
      return c.json(
        {
          error: 'contact_mismatch',
          message:
            'That email or phone number does not match the contact information on file for this address.',
        },
        403,
      )
    }
    const token = [...crypto.getRandomValues(new Uint8Array(32))]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
    const createdAt = new Date()
    const expiresAt = new Date(createdAt.getTime() + 12 * 60 * 60 * 1000).toISOString()
    await db
      .insertInto('voter_verifications')
      .values({
        id: crypto.randomUUID(),
        election_id: electionId,
        property_id: property.id,
        token_hash: await digest(token),
        expires_at: expiresAt,
        created_at: createdAt.toISOString(),
      })
      .execute()
    return c.json({ token, expiresAt })
  })

  routes.get('/elections/:electionId/proxy-voters/:propertyId', async (c) => {
    const db = c.get('db')
    const { electionId, propertyId } = c.req.param()
    const election = await db
      .selectFrom('elections')
      .select([
        'id',
        'president_property_id',
        'proxies_enabled',
        'ineligible_count_toward_quorum_enabled',
      ])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.proxies_enabled !== 1) return c.json({ proxies: [] })
    const voterProperty = await db
      .selectFrom('properties')
      .select(['id'])
      .where('id', '=', propertyId)
      .where('election_id', '=', electionId)
      .executeTakeFirst()
    if (!voterProperty) return c.json({ error: 'property_not_found' }, 404)

    const directProxies = await db
      .selectFrom('proxy_assignments')
      .innerJoin('properties as principal', (join) =>
        join
          .onRef('principal.id', '=', 'proxy_assignments.principal_property_id')
          .onRef('principal.election_id', '=', 'proxy_assignments.election_id'),
      )
      .select(['principal.id', 'principal.address', 'principal.in_good_standing as eligibleToVote'])
      .where('proxy_assignments.election_id', '=', electionId)
      .where('principal.election_id', '=', electionId)
      .where('proxy_assignments.proxy_property_id', '=', propertyId)
      .where('proxy_assignments.proxy_scope', '=', 'voting')
      .where('proxy_assignments.is_president', '=', 0)
      .where(
        sql<boolean>`(${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR principal.in_good_standing = 1)`,
      )
      .orderBy('principal.address')
      .execute()
    const presidentProxies =
      election.president_property_id === propertyId
        ? await db
            .selectFrom('proxy_assignments')
            .innerJoin('properties as principal', (join) =>
              join
                .onRef('principal.id', '=', 'proxy_assignments.principal_property_id')
                .onRef('principal.election_id', '=', 'proxy_assignments.election_id'),
            )
            .select([
              'principal.id',
              'principal.address',
              'principal.in_good_standing as eligibleToVote',
            ])
            .where('proxy_assignments.election_id', '=', electionId)
            .where('principal.election_id', '=', electionId)
            .where('proxy_assignments.is_president', '=', 1)
            .where('proxy_assignments.proxy_scope', '=', 'voting')
            .where(
              sql<boolean>`(${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR principal.in_good_standing = 1)`,
            )
            .orderBy('principal.address')
            .execute()
        : []
    const represented = new Map(
      [...directProxies, ...presidentProxies].map((property) => [property.id, property]),
    )
    return c.json({ proxies: [...represented.values()] })
  })

  routes.get('/elections/:electionId/proxies/:propertyId', async (c) => {
    const db = c.get('db')
    const { electionId, propertyId } = c.req.param()
    const election = await db
      .selectFrom('elections')
      .select(['proxies_enabled', 'quorum_only_proxies_enabled'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    const principal = await db
      .selectFrom('properties')
      .select('id')
      .where('id', '=', propertyId)
      .where('election_id', '=', electionId)
      .executeTakeFirst()
    if (!principal) return c.json({ error: 'property_not_found' }, 404)
    const assignment = await db
      .selectFrom('proxy_assignments')
      .leftJoin('properties as proxy', (join) =>
        join
          .onRef('proxy.id', '=', 'proxy_assignments.proxy_property_id')
          .onRef('proxy.election_id', '=', 'proxy_assignments.election_id'),
      )
      .select([
        'proxy_assignments.id',
        'proxy_assignments.proxy_property_id',
        'proxy_assignments.is_president',
        'proxy_assignments.proxy_scope',
        'proxy.address as proxy_address',
      ])
      .where('proxy_assignments.election_id', '=', electionId)
      .where('proxy_assignments.principal_property_id', '=', propertyId)
      .executeTakeFirst()
    if (assignment?.proxy_scope === 'voting' && election.proxies_enabled !== 1)
      return c.json({ assignment: null })
    if (assignment?.proxy_scope === 'quorum_only' && election.quorum_only_proxies_enabled !== 1)
      return c.json({ assignment: null })
    return c.json({ assignment: assignment ?? null })
  })

  routes.delete('/elections/:electionId/proxies/:propertyId', async (c) => {
    const db = c.get('db')
    const { electionId, propertyId } = c.req.param()
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status', 'proxies_enabled'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status !== 'draft')
      return c.json(
        {
          error: 'proxy_assignment_locked',
          message: 'Proxy assignments can only be changed before the election opens.',
        },
        409,
      )
    const actor = c.get('admin')
    if (!actor)
      return c.json(
        {
          error: 'admin_proxy_assignment_required',
          message: 'Proxy assignments are managed by election administrators.',
        },
        403,
      )
    const principal = await db
      .selectFrom('properties')
      .select(['id', 'address'])
      .where('id', '=', propertyId)
      .where('election_id', '=', electionId)
      .executeTakeFirst()
    if (!principal) return c.json({ error: 'property_not_found' }, 404)
    const assignment = await db
      .selectFrom('proxy_assignments')
      .leftJoin('properties as proxy', (join) =>
        join
          .onRef('proxy.id', '=', 'proxy_assignments.proxy_property_id')
          .onRef('proxy.election_id', '=', 'proxy_assignments.election_id'),
      )
      .select([
        'proxy_assignments.is_president',
        'proxy_assignments.proxy_scope',
        'proxy.address as proxy_address',
      ])
      .where('proxy_assignments.election_id', '=', electionId)
      .where('proxy_assignments.principal_property_id', '=', propertyId)
      .executeTakeFirst()
    if (!assignment) return c.json({ revoked: false })
    const event = {
      id: crypto.randomUUID(),
      election_id: electionId,
      principal_property_id: propertyId,
      principal_address: principal.address,
      action: 'revoked' as const,
      actor_type: actor?.role ?? ('homeowner' as const),
      actor_admin_id: actor?.id ?? null,
      actor_admin_email: actor?.email ?? null,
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
    return c.json({ revoked: true })
  })

  routes.put('/elections/:electionId/proxies/:propertyId', async (c) => {
    const db = c.get('db')
    const { electionId, propertyId } = c.req.param()
    const actor = c.get('admin')
    const election = await db
      .selectFrom('elections')
      .select([
        'id',
        'name',
        'status',
        'president_property_id',
        'proxies_enabled',
        'quorum_only_proxies_enabled',
        'self_service_proxies_enabled',
      ])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (!actor && election.self_service_proxies_enabled !== 1)
      return c.json(
        {
          error: 'self_service_proxies_disabled',
          message: 'Online self-service proxy submissions are disabled for this election.',
        },
        409,
      )
    let ballotHasOpened = false
    if (election.status !== 'draft') {
      const openedBallot = await db
        .selectFrom('ballots')
        .select('id')
        .where('election_id', '=', electionId)
        .where('opened_at', 'is not', null)
        .executeTakeFirst()
      ballotHasOpened = Boolean(openedBallot)
    }
    if (actor && election.status !== 'draft' && election.status !== 'active')
      return c.json(
        {
          error: 'proxy_assignment_locked',
          message: 'Admin proxy assignments are available in draft and active elections.',
        },
        409,
      )
    if (!actor) {
      if (election.status !== 'active')
        return c.json(
          {
            error: 'proxy_assignment_locked',
            message:
              'Proxy assignments are available after the election opens and before the first ballot opens.',
          },
          409,
        )
      if (ballotHasOpened)
        return c.json(
          {
            error: 'proxy_assignment_locked',
            message: 'Proxy assignments are locked after the first ballot opens.',
          },
          409,
        )
    }
    const body = await c.req
      .json<{
        proxyPropertyId?: string | null
        president?: boolean
        proxyScope?: 'voting' | 'quorum_only'
        homeownerCode?: string
        verificationToken?: string
        electronicSignatureAccepted?: boolean
      }>()
      .catch(
        () =>
          ({}) as {
            proxyPropertyId?: string | null
            president?: boolean
            proxyScope?: 'voting' | 'quorum_only'
            homeownerCode?: string
            verificationToken?: string
            electronicSignatureAccepted?: boolean
          },
      )
    if (body.president !== undefined && typeof body.president !== 'boolean')
      return c.json({ error: 'invalid_proxy' }, 400)
    const proxyScope = body.proxyScope ?? 'voting'
    if (proxyScope !== 'voting' && proxyScope !== 'quorum_only')
      return c.json({ error: 'invalid_proxy_scope' }, 400)
    if (proxyScope === 'voting' && election.proxies_enabled !== 1)
      return c.json(
        { error: 'proxies_disabled', message: 'Voting proxies are disabled for this election.' },
        409,
      )
    if (proxyScope === 'quorum_only' && election.quorum_only_proxies_enabled !== 1)
      return c.json(
        {
          error: 'quorum_only_proxies_disabled',
          message: 'Quorum-only proxies are disabled for this election.',
        },
        409,
      )
    const isPresident = proxyScope === 'voting' && body.president === true
    if (proxyScope === 'voting' && !isPresident && !body.proxyPropertyId)
      return c.json({ error: 'proxy_required' }, 400)
    if (isPresident && !election.president_property_id)
      return c.json(
        {
          error: 'president_proxy_unavailable',
          message: 'No HOA president is assigned to this election.',
        },
        409,
      )
    if (isPresident && election.president_property_id === propertyId) {
      return c.json(
        {
          error: 'proxy_self_assignment',
          message: 'You cannot assign yourself as the proxy for your own property.',
        },
        409,
      )
    }
    if (proxyScope === 'voting' && body.proxyPropertyId === propertyId) {
      return c.json(
        {
          error: 'proxy_self_assignment',
          message: 'You cannot assign yourself as the proxy for your own property.',
        },
        409,
      )
    }
    if (
      proxyScope === 'voting' &&
      !isPresident &&
      body.proxyPropertyId === election.president_property_id
    ) {
      return c.json(
        {
          error: 'president_proxy_choice_required',
          message: 'Select the HOA president option to assign the president as proxy.',
        },
        409,
      )
    }
    let proxyAddress: string | null = null
    if (proxyScope === 'voting' && !isPresident && body.proxyPropertyId) {
      const proxy = await db
        .selectFrom('properties')
        .select(['id', 'address'])
        .where('id', '=', body.proxyPropertyId)
        .where('election_id', '=', electionId)
        .executeTakeFirst()
      if (!proxy) return c.json({ error: 'proxy_property_not_found' }, 404)
      proxyAddress = proxy.address
    }
    const principal = await db
      .selectFrom('properties')
      .select(['id', 'address', 'access_code', 'emails'])
      .where('id', '=', propertyId)
      .where('election_id', '=', electionId)
      .executeTakeFirst()
    if (!principal) return c.json({ error: 'property_not_found' }, 404)
    const homeownerCodeMatches = Boolean(
      body.homeownerCode &&
      principal.access_code &&
      body.homeownerCode.trim().toUpperCase() === principal.access_code.toUpperCase(),
    )
    const verificationTokenMatches = Boolean(
      body.verificationToken &&
      (await db
        .selectFrom('voter_verifications')
        .select('id')
        .where('election_id', '=', electionId)
        .where('property_id', '=', propertyId)
        .where('token_hash', '=', await digest(body.verificationToken))
        .where('expires_at', '>', new Date().toISOString())
        .executeTakeFirst()),
    )
    if (!actor && !homeownerCodeMatches && !verificationTokenMatches) {
      return c.json(
        {
          error: 'homeowner_verification_required',
          message:
            'Verify the contact information on file or enter the homeowner access code to submit a proxy for this address.',
        },
        403,
      )
    }
    if (!actor && body.electronicSignatureAccepted !== true)
      return c.json(
        {
          error: 'electronic_signature_required',
          message: 'Confirm the electronic signature acknowledgment before submitting a proxy.',
        },
        400,
      )
    const proxyChoice =
      proxyScope === 'quorum_only'
        ? 'Quorum only (no voting rights)'
        : isPresident
          ? 'HOA president'
          : (proxyAddress ?? 'Selected homeowner')
    const sendConfirmation = async () => {
      if (actor) return
      const recipients = [
        ...new Set(
          contactValues(principal.emails)
            .map((email) => email.trim())
            .filter((email) => /^\S+@\S+\.\S+$/.test(email))
            .map((email) => email.toLowerCase()),
        ),
      ]
      await Promise.all(
        recipients.map(async (recipient) => {
          try {
            await sendEmail(
              renderProxyAssignmentConfirmation(recipient, {
                electionName: election.name,
                propertyAddress: principal.address,
                proxyChoice,
                scope: proxyScope,
              }),
              emailConfig,
              emailBinding,
              smtpSender,
              buildInfo,
            )
          } catch (cause) {
            logEvent(
              'error',
              'proxy_confirmation_email_failed',
              'Proxy submission confirmation email failed',
              {
                requestId: c.get('requestId'),
                ...errorLogFields(cause),
              },
            )
          }
        }),
      )
    }
    const existing = await db
      .selectFrom('proxy_assignments')
      .leftJoin('properties as proxy', (join) =>
        join
          .onRef('proxy.id', '=', 'proxy_assignments.proxy_property_id')
          .onRef('proxy.election_id', '=', 'proxy_assignments.election_id'),
      )
      .select([
        'proxy_assignments.id',
        'proxy_assignments.proxy_property_id',
        'proxy_assignments.is_president',
        'proxy_assignments.proxy_scope',
        'proxy.address as proxy_address',
      ])
      .where('proxy_assignments.election_id', '=', electionId)
      .where('proxy_assignments.principal_property_id', '=', propertyId)
      .executeTakeFirst()
    if (actor && election.status === 'active' && ballotHasOpened && actor.role !== 'admin')
      return c.json(
        {
          error: 'admin_proxy_assignment_required',
          message: 'Only election administrators can add proxy assignments after a ballot opens.',
        },
        403,
      )
    if (actor && election.status === 'active' && ballotHasOpened && existing)
      return c.json(
        {
          error: 'proxy_assignment_locked',
          message:
            'After a ballot opens, managers can add assignments only for homeowners without an existing proxy.',
        },
        409,
      )
    if (
      actor &&
      election.status === 'active' &&
      election.president_property_id &&
      !ballotHasOpened &&
      existing
    )
      return c.json(
        {
          error: 'proxy_assignment_locked',
          message:
            'While active before the first ballot opens, existing assignments are locked once a president property is set.',
        },
        409,
      )
    const nextProxy =
      proxyScope === 'quorum_only'
        ? 'Quorum only (no voting rights)'
        : isPresident
          ? 'HOA president'
          : proxyAddress
    const actorFields = {
      actor_type: actor?.role ?? ('homeowner' as const),
      actor_admin_id: actor?.id ?? null,
      actor_admin_email: actor?.email ?? null,
    }
    if (existing && actor?.role !== 'admin') {
      const event = {
        id: crypto.randomUUID(),
        election_id: electionId,
        principal_property_id: propertyId,
        principal_address: principal.address,
        action: 'change_rejected' as const,
        ...actorFields,
        previous_proxy:
          existing.proxy_scope === 'quorum_only'
            ? 'Quorum only (no voting rights)'
            : existing.is_president
              ? 'HOA president'
              : existing.proxy_address,
        new_proxy: nextProxy,
        created_at: new Date().toISOString(),
      }
      await db.insertInto('proxy_audit_log').values(event).execute()
      return c.json(
        {
          error: 'proxy_already_assigned',
          message: 'Revoke the current proxy before selecting another one.',
        },
        409,
      )
    }
    const nextProxyPropertyId =
      proxyScope === 'quorum_only' || isPresident ? null : body.proxyPropertyId!
    if (
      existing &&
      existing.proxy_property_id === nextProxyPropertyId &&
      existing.is_president === (isPresident ? 1 : 0) &&
      existing.proxy_scope === proxyScope
    ) {
      await sendConfirmation()
      return c.json({ saved: true, unchanged: true })
    }
    const event = {
      id: crypto.randomUUID(),
      election_id: electionId,
      principal_property_id: propertyId,
      principal_address: principal.address,
      action: existing ? ('changed' as const) : ('assigned' as const),
      ...actorFields,
      previous_proxy: existing
        ? existing.proxy_scope === 'quorum_only'
          ? 'Quorum only (no voting rights)'
          : existing.is_president
            ? 'HOA president'
            : existing.proxy_address
        : null,
      new_proxy: nextProxy,
      created_at: new Date().toISOString(),
    }
    if (binding) {
      const mutation = existing
        ? db
            .updateTable('proxy_assignments')
            .set({
              proxy_property_id: nextProxyPropertyId,
              is_president: isPresident ? 1 : 0,
              proxy_scope: proxyScope,
            })
            .where('id', '=', existing.id)
            .compile()
        : db
            .insertInto('proxy_assignments')
            .values({
              id: crypto.randomUUID(),
              election_id: electionId,
              principal_property_id: propertyId,
              proxy_property_id: nextProxyPropertyId,
              is_president: isPresident ? 1 : 0,
              proxy_scope: proxyScope,
              created_at: new Date().toISOString(),
            })
            .compile()
      const insert = db.insertInto('proxy_audit_log').values(event).compile()
      await binding.batch([
        binding.prepare(mutation.sql).bind(...mutation.parameters),
        binding.prepare(insert.sql).bind(...insert.parameters),
      ])
    } else {
      await db.transaction().execute(async (trx) => {
        if (existing) {
          await trx
            .updateTable('proxy_assignments')
            .set({
              proxy_property_id: nextProxyPropertyId,
              is_president: isPresident ? 1 : 0,
              proxy_scope: proxyScope,
            })
            .where('id', '=', existing.id)
            .execute()
        } else {
          await trx
            .insertInto('proxy_assignments')
            .values({
              id: crypto.randomUUID(),
              election_id: electionId,
              principal_property_id: propertyId,
              proxy_property_id: nextProxyPropertyId,
              is_president: isPresident ? 1 : 0,
              proxy_scope: proxyScope,
              created_at: new Date().toISOString(),
            })
            .execute()
        }
        await trx.insertInto('proxy_audit_log').values(event).execute()
      })
    }
    await sendConfirmation()
    return c.json({ saved: true })
  })

  routes.get('/ballots/:id', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .select(['id', 'election_id', 'name', 'status', 'close_at', 'timezone'])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    if (ballot.status !== 'open' && ballot.status !== 'closed')
      return c.json({ error: 'ballot_not_open' }, 409)
    const resultOfficialCode =
      ballot.status === 'closed'
        ? await db
            .selectFrom('result_official_codes')
            .select('id')
            .where('ballot_id', '=', ballot.id)
            .executeTakeFirst()
        : null
    const questions = await db
      .selectFrom('questions')
      .selectAll()
      .where('ballot_id', '=', ballot.id)
      .orderBy('position')
      .execute()
    const result = await Promise.all(
      questions.map(async (question) => ({
        ...question,
        options: await db
          .selectFrom('options')
          .select(['id', 'label', 'position'])
          .where('question_id', '=', question.id)
          .orderBy('position')
          .execute(),
      })),
    )
    return c.json({
      ballot: { ...ballot, result_official_code_available: Boolean(resultOfficialCode) },
      questions: result,
    })
  })

  routes.get('/ballots/:id/status', async (c) => {
    c.header('Cache-Control', 'no-store, max-age=0')
    const db = c.get('db')
    const ballotId = c.req.param('id')
    let ballot = await db
      .selectFrom('ballots')
      .select(['id', 'status', 'close_at'])
      .where('id', '=', ballotId)
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)

    const now = new Date()
    const stamp = now.toISOString()
    if (
      ballot.status === 'open' &&
      ballot.close_at &&
      Date.parse(ballot.close_at) <= now.getTime()
    ) {
      await db
        .updateTable('ballots')
        .set({ status: 'closed', closed_at: stamp })
        .where('id', '=', ballotId)
        .where('status', '=', 'open')
        .where('close_at', '<=', stamp)
        .execute()
      ballot = await db
        .selectFrom('ballots')
        .select(['id', 'status', 'close_at'])
        .where('id', '=', ballotId)
        .executeTakeFirstOrThrow()
    }
    const resultOfficialCode =
      ballot.status === 'closed'
        ? await db
            .selectFrom('result_official_codes')
            .select('id')
            .where('ballot_id', '=', ballotId)
            .executeTakeFirst()
        : null
    return c.json({
      ballot: { ...ballot, result_official_code_available: Boolean(resultOfficialCode) },
    })
  })

  routes.get('/ballots/:id/voter-status/:propertyId', async (c) => {
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .select(['id', 'election_id', 'status'])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    if (ballot.status !== 'open') return c.json({ error: 'ballot_not_open' }, 409)

    const propertyId = c.req.param('propertyId')
    const ownProperty = await db
      .selectFrom('properties')
      .select(['id', 'address', 'in_good_standing'])
      .where('id', '=', propertyId)
      .where('election_id', '=', ballot.election_id)
      .executeTakeFirst()
    if (!ownProperty) return c.json({ error: 'property_not_found' }, 404)
    const election = await db
      .selectFrom('elections')
      .select([
        'president_property_id',
        'proxies_enabled',
        'ineligible_count_toward_quorum_enabled',
      ])
      .where('id', '=', ballot.election_id)
      .executeTakeFirst()

    const directProxies = await db
      .selectFrom('proxy_assignments')
      .innerJoin('properties as principal', (join) =>
        join
          .onRef('principal.id', '=', 'proxy_assignments.principal_property_id')
          .onRef('principal.election_id', '=', 'proxy_assignments.election_id'),
      )
      .select(['principal.id', 'principal.address', 'principal.in_good_standing as canVote'])
      .where('proxy_assignments.election_id', '=', ballot.election_id)
      .where('principal.election_id', '=', ballot.election_id)
      .where('proxy_assignments.proxy_property_id', '=', propertyId)
      .where('proxy_assignments.proxy_scope', '=', 'voting')
      .where('proxy_assignments.is_president', '=', 0)
      .where(sql<boolean>`${Number(election?.proxies_enabled === 1)}`)
      .where(
        sql<boolean>`(${Number(election?.ineligible_count_toward_quorum_enabled === 1)} = 1 OR principal.in_good_standing = 1)`,
      )
      .orderBy('principal.address')
      .execute()
    const presidentProxies =
      election?.president_property_id === propertyId
        ? await db
            .selectFrom('proxy_assignments')
            .innerJoin('properties as principal', (join) =>
              join
                .onRef('principal.id', '=', 'proxy_assignments.principal_property_id')
                .onRef('principal.election_id', '=', 'proxy_assignments.election_id'),
            )
            .select(['principal.id', 'principal.address', 'principal.in_good_standing as canVote'])
            .where('proxy_assignments.election_id', '=', ballot.election_id)
            .where('principal.election_id', '=', ballot.election_id)
            .where('proxy_assignments.is_president', '=', 1)
            .where('proxy_assignments.proxy_scope', '=', 'voting')
            .where(sql<boolean>`${Number(election?.proxies_enabled === 1)}`)
            .where(
              sql<boolean>`(${Number(election?.ineligible_count_toward_quorum_enabled === 1)} = 1 OR principal.in_good_standing = 1)`,
            )
            .orderBy('principal.address')
            .execute()
        : []
    const identities = new Map([
      [
        ownProperty.id,
        {
          id: ownProperty.id,
          address: ownProperty.address,
          canVote: ownProperty.in_good_standing === 1,
        },
      ],
    ])
    for (const property of [...directProxies, ...presidentProxies])
      identities.set(property.id, { ...property, canVote: property.canVote === 1 })
    const identityIds = [...identities.keys()]
    const voteRows = await db
      .selectFrom('votes')
      .innerJoin('properties', 'properties.id', 'votes.property_id')
      .select(['property_id', 'submitted_by_proxy'])
      .where('ballot_id', '=', ballot.id)
      .where('properties.election_id', '=', ballot.election_id)
      .where('property_id', 'in', identityIds)
      .execute()
    const voteStatus = new Map(
      voteRows.map((vote) => [vote.property_id, vote.submitted_by_proxy === 1]),
    )

    return c.json({
      identities: [...identities.values()].map((property) => ({
        ...property,
        isOwn: property.id === propertyId,
        canVote: property.canVote,
        hasVoted: voteStatus.has(property.id),
        submittedByProxy: voteStatus.get(property.id) ?? false,
      })),
    })
  })

  routes.post('/ballots/:id/votes', async (c) => {
    const db = c.get('db')
    const ballotId = c.req.param('id')
    const body = await c.req
      .json<{
        propertyId?: string
        propertyIds?: string[]
        actorPropertyId?: string
        homeownerCode?: string
        verificationToken?: string
        frontendVersion?: string
        frontendGitHash?: string
        selections?: VoteSelection[]
      }>()
      .catch(
        () =>
          ({}) as {
            propertyId?: string
            propertyIds?: string[]
            actorPropertyId?: string
            homeownerCode?: string
            verificationToken?: string
            frontendVersion?: string
            frontendGitHash?: string
            selections?: VoteSelection[]
          },
      )
    const propertyIds = body.propertyIds ?? (body.propertyId ? [body.propertyId] : [])
    if (
      !propertyIds.length ||
      propertyIds.length > 500 ||
      new Set(propertyIds).size !== propertyIds.length ||
      !Array.isArray(body.selections)
    ) {
      return c.json(
        {
          error: 'invalid_vote',
          message: 'Select between one and 500 unique addresses to submit.',
        },
        400,
      )
    }
    const ballot = await db
      .selectFrom('ballots')
      .selectAll()
      .where('id', '=', ballotId)
      .executeTakeFirst()
    if (!ballot || ballot.status !== 'open') return c.json({ error: 'ballot_not_open' }, 409)
    if (ballot.close_at && Date.parse(ballot.close_at) <= Date.now())
      return c.json({ error: 'ballot_closed' }, 409)
    const actorId = body.actorPropertyId ?? (propertyIds.length === 1 ? propertyIds[0] : '')
    if (!actorId)
      return c.json(
        { error: 'invalid_voter', message: 'Select the address submitting this ballot.' },
        400,
      )
    const voterProperty = await db
      .selectFrom('properties')
      .select(['id', 'access_code', 'in_good_standing', 'emails'])
      .where('id', '=', actorId)
      .where('election_id', '=', ballot.election_id)
      .executeTakeFirst()
    if (!voterProperty) return c.json({ error: 'property_not_found' }, 404)
    const codeMatches = Boolean(
      body.homeownerCode &&
      voterProperty.access_code &&
      body.homeownerCode.trim().toUpperCase() === voterProperty.access_code.toUpperCase(),
    )
    const tokenMatches = Boolean(
      body.verificationToken &&
      (await db
        .selectFrom('voter_verifications')
        .select('id')
        .where('election_id', '=', ballot.election_id)
        .where('property_id', '=', actorId)
        .where('token_hash', '=', await digest(body.verificationToken))
        .where('expires_at', '>', new Date().toISOString())
        .executeTakeFirst()),
    )
    if (!codeMatches && !tokenMatches)
      return c.json(
        {
          error: 'address_verification_required',
          message: 'Verify this address using the contact information on file before voting.',
        },
        403,
      )
    const principals = await db
      .selectFrom('properties')
      .select(['id', 'address', 'in_good_standing'])
      .where('id', 'in', propertyIds)
      .where('election_id', '=', ballot.election_id)
      .execute()
    if (
      principals.length !== propertyIds.length ||
      principals.some((property) => property.in_good_standing !== 1)
    )
      return c.json({ error: 'not_eligible' }, 403)
    const election = await db
      .selectFrom('elections')
      .select(['president_property_id', 'proxies_enabled'])
      .where('id', '=', ballot.election_id)
      .executeTakeFirst()
    const assignments = await db
      .selectFrom('proxy_assignments')
      .selectAll()
      .where('election_id', '=', ballot.election_id)
      .where('principal_property_id', 'in', propertyIds)
      .where('proxy_scope', '=', 'voting')
      .where(sql<boolean>`${Number(election?.proxies_enabled === 1)}`)
      .execute()
    const assignmentsByPrincipal = new Map(
      assignments.map((assignment) => [assignment.principal_property_id, assignment]),
    )
    const priorRows = await db
      .selectFrom('votes')
      .select(['property_id', 'submitted_by_proxy'])
      .where('ballot_id', '=', ballotId)
      .where('property_id', 'in', propertyIds)
      .execute()
    const priorByProperty = new Map(
      priorRows.map((row) => [row.property_id, row.submitted_by_proxy]),
    )
    for (const principal of principals) {
      if (actorId === principal.id) continue
      const assignment = assignmentsByPrincipal.get(principal.id)
      const actorIsPresident =
        assignment?.is_president === 1 && election?.president_property_id === actorId
      if (!assignment || (assignment.proxy_property_id !== actorId && !actorIsPresident))
        return c.json({ error: 'not_authorized_proxy' }, 403)
      const prior = priorByProperty.get(principal.id)
      if (prior === 0)
        return c.json(
          { error: 'owner_vote_already_cast', message: 'The property owner has already voted.' },
          409,
        )
      if (prior === 1)
        return c.json(
          {
            error: 'proxy_vote_already_cast',
            message: 'A proxy vote has already been submitted for this property.',
          },
          409,
        )
    }
    for (const principal of principals) {
      if (actorId === principal.id && priorByProperty.get(principal.id) === 0) {
        return c.json(
          {
            error: 'vote_already_cast',
            message: 'A vote has already been submitted for this property.',
          },
          409,
        )
      }
    }
    const questions = await db
      .selectFrom('questions')
      .selectAll()
      .where('ballot_id', '=', ballotId)
      .execute()
    if (body.selections.length !== questions.length)
      return c.json({ error: 'all_questions_required' }, 400)
    const optionsByQuestion = new Map<string, Array<{ id: string; label: string }>>()
    const selectionsByQuestion: Array<{ question: string; options: string[] }> = []
    for (const question of questions) {
      const selection = body.selections.find((item) => item.questionId === question.id)
      if (
        !selection ||
        !Array.isArray(selection.optionIds) ||
        selection.optionIds.length < 1 ||
        selection.optionIds.length > question.max_selections
      )
        return c.json({ error: 'invalid_selections' }, 400)
      const distinct = [...new Set(selection.optionIds)]
      const valid = await db
        .selectFrom('options')
        .select(['id', 'label'])
        .where('question_id', '=', question.id)
        .where('id', 'in', distinct)
        .execute()
      if (valid.length !== distinct.length) return c.json({ error: 'invalid_option' }, 400)
      const labelById = new Map(valid.map((option) => [option.id, option.label]))
      const selectedOptions = distinct.map((optionId) => ({
        id: optionId,
        label: labelById.get(optionId)!,
      }))
      optionsByQuestion.set(question.id, selectedOptions)
      selectionsByQuestion.push({
        question: question.prompt,
        options: selectedOptions.map((option) => option.label),
      })
    }
    const frontendGitHash =
      body.frontendGitHash && /^[\da-f]{7,40}$/i.test(body.frontendGitHash)
        ? body.frontendGitHash.slice(0, 12).toLowerCase()
        : 'unknown'
    const frontendVersion =
      body.frontendVersion && /^[\w.+-]{1,64}$/.test(body.frontendVersion)
        ? body.frontendVersion
        : 'unknown'
    const submissions = principals.map((principal) => {
      const proxyVote = actorId !== principal.id
      const selectionId = crypto.randomUUID()
      const createdAt = new Date().toISOString()
      return {
        propertyId: principal.id,
        propertyAddress: principal.address,
        submittedByProxy: proxyVote,
        records: questions.flatMap((question) =>
          (optionsByQuestion.get(question.id) ?? []).map((option) => ({
            id: crypto.randomUUID(),
            ballot_id: ballotId,
            property_id: principal.id,
            selection_id: selectionId,
            question_id: question.id,
            option_id: option.id,
            submitted_by_proxy: proxyVote ? 1 : 0,
            created_at: createdAt,
            app_version: buildInfo.version,
            server_version: buildInfo.serverVersion,
            frontend_version: frontendVersion,
            server_git_hash: buildInfo.serverGitHash,
            frontend_git_hash: frontendGitHash,
          })),
        ),
      }
    })
    if (binding) {
      const statements = submissions.flatMap((submission) => {
        const remove = db
          .deleteFrom('votes')
          .where('ballot_id', '=', ballotId)
          .where('property_id', '=', submission.propertyId)
          .compile()
        const insert = db.insertInto('votes').values(submission.records).compile()
        return [
          binding.prepare(remove.sql).bind(...remove.parameters),
          binding.prepare(insert.sql).bind(...insert.parameters),
        ]
      })
      await binding.batch(statements)
    } else {
      await db.transaction().execute(async (trx) => {
        for (const submission of submissions) {
          await trx
            .deleteFrom('votes')
            .where('ballot_id', '=', ballotId)
            .where('property_id', '=', submission.propertyId)
            .execute()
          await trx.insertInto('votes').values(submission.records).execute()
        }
      })
    }
    if (voterProperty) {
      const recipients = [
        ...new Set(
          contactValues(voterProperty.emails)
            .map((email) => email.trim())
            .filter((email) => /^\S+@\S+\.\S+$/.test(email))
            .map((email) => email.toLowerCase()),
        ),
      ]
      if (recipients.length) {
        const electionInfo = await db
          .selectFrom('elections')
          .select('name')
          .where('id', '=', ballot.election_id)
          .executeTakeFirst()
        const messageDetails = {
          electionName: electionInfo?.name ?? 'Election',
          ballotName: ballot.name,
          votes: submissions.map((submission) => ({
            propertyAddress: submission.propertyAddress,
            submittedByProxy: submission.submittedByProxy,
            selections: selectionsByQuestion,
          })),
        }
        await Promise.all(
          recipients.map(async (recipient) => {
            try {
              await sendEmail(
                renderVoteSubmissionConfirmation(recipient, messageDetails),
                emailConfig,
                emailBinding,
                smtpSender,
                buildInfo,
              )
            } catch (cause) {
              logEvent(
                'error',
                'vote_confirmation_email_failed',
                'Vote submission confirmation email failed',
                { requestId: c.get('requestId'), ...errorLogFields(cause) },
              )
            }
          }),
        )
      }
    }
    return c.json({ accepted: true, acceptedCount: submissions.length })
  })

  routes.post('/result-official/resolve', async (c) => {
    const body = await c.req.json<{ code?: string }>().catch(() => ({}) as { code?: string })
    const code = normalizeResultOfficialCode(body.code)
    if (!code)
      return c.json(
        { error: 'invalid_result_official_code', message: 'Enter a valid election-official code.' },
        400,
      )
    const ballot = await c
      .get('db')
      .selectFrom('result_official_codes')
      .innerJoin('ballots', 'ballots.id', 'result_official_codes.ballot_id')
      .select(['ballots.id', 'ballots.election_id', 'ballots.name', 'ballots.status'])
      .where('result_official_codes.code_hash', '=', await digest(groupCode(code)))
      .executeTakeFirst()
    if (!ballot)
      return c.json(
        {
          error: 'invalid_result_official_code',
          message: 'That election-official code could not be used. Check it and try again.',
        },
        403,
      )
    if (ballot.status !== 'closed')
      return c.json(
        {
          error: 'results_not_available',
          message: 'Results become available after the ballot closes.',
        },
        409,
      )
    return c.json({ ballot: { id: ballot.id, name: ballot.name } })
  })

  routes.post('/result-official/ballots/:id/results', async (c) => {
    const db = c.get('db')
    const body = await c.req.json<{ code?: string }>().catch(() => ({}) as { code?: string })
    const code = normalizeResultOfficialCode(body.code)
    if (!code)
      return c.json(
        { error: 'invalid_result_official_code', message: 'Enter a valid election-official code.' },
        400,
      )
    const ballot = await db
      .selectFrom('ballots')
      .innerJoin('result_official_codes', 'result_official_codes.ballot_id', 'ballots.id')
      .select(['ballots.id', 'ballots.election_id', 'ballots.name', 'ballots.status'])
      .where('ballots.id', '=', c.req.param('id'))
      .where('result_official_codes.code_hash', '=', await digest(groupCode(code)))
      .executeTakeFirst()
    if (!ballot)
      return c.json(
        {
          error: 'invalid_result_official_code',
          message: 'That election-official code is not valid for this ballot.',
        },
        403,
      )
    if (ballot.status !== 'closed')
      return c.json(
        {
          error: 'results_not_available',
          message: 'Results become available after the ballot closes.',
        },
        409,
      )

    const questions = await db
      .selectFrom('questions')
      .selectAll()
      .where('ballot_id', '=', ballot.id)
      .orderBy('position')
      .execute()
    const results = await Promise.all(
      questions.map(async (question) => {
        const options = await db
          .selectFrom('options')
          .select(['id', 'label'])
          .where('question_id', '=', question.id)
          .orderBy('position')
          .execute()
        const optionLabels = new Map(options.map((option) => [option.id, option.label]))
        const rows = await db
          .selectFrom('votes')
          .innerJoin('properties', 'properties.id', 'votes.property_id')
          .select(['selection_id', 'option_id'])
          .where('ballot_id', '=', ballot.id)
          .where('properties.election_id', '=', ballot.election_id)
          .where('question_id', '=', question.id)
          .execute()
        const rawBallots = new Map<string, string[]>()
        for (const row of rows) {
          const labels = rawBallots.get(row.selection_id) ?? []
          labels.push(optionLabels.get(row.option_id) ?? '')
          rawBallots.set(row.selection_id, labels)
        }
        return {
          question: question.prompt,
          maxSelections: question.max_selections,
          options: options.map((option) => option.label),
          ballots: [...rawBallots.values()],
        }
      }),
    )
    return c.json({ ballot: { id: ballot.id, name: ballot.name }, results })
  })

  routes.get('/ballots/:id/results', async (c) => {
    const admin = c.get('admin')
    if (!admin || !['admin', 'representative'].includes(admin.role))
      return c.json({ error: 'unauthorized' }, 401)
    const db = c.get('db')
    const ballot = await db
      .selectFrom('ballots')
      .select(['id', 'election_id', 'name', 'status'])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!ballot) return c.json({ error: 'ballot_not_found' }, 404)
    if (ballot.status !== 'closed')
      return c.json(
        {
          error: 'results_not_available',
          message: 'Results become available after the ballot closes.',
        },
        409,
      )
    const questions = await db
      .selectFrom('questions')
      .selectAll()
      .where('ballot_id', '=', ballot.id)
      .orderBy('position')
      .execute()
    const buildRows = await db
      .selectFrom('votes')
      .innerJoin('properties', 'properties.id', 'votes.property_id')
      .select([
        'selection_id',
        'app_version',
        'server_version',
        'frontend_version',
        'server_git_hash',
        'frontend_git_hash',
      ])
      .where('ballot_id', '=', ballot.id)
      .where('properties.election_id', '=', ballot.election_id)
      .execute()
    const buildsBySelection = new Map<
      string,
      {
        version: string
        serverVersion: string
        frontendVersion: string
        serverGitHash: string
        frontendGitHash: string
      }
    >()
    for (const row of buildRows) {
      if (!buildsBySelection.has(row.selection_id))
        buildsBySelection.set(row.selection_id, {
          version: row.app_version,
          serverVersion: row.server_version,
          frontendVersion: row.frontend_version,
          serverGitHash: row.server_git_hash,
          frontendGitHash: row.frontend_git_hash,
        })
    }
    const buildCounts = new Map<
      string,
      {
        version: string
        serverVersion: string
        frontendVersion: string
        serverGitHash: string
        frontendGitHash: string
        votes: number
      }
    >()
    for (const build of buildsBySelection.values()) {
      const key = `${build.version}:${build.serverVersion}:${build.serverGitHash}:${build.frontendVersion}:${build.frontendGitHash}`
      const current = buildCounts.get(key)
      if (current) current.votes += 1
      else buildCounts.set(key, { ...build, votes: 1 })
    }
    const results = await Promise.all(
      questions.map(async (question) => {
        const options = await db
          .selectFrom('options')
          .select(['id', 'label'])
          .where('question_id', '=', question.id)
          .orderBy('position')
          .execute()
        const counts = await db
          .selectFrom('votes')
          .innerJoin('properties', 'properties.id', 'votes.property_id')
          .select(({ fn }) => ['option_id', fn.countAll<number>().as('votes')])
          .where('ballot_id', '=', ballot.id)
          .where('properties.election_id', '=', ballot.election_id)
          .where('question_id', '=', question.id)
          .groupBy('option_id')
          .execute()
        const byId = new Map(counts.map((row) => [row.option_id, Number(row.votes)]))
        const rawRows = await db
          .selectFrom('votes')
          .innerJoin('properties', 'properties.id', 'votes.property_id')
          .select(['selection_id', 'option_id'])
          .where('ballot_id', '=', ballot.id)
          .where('properties.election_id', '=', ballot.election_id)
          .where('question_id', '=', question.id)
          .execute()
        const submissions = new Map<string, string[]>()
        for (const row of rawRows)
          submissions.set(row.selection_id, [
            ...(submissions.get(row.selection_id) ?? []),
            row.option_id,
          ])
        return {
          question: question.prompt,
          maxSelections: question.max_selections,
          options: options.map((option) => ({
            label: option.label,
            votes: byId.get(option.id) ?? 0,
          })),
          ballots: [...submissions.values()].map((optionIds) =>
            optionIds
              .map((id) => options.find((option) => option.id === id)?.label)
              .filter(Boolean),
          ),
        }
      }),
    )
    return c.json({
      ballot: { id: ballot.id, name: ballot.name },
      results,
      buildProvenance: [...buildCounts.values()],
    })
  })

  return routes
}
