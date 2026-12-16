import type { ColumnType, Generated } from 'kysely'

export type Timestamp = ColumnType<string, string | undefined, string>

export interface ElectionsTable {
  id: string
  name: string
  description: string | null
  entry_code: string
  status: 'draft' | 'active' | 'closed'
  president_property_id: string | null
  quorum_percentage: number
  check_in_enabled: number
  proxies_enabled: number
  quorum_only_proxies_enabled: number
  ineligible_count_toward_quorum_enabled: number
  self_service_proxies_enabled: number
  meeting_link: string | null
  meeting_at: Generated<string | null>
  meeting_location: Generated<string | null>
  check_in_code_hash: Generated<string | null>
  created_at: Timestamp
  updated_at: Timestamp
}

export interface BallotsTable {
  id: string
  election_id: string
  name: string
  status: 'draft' | 'open' | 'closed'
  close_at: string | null
  timezone: string | null
  opened_at: string | null
  closed_at: string | null
  created_at: Timestamp
}

export interface QuestionsTable {
  id: string
  ballot_id: string
  prompt: string
  position: number
  max_selections: number
}

export interface OptionsTable {
  id: string
  question_id: string
  label: string
  position: number
}

export interface PropertiesTable {
  id: string
  election_id: string
  address: string
  mailing_address: Generated<string | null>
  owner_name: Generated<string | null>
  raw_import_data: Generated<string | null>
  access_code: Generated<string | null>
  in_good_standing: number
  emails: Generated<string | null>
  phone_numbers: Generated<string | null>
  created_at: Timestamp
}

export interface ProxyAssignmentsTable {
  id: string
  election_id: string
  principal_property_id: string
  proxy_property_id: string | null
  is_president: number
  proxy_scope: 'voting' | 'quorum_only'
  created_at: Timestamp
}

export interface ProxyAuditLogTable {
  id: string
  election_id: string
  principal_property_id: string
  principal_address: string
  action: 'assigned' | 'changed' | 'revoked' | 'change_rejected'
  actor_type: 'homeowner' | 'admin' | 'representative'
  actor_admin_id: string | null
  actor_admin_email: string | null
  previous_proxy: string | null
  new_proxy: string | null
  created_at: Timestamp
}

export interface VotesTable {
  id: string
  ballot_id: string
  property_id: string
  selection_id: string
  question_id: string
  option_id: string
  submitted_by_proxy: number
  app_version: string
  server_version: string
  frontend_version: string
  server_git_hash: string
  frontend_git_hash: string
  created_at: Timestamp
}

export interface AdminsTable {
  id: string
  email: string
  role: 'admin' | 'representative'
  created_at: Timestamp
}

export interface MagicLinksTable {
  id: string
  email: string
  role: 'admin' | 'representative'
  token_hash: string
  code_hash: string | null
  code_attempts: Generated<number>
  expires_at: string
  used_at: string | null
}

export interface SessionsTable {
  id: string
  admin_id: string
  token_hash: string
  expires_at: string
  created_at: Timestamp
}

export interface VoterVerificationsTable {
  id: string
  election_id: string
  property_id: string
  token_hash: string
  expires_at: string
  created_at: Timestamp
}

export interface ResultOfficialCodesTable {
  id: string
  ballot_id: string
  code_hash: string
  created_at: string
}

export interface ElectionCheckinsTable {
  id: string
  election_id: string
  property_id: string
  helper_name: Generated<string | null>
  checked_in_at: string
}

export interface MigrationsTable {
  name: string
  applied_at: Timestamp
}

export interface Database {
  elections: ElectionsTable
  ballots: BallotsTable
  questions: QuestionsTable
  options: OptionsTable
  properties: PropertiesTable
  proxy_assignments: ProxyAssignmentsTable
  proxy_audit_log: ProxyAuditLogTable
  votes: VotesTable
  admins: AdminsTable
  magic_links: MagicLinksTable
  sessions: SessionsTable
  voter_verifications: VoterVerificationsTable
  result_official_codes: ResultOfficialCodesTable
  election_checkins: ElectionCheckinsTable
  qw_migrations: MigrationsTable
}

export type Election = Database['elections']
export type Ballot = Database['ballots']
