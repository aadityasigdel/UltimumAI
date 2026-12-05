CREATE TABLE context_capsule_revision_details (
  revision_id TEXT PRIMARY KEY
    REFERENCES context_capsule_revisions(id) ON DELETE CASCADE,
  user_text TEXT NOT NULL,
  omissions_json TEXT NOT NULL,
  truncations_json TEXT NOT NULL
);

CREATE TABLE context_capsule_source_snapshots (
  source_ref_id TEXT PRIMARY KEY
    REFERENCES context_capsule_sources(id) ON DELETE CASCADE,
  source_label TEXT NOT NULL,
  provenance_json TEXT NOT NULL,
  content_snapshot TEXT NOT NULL,
  rendered_block TEXT NOT NULL,
  redacted_block TEXT NOT NULL
);

CREATE TABLE capsule_handoff_records (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  capsule_id TEXT NOT NULL,
  revision_id TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('copy', 'export')),
  snapshot_sha256 TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (capsule_id, project_id)
    REFERENCES context_capsules(id, project_id) ON DELETE CASCADE,
  FOREIGN KEY (revision_id, project_id)
    REFERENCES context_capsule_revisions(id, project_id) ON DELETE CASCADE
);

CREATE TRIGGER context_capsule_revisions_immutable
BEFORE UPDATE ON context_capsule_revisions
WHEN NEW.id <> OLD.id
  OR NEW.capsule_id <> OLD.capsule_id
  OR NEW.project_id <> OLD.project_id
  OR NEW.revision <> OLD.revision
  OR NEW.created_at <> OLD.created_at
  OR (
    NEW.content <> OLD.content
    AND NOT (
      NEW.review_state = 'redacted'
      AND EXISTS (
        SELECT 1
        FROM context_capsule_sources s
        JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
        WHERE s.revision_id = OLD.id
          AND s.deletion_state = 'deleted'
          AND d.content_snapshot <> ''
          AND NEW.content = replace(
            replace(OLD.content, d.rendered_block, d.redacted_block),
            d.content_snapshot,
            '[Deleted source content redacted]'
          )
      )
    )
  )
  OR (
    NEW.review_state <> OLD.review_state
    AND NEW.content = OLD.content
    AND NEW.review_state <> 'reviewed'
  )
BEGIN
  SELECT RAISE(ABORT, 'capsule revisions are immutable except for redaction');
END;

CREATE TRIGGER context_capsule_revisions_no_delete
BEFORE DELETE ON context_capsule_revisions
BEGIN
  SELECT RAISE(ABORT, 'capsule revisions are immutable');
END;

CREATE TRIGGER context_capsule_revision_details_immutable
BEFORE UPDATE ON context_capsule_revision_details
WHEN NEW.revision_id <> OLD.revision_id
  OR (
    (NEW.user_text <> OLD.user_text
      OR NEW.omissions_json <> OLD.omissions_json
      OR NEW.truncations_json <> OLD.truncations_json)
    AND NOT EXISTS (
      SELECT 1
      FROM context_capsule_sources s
      JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
      WHERE s.revision_id = OLD.revision_id
        AND s.deletion_state = 'deleted'
        AND d.content_snapshot <> ''
        AND NEW.user_text = replace(OLD.user_text, d.content_snapshot, '[Deleted source content redacted]')
        AND NEW.omissions_json = (
          SELECT json_group_array(value)
          FROM (
            SELECT replace(j.value, d.content_snapshot, '[Deleted source content redacted]') AS value
            FROM json_each(OLD.omissions_json) j ORDER BY CAST(j.key AS INTEGER)
          )
        )
        AND NEW.truncations_json = (
          SELECT json_group_array(value)
          FROM (
            SELECT replace(j.value, d.content_snapshot, '[Deleted source content redacted]') AS value
            FROM json_each(OLD.truncations_json) j ORDER BY CAST(j.key AS INTEGER)
          )
        )
    )
  )
BEGIN
  SELECT RAISE(ABORT, 'capsule revision details are immutable');
END;

CREATE TRIGGER context_capsule_revision_details_no_delete
BEFORE DELETE ON context_capsule_revision_details
BEGIN
  SELECT RAISE(ABORT, 'capsule revision details are immutable');
END;

CREATE TRIGGER context_capsule_sources_immutable
BEFORE UPDATE ON context_capsule_sources
WHEN NEW.id <> OLD.id
  OR NEW.revision_id <> OLD.revision_id
  OR NEW.project_id <> OLD.project_id
  OR NEW.source_type <> OLD.source_type
  OR NEW.source_id <> OLD.source_id
  OR NEW.source_revision IS NOT OLD.source_revision
  OR NEW.position <> OLD.position
  OR (NEW.deletion_state <> OLD.deletion_state
    AND NOT (OLD.deletion_state = 'available' AND NEW.deletion_state = 'deleted'))
BEGIN
  SELECT RAISE(ABORT, 'capsule source provenance is immutable');
END;

