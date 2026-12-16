ALTER TABLE elections
ADD COLUMN ineligible_count_toward_quorum_enabled INTEGER NOT NULL DEFAULT 1;
