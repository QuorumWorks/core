import { sql, type Kysely } from 'kysely'
import type { Database } from './db/types.js'

export type ElectionQuorum = {
  percentage: number
  homeownerCount: number
  eligibleCount: number
  representedCount: number
  representedPercentage: number
  requiredCount: number
  reached: boolean
}

export async function getElectionQuorum(
  db: Kysely<Database>,
  electionId: string,
): Promise<ElectionQuorum | null> {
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
  if (!election) return null

  const homeowners = await db
    .selectFrom('properties')
    .select(['id', 'in_good_standing'])
    .where('properties.election_id', '=', electionId)
    .execute()
  const votedProperties = await db
    .selectFrom('votes')
    .innerJoin('ballots', 'ballots.id', 'votes.ballot_id')
    .innerJoin('properties', 'properties.id', 'votes.property_id')
    .select('votes.property_id')
    .distinct()
    .where('ballots.election_id', '=', electionId)
    .where('properties.election_id', '=', electionId)
    .execute()
  const proxyRepresentedProperties = await db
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
    .select('proxy_assignments.principal_property_id')
    .where('proxy_assignments.election_id', '=', electionId)
    .where('principal.election_id', '=', electionId)
    .where(
      sql<boolean>`(proxy_assignments.proxy_property_id IS NULL OR proxy.election_id = ${electionId})`,
    )
    .where(sql<boolean>`(
          (${Number(election.proxies_enabled === 1)} = 1
            AND proxy_scope = 'voting')
          OR (${Number(election.quorum_only_proxies_enabled === 1)} = 1
            AND proxy_scope = 'quorum_only')
        )`)
    .where(
      sql<boolean>`(${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR principal.in_good_standing = 1)`,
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
    .where('checked_in_property.election_id', '=', electionId)
    .where(
      sql<boolean>`(${Number(election.ineligible_count_toward_quorum_enabled === 1)} = 1 OR checked_in_property.in_good_standing = 1)`,
    )
    .execute()

  const eligibleIds = new Set(
    homeowners
      .filter(
        (property) =>
          election.ineligible_count_toward_quorum_enabled === 1 || property.in_good_standing === 1,
      )
      .map((property) => property.id),
  )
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
  return {
    percentage: election.quorum_percentage,
    homeownerCount: homeowners.length,
    eligibleCount,
    representedCount: represented.size,
    representedPercentage: eligibleCount ? Math.floor((represented.size / eligibleCount) * 100) : 0,
    requiredCount,
    reached: eligibleCount > 0 && represented.size >= requiredCount,
  }
}
