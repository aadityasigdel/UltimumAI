CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  origin TEXT NOT NULL CHECK (origin = 'user_import'),
  metadata_status TEXT NOT NULL CHECK (metadata_status IN ('complete', 'partial', 'absent')),
  provider TEXT,
  source TEXT,
  source_timestamp TEXT,
  actor TEXT,
  imported_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (id, project_id)
);

CREATE INDEX idx_conversations_project_created
  ON conversations(project_id, created_at);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
  speaker TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (conversation_id, ordinal),
  FOREIGN KEY (conversation_id, project_id)
    REFERENCES conversations(id, project_id) ON DELETE CASCADE
);

CREATE INDEX idx_messages_project_conversation
  ON messages(project_id, conversation_id, ordinal);

CREATE TABLE memory_items (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  attribution TEXT,
  source_timestamp TEXT,
  current_version INTEGER NOT NULL CHECK (current_version > 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleted')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  UNIQUE (id, project_id)
);

CREATE INDEX idx_memory_items_project_status
  ON memory_items(project_id, status, updated_at);

CREATE TABLE memory_versions (
  id TEXT PRIMARY KEY,
  memory_id TEXT NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK (version > 0),
  content TEXT NOT NULL,
  source TEXT NOT NULL,
  attribution TEXT,
  source_timestamp TEXT,
  actor TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (memory_id, version),
  FOREIGN KEY (memory_id, project_id)
    REFERENCES memory_items(id, project_id) ON DELETE CASCADE
);

CREATE INDEX idx_memory_versions_project_item
  ON memory_versions(project_id, memory_id, version);

CREATE TRIGGER memory_versions_immutable
BEFORE UPDATE ON memory_versions
BEGIN
  SELECT RAISE(ABORT, 'memory versions are immutable');
END;

CREATE TRIGGER memory_versions_no_delete
BEFORE DELETE ON memory_versions
BEGIN
  SELECT RAISE(ABORT, 'memory versions are immutable');
END;

CREATE VIRTUAL TABLE memory_fts USING fts5(
  memory_id UNINDEXED,
  project_id UNINDEXED,
  content
);

CREATE TRIGGER memory_fts_delete
AFTER UPDATE OF status ON memory_items
WHEN OLD.status = 'active' AND NEW.status = 'deleted'
BEGIN
  DELETE FROM memory_fts WHERE memory_id = OLD.id;
END;

CREATE TABLE context_capsules (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  current_revision INTEGER NOT NULL CHECK (current_revision > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (id, project_id)
);

CREATE TABLE context_capsule_revisions (
  id TEXT PRIMARY KEY,
  capsule_id TEXT NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL CHECK (revision > 0),
  content TEXT NOT NULL,
  review_state TEXT NOT NULL DEFAULT 'unreviewed'
    CHECK (review_state IN ('unreviewed', 'reviewed', 'redacted')),
  created_at TEXT NOT NULL,
  UNIQUE (capsule_id, revision),
  UNIQUE (id, project_id),
  FOREIGN KEY (capsule_id, project_id)
    REFERENCES context_capsules(id, project_id) ON DELETE CASCADE
);

CREATE TABLE context_capsule_sources (
  id TEXT PRIMARY KEY,
  revision_id TEXT NOT NULL REFERENCES context_capsule_revisions(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL,
  source_id TEXT NOT NULL,
  source_revision TEXT,
  position INTEGER NOT NULL CHECK (position >= 0),
  deletion_state TEXT NOT NULL DEFAULT 'available'
    CHECK (deletion_state IN ('available', 'deleted')),
  FOREIGN KEY (revision_id, project_id)
    REFERENCES context_capsule_revisions(id, project_id) ON DELETE CASCADE
);

CREATE TABLE skills (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  source TEXT NOT NULL,
  publisher TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleted')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (id, project_id)
);

CREATE TABLE skill_versions (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK (version > 0),
  instruction_content TEXT NOT NULL,
  imported_at TEXT NOT NULL,
  actor TEXT,
  UNIQUE (skill_id, version),
  FOREIGN KEY (skill_id, project_id)
    REFERENCES skills(id, project_id) ON DELETE CASCADE
);

CREATE TABLE mcp_server_configs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  transport TEXT NOT NULL CHECK (transport IN ('stdio', 'streamable_http')),
  endpoint TEXT,
  credential_ref TEXT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled = 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (id, project_id)
);

CREATE TABLE mcp_executions (
  id TEXT PRIMARY KEY,
  server_id TEXT NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (
    status IN ('started', 'completed', 'failed', 'cancelled', 'indeterminate')
  ),
  started_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (server_id, project_id)
    REFERENCES mcp_server_configs(id, project_id) ON DELETE CASCADE
);

CREATE TABLE audit_events (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor TEXT,
  subject_type TEXT,
  subject_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_audit_events_project_created
  ON audit_events(project_id, created_at);

CREATE TABLE skill_metadata (
  skill_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  attribution TEXT,
  scope TEXT NOT NULL DEFAULT 'project'
    CHECK (scope = 'project'),
  FOREIGN KEY (skill_id, project_id)
    REFERENCES skills(id, project_id) ON DELETE CASCADE
);

CREATE TABLE skill_selections (
  project_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  skill_version_id TEXT NOT NULL,
  selected_at TEXT NOT NULL,
  PRIMARY KEY (project_id, skill_id),
  FOREIGN KEY (skill_id, project_id)
    REFERENCES skills(id, project_id) ON DELETE CASCADE
);

CREATE TRIGGER skill_versions_immutable
BEFORE UPDATE ON skill_versions
BEGIN
  SELECT RAISE(ABORT, 'skill versions are immutable');
END;

CREATE TRIGGER skill_versions_no_delete
BEFORE DELETE ON skill_versions
BEGIN
  SELECT RAISE(ABORT, 'skill versions are immutable');
END;
