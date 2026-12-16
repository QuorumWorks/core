import { Hono } from 'hono'
import type { AppBindings } from '../app.js'
import { createAddressCode, ensureAddressCodes, loadUsedAddressCodes } from '../property-codes.js'

type ImportedProperty = {
  address: string
  mailingAddress?: string
  ownerName?: string
  inGoodStanding?: boolean
  emails?: string[]
  phoneNumbers?: string[]
  rawData?: Record<string, string>
}
type MappedFields = {
  goodStanding: boolean
  emails: boolean
  phoneNumbers: boolean
  ownerName?: boolean
  mailingAddress?: boolean
}

function cleanAddress(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

function addressKey(value: string): string {
  return cleanAddress(value).toLowerCase()
}

function cleanContacts(value: unknown, maxLength: number, lowercase = false): string[] | null {
  if (
    !Array.isArray(value) ||
    value.length > 20 ||
    value.some((contact) => typeof contact !== 'string')
  )
    return null
  const contacts = [
    ...new Map(
      value
        .map((contact: string) => contact.trim())
        .filter(Boolean)
        .map((contact) => [contact.toLowerCase(), lowercase ? contact.toLowerCase() : contact]),
    ).values(),
  ]
  if (contacts.some((contact) => contact.length > maxLength)) return null
  return contacts
}

function storedContacts(value: string | null): string[] {
  if (!value) return []
  try {
    const contacts = JSON.parse(value) as unknown
    return Array.isArray(contacts)
      ? contacts.filter((contact): contact is string => typeof contact === 'string')
      : []
  } catch {
    return []
  }
}

function sameContacts(current: string[], imported: string[], kind: 'email' | 'phone'): boolean {
  const key = (value: string) =>
    kind === 'email' ? value.trim().toLowerCase() : value.replace(/\D/g, '')
  const currentValues = current.map(key).sort()
  const importedValues = imported.map(key).sort()
  return (
    currentValues.length === importedValues.length &&
    currentValues.every((value, index) => value === importedValues[index])
  )
}

function cleanRawImportData(value: unknown): string | null | undefined {
  if (value === undefined) return undefined
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const entries = Object.entries(value)
  if (
    entries.length > 200 ||
    entries.some(
      ([key, item]) =>
        !key.trim() || key.length > 255 || typeof item !== 'string' || item.length > 10000,
    )
  )
    return null
  const data = Object.fromEntries(entries) as Record<string, string>
  const serialized = JSON.stringify(data)
  return serialized.length <= 50000 ? serialized : null
}

export function makePropertyRoutes(binding?: D1Database) {
  const routes = new Hono<AppBindings>()
  routes.get('/elections/:electionId/properties', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('electionId')
    const election = await db
      .selectFrom('elections')
      .select([
        'name',
        'description',
        'entry_code',
        'status',
        'meeting_at',
        'meeting_link',
        'meeting_location',
        'proxies_enabled',
        'quorum_only_proxies_enabled',
        'ineligible_count_toward_quorum_enabled',
      ])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    await ensureAddressCodes(db, electionId, binding)
    const properties = await db
      .selectFrom('properties')
      .selectAll()
      .where('election_id', '=', electionId)
      .orderBy('address')
      .execute()
    const ballots = await db
      .selectFrom('ballots')
      .select(['id', 'name', 'status', 'close_at', 'timezone'])
      .where('election_id', '=', electionId)
      .orderBy('created_at')
      .execute()
    return c.json({ properties, election, entryCode: election.entry_code, ballots })
  })
  routes.post('/elections/:electionId/properties', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('electionId')
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status === 'closed')
      return c.json(
        { error: 'election_closed', message: 'Addresses cannot be added to a closed election.' },
        409,
      )
    const body = await c.req
      .json<{
        address?: string
        mailingAddress?: string
        ownerName?: string
        emails?: string[]
        phoneNumbers?: string[]
      }>()
      .catch(
        () =>
          ({}) as {
            address?: string
            mailingAddress?: string
            ownerName?: string
            emails?: string[]
            phoneNumbers?: string[]
          },
      )
    const address = typeof body.address === 'string' ? cleanAddress(body.address) : ''
    if (!address || address.length > 255) return c.json({ error: 'invalid_address' }, 400)
    const existingAddresses = await db
      .selectFrom('properties')
      .select('address')
      .where('election_id', '=', electionId)
      .execute()
    if (
      existingAddresses.some((property) => addressKey(property.address) === addressKey(address))
    ) {
      return c.json(
        {
          error: 'duplicate_address',
          message: 'That address is already listed for this election.',
        },
        409,
      )
    }
    const ownerName = body.ownerName?.trim() || null
    if (ownerName && ownerName.length > 255) return c.json({ error: 'invalid_owner_name' }, 400)
    const mailingAddress = body.mailingAddress?.trim() || null
    if (mailingAddress && mailingAddress.length > 500)
      return c.json(
        {
          error: 'invalid_mailing_address',
          message: 'Mailing address must be 500 characters or fewer.',
        },
        400,
      )
    const emails = body.emails === undefined ? [] : cleanContacts(body.emails, 320, true)
    const phoneNumbers = body.phoneNumbers === undefined ? [] : cleanContacts(body.phoneNumbers, 64)
    if (emails === null || phoneNumbers === null)
      return c.json(
        { error: 'invalid_contacts', message: 'Provide valid email addresses and phone numbers.' },
        400,
      )
    const usedCodes = await loadUsedAddressCodes(db, electionId)
    const property = {
      id: crypto.randomUUID(),
      election_id: electionId,
      address,
      mailing_address: mailingAddress,
      owner_name: ownerName,
      emails: emails.length ? JSON.stringify(emails) : null,
      phone_numbers: phoneNumbers.length ? JSON.stringify(phoneNumbers) : null,
      access_code: createAddressCode(usedCodes),
      in_good_standing: 1,
      created_at: new Date().toISOString(),
    }
    try {
      await db.insertInto('properties').values(property).execute()
    } catch {
      return c.json(
        {
          error: 'duplicate_address',
          message: 'That address is already listed for this election.',
        },
        409,
      )
    }
    return c.json({ property }, 201)
  })

  routes.delete('/elections/:electionId/properties', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('electionId')
    const election = await db
      .selectFrom('elections')
      .select(['id', 'status'])
      .where('id', '=', electionId)
      .executeTakeFirst()
    if (!election) return c.json({ error: 'election_not_found' }, 404)
    if (election.status !== 'draft')
      return c.json(
        {
          error: 'addresses_locked',
          message: 'Addresses can only be removed before a ballot is published.',
        },
        409,
      )
    const ballot = await db
      .selectFrom('ballots')
      .select('id')
      .where('election_id', '=', electionId)
      .where('status', '!=', 'draft')
      .executeTakeFirst()
    if (ballot)
      return c.json(
        {
          error: 'addresses_locked',
          message: 'Addresses can only be removed before a ballot is published.',
        },
        409,
      )
    const properties = await db
      .selectFrom('properties')
      .select('id')
      .where('election_id', '=', electionId)
      .execute()
    const propertyIds = properties.map((property) => property.id)
    if (propertyIds.length) {
      const [
        crossElectionProxy,
        crossElectionCheckIn,
        crossElectionVerification,
        crossElectionVote,
        crossElectionPresident,
      ] = await Promise.all([
        db
          .selectFrom('proxy_assignments')
          .select('id')
          .where('election_id', '!=', electionId)
          .where((eb) =>
            eb.or([
              eb('principal_property_id', 'in', propertyIds),
              eb('proxy_property_id', 'in', propertyIds),
            ]),
          )
          .executeTakeFirst(),
        db
          .selectFrom('election_checkins')
          .select('id')
          .where('election_id', '!=', electionId)
          .where('property_id', 'in', propertyIds)
          .executeTakeFirst(),
        db
          .selectFrom('voter_verifications')
          .select('id')
          .where('election_id', '!=', electionId)
          .where('property_id', 'in', propertyIds)
          .executeTakeFirst(),
        db
          .selectFrom('votes')
          .innerJoin('ballots', 'ballots.id', 'votes.ballot_id')
          .select('votes.id')
          .where('ballots.election_id', '!=', electionId)
          .where('votes.property_id', 'in', propertyIds)
          .executeTakeFirst(),
        db
          .selectFrom('elections')
          .select('id')
          .where('id', '!=', electionId)
          .where('president_property_id', 'in', propertyIds)
          .executeTakeFirst(),
      ])
      if (
        crossElectionProxy ||
        crossElectionCheckIn ||
        crossElectionVerification ||
        crossElectionVote ||
        crossElectionPresident
      )
        return c.json(
          {
            error: 'cross_election_reference_detected',
            message:
              'These addresses are referenced by another election. Resolve the cross-election data issue before deleting them.',
          },
          409,
        )
    }
    const assignments = await db
      .selectFrom('proxy_assignments')
      .innerJoin('properties as principal', (join) =>
        join
          .onRef('principal.id', '=', 'proxy_assignments.principal_property_id')
          .onRef('principal.election_id', '=', 'proxy_assignments.election_id'),
      )
      .leftJoin('properties as proxy', (join) =>
        join
          .onRef('proxy.id', '=', 'proxy_assignments.proxy_property_id')
          .onRef('proxy.election_id', '=', 'proxy_assignments.election_id'),
      )
      .select([
        'proxy_assignments.principal_property_id',
        'proxy_assignments.is_president',
        'proxy_assignments.proxy_scope',
        'principal.address as principal_address',
        'proxy.address as proxy_address',
      ])
      .where('proxy_assignments.election_id', '=', electionId)
      .execute()
    const admin = c.get('admin')
    const deletedAt = new Date().toISOString()
    const auditEvents = assignments.map((assignment) => ({
      id: crypto.randomUUID(),
      election_id: electionId,
      principal_property_id: assignment.principal_property_id,
      principal_address: assignment.principal_address,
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
      created_at: deletedAt,
    }))

    if (binding) {
      const clearPresident = db
        .updateTable('elections')
        .set({ president_property_id: null })
        .where('id', '=', electionId)
        .compile()
      const deleteProperties = db
        .deleteFrom('properties')
        .where('election_id', '=', electionId)
        .compile()
      const statements = [
        binding.prepare(clearPresident.sql).bind(...clearPresident.parameters),
        binding.prepare(deleteProperties.sql).bind(...deleteProperties.parameters),
      ]
      for (let offset = 0; offset < auditEvents.length; offset += 200) {
        const insert = db
          .insertInto('proxy_audit_log')
          .values(auditEvents.slice(offset, offset + 200))
          .compile()
        statements.push(binding.prepare(insert.sql).bind(...insert.parameters))
      }
      await binding.batch(statements)
    } else {
      await db.transaction().execute(async (transaction) => {
        await transaction
          .updateTable('elections')
          .set({ president_property_id: null })
          .where('id', '=', electionId)
          .execute()
        await transaction.deleteFrom('properties').where('election_id', '=', electionId).execute()
        for (let offset = 0; offset < auditEvents.length; offset += 200) {
          await transaction
            .insertInto('proxy_audit_log')
            .values(auditEvents.slice(offset, offset + 200))
            .execute()
        }
      })
    }
    return c.json({ deleted: properties.length })
  })

  routes.post('/elections/:electionId/properties/import', async (c) => {
    const db = c.get('db')
    const electionId = c.req.param('electionId')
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
          message: 'Addresses cannot be imported into a closed election.',
        },
        409,
      )

    const body = await c.req
      .json<{
        rows?: ImportedProperty[]
        updateExisting?: boolean
        mappedFields?: MappedFields
      }>()
      .catch(
        () =>
          ({}) as {
            rows?: ImportedProperty[]
            updateExisting?: boolean
            mappedFields?: MappedFields
          },
      )
    if (!Array.isArray(body.rows) || body.rows.length === 0 || body.rows.length > 5000) {
      return c.json(
        { error: 'invalid_import', message: 'Import between 1 and 5,000 homeowner rows.' },
        400,
      )
    }
    if (body.updateExisting !== undefined && typeof body.updateExisting !== 'boolean')
      return c.json({ error: 'invalid_import_mode' }, 400)
    const updateExisting = body.updateExisting === true
    const mappedFields = body.mappedFields
    if (
      updateExisting &&
      (!mappedFields ||
        typeof mappedFields.goodStanding !== 'boolean' ||
        typeof mappedFields.emails !== 'boolean' ||
        typeof mappedFields.phoneNumbers !== 'boolean')
    ) {
      return c.json({ error: 'invalid_import_mapping' }, 400)
    }

    const rows: Array<{
      address: string
      mailing_address: string | null
      owner_name: string | null
      in_good_standing: number
      emails: string[]
      phone_numbers: string[]
      raw_import_data?: string
    }> = []
    for (const [index, item] of body.rows.entries()) {
      if (!item || typeof item.address !== 'string')
        return c.json(
          { error: 'invalid_import_row', message: `Row ${index + 1} needs an address column.` },
          400,
        )
      const address = cleanAddress(item.address)
      if (!address || address.length > 255)
        return c.json(
          {
            error: 'invalid_address',
            message: `Row ${index + 1} has an empty or overlong address.`,
          },
          400,
        )
      const mailingAddress =
        typeof item.mailingAddress === 'string' ? item.mailingAddress.trim() : ''
      if (mailingAddress.length > 500)
        return c.json(
          {
            error: 'invalid_mailing_address',
            message: `Row ${index + 1} has an overlong mailing address.`,
          },
          400,
        )
      const ownerName = typeof item.ownerName === 'string' ? item.ownerName.trim() : ''
      if (ownerName.length > 255)
        return c.json(
          {
            error: 'invalid_owner_name',
            message: `Row ${index + 1} has an overlong homeowner name.`,
          },
          400,
        )
      if (item.inGoodStanding !== undefined && typeof item.inGoodStanding !== 'boolean') {
        return c.json(
          {
            error: 'invalid_standing',
            message: `Row ${index + 1} has an invalid good-standing value.`,
          },
          400,
        )
      }
      const emails = item.emails === undefined ? [] : cleanContacts(item.emails, 320, true)
      const phoneNumbers =
        item.phoneNumbers === undefined ? [] : cleanContacts(item.phoneNumbers, 64)
      if (emails === null || phoneNumbers === null)
        return c.json({ error: 'invalid_contacts' }, 400)
      const rawImportData = cleanRawImportData(item.rawData)
      if (rawImportData === null)
        return c.json(
          {
            error: 'invalid_import_row_data',
            message: `Row ${index + 1} has invalid or excessive raw source data.`,
          },
          400,
        )
      rows.push({
        address,
        mailing_address: mailingAddress || null,
        owner_name: ownerName || null,
        in_good_standing: item.inGoodStanding === false ? 0 : 1,
        emails,
        phone_numbers: phoneNumbers,
        ...(rawImportData === undefined ? {} : { raw_import_data: rawImportData }),
      })
    }

    const existing = await db
      .selectFrom('properties')
      .selectAll()
      .where('election_id', '=', electionId)
      .execute()
    const knownAddresses = new Map(
      existing.map((property) => [addressKey(property.address), property]),
    )
    const usedCodes = new Set(
      existing.flatMap((property) => (property.access_code ? [property.access_code] : [])),
    )
    const records: Array<{
      id: string
      election_id: string
      address: string
      mailing_address: string | null
      owner_name: string | null
      raw_import_data: string | null
      access_code: string
      in_good_standing: number
      emails: string | null
      phone_numbers: string | null
      created_at: string
    }> = []
    const updates: Array<{
      id: string
      values: {
        address?: string
        mailing_address?: string | null
        owner_name?: string | null
        raw_import_data?: string
        in_good_standing?: number
        emails?: string | null
        phone_numbers?: string | null
      }
    }> = []
    const seenAddresses = new Set<string>()
    let skippedDuplicates = 0
    let unchanged = 0
    const createdAt = new Date().toISOString()
    for (const row of rows) {
      const key = addressKey(row.address)
      if (seenAddresses.has(key)) {
        skippedDuplicates++
        continue
      }
      seenAddresses.add(key)
      const current = knownAddresses.get(key)
      if (current && updateExisting) {
        const values: {
          address?: string
          mailing_address?: string | null
          owner_name?: string | null
          raw_import_data?: string
          in_good_standing?: number
          emails?: string | null
          phone_numbers?: string | null
        } = {}
        const fields = mappedFields!
        if (current.address !== row.address) values.address = row.address
        if (fields.goodStanding && current.in_good_standing !== row.in_good_standing)
          values.in_good_standing = row.in_good_standing
        if (fields.ownerName && (current.owner_name ?? '') !== (row.owner_name ?? ''))
          values.owner_name = row.owner_name
        if (
          fields.mailingAddress &&
          (current.mailing_address ?? '') !== (row.mailing_address ?? '')
        )
          values.mailing_address = row.mailing_address
        if (
          row.raw_import_data !== undefined &&
          (current.raw_import_data ?? '') !== row.raw_import_data
        )
          values.raw_import_data = row.raw_import_data
        if (fields.emails && !sameContacts(storedContacts(current.emails), row.emails, 'email')) {
          values.emails = row.emails.length ? JSON.stringify(row.emails) : null
        }
        if (
          fields.phoneNumbers &&
          !sameContacts(storedContacts(current.phone_numbers), row.phone_numbers, 'phone')
        ) {
          values.phone_numbers = row.phone_numbers.length ? JSON.stringify(row.phone_numbers) : null
        }
        if (Object.keys(values).length) updates.push({ id: current.id, values })
        else unchanged++
        continue
      }
      if (current) {
        skippedDuplicates++
        continue
      }
      const record = {
        id: crypto.randomUUID(),
        election_id: electionId,
        address: row.address,
        mailing_address: row.mailing_address,
        owner_name: row.owner_name,
        raw_import_data: row.raw_import_data ?? null,
        access_code: createAddressCode(usedCodes),
        in_good_standing: row.in_good_standing,
        emails: row.emails.length ? JSON.stringify(row.emails) : null,
        phone_numbers: row.phone_numbers.length ? JSON.stringify(row.phone_numbers) : null,
        created_at: createdAt,
      }
      records.push(record)
      knownAddresses.set(key, { ...record })
    }

    const batchSize = 100
    if (binding && (updates.length || records.length)) {
      for (let offset = 0; offset < updates.length; offset += batchSize) {
        const statements = updates.slice(offset, offset + batchSize).map((update) => {
          const query = db
            .updateTable('properties')
            .set(update.values)
            .where('id', '=', update.id)
            .compile()
          return binding.prepare(query.sql).bind(...query.parameters)
        })
        await binding.batch(statements)
      }
      for (let offset = 0; offset < records.length; offset += batchSize) {
        const statements = records.slice(offset, offset + batchSize).map((record) => {
          const query = db.insertInto('properties').values(record).compile()
          return binding.prepare(query.sql).bind(...query.parameters)
        })
        await binding.batch(statements)
      }
    } else if (!binding && (updates.length || records.length)) {
      await db.transaction().execute(async (transaction) => {
        for (const update of updates) {
          await transaction
            .updateTable('properties')
            .set(update.values)
            .where('id', '=', update.id)
            .execute()
        }
        for (let offset = 0; offset < records.length; offset += batchSize) {
          await transaction
            .insertInto('properties')
            .values(records.slice(offset, offset + batchSize))
            .execute()
        }
      })
    }

    return c.json({
      imported: records.length,
      updated: updates.length,
      unchanged,
      skippedDuplicates,
    })
  })

  routes.patch('/properties/:id', async (c) => {
    const db = c.get('db')
    const propertyId = c.req.param('id')
    const property = await db
      .selectFrom('properties')
      .select(['id', 'election_id'])
      .where('id', '=', propertyId)
      .executeTakeFirst()
    if (!property) return c.json({ error: 'property_not_found' }, 404)
    const election = await db
      .selectFrom('elections')
      .select('status')
      .where('id', '=', property.election_id)
      .executeTakeFirst()
    if (election?.status === 'closed')
      return c.json(
        { error: 'election_closed', message: 'Addresses cannot be edited in a closed election.' },
        409,
      )
    const body = await c.req
      .json<{
        address?: string
        mailingAddress?: string
        ownerName?: string
        emails?: string[]
        phoneNumbers?: string[]
        inGoodStanding?: boolean
      }>()
      .catch(
        () =>
          ({}) as {
            address?: string
            mailingAddress?: string
            ownerName?: string
            emails?: string[]
            phoneNumbers?: string[]
            inGoodStanding?: boolean
          },
      )
    const address = typeof body.address === 'string' ? cleanAddress(body.address) : ''
    if (!address || address.length > 255)
      return c.json(
        { error: 'invalid_address', message: 'Provide a property address under 256 characters.' },
        400,
      )
    if (typeof body.inGoodStanding !== 'boolean') return c.json({ error: 'invalid_standing' }, 400)
    const ownerName = body.ownerName?.trim() || null
    if (ownerName && ownerName.length > 255) return c.json({ error: 'invalid_owner_name' }, 400)
    const mailingAddress = body.mailingAddress?.trim() || null
    if (mailingAddress && mailingAddress.length > 500)
      return c.json(
        {
          error: 'invalid_mailing_address',
          message: 'Mailing address must be 500 characters or fewer.',
        },
        400,
      )
    const emails = cleanContacts(body.emails, 320)
    const phoneNumbers = cleanContacts(body.phoneNumbers, 64)
    if (emails === null || phoneNumbers === null) return c.json({ error: 'invalid_contacts' }, 400)

    const electionProperties = await db
      .selectFrom('properties')
      .select(['id', 'address'])
      .where('election_id', '=', property.election_id)
      .execute()
    if (
      electionProperties.some(
        (existing) =>
          existing.id !== propertyId && addressKey(existing.address) === addressKey(address),
      )
    ) {
      return c.json(
        {
          error: 'duplicate_address',
          message: 'That address is already listed for this election.',
        },
        409,
      )
    }
    try {
      await db
        .updateTable('properties')
        .set({
          address,
          mailing_address: mailingAddress,
          owner_name: ownerName,
          emails: emails.length ? JSON.stringify(emails) : null,
          phone_numbers: phoneNumbers.length ? JSON.stringify(phoneNumbers) : null,
          in_good_standing: body.inGoodStanding ? 1 : 0,
        })
        .where('id', '=', propertyId)
        .execute()
    } catch {
      return c.json(
        {
          error: 'duplicate_address',
          message: 'That address is already listed for this election.',
        },
        409,
      )
    }
    return c.json({ saved: true })
  })

  routes.patch('/properties/:id/standing', async (c) => {
    const db = c.get('db')
    const body = await c.req
      .json<{ inGoodStanding?: boolean }>()
      .catch(() => ({}) as { inGoodStanding?: boolean })
    if (typeof body.inGoodStanding !== 'boolean') return c.json({ error: 'invalid_standing' }, 400)
    const property = await db
      .selectFrom('properties')
      .select(['id', 'election_id'])
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (!property) return c.json({ error: 'property_not_found' }, 404)
    const election = await db
      .selectFrom('elections')
      .select('status')
      .where('id', '=', property.election_id)
      .executeTakeFirst()
    if (election?.status === 'closed')
      return c.json(
        {
          error: 'election_closed',
          message: 'Voter eligibility cannot be edited in a closed election.',
        },
        409,
      )
    const result = await db
      .updateTable('properties')
      .set({ in_good_standing: body.inGoodStanding ? 1 : 0 })
      .where('id', '=', c.req.param('id'))
      .executeTakeFirst()
    if (Number(result.numUpdatedRows) === 0) return c.json({ error: 'property_not_found' }, 404)
    return c.json({ saved: true })
  })
  return routes
}
