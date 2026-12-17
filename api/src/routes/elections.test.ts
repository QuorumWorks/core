import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { sql } from 'kysely'
import { createApp } from '../app.js'
import { digest } from '../auth.js'
import { createNodeDatabase } from '../db/factory.js'
import { closeExpiredBallots } from '../scheduling.js'

test('election setup, proxy precedence, close, and anonymous results', async () => {
  const driver = process.env.TEST_DATABASE_DRIVER ?? 'sqlite'
  const url =
    driver === 'sqlite' ? ':memory:' : (process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL)
  const db = await createNodeDatabase(driver, url)
  if (driver === 'mysql') await sql.raw('SET FOREIGN_KEY_CHECKS=0').execute(db)
  else if (driver === 'sqlite') await sql.raw('PRAGMA foreign_keys=OFF').execute(db)
  await sql.raw('DROP TABLE IF EXISTS sessions').execute(db)
  await sql.raw('DROP TABLE IF EXISTS magic_links').execute(db)
  await sql.raw('DROP TABLE IF EXISTS admins').execute(db)
  await sql.raw('DROP TABLE IF EXISTS election_checkins').execute(db)
  await sql.raw('DROP TABLE IF EXISTS voter_verifications').execute(db)
  await sql.raw('DROP TABLE IF EXISTS votes').execute(db)
  await sql.raw('DROP TABLE IF EXISTS proxy_audit_log').execute(db)
  await sql.raw('DROP TABLE IF EXISTS proxy_assignments').execute(db)
  await sql.raw('DROP TABLE IF EXISTS properties').execute(db)
  await sql.raw('DROP TABLE IF EXISTS options').execute(db)
  await sql.raw('DROP TABLE IF EXISTS questions').execute(db)
  await sql.raw('DROP TABLE IF EXISTS ballots').execute(db)
  await sql.raw('DROP TABLE IF EXISTS elections').execute(db)
  if (driver === 'postgres')
    await sql
      .raw(
        'DROP TABLE IF EXISTS sessions, magic_links, admins, election_checkins, voter_verifications, votes, proxy_audit_log, proxy_assignments, properties, options, questions, ballots, elections, qw_migrations CASCADE',
      )
      .execute(db)
  if (driver === 'mysql') await sql.raw('SET FOREIGN_KEY_CHECKS=1').execute(db)
  if (driver === 'sqlite') await sql.raw('PRAGMA foreign_keys=ON').execute(db)
  const migrationsUrl = new URL('../../../../migrations/', import.meta.url)
  const migrationNames = (await readdir(migrationsUrl))
    .filter((name) => /^\d+_[a-z0-9_-]+\.sql$/i.test(name))
    .sort()
  for (const migrationName of migrationNames) {
    if (migrationName === '0004_proxy_assignment_scope.sql') {
      const tables = await db.introspection.getTables()
      const assignments = tables.find((table) => table.name === 'proxy_assignments')
      if (assignments?.columns.some((column) => column.name === 'proxy_scope')) continue
    }
    const migration = await readFile(new URL(migrationName, migrationsUrl), 'utf8')
    for (const statement of migration
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean))
      await sql.raw(statement).execute(db)
  }

  const adminId = crypto.randomUUID()
  const sessionToken = 'unit-test-session-token'
  const now = new Date().toISOString()
  await db
    .insertInto('admins')
    .values({ id: adminId, email: 'admin@example.test', role: 'admin', created_at: now })
    .execute()
  await db
    .insertInto('sessions')
    .values({
      id: crypto.randomUUID(),
      admin_id: adminId,
      token_hash: await digest(sessionToken),
      expires_at: new Date(Date.now() + 60000).toISOString(),
      created_at: now,
    })
    .execute()
  const app = createApp(db)
  const adminHeaders = { cookie: `qw_session=${sessionToken}`, 'content-type': 'application/json' }

  let deliveredText = ''
  const authApp = createApp(db, {
    email: { from: 'elections@example.test' },
    smtpSender: async (message) => {
      deliveredText = message.text
    },
  })
  const requestLink = await authApp.request('/api/v1/auth/request', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.test' }),
  })
  assert.equal(requestLink.status, 200)
  const magicToken = deliveredText.match(/token=([a-f0-9]{64})/)?.[1]
  assert.ok(magicToken)
  const verifyLink = await authApp.request('/api/v1/auth/verify', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: magicToken }),
  })
  assert.equal(verifyLink.status, 200)
  assert.match(verifyLink.headers.get('set-cookie') ?? '', /qw_session=/)
  const replayLink = await authApp.request('/api/v1/auth/verify', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: magicToken }),
  })
  assert.equal(replayLink.status, 401)
  const requestLoginCode = await authApp.request('/api/v1/auth/request', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.test' }),
  })
  assert.equal(requestLoginCode.status, 200)
  const loginCode = deliveredText.match(/\bL\d{3}-\d{4}\b/)?.[0]
  assert.ok(loginCode)
  assert.equal(
    (
      await authApp.request('/api/v1/auth/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'admin@example.test', code: loginCode.replace(/\D/g, '') }),
      })
    ).status,
    400,
  )
  assert.equal(
    (
      await authApp.request('/api/v1/auth/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'admin@example.test', code: loginCode }),
      })
    ).status,
    200,
  )

  const unauthorized = await app.request('/api/v1/elections')
  assert.equal(unauthorized.status, 401)

  const create = await app.request('/api/v1/elections', {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      name: 'Annual Meeting',
      description: 'Community election',
      meetingLink: 'https://meet.example.test/annual',
      meetingAt: new Date(Date.now() + 86400000).toISOString(),
      meetingLocation: 'Community clubhouse',
      proxiesEnabled: true,
      quorumOnlyProxiesEnabled: false,
      checkInEnabled: true,
    }),
  })
  assert.equal(create.status, 201)
  const { election } = (await create.json()) as {
    election: {
      id: string
      entry_code: string
      description: string
      meeting_link: string
      meeting_at: string
      meeting_location: string
      proxies_enabled: number
      quorum_only_proxies_enabled: number
      check_in_enabled: number
      ineligible_count_toward_quorum_enabled: number
    }
  }
  assert.equal(election.description, 'Community election')
  assert.equal(election.meeting_link, 'https://meet.example.test/annual')
  assert.equal(election.meeting_location, 'Community clubhouse')
  assert.equal(election.proxies_enabled, 1)
  assert.equal(election.quorum_only_proxies_enabled, 0)
  assert.equal(election.check_in_enabled, 1)
  assert.equal(election.ineligible_count_toward_quorum_enabled, 1)
  assert.match(election.entry_code, /^E[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{4}$/)
  const asyncCreate = await app.request('/api/v1/elections', {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      name: 'Online asynchronous vote',
      hosted: false,
      proxiesEnabled: true,
      quorumOnlyProxiesEnabled: true,
      checkInEnabled: true,
    }),
  })
  assert.equal(asyncCreate.status, 201)
  const { election: asyncElection } = (await asyncCreate.json()) as {
    election: {
      proxies_enabled: number
      quorum_only_proxies_enabled: number
      check_in_enabled: number
      meeting_link: string | null
      meeting_at: string | null
      meeting_location: string | null
    }
  }
  assert.equal(asyncElection.proxies_enabled, 0)
  assert.equal(asyncElection.quorum_only_proxies_enabled, 0)
  assert.equal(asyncElection.check_in_enabled, 0)
  assert.equal(asyncElection.meeting_link, null)
  assert.equal(asyncElection.meeting_at, null)
  assert.equal(asyncElection.meeting_location, null)

  const managerProxyElectionResponse = await app.request('/api/v1/elections', {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ name: 'Manager proxy after president assignment' }),
  })
  assert.equal(managerProxyElectionResponse.status, 201)
  const { election: managerProxyElection } = (await managerProxyElectionResponse.json()) as {
    election: { id: string }
  }
  const managerPrincipal = {
    id: crypto.randomUUID(),
    election_id: managerProxyElection.id,
    address: '101 Cedar Lane',
    in_good_standing: 1,
    created_at: now,
  }
  const managerProxy = {
    id: crypto.randomUUID(),
    election_id: managerProxyElection.id,
    address: '102 Cedar Lane',
    in_good_standing: 1,
    created_at: now,
  }
  const managerPresident = {
    id: crypto.randomUUID(),
    election_id: managerProxyElection.id,
    address: '103 Cedar Lane',
    in_good_standing: 1,
    created_at: now,
  }
  await db
    .insertInto('properties')
    .values([managerPrincipal, managerProxy, managerPresident])
    .execute()
  const setManagerElectionPresident = await app.request(
    `/api/v1/elections/${managerProxyElection.id}/president`,
    {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ propertyId: managerPresident.id }),
    },
  )
  assert.equal(setManagerElectionPresident.status, 200)
  const openManagerProxyElection = await app.request(
    `/api/v1/elections/${managerProxyElection.id}/open`,
    { method: 'POST', headers: adminHeaders },
  )
  assert.equal(openManagerProxyElection.status, 200)
  const managerAddedProxy = await app.request(
    `/api/v1/public/elections/${managerProxyElection.id}/proxies/${managerPrincipal.id}`,
    {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ proxyPropertyId: managerProxy.id }),
    },
  )
  assert.equal(managerAddedProxy.status, 200)
  const managerChangedExistingProxy = await app.request(
    `/api/v1/public/elections/${managerProxyElection.id}/proxies/${managerPrincipal.id}`,
    {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ proxyPropertyId: managerPresident.id }),
    },
  )
  assert.equal(managerChangedExistingProxy.status, 409)

  assert.equal(
    (await app.request(`/api/v1/public/elections/code/${election.entry_code}`)).status,
    409,
  )
  assert.equal(
    (
      await app.request(`/api/v1/public/elections/code/${election.entry_code}`, {
        headers: adminHeaders,
      })
    ).status,
    200,
  )
  assert.equal(
    (await app.request(`/api/v1/public/elections/code/${election.entry_code.slice(1)}`)).status,
    400,
  )
  const helperCodeResponse = await app.request(`/api/v1/elections/${election.id}/check-in-code`, {
    method: 'POST',
    headers: adminHeaders,
  })
  assert.equal(helperCodeResponse.status, 200)
  const { code: helperCode } = (await helperCodeResponse.json()) as { code: string }
  assert.match(helperCode, /^C\d{3}-\d{4}$/)
  const helperCodeResolution = await app.request('/api/v1/public/check-in/resolve', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code: helperCode }),
  })
  assert.equal(helperCodeResolution.status, 200)
  assert.equal(
    ((await helperCodeResolution.json()) as { electionId: string }).electionId,
    election.id,
  )
  assert.equal(
    (
      await app.request('/api/v1/public/check-in/resolve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: election.entry_code }),
      })
    ).status,
    400,
  )
  assert.equal(
    (
      await app.request(`/api/v1/public/elections/${election.id}/check-in/verify`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: helperCode }),
      })
    ).status,
    200,
  )
  assert.equal(
    (
      await app.request(`/api/v1/public/elections/${election.id}/check-in/verify`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: election.entry_code }),
      })
    ).status,
    400,
  )

  const owner = {
    id: crypto.randomUUID(),
    election_id: election.id,
    address: '12 Cedar Lane',
    access_code: '7K2M',
    in_good_standing: 1,
    created_at: now,
  }
  const proxy = {
    id: crypto.randomUUID(),
    election_id: election.id,
    address: '18 Birch Lane',
    access_code: '8K3M',
    in_good_standing: 1,
    created_at: now,
  }
  const auditOwner = {
    id: crypto.randomUUID(),
    election_id: election.id,
    address: '19 Maple Lane',
    access_code: '4J5K',
    in_good_standing: 1,
    created_at: now,
  }
  const preBallotOwner = {
    id: crypto.randomUUID(),
    election_id: election.id,
    address: '20 Aspen Lane',
    access_code: '9L4Q',
    in_good_standing: 1,
    created_at: now,
  }
  const blocked = {
    id: crypto.randomUUID(),
    election_id: election.id,
    address: '22 Ash Lane',
    access_code: '6P8R',
    in_good_standing: 0,
    created_at: now,
  }
  await db
    .insertInto('properties')
    .values([owner, proxy, auditOwner, preBallotOwner, blocked])
    .execute()
  const ineligibleQuorum = await app.request(`/api/v1/elections/${election.id}/quorum`, {
    headers: adminHeaders,
  })
  assert.equal(ineligibleQuorum.status, 200)
  assert.equal(
    ((await ineligibleQuorum.json()) as { quorum: { eligibleCount: number } }).quorum.eligibleCount,
    5,
  )
  const disableIneligibleQuorum = await app.request(
    `/api/v1/elections/${election.id}/ineligible-count-toward-quorum-enabled`,
    {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ enabled: false }),
    },
  )
  assert.equal(disableIneligibleQuorum.status, 200)
  const eligibleOnlyQuorum = await app.request(`/api/v1/elections/${election.id}/quorum`, {
    headers: adminHeaders,
  })
  assert.equal(
    ((await eligibleOnlyQuorum.json()) as { quorum: { eligibleCount: number } }).quorum
      .eligibleCount,
    4,
  )
  const enableIneligibleQuorum = await app.request(
    `/api/v1/elections/${election.id}/ineligible-count-toward-quorum-enabled`,
    {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ enabled: true }),
    },
  )
  assert.equal(enableIneligibleQuorum.status, 200)
  const homeownerEntry = await app.request(
    `/api/v1/public/elections/code/${election.entry_code}-7K2M`,
  )
  assert.equal(homeownerEntry.status, 409)
  const presidentSet = await app.request(`/api/v1/elections/${election.id}/president`, {
    method: 'PUT',
    headers: adminHeaders,
    body: JSON.stringify({ propertyId: proxy.id }),
  })
  assert.equal(presidentSet.status, 200)
  const ballotResponse = await app.request(`/api/v1/elections/${election.id}/ballots`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ name: 'Board seat' }),
  })
  assert.equal(ballotResponse.status, 201)
  const { ballot } = (await ballotResponse.json()) as { ballot: { id: string } }
  await app.request(`/api/v1/ballots/${ballot.id}/questions`, {
    method: 'PUT',
    headers: adminHeaders,
    body: JSON.stringify({
      questions: [{ prompt: 'Choose a candidate', options: ['Candidate A', 'Candidate B'] }],
    }),
  })
  const question = await db
    .selectFrom('questions')
    .selectAll()
    .where('ballot_id', '=', ballot.id)
    .executeTakeFirstOrThrow()
  const options = await db
    .selectFrom('options')
    .selectAll()
    .where('question_id', '=', question.id)
    .orderBy('position')
    .execute()
  const schedule = await app.request(`/api/v1/ballots/${ballot.id}/schedule`, {
    method: 'PUT',
    headers: adminHeaders,
    body: JSON.stringify({
      closeAt: new Date(Date.now() + 3600000).toISOString(),
      timezone: 'America/Denver',
    }),
  })
  assert.equal(schedule.status, 200)
  const invalidZone = await app.request(`/api/v1/ballots/${ballot.id}/schedule`, {
    method: 'PUT',
    headers: adminHeaders,
    body: JSON.stringify({
      closeAt: new Date(Date.now() + 3600000).toISOString(),
      timezone: 'Not/A_Timezone',
    }),
  })
  assert.equal(invalidZone.status, 400)
  await db.updateTable('elections').set({ status: 'draft' }).where('id', '=', election.id).execute()
  const genericPresidentChoice = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${owner.id}`,
    {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ proxyPropertyId: proxy.id }),
    },
  )
  assert.equal(genericPresidentChoice.status, 409)
  const assignment = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${owner.id}`,
    { method: 'PUT', headers: adminHeaders, body: JSON.stringify({ president: true }) },
  )
  assert.equal(assignment.status, 200)
  const quorumAfterProxyAssignment = await app.request(`/api/v1/elections/${election.id}/quorum`, {
    headers: adminHeaders,
  })
  assert.equal(quorumAfterProxyAssignment.status, 200)
  assert.equal(
    ((await quorumAfterProxyAssignment.json()) as { quorum: { representedCount: number } }).quorum
      .representedCount,
    1,
  )
  const checkInSummaryAfterProxyAssignment = await app.request(
    `/api/v1/elections/${election.id}/check-in-summary`,
    { headers: adminHeaders },
  )
  assert.equal(checkInSummaryAfterProxyAssignment.status, 200)
  const initialCheckInSummary = (
    (await checkInSummaryAfterProxyAssignment.json()) as {
      summary: { checkedInCount: number; proxySubmittedCount: number }
    }
  ).summary
  assert.equal(initialCheckInSummary.checkedInCount, 1)
  assert.equal(initialCheckInSummary.proxySubmittedCount, 1)
  const checkInProxyHome = await app.request(`/api/v1/elections/${election.id}/check-in`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ propertyId: owner.id }),
  })
  assert.equal(checkInProxyHome.status, 200)
  const deduplicatedCheckInSummary = await app.request(
    `/api/v1/elections/${election.id}/check-in-summary`,
    { headers: adminHeaders },
  )
  assert.equal(deduplicatedCheckInSummary.status, 200)
  const deduplicatedSummary = (
    (await deduplicatedCheckInSummary.json()) as {
      summary: { checkedInCount: number; entries: Array<{ source: string }> }
    }
  ).summary
  assert.equal(deduplicatedSummary.checkedInCount, 1)
  assert.equal(deduplicatedSummary.entries[0]?.source, 'both')
  const availableProxiesResponse = await app.request(
    `/api/v1/public/elections/${election.id}/proxy-voters/${proxy.id}`,
  )
  assert.equal(availableProxiesResponse.status, 200)
  const availableProxies = (await availableProxiesResponse.json()) as {
    proxies: Array<{ id: string; address: string; eligibleToVote: number }>
  }
  assert.deepEqual(availableProxies.proxies, [
    { id: owner.id, address: owner.address, eligibleToVote: 1 },
  ])
  const homeownerChange = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${owner.id}`,
    {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ proxyPropertyId: blocked.id }),
    },
  )
  assert.equal(homeownerChange.status, 409)
  const unchangedAssignment = await db
    .selectFrom('proxy_assignments')
    .select(['proxy_property_id', 'is_president'])
    .where('principal_property_id', '=', owner.id)
    .executeTakeFirstOrThrow()
  assert.deepEqual(unchangedAssignment, { proxy_property_id: null, is_president: 1 })
  const adminSelfAssignment = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${owner.id}`,
    { method: 'PUT', headers: adminHeaders, body: JSON.stringify({ proxyPropertyId: owner.id }) },
  )
  assert.equal(adminSelfAssignment.status, 409)
  const adminChange = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${owner.id}`,
    {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ proxyPropertyId: auditOwner.id }),
    },
  )
  assert.equal(adminChange.status, 200)
  const adminRestore = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${owner.id}`,
    { method: 'PUT', headers: adminHeaders, body: JSON.stringify({ president: true }) },
  )
  assert.equal(adminRestore.status, 200)

  const homeownerAuditAssignment = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${auditOwner.id}`,
    {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ president: true }),
    },
  )
  assert.equal(homeownerAuditAssignment.status, 409)
  const adminAuditAssignment = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${auditOwner.id}`,
    { method: 'PUT', headers: adminHeaders, body: JSON.stringify({ president: true }) },
  )
  assert.equal(adminAuditAssignment.status, 200)
  const presidentProxyList = await app.request(
    `/api/v1/public/elections/${election.id}/proxy-voters/${proxy.id}`,
  )
  const presidentProxyOptions = (await presidentProxyList.json()) as {
    proxies: Array<{ id: string; address: string }>
  }
  assert.deepEqual(
    presidentProxyOptions.proxies.map((item) => item.id).sort(),
    [owner.id, auditOwner.id].sort(),
  )
  const homeownerRevoke = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${auditOwner.id}`,
    { method: 'DELETE' },
  )
  assert.equal(homeownerRevoke.status, 403)
  const adminRevoke = await app.request(
    `/api/v1/elections/${election.id}/proxies/${auditOwner.id}`,
    { method: 'DELETE', headers: adminHeaders },
  )
  assert.equal(adminRevoke.status, 200)
  const auditResponse = await app.request(`/api/v1/elections/${election.id}/proxy-audit`, {
    headers: adminHeaders,
  })
  assert.equal(auditResponse.status, 200)
  const audit = (await auditResponse.json()) as {
    events: Array<{
      action: string
      actor_type: string
      actor_admin_email: string | null
      principal_address: string
    }>
  }
  assert.ok(
    audit.events.some(
      (event) =>
        event.action === 'assigned' &&
        event.actor_type === 'admin' &&
        event.principal_address === owner.address,
    ),
  )

  assert.ok(
    audit.events.some(
      (event) =>
        event.action === 'changed' &&
        event.actor_type === 'admin' &&
        event.actor_admin_email === 'admin@example.test',
    ),
  )
  assert.ok(
    audit.events.some(
      (event) =>
        event.action === 'revoked' &&
        event.actor_type === 'admin' &&
        event.actor_admin_email === 'admin@example.test',
    ),
  )

  const cleanupElectionResponse = await app.request('/api/v1/elections', {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ name: 'Address cleanup audit' }),
  })
  assert.equal(cleanupElectionResponse.status, 201)
  const { election: cleanupElection } = (await cleanupElectionResponse.json()) as {
    election: { id: string }
  }
  const cleanupOwner = {
    id: crypto.randomUUID(),
    election_id: cleanupElection.id,
    address: '30 Spruce Lane',
    in_good_standing: 1,
    created_at: now,
  }
  const cleanupProxy = {
    id: crypto.randomUUID(),
    election_id: cleanupElection.id,
    address: '31 Spruce Lane',
    in_good_standing: 1,
    created_at: now,
  }
  await db.insertInto('properties').values([cleanupOwner, cleanupProxy]).execute()
  const cleanupAssignment = await app.request(
    `/api/v1/public/elections/${cleanupElection.id}/proxies/${cleanupOwner.id}`,
    {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ proxyPropertyId: cleanupProxy.id }),
    },
  )
  assert.equal(cleanupAssignment.status, 200)
  const removeAddresses = await app.request(`/api/v1/elections/${cleanupElection.id}/properties`, {
    method: 'DELETE',
    headers: adminHeaders,
  })
  assert.equal(removeAddresses.status, 200)
  const cleanupAudit = await db
    .selectFrom('proxy_audit_log')
    .selectAll()
    .where('election_id', '=', cleanupElection.id)
    .execute()
  assert.equal(cleanupAudit.length, 2)
  assert.ok(
    cleanupAudit.some(
      (event) =>
        event.action === 'revoked' &&
        event.actor_type === 'admin' &&
        event.actor_admin_email === 'admin@example.test' &&
        event.principal_address === cleanupOwner.address &&
        event.previous_proxy === cleanupProxy.address,
    ),
  )
  const openElection = await app.request(`/api/v1/elections/${election.id}/open`, {
    method: 'POST',
    headers: adminHeaders,
  })
  assert.equal(openElection.status, 200)
  const homeownerEntryAfterOpen = await app.request(
    `/api/v1/public/elections/code/${election.entry_code}-7K2M`,
  )
  assert.equal(homeownerEntryAfterOpen.status, 200)
  assert.equal(
    ((await homeownerEntryAfterOpen.json()) as { property: { id: string } }).property.id,
    owner.id,
  )
  const missingHomeownerCode = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${preBallotOwner.id}`,
    {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ president: true }),
    },
  )
  assert.equal(missingHomeownerCode.status, 403)
  const proxyBeforeFirstBallot = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${preBallotOwner.id}`,
    {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        president: true,
        homeownerCode: preBallotOwner.access_code,
        electronicSignatureAccepted: true,
      }),
    },
  )
  assert.equal(proxyBeforeFirstBallot.status, 200)
  const homeownerProxyEvent = await db
    .selectFrom('proxy_audit_log')
    .select(['actor_type', 'action'])
    .where('election_id', '=', election.id)
    .where('principal_property_id', '=', preBallotOwner.id)
    .executeTakeFirstOrThrow()
  assert.deepEqual(homeownerProxyEvent, { actor_type: 'homeowner', action: 'assigned' })
  const open = await app.request(`/api/v1/ballots/${ballot.id}/open`, {
    method: 'POST',
    headers: adminHeaders,
  })
  assert.equal(open.status, 200)
  await db
    .updateTable('properties')
    .set({ in_good_standing: 0 })
    .where('id', '=', proxy.id)
    .execute()
  const proxyAfterFirstBallot = await app.request(
    `/api/v1/public/elections/${election.id}/proxies/${preBallotOwner.id}`,
    {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ proxyPropertyId: auditOwner.id }),
    },
  )
  assert.equal(proxyAfterFirstBallot.status, 409)

  const initialVoterStatus = await app.request(
    `/api/v1/public/ballots/${ballot.id}/voter-status/${proxy.id}`,
  )
  assert.equal(initialVoterStatus.status, 200)
  const initialIdentities = (
    (await initialVoterStatus.json()) as {
      identities: Array<{ id: string; hasVoted: boolean; canVote: boolean }>
    }
  ).identities
  assert.deepEqual(
    initialIdentities.map((identity) => identity.id).sort(),
    [proxy.id, owner.id, preBallotOwner.id].sort(),
  )
  assert.ok(initialIdentities.every((identity) => !identity.hasVoted))
  assert.equal(initialIdentities.find((identity) => identity.id === proxy.id)?.canVote, false)
  assert.equal(initialIdentities.find((identity) => identity.id === owner.id)?.canVote, true)

  const unverifiedAdminVote = await app.request(`/api/v1/public/ballots/${ballot.id}/votes`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      propertyId: auditOwner.id,
      selections: [{ questionId: question.id, optionIds: [options[0]!.id] }],
    }),
  })
  assert.equal(unverifiedAdminVote.status, 403)
  const adminVote = await app.request(`/api/v1/public/ballots/${ballot.id}/votes`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      propertyId: auditOwner.id,
      homeownerCode: auditOwner.access_code,
      selections: [{ questionId: question.id, optionIds: [options[0]!.id] }],
    }),
  })
  assert.equal(adminVote.status, 200)
  const statusAfterDirectVote = await app.request(
    `/api/v1/public/ballots/${ballot.id}/voter-status/${auditOwner.id}`,
  )
  const directIdentity = (
    (await statusAfterDirectVote.json()) as {
      identities: Array<{
        id: string
        hasVoted: boolean
        submittedByProxy: boolean
        canVote: boolean
      }>
    }
  ).identities.find((identity) => identity.id === auditOwner.id)
  assert.deepEqual(directIdentity, {
    id: auditOwner.id,
    address: auditOwner.address,
    isOwn: true,
    canVote: true,
    hasVoted: true,
    submittedByProxy: false,
  })

  const blockedVote = await app.request(`/api/v1/public/ballots/${ballot.id}/votes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      propertyId: blocked.id,
      homeownerCode: blocked.access_code,
      selections: [{ questionId: question.id, optionIds: [options[0]!.id] }],
    }),
  })
  assert.equal(blockedVote.status, 403)

  const proxyVote = await app.request(`/api/v1/public/ballots/${ballot.id}/votes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      propertyId: owner.id,
      actorPropertyId: proxy.id,
      homeownerCode: proxy.access_code,
      selections: [{ questionId: question.id, optionIds: [options[0]!.id] }],
    }),
  })
  assert.equal(proxyVote.status, 200)
  const repeatedProxyVote = await app.request(`/api/v1/public/ballots/${ballot.id}/votes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      propertyId: owner.id,
      actorPropertyId: proxy.id,
      homeownerCode: proxy.access_code,
      selections: [{ questionId: question.id, optionIds: [options[1]!.id] }],
    }),
  })
  assert.equal(repeatedProxyVote.status, 409)
  const ownerVote = await app.request(`/api/v1/public/ballots/${ballot.id}/votes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      propertyId: owner.id,
      homeownerCode: owner.access_code,
      selections: [{ questionId: question.id, optionIds: [options[1]!.id] }],
    }),
  })
  assert.equal(ownerVote.status, 200)
  const repeatedOwnerVote = await app.request(`/api/v1/public/ballots/${ballot.id}/votes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      propertyId: owner.id,
      homeownerCode: owner.access_code,
      selections: [{ questionId: question.id, optionIds: [options[0]!.id] }],
    }),
  })
  assert.equal(repeatedOwnerVote.status, 409)
  const statusAfterOwnerOverride = await app.request(
    `/api/v1/public/ballots/${ballot.id}/voter-status/${proxy.id}`,
  )
  const overriddenIdentity = (
    (await statusAfterOwnerOverride.json()) as {
      identities: Array<{
        id: string
        hasVoted: boolean
        submittedByProxy: boolean
        canVote: boolean
      }>
    }
  ).identities.find((identity) => identity.id === owner.id)
  assert.deepEqual(overriddenIdentity, {
    id: owner.id,
    address: owner.address,
    isOwn: false,
    canVote: true,
    hasVoted: true,
    submittedByProxy: false,
  })
  const lateProxyVote = await app.request(`/api/v1/public/ballots/${ballot.id}/votes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      propertyId: owner.id,
      actorPropertyId: proxy.id,
      homeownerCode: proxy.access_code,
      selections: [{ questionId: question.id, optionIds: [options[0]!.id] }],
    }),
  })
  assert.equal(lateProxyVote.status, 409)

  const frozen = await app.request(`/api/v1/ballots/${ballot.id}/questions`, {
    method: 'PUT',
    headers: adminHeaders,
    body: JSON.stringify({ questions: [{ prompt: 'Edited', options: ['A', 'B'] }] }),
  })
  assert.equal(frozen.status, 409)
  await app.request(`/api/v1/ballots/${ballot.id}/close`, { method: 'POST', headers: adminHeaders })

  const result = await app.request(`/api/v1/public/ballots/${ballot.id}/results`, {
    headers: adminHeaders,
  })
  assert.equal(result.status, 200)
  const resultText = await result.text()
  assert.match(resultText, /Candidate B/)
  assert.doesNotMatch(resultText, /Cedar|Birch|property_id|selection_id/)

  const closedVote = await app.request(`/api/v1/public/ballots/${ballot.id}/votes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      propertyId: owner.id,
      selections: [{ questionId: question.id, optionIds: [options[0]!.id] }],
    }),
  })
  assert.equal(closedVote.status, 409)

  const scheduledBallot = {
    id: crypto.randomUUID(),
    election_id: election.id,
    name: 'Scheduled close check',
    status: 'open' as const,
    close_at: new Date(Date.now() - 60_000).toISOString(),
    timezone: 'America/Denver',
    opened_at: now,
    closed_at: null,
    created_at: now,
  }
  await db.insertInto('ballots').values(scheduledBallot).execute()
  assert.equal(await closeExpiredBallots(db), 1)
  const closedScheduled = await db
    .selectFrom('ballots')
    .select('status')
    .where('id', '=', scheduledBallot.id)
    .executeTakeFirstOrThrow()
  assert.equal(closedScheduled.status, 'closed')
  await db.destroy()
})
