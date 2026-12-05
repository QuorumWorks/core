CREATE TABLE admins (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  role VARCHAR(24) NOT NULL,
  created_at VARCHAR(40) NOT NULL
);

CREATE TABLE elections (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  description TEXT NULL,
  entry_code VARCHAR(9) NOT NULL UNIQUE,
  status VARCHAR(16) NOT NULL DEFAULT 'draft',
  president_property_id VARCHAR(36) NULL,
  quorum_percentage INTEGER NOT NULL DEFAULT 50,
  check_in_code_hash VARCHAR(128) NULL,
  check_in_enabled INTEGER NOT NULL DEFAULT 1,
  meeting_link VARCHAR(2048) NULL,
  meeting_at VARCHAR(40) NULL,
  meeting_location VARCHAR(500) NULL,
  proxies_enabled INTEGER NOT NULL DEFAULT 1,
  quorum_only_proxies_enabled INTEGER NOT NULL DEFAULT 1,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL
);

CREATE TABLE properties (
  id VARCHAR(36) PRIMARY KEY,
  election_id VARCHAR(36) NOT NULL,
  address VARCHAR(255) NOT NULL,
  mailing_address VARCHAR(500) NULL,
  owner_name VARCHAR(255) NULL,
  raw_import_data TEXT NULL,
  access_code VARCHAR(4) NULL,
  in_good_standing INTEGER NOT NULL DEFAULT 1,
  emails TEXT NULL,
  phone_numbers TEXT NULL,
  created_at VARCHAR(40) NOT NULL,
  FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE,
  UNIQUE (election_id, address)
);

CREATE TABLE ballots (
  id VARCHAR(36) PRIMARY KEY,
  election_id VARCHAR(36) NOT NULL,
  name VARCHAR(160) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'draft',
  close_at VARCHAR(40) NULL,
  timezone VARCHAR(80) NULL,
  opened_at VARCHAR(40) NULL,
  closed_at VARCHAR(40) NULL,
  created_at VARCHAR(40) NOT NULL,
  FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE
);

CREATE TABLE questions (
  id VARCHAR(36) PRIMARY KEY,
  ballot_id VARCHAR(36) NOT NULL,
  prompt TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  max_selections INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (ballot_id) REFERENCES ballots(id) ON DELETE CASCADE
);

CREATE TABLE options (
  id VARCHAR(36) PRIMARY KEY,
  question_id VARCHAR(36) NOT NULL,
  label VARCHAR(255) NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);

CREATE TABLE votes (
  id VARCHAR(36) PRIMARY KEY,
  ballot_id VARCHAR(36) NOT NULL,
  property_id VARCHAR(36) NOT NULL,
  selection_id VARCHAR(36) NOT NULL,
  question_id VARCHAR(36) NOT NULL,
  option_id VARCHAR(36) NOT NULL,
  submitted_by_proxy INTEGER NOT NULL DEFAULT 0,
  app_version VARCHAR(64) NOT NULL DEFAULT 'unknown',
  server_version VARCHAR(64) NOT NULL DEFAULT 'unknown',
  frontend_version VARCHAR(64) NOT NULL DEFAULT 'unknown',
  server_git_hash VARCHAR(12) NOT NULL DEFAULT 'unknown',
  frontend_git_hash VARCHAR(12) NOT NULL DEFAULT 'unknown',
  created_at VARCHAR(40) NOT NULL,
  FOREIGN KEY (ballot_id) REFERENCES ballots(id) ON DELETE CASCADE,
  FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
  FOREIGN KEY (option_id) REFERENCES options(id) ON DELETE CASCADE
);

CREATE TABLE proxy_assignments (
  id VARCHAR(36) PRIMARY KEY,
  election_id VARCHAR(36) NOT NULL,
  principal_property_id VARCHAR(36) NOT NULL,
  proxy_property_id VARCHAR(36) NULL,
  is_president INTEGER NOT NULL DEFAULT 0,
  proxy_scope VARCHAR(20) NOT NULL DEFAULT 'voting',
  created_at VARCHAR(40) NOT NULL,
  FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE,
  FOREIGN KEY (principal_property_id) REFERENCES properties(id) ON DELETE CASCADE,
  FOREIGN KEY (proxy_property_id) REFERENCES properties(id) ON DELETE CASCADE,
  UNIQUE (election_id, principal_property_id)
);

CREATE TABLE proxy_audit_log (
  id VARCHAR(36) PRIMARY KEY,
  election_id VARCHAR(36) NOT NULL,
  principal_property_id VARCHAR(36) NOT NULL,
  principal_address VARCHAR(255) NOT NULL,
  action VARCHAR(32) NOT NULL,
  actor_type VARCHAR(16) NOT NULL,
  actor_admin_id VARCHAR(36) NULL,
  actor_admin_email VARCHAR(255) NULL,
  previous_proxy VARCHAR(255) NULL,
  new_proxy VARCHAR(255) NULL,
  created_at VARCHAR(40) NOT NULL,
  FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE
);

CREATE TABLE voter_verifications (
  id VARCHAR(36) PRIMARY KEY,
  election_id VARCHAR(36) NOT NULL,
  property_id VARCHAR(36) NOT NULL,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  expires_at VARCHAR(40) NOT NULL,
  created_at VARCHAR(40) NOT NULL,
  FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE,
  FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
);


CREATE TABLE election_checkins (
  id VARCHAR(36) PRIMARY KEY,
  election_id VARCHAR(36) NOT NULL,
  property_id VARCHAR(36) NOT NULL,
  checked_in_at VARCHAR(40) NOT NULL,
  helper_name VARCHAR(120) NULL,
  FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE CASCADE,
  FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  UNIQUE (election_id, property_id)
);

CREATE TABLE magic_links (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(24) NOT NULL,
  token_hash VARCHAR(128) NOT NULL,
  code_hash VARCHAR(64) NULL,
  code_attempts INTEGER NOT NULL DEFAULT 0,
  expires_at VARCHAR(40) NOT NULL,
  used_at VARCHAR(40) NULL
);

CREATE TABLE sessions (
  id VARCHAR(36) PRIMARY KEY,
  admin_id VARCHAR(36) NOT NULL,
  token_hash VARCHAR(128) NOT NULL,
  expires_at VARCHAR(40) NOT NULL,
  created_at VARCHAR(40) NOT NULL,
  FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);

CREATE INDEX ballots_election_idx ON ballots(election_id);
CREATE INDEX election_checkins_election_idx ON election_checkins(election_id);
CREATE INDEX magic_links_email_code_idx ON magic_links(email, code_hash);
CREATE INDEX magic_links_token_idx ON magic_links(token_hash);
CREATE INDEX options_question_idx ON options(question_id);
CREATE UNIQUE INDEX properties_election_access_code_idx ON properties(election_id, access_code);
CREATE INDEX properties_election_idx ON properties(election_id);
CREATE INDEX proxy_audit_election_time_idx ON proxy_audit_log(election_id, created_at);
CREATE INDEX questions_ballot_idx ON questions(ballot_id);
CREATE INDEX sessions_token_idx ON sessions(token_hash);
CREATE INDEX voter_verifications_property_idx ON voter_verifications(election_id, property_id, expires_at);
CREATE INDEX votes_ballot_idx ON votes(ballot_id);
CREATE INDEX votes_property_ballot_idx ON votes(property_id, ballot_id);
