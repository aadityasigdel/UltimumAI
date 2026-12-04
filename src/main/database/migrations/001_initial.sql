CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_projects_status_updated
  ON projects(status, updated_at);

CREATE VIRTUAL TABLE IF NOT EXISTS projects_fts USING fts5(
  project_id UNINDEXED,
  name
);

CREATE TRIGGER IF NOT EXISTS projects_fts_insert
AFTER INSERT ON projects BEGIN
  INSERT INTO projects_fts(project_id, name)
  VALUES (NEW.id, NEW.name);
END;

CREATE TRIGGER IF NOT EXISTS projects_fts_update
AFTER UPDATE OF name ON projects BEGIN
  DELETE FROM projects_fts WHERE project_id = OLD.id;
  INSERT INTO projects_fts(project_id, name)
  VALUES (NEW.id, NEW.name);
END;

CREATE TRIGGER IF NOT EXISTS projects_fts_delete
AFTER DELETE ON projects BEGIN
  DELETE FROM projects_fts WHERE project_id = OLD.id;
END;
