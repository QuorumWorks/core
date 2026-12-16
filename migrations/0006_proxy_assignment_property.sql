ALTER TABLE proxy_assignments
ADD COLUMN proxy_property_id VARCHAR(36) NULL REFERENCES properties(id) ON DELETE CASCADE;
