ALTER TABLE elections
ADD COLUMN self_service_proxies_enabled INTEGER NOT NULL DEFAULT 1;