CREATE TRIGGER context_capsule_sources_no_delete
BEFORE DELETE ON context_capsule_sources
BEGIN
  SELECT RAISE(ABORT, 'capsule source provenance is immutable');
END;

CREATE TRIGGER context_capsule_source_snapshots_immutable
BEFORE UPDATE ON context_capsule_source_snapshots
WHEN NEW.source_ref_id <> OLD.source_ref_id
  OR NEW.source_label <> OLD.source_label
  OR NEW.provenance_json <> OLD.provenance_json
  OR NEW.redacted_block <> OLD.redacted_block
  OR NOT (
    NEW.content_snapshot = OLD.content_snapshot
    AND NEW.rendered_block = OLD.rendered_block
    OR NEW.content_snapshot = ''
    AND NEW.rendered_block = NEW.redacted_block
    AND EXISTS (
      SELECT 1 FROM context_capsule_sources s
      WHERE s.id = NEW.source_ref_id AND s.deletion_state = 'deleted'
    )
  )
BEGIN
  SELECT RAISE(ABORT, 'capsule source snapshots are immutable except for redaction');
END;

CREATE TRIGGER context_capsule_source_snapshots_no_delete
BEFORE DELETE ON context_capsule_source_snapshots
BEGIN
  SELECT RAISE(ABORT, 'capsule source snapshots are immutable');
END;

CREATE TRIGGER capsule_handoff_records_immutable
BEFORE UPDATE ON capsule_handoff_records
BEGIN
  SELECT RAISE(ABORT, 'capsule handoff records are immutable');
END;

CREATE TRIGGER capsule_handoff_records_no_delete
BEFORE DELETE ON capsule_handoff_records
BEGIN
  SELECT RAISE(ABORT, 'capsule handoff records are immutable');
END;

CREATE TRIGGER capsule_redact_deleted_memory
AFTER UPDATE OF status ON memory_items
WHEN OLD.status = 'active' AND NEW.status = 'deleted'
BEGIN
  UPDATE context_capsule_sources SET deletion_state = 'deleted'
  WHERE source_type = 'memory' AND source_id = NEW.id;
  UPDATE context_capsule_revision_details
  SET user_text = replace(user_text,
    (SELECT d.content_snapshot
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revision_details.revision_id
       AND s.source_type = 'memory' AND s.source_id = NEW.id),
    '[Deleted source content redacted]'),
    omissions_json = (
      SELECT json_group_array(value)
      FROM (
        SELECT replace(j.value, d.content_snapshot, '[Deleted source content redacted]') AS value
        FROM context_capsule_sources s
        JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
        JOIN json_each(context_capsule_revision_details.omissions_json) j
        WHERE s.revision_id = context_capsule_revision_details.revision_id
          AND s.source_type = 'memory' AND s.source_id = NEW.id
        ORDER BY CAST(j.key AS INTEGER)
      )
    ),
    truncations_json = (
      SELECT json_group_array(value)
      FROM (
        SELECT replace(j.value, d.content_snapshot, '[Deleted source content redacted]') AS value
        FROM context_capsule_sources s
        JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
        JOIN json_each(context_capsule_revision_details.truncations_json) j
        WHERE s.revision_id = context_capsule_revision_details.revision_id
          AND s.source_type = 'memory' AND s.source_id = NEW.id
        ORDER BY CAST(j.key AS INTEGER)
      )
    )
  WHERE revision_id IN (
    SELECT revision_id FROM context_capsule_sources
    WHERE source_type = 'memory' AND source_id = NEW.id
  );
  UPDATE context_capsule_revisions
  SET content = replace(replace(content,
    (SELECT d.rendered_block
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revisions.id
       AND s.source_type = 'memory' AND s.source_id = NEW.id),
    (SELECT d.redacted_block
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revisions.id
       AND s.source_type = 'memory' AND s.source_id = NEW.id)),
    (SELECT d.content_snapshot
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revisions.id
       AND s.source_type = 'memory' AND s.source_id = NEW.id),
    '[Deleted source content redacted]'),
    review_state = 'redacted'
  WHERE id IN (
    SELECT revision_id FROM context_capsule_sources
    WHERE source_type = 'memory' AND source_id = NEW.id
  );
  UPDATE context_capsule_source_snapshots
  SET content_snapshot = '', rendered_block = redacted_block
  WHERE source_ref_id IN (
    SELECT id FROM context_capsule_sources
    WHERE source_type = 'memory' AND source_id = NEW.id
  );
END;

