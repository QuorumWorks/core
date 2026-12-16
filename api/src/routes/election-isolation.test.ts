import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { sql } from 'kysely'
import { createApp } from '../app.js'
import { digest } from '../auth.js'
import { createNodeDatabase } from '../db/factory.js'

test('election reads isolate linked properties and votes across elections', async () => {
  const db = await createNodeDatabase('sqlite', ':memory:')
  try {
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

    const now = new Date().toISOString()
    const electionIds = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()]
    const entryCodes = ['EAAA-AAAA', 'EAAA-AAAB', 'EAAA-AAAC']
    for (let index = 0; index < electionIds.length; index += 1) {
      await db
        .insertInto('elections')
        .values({
          id: electionIds[index]!,
          name: `Election ${index + 1}`,
          description: null,
          entry_code: entryCodes[index]!,
          status: index === 2 ? 'draft' : 'active',
          president_property_id: null,
          quorum_percentage: 100,
          check_in_enabled: 1,
          proxies_enabled: 1,
          quorum_only_proxies_enabled: 1,
          ineligible_count_toward_quorum_enabled: 1,
          self_service_proxies_enabled: 1,
          meeting_link: null,
          created_at: now,
          updated_at: now,
        })
        .execute()
    }

    const addresses = [
      '100 Repeated Address Lane',
      '200 Repeated Address Lane',
      '300 Repeated Address Lane',
    ]
    const properties = await Promise.all(
      electionIds.map(async (electionId, electionIndex) => {
        const rows = addresses.map((address, addressIndex) => ({
          id: crypto.randomUUID(),
          election_id: electionId,
          address,
          owner_name: `Owner E${electionIndex + 1} A${addressIndex + 1}`,
          access_code: `${electionIndex + 1}${addressIndex + 1}AB`,
          in_good_standing: 1,
          created_at: now,
        }))
        await db.insertInto('properties').values(rows).execute()
        return rows
      }),
    )
    const [first, second, third] = properties
    assert.ok(first && second && third)
    const [firstOwner, firstProxy, firstThird] = first
    const [secondOwner, secondProxy, secondThird] = second
    const [, thirdProxy] = third
    assert.ok(
      firstOwner &&
        firstProxy &&
        firstThird &&
        secondOwner &&
        secondProxy &&
        secondThird &&
        thirdProxy,
    )

    const helperCode = 'C1234567'
    await db
      .updateTable('elections')
      .set({
        president_property_id: firstProxy.id,
        check_in_code_hash: await digest(helperCode),
      })
      .where('id', '=', electionIds[0]!)
      .execute()

    // Deliberately insert cross-election links to represent legacy or malformed rows.
    await db
      .insertInto('proxy_assignments')
      .values([
        {
          id: crypto.randomUUID(),
          election_id: electionIds[0]!,
          principal_property_id: secondOwner.id,
          proxy_property_id: firstProxy.id,
          is_president: 0,
          proxy_scope: 'voting',
          created_at: now,
        },
        {
          id: crypto.randomUUID(),
          election_id: electionIds[0]!,
          principal_property_id: firstOwner.id,
          proxy_property_id: secondProxy.id,
          is_president: 0,
          proxy_scope: 'voting',
          created_at: now,
        },
        {
          id: crypto.randomUUID(),
          election_id: electionIds[0]!,
          principal_property_id: firstThird.id,
          proxy_property_id: thirdProxy.id,
          is_president: 0,
          proxy_scope: 'voting',
          created_at: now,
        },
        {
          id: crypto.randomUUID(),
          election_id: electionIds[0]!,
          principal_property_id: secondThird.id,
          proxy_property_id: null,
          is_president: 1,
          proxy_scope: 'voting',
          created_at: now,
        },
      ])
      .execute()
    await db
      .insertInto('election_checkins')
      .values({
        id: crypto.randomUUID(),
        election_id: electionIds[0]!,
        property_id: secondOwner.id,
        checked_in_at: now,
      })
      .execute()

    const ballotId = crypto.randomUUID()
    const openBallotId = crypto.randomUUID()
    const questionId = crypto.randomUUID()
    const optionId = crypto.randomUUID()
    await db
      .insertInto('ballots')
      .values([
        {
          id: ballotId,
          election_id: electionIds[0]!,
          name: 'Election One Ballot',
          status: 'closed',
          close_at: null,
          timezone: null,
          opened_at: now,
          closed_at: now,
          created_at: now,
        },
        {
          id: openBallotId,
          election_id: electionIds[0]!,
          name: 'Election One Open Ballot',
          status: 'open',
          close_at: null,
          timezone: null,
          opened_at: now,
          closed_at: null,
          created_at: now,
        },
      ])
      .execute()
    await db
      .insertInto('questions')
      .values({
        id: questionId,
        ballot_id: ballotId,
        prompt: 'Choose one',
        position: 0,
        max_selections: 1,
      })
      .execute()
    await db
      .insertInto('options')
      .values({ id: optionId, question_id: questionId, label: 'Option One', position: 0 })
      .execute()
    await db
      .insertInto('votes')
      .values([
        {
          id: crypto.randomUUID(),
          ballot_id: ballotId,
          property_id: firstOwner.id,
          selection_id: crypto.randomUUID(),
          question_id: questionId,
          option_id: optionId,
          submitted_by_proxy: 0,
          app_version: 'test',
          server_version: 'test',
          frontend_version: 'test',
          server_git_hash: 'test',
          frontend_git_hash: 'test',
          created_at: now,
        },
        {
          id: crypto.randomUUID(),
          ballot_id: ballotId,
          property_id: secondOwner.id,
          selection_id: crypto.randomUUID(),
          question_id: questionId,
          option_id: optionId,
          submitted_by_proxy: 0,
          app_version: 'test',
          server_version: 'test',
          frontend_version: 'test',
          server_git_hash: 'test',
          frontend_git_hash: 'test',
          created_at: now,
        },
      ])
      .execute()

    const adminId = crypto.randomUUID()
    const sessionToken = 'election-isolation-session'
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
        expires_at: new Date(Date.now() + 60_000).toISOString(),
        created_at: now,
      })
      .execute()

    const app = createApp(db)
    const adminHeaders = {
      cookie: `qw_session=${sessionToken}`,
      'content-type': 'application/json',
    }
    const electionId = electionIds[0]!

    const proxyListResponse = await app.request(`/api/v1/elections/${electionId}/proxies`, {
      headers: adminHeaders,
    })
    assert.equal(proxyListResponse.status, 200)
    const proxyList = (await proxyListResponse.json()) as {
      assignments: Array<{ principal_address: string; proxy_address: string | null }>
    }
    assert.equal(proxyList.assignments.length, 2)
    assert.ok(
      proxyList.assignments.every(
        (assignment) => !assignment.principal_address.includes('Owner E2'),
      ),
    )
    assert.ok(proxyList.assignments.every((assignment) => assignment.proxy_address === null))

    const quorumResponse = await app.request(`/api/v1/elections/${electionId}/quorum`, {
      headers: adminHeaders,
    })
    assert.equal(quorumResponse.status, 200)
    const quorum = (await quorumResponse.json()) as { quorum: { representedCount: number } }
    assert.equal(quorum.quorum.representedCount, 1)

    const summaryResponse = await app.request(`/api/v1/elections/${electionId}/check-in-summary`, {
      headers: adminHeaders,
    })
    assert.equal(summaryResponse.status, 200)
    const summary = (await summaryResponse.json()) as {
      summary: { entries: Array<{ ownerName: string | null }> }
    }
    assert.ok(summary.summary.entries.every((entry) => !entry.ownerName?.includes('Owner E2')))

    const publicStatusResponse = await app.request(
      `/api/v1/public/elections/${electionId}/check-in/status`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: helperCode }),
      },
    )
    assert.equal(publicStatusResponse.status, 200)
    const publicStatus = (await publicStatusResponse.json()) as {
      entries: Array<{ ownerName: string | null }>
    }
    assert.ok(publicStatus.entries.every((entry) => !entry.ownerName?.includes('Owner E2')))

    const proxyVotersResponse = await app.request(
      `/api/v1/public/elections/${electionId}/proxy-voters/${firstProxy.id}`,
    )
    assert.equal(proxyVotersResponse.status, 200)
    const proxyVoters = (await proxyVotersResponse.json()) as {
      proxies: Array<{ address: string }>
    }
    assert.deepEqual(proxyVoters.proxies, [])

    const voterStatusResponse = await app.request(
      `/api/v1/public/ballots/${openBallotId}/voter-status/${firstProxy.id}`,
    )
    assert.equal(voterStatusResponse.status, 200)
    const voterStatus = (await voterStatusResponse.json()) as {
      identities: Array<{ id: string; address: string }>
    }
    assert.deepEqual(voterStatus.identities, [
      {
        id: firstProxy.id,
        address: firstProxy.address,
        canVote: true,
        isOwn: true,
        hasVoted: false,
        submittedByProxy: false,
      },
    ])

    const assignmentResponse = await app.request(
      `/api/v1/public/elections/${electionId}/proxies/${firstOwner.id}`,
    )
    assert.equal(assignmentResponse.status, 200)
    const assignment = (await assignmentResponse.json()) as {
      assignment: { proxy_address: string | null }
    }
    assert.equal(assignment.assignment.proxy_address, null)

    const votersResponse = await app.request(`/api/v1/ballots/${ballotId}/voters`, {
      headers: adminHeaders,
    })
    assert.equal(votersResponse.status, 200)
    const voters = (await votersResponse.json()) as {
      voters: Array<{ address: string }>
    }
    assert.equal(voters.voters.length, 1)
    assert.equal(voters.voters[0]?.address, firstOwner.address)

    const resultsResponse = await app.request(`/api/v1/public/ballots/${ballotId}/results`, {
      headers: adminHeaders,
    })
    assert.equal(resultsResponse.status, 200)
    const results = (await resultsResponse.json()) as {
      results: Array<{ options: Array<{ label: string; votes: number }> }>
    }
    assert.equal(results.results[0]?.options[0]?.votes, 1)

    const deletionResponse = await app.request(`/api/v1/elections/${electionIds[2]}/properties`, {
      method: 'DELETE',
      headers: adminHeaders,
    })
    assert.equal(deletionResponse.status, 409)
    assert.equal(
      ((await deletionResponse.json()) as { error: string }).error,
      'cross_election_reference_detected',
    )
    const retainedAssignment = await db
      .selectFrom('proxy_assignments')
      .select('id')
      .where('proxy_property_id', '=', thirdProxy.id)
      .executeTakeFirst()
    assert.ok(retainedAssignment)
  } finally {
    await db.destroy()
  }
})
