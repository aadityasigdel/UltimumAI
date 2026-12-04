CREATE TABLE provider_permission_records (
  id TEXT PRIMARY KEY,
  provider_id TEXT COLLATE BINARY NOT NULL,
  capability_id TEXT COLLATE BINARY NOT NULL,
  jurisdiction TEXT COLLATE BINARY NOT NULL,
  account_scope TEXT COLLATE BINARY NOT NULL,
  service_scope TEXT COLLATE BINARY NOT NULL,
  feature_scope TEXT COLLATE BINARY NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (
    provider_id,
    capability_id,
    jurisdiction,
    account_scope,
    service_scope,
    feature_scope
  )
);

CREATE TABLE provider_permission_reviews (
  id TEXT PRIMARY KEY,
  permission_record_id TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  provider_id TEXT COLLATE BINARY NOT NULL,
  capability_id TEXT COLLATE BINARY NOT NULL,
  jurisdiction TEXT COLLATE BINARY NOT NULL,
  account_scope TEXT COLLATE BINARY NOT NULL,
  service_scope TEXT COLLATE BINARY NOT NULL,
  feature_scope TEXT COLLATE BINARY NOT NULL,
  status TEXT COLLATE BINARY NOT NULL,
  source_title TEXT,
  source_reference TEXT,
  source_version TEXT,
  effective_date TEXT,
  reviewer TEXT NOT NULL,
  reviewed_at TEXT NOT NULL,
  restrictions TEXT NOT NULL,
  next_review TEXT,
  recorded_at TEXT NOT NULL,
  FOREIGN KEY(permission_record_id) REFERENCES provider_permission_records(id),
  UNIQUE(permission_record_id, sequence)
);

CREATE TABLE provider_capability_reviews (
  id TEXT PRIMARY KEY,
  permission_record_id TEXT NOT NULL,
  provider_id TEXT COLLATE BINARY NOT NULL,
  capability_id TEXT COLLATE BINARY NOT NULL,
  jurisdiction TEXT COLLATE BINARY NOT NULL,
  account_scope TEXT COLLATE BINARY NOT NULL,
  service_scope TEXT COLLATE BINARY NOT NULL,
  feature_scope TEXT COLLATE BINARY NOT NULL,
  level TEXT COLLATE BINARY NOT NULL,
  tested_application_version TEXT NOT NULL,
  tested_platform TEXT NOT NULL,
  tested_os_version TEXT NOT NULL,
  tested_architecture TEXT NOT NULL,
  tested_electron_version TEXT NOT NULL,
  evidence_reference TEXT NOT NULL,
  observation_date TEXT NOT NULL,
  limitations TEXT NOT NULL,
  last_verified_at TEXT NOT NULL,
  reviewer TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  FOREIGN KEY(permission_record_id) REFERENCES provider_permission_records(id)
);

CREATE TRIGGER reject_permission_record_update BEFORE UPDATE ON provider_permission_records
BEGIN
  SELECT RAISE(ABORT, 'Permission evidence records are append-only');
END;
CREATE TRIGGER reject_permission_record_delete BEFORE DELETE ON provider_permission_records
BEGIN
  SELECT RAISE(ABORT, 'Permission evidence records are append-only');
END;
CREATE TRIGGER reject_permission_review_update BEFORE UPDATE ON provider_permission_reviews
BEGIN
  SELECT RAISE(ABORT, 'Permission reviews are append-only');
END;
CREATE TRIGGER reject_permission_review_delete BEFORE DELETE ON provider_permission_reviews
BEGIN
  SELECT RAISE(ABORT, 'Permission reviews are append-only');
END;
CREATE TRIGGER reject_capability_review_update BEFORE UPDATE ON provider_capability_reviews
BEGIN
  SELECT RAISE(ABORT, 'Capability reviews are append-only');
END;
CREATE TRIGGER reject_capability_review_delete BEFORE DELETE ON provider_capability_reviews
BEGIN
  SELECT RAISE(ABORT, 'Capability reviews are append-only');
END;