CREATE TRIGGER capsule_redact_deleted_skill
AFTER UPDATE OF status ON skills
WHEN OLD.status = 'active' AND NEW.status = 'deleted'
BEGIN
  UPDATE context_capsule_sources SET deletion_state = 'deleted'
  WHERE source_type = 'skill' AND source_id = NEW.id;
  UPDATE context_capsule_revision_details
  SET user_text = replace(user_text,
    (SELECT d.content_snapshot
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revision_details.revision_id
       AND s.source_type = 'skill' AND s.source_id = NEW.id),
    '[Deleted source content redacted]'),
    omissions_json = (
      SELECT json_group_array(value)
      FROM (
        SELECT replace(j.value, d.content_snapshot, '[Deleted source content redacted]') AS value
        FROM context_capsule_sources s
        JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
        JOIN json_each(context_capsule_revision_details.omissions_json) j
        WHERE s.revision_id = context_capsule_revision_details.revision_id
          AND s.source_type = 'skill' AND s.source_id = NEW.id
        ORDER BY CAST(j.key AS INTEGER)
      )
    ),
    truncations_json = (
      SELECT json_group_array(value)
      FROM (
        SELECT replace(j.value, d.content_snapshot, '[Deleted source content redacted]') AS value
        FROM context_capsule_sources s
        JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
        JOIN json_each(context_capsule_revision_details.truncations_json) j
        WHERE s.revision_id = context_capsule_revision_details.revision_id
          AND s.source_type = 'skill' AND s.source_id = NEW.id
        ORDER BY CAST(j.key AS INTEGER)
      )
    )
  WHERE revision_id IN (
    SELECT revision_id FROM context_capsule_sources
    WHERE source_type = 'skill' AND source_id = NEW.id
  );
  UPDATE context_capsule_revisions
  SET content = replace(replace(content,
    (SELECT d.rendered_block
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revisions.id
       AND s.source_type = 'skill' AND s.source_id = NEW.id),
    (SELECT d.redacted_block
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revisions.id
       AND s.source_type = 'skill' AND s.source_id = NEW.id)),
    (SELECT d.content_snapshot
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revisions.id
       AND s.source_type = 'skill' AND s.source_id = NEW.id),
    '[Deleted source content redacted]'),
    review_state = 'redacted'
  WHERE id IN (
    SELECT revision_id FROM context_capsule_sources
    WHERE source_type = 'skill' AND source_id = NEW.id
  );
  UPDATE context_capsule_source_snapshots
  SET content_snapshot = '', rendered_block = redacted_block
  WHERE source_ref_id IN (
    SELECT id FROM context_capsule_sources
    WHERE source_type = 'skill' AND source_id = NEW.id
  );
END;

CREATE TRIGGER capsule_redact_deleted_conversation
BEFORE DELETE ON conversations
BEGIN
  UPDATE context_capsule_sources SET deletion_state = 'deleted'
  WHERE source_type = 'conversation' AND source_id = OLD.id;
  UPDATE context_capsule_revision_details
  SET user_text = replace(user_text,
    (SELECT d.content_snapshot
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revision_details.revision_id
       AND s.source_type = 'conversation' AND s.source_id = OLD.id),
    '[Deleted source content redacted]'),
    omissions_json = (
      SELECT json_group_array(value)
      FROM (
        SELECT replace(j.value, d.content_snapshot, '[Deleted source content redacted]') AS value
        FROM context_capsule_sources s
        JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
        JOIN json_each(context_capsule_revision_details.omissions_json) j
        WHERE s.revision_id = context_capsule_revision_details.revision_id
          AND s.source_type = 'conversation' AND s.source_id = OLD.id
        ORDER BY CAST(j.key AS INTEGER)
      )
    ),
    truncations_json = (
      SELECT json_group_array(value)
      FROM (
        SELECT replace(j.value, d.content_snapshot, '[Deleted source content redacted]') AS value
        FROM context_capsule_sources s
        JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
        JOIN json_each(context_capsule_revision_details.truncations_json) j
        WHERE s.revision_id = context_capsule_revision_details.revision_id
          AND s.source_type = 'conversation' AND s.source_id = OLD.id
        ORDER BY CAST(j.key AS INTEGER)
      )
    )
  WHERE revision_id IN (
    SELECT revision_id FROM context_capsule_sources
    WHERE source_type = 'conversation' AND source_id = OLD.id
  );
  UPDATE context_capsule_revisions
  SET content = replace(replace(content,
    (SELECT d.rendered_block
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revisions.id
       AND s.source_type = 'conversation' AND s.source_id = OLD.id),
    (SELECT d.redacted_block
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revisions.id
       AND s.source_type = 'conversation' AND s.source_id = OLD.id)),
    (SELECT d.content_snapshot
     FROM context_capsule_sources s
     JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
     WHERE s.revision_id = context_capsule_revisions.id
       AND s.source_type = 'conversation' AND s.source_id = OLD.id),
    '[Deleted source content redacted]'),
    review_state = 'redacted'
  WHERE id IN (
    SELECT revision_id FROM context_capsule_sources
    WHERE source_type = 'conversation' AND source_id = OLD.id
  );
  UPDATE context_capsule_source_snapshots
  SET content_snapshot = '', rendered_block = redacted_block
  WHERE source_ref_id IN (
    SELECT id FROM context_capsule_sources
    WHERE source_type = 'conversation' AND source_id = OLD.id
  );
END;
