-- Who changed what. Every successful change made through the staff API
-- (/admin/...) is recorded automatically by src/middleware/audit.js. Append only.
CREATE TABLE audit_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_id BIGINT UNSIGNED NULL,
  method VARCHAR(8) NOT NULL,
  route VARCHAR(160) NOT NULL,
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(40) NULL,
  target_id BIGINT UNSIGNED NULL,
  details JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_audit_log_actor (actor_id, id),
  KEY idx_audit_log_target (target_type, target_id, id),
  KEY idx_audit_log_created (created_at),
  CONSTRAINT fk_audit_log_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
