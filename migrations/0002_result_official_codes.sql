CREATE TABLE result_official_codes (
  id VARCHAR(36) PRIMARY KEY,
  ballot_id VARCHAR(36) NOT NULL UNIQUE,
  code_hash VARCHAR(64) NOT NULL UNIQUE,
  created_at VARCHAR(40) NOT NULL,
  FOREIGN KEY (ballot_id) REFERENCES ballots(id) ON DELETE CASCADE
);
