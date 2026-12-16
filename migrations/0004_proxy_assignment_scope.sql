ALTER TABLE proxy_assignments
ADD COLUMN proxy_scope VARCHAR(20) NOT NULL DEFAULT 'voting';
