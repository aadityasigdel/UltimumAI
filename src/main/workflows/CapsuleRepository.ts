import { createHash, randomUUID } from 'node:crypto'
import { DatabaseUnavailableError, ProjectOperationDeniedError } from '../database/errors.mjs'
import type { DatabaseEngine } from '../database/DatabaseEngine.mjs'

export type CapsuleSourceType = 'conversation' | 'memory' | 'skill'

export type CapsuleSourceSelection = {
  type: CapsuleSourceType
  id: string
}

export type CapsuleDraft = {
  name: string
  sources: CapsuleSourceSelection[]
  userText?: string
  omissions?: string[]
  truncations?: string[]
}

export type CapsuleEdit = {
  userText: string
  sources?: CapsuleSourceSelection[]
  omissions?: string[]
  truncations?: string[]
}

export type CapsuleSourceSnapshot = {
  id: string
  type: CapsuleSourceType
  sourceId: string
  sourceRevision: string
  label: string
  contentSnapshot: string
  deletionState: 'available' | 'deleted'
  provenance: Record<string, string | null>
}

export type CapsuleRevision = {
  id: string
  capsuleId: string
  projectId: string
  name: string
  revision: number
  content: string
  userText: string
  omissions: string[]
  truncations: string[]
  reviewState: 'unreviewed' | 'reviewed' | 'redacted'
  sources: CapsuleSourceSnapshot[]
  createdAt: string
}

export type CapsuleHandoffOperation = 'copy' | 'export'

export type CapsuleHandoffRecord = {
  id: string
  projectId: string
  capsuleId: string
  revisionId: string
  operation: CapsuleHandoffOperation
  snapshotSha256: string
  createdAt: string
}

export type CapsuleHandoff = {
  content: string
  record: CapsuleHandoffRecord
}

type ProjectRow = { status: string }

type CapsuleRow = {
  id: string
  project_id: string
  name: string
  current_revision: number
  created_at: string
  updated_at: string
}

type RevisionRow = {
  id: string
  capsule_id: string
  project_id: string
  name: string
  revision: number
  content: string
  review_state: CapsuleRevision['reviewState']
  created_at: string
  user_text: string
  omissions_json: string
  truncations_json: string
}

type SourceRow = {
  id: string
  source_type: CapsuleSourceType
  source_id: string
  source_revision: string
  source_label: string
  content_snapshot: string
  deletion_state: CapsuleSourceSnapshot['deletionState']
  provenance_json: string
}

type SourceDraft = {
  type: CapsuleSourceType
  id: string
  sourceRevision: string
  label: string
  contentSnapshot: string
  deletionState: CapsuleSourceSnapshot['deletionState']
  provenance: Record<string, string | null>
}

type ConversationRow = {
  id: string
  provider: string | null
  source: string | null
  source_timestamp: string | null
  actor: string | null
  imported_at: string
}

type MemoryRow = {
  id: string
  current_version: number
  source: string
  attribution: string | null
  source_timestamp: string | null
  version_id: string
  content: string
}

type SkillRow = {
  id: string
  name: string
  source: string
  publisher: string | null
  version_id: string
  version: number
  instruction_content: string
}

type MessageRow = {
  speaker: string
  content: string
}

type HandoffRow = {
  id: string
  project_id: string
  capsule_id: string
  revision_id: string
  operation: CapsuleHandoffOperation
  snapshot_sha256: string
  created_at: string
}

const idPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const maximumCapsuleCharacters = 500_000
const sourceTypes = new Set<CapsuleSourceType>(['conversation', 'memory', 'skill'])
const sensitiveFieldPattern =
  /^\s*["']?(?:provider[_ -]?(?:cookie|token|credential|secret)|set[_ -]?cookie|cookie|(?:access|refresh|id)[_ -]?token|token|credential|password|api[_ -]?key|authorization|mcp[_ -]?(?:credential|secret|token)|(?:provider[_ -]?)?session(?:[_ -]?(?:id|cookie|token|secret|credential|data|database))?)["']?\s*[:=]\s*/i
const bearerPattern = /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi
const recognizableTokenPattern =
  /\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{20,})\b/g

export class CapsuleRepository {
  private readonly database: DatabaseEngine

  constructor(database: DatabaseEngine) {
    this.database = database
  }

  create(projectId: string, input: CapsuleDraft): CapsuleRevision {
    this.requireProject(projectId)
    const draft = this.validateDraft(input)
    const capsuleId = randomUUID()
    const revisionId = randomUUID()
    const now = new Date().toISOString()
    const sources = draft.sources.map((selection) => this.captureSource(projectId, selection))
    const content = this.assemble(draft.userText, sources, draft.omissions, draft.truncations)

    try {
      this.database.transaction(() => {
        this.database.prepare(
          `INSERT INTO context_capsules(id, project_id, name, current_revision, created_at, updated_at)
           VALUES (?, ?, ?, 1, ?, ?)`
        ).run(capsuleId, projectId, draft.name, now, now)
        this.insertRevision(
          revisionId,
          capsuleId,
          projectId,
          draft.name,
          1,
          content,
          draft.userText,
          draft.omissions,
          draft.truncations,
          sources,
          now
        )
      })
      const revision = this.getRevision(projectId, capsuleId, 1)
      if (!revision) throw new DatabaseUnavailableError()
      return revision
    } catch (error) {
      this.rethrow(error)
    }
  }

  edit(projectId: string, capsuleId: string, input: CapsuleEdit): CapsuleRevision {
    this.requireProject(projectId)
    this.validateId(capsuleId)
    const edit = this.validateEdit(input)
    const current = this.getCurrentRevision(projectId, capsuleId)
    if (!current) throw new ProjectOperationDeniedError()

    const sources =
      edit.sources === undefined
        ? current.sources.map((source) => ({
            type: source.type,
            id: source.sourceId,
            sourceRevision: source.sourceRevision,
            label: source.label,
            contentSnapshot: source.contentSnapshot,
            deletionState: source.deletionState,
            provenance: source.provenance
          }))
        : edit.sources.map((selection) => this.captureSource(projectId, selection))
    const revisionId = randomUUID()
    const revisionNumber = current.revision + 1
    const now = new Date().toISOString()
    const content = this.assemble(edit.userText, sources, edit.omissions, edit.truncations)

    try {
      this.database.transaction(() => {
        const updated = this.database.prepare(
          `UPDATE context_capsules SET current_revision = ?, updated_at = ?
           WHERE id = ? AND project_id = ? AND current_revision = ?`
        ).run(revisionNumber, now, capsuleId, projectId, current.revision)
        if (updated.changes !== 1) throw new ProjectOperationDeniedError()
        this.insertRevision(
          revisionId,
          capsuleId,
          projectId,
          current.name,
          revisionNumber,
          content,
          edit.userText,
          edit.omissions,
          edit.truncations,
          sources,
          now
        )
      })
      const revision = this.getRevision(projectId, capsuleId, revisionNumber)
      if (!revision) throw new DatabaseUnavailableError()
      return revision
    } catch (error) {
      this.rethrow(error)
    }
  }

  getRevision(
    projectId: string,
    capsuleId: string,
    revisionNumber: number
  ): CapsuleRevision | null {
    this.requireProject(projectId)
    this.validateId(capsuleId)
    if (!Number.isInteger(revisionNumber) || revisionNumber < 1) {
      throw new ProjectOperationDeniedError()
    }
    try {
      const owner = this.database.prepare<{ project_id: string }>(
        'SELECT project_id FROM context_capsules WHERE id = ?'
      ).get(capsuleId)
      if (!owner) return null
      if (owner.project_id !== projectId) throw new ProjectOperationDeniedError()
      const row = this.database.prepare<RevisionRow>(
        `SELECT r.id, r.capsule_id, r.project_id, c.name, r.revision,
                r.content, r.review_state, r.created_at,
                d.user_text, d.omissions_json, d.truncations_json
         FROM context_capsule_revisions r
         JOIN context_capsules c ON c.id = r.capsule_id AND c.project_id = r.project_id
         JOIN context_capsule_revision_details d ON d.revision_id = r.id
         WHERE r.capsule_id = ? AND r.project_id = ? AND r.revision = ?`
      ).get(capsuleId, projectId, revisionNumber)
      return row ? this.toRevision(row) : null
    } catch (error) {
      this.rethrow(error)
    }
  }

  review(projectId: string, capsuleId: string, revisionId: string): CapsuleRevision {
    this.requireProject(projectId)
    this.validateId(capsuleId)
    this.validateId(revisionId)
    try {
      const result = this.database.prepare(
        `UPDATE context_capsule_revisions SET review_state = 'reviewed'
         WHERE id = ? AND capsule_id = ? AND project_id = ?`
      ).run(revisionId, capsuleId, projectId)
      if (result.changes !== 1) throw new ProjectOperationDeniedError()
      const row = this.database.prepare<{ revision: number }>(
        'SELECT revision FROM context_capsule_revisions WHERE id = ? AND project_id = ?'
      ).get(revisionId, projectId)
      if (!row) throw new ProjectOperationDeniedError()
      const revision = this.getRevision(projectId, capsuleId, row.revision)
      if (!revision) throw new DatabaseUnavailableError()
      return revision
    } catch (error) {
      this.rethrow(error)
    }
  }

  handoff(
    projectId: string,
    capsuleId: string,
    revisionId: string,
    operation: CapsuleHandoffOperation
  ): CapsuleHandoff {
    this.requireProject(projectId)
    this.validateId(capsuleId)
    this.validateId(revisionId)
    if (operation !== 'copy' && operation !== 'export') {
      throw new ProjectOperationDeniedError()
    }
    const revisionNumber = this.database.prepare<{ revision: number; review_state: string }>(
      `SELECT revision, review_state FROM context_capsule_revisions
       WHERE id = ? AND capsule_id = ? AND project_id = ?`
    ).get(revisionId, capsuleId, projectId)
    if (!revisionNumber || revisionNumber.review_state !== 'reviewed') {
      throw new ProjectOperationDeniedError()
    }
    const revision = this.getRevision(projectId, capsuleId, revisionNumber.revision)
    if (!revision || revision.reviewState !== 'reviewed') {
      throw new ProjectOperationDeniedError()
    }

    const now = new Date().toISOString()
    const recordId = randomUUID()
    const snapshotSha256 = createHash('sha256').update(revision.content, 'utf8').digest('hex')
    try {
      this.database.transaction(() => {
        this.database.prepare(
          `INSERT INTO capsule_handoff_records(
            id, project_id, capsule_id, revision_id, operation, snapshot_sha256, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(recordId, projectId, capsuleId, revision.id, operation, snapshotSha256, now)
        this.database.prepare(
          `INSERT INTO audit_events(
            id, project_id, event_type, actor, subject_type, subject_id, created_at
          ) VALUES (?, ?, ?, 'user', 'capsule_revision', ?, ?)`
        ).run(randomUUID(), projectId, `capsule_${operation}`, revision.id, now)
      })
      return {
        content: revision.content,
        record: {
          id: recordId,
          projectId,
          capsuleId,
          revisionId: revision.id,
          operation,
          snapshotSha256,
          createdAt: now
        }
      }
    } catch (error) {
      this.rethrow(error)
    }
  }

  handoffRecords(
    projectId: string,
    capsuleId: string,
    revisionId: string
  ): CapsuleHandoffRecord[] {
    this.requireProject(projectId)
    this.validateId(capsuleId)
    this.validateId(revisionId)
    try {
      const owner = this.database.prepare<{ id: string }>(
        'SELECT id FROM context_capsules WHERE id = ? AND project_id = ?'
      ).get(capsuleId, projectId)
      if (!owner) throw new ProjectOperationDeniedError()
      const revision = this.database.prepare<{ id: string }>(
        `SELECT id FROM context_capsule_revisions
         WHERE id = ? AND capsule_id = ? AND project_id = ?`
      ).get(revisionId, capsuleId, projectId)
      if (!revision) throw new ProjectOperationDeniedError()
      return this.database.prepare<HandoffRow>(
        `SELECT id, project_id, capsule_id, revision_id, operation, snapshot_sha256, created_at
         FROM capsule_handoff_records
         WHERE project_id = ? AND capsule_id = ? AND revision_id = ?
         ORDER BY created_at, id`
      ).all(projectId, capsuleId, revisionId).map((row) => this.toHandoffRecord(row))
    } catch (error) {
      this.rethrow(error)
    }
  }

  deleteConversation(projectId: string, conversationId: string): void {
    this.requireProject(projectId)
    this.validateId(conversationId)
    try {
      const result = this.database.prepare(
        'DELETE FROM conversations WHERE id = ? AND project_id = ?'
      ).run(conversationId, projectId)
      if (result.changes !== 1) throw new ProjectOperationDeniedError()
    } catch (error) {
      this.rethrow(error)
    }
  }

  private insertRevision(
    revisionId: string,
    capsuleId: string,
    projectId: string,
    name: string,
    revision: number,
    content: string,
    userText: string,
    omissions: string[],
    truncations: string[],
    sources: SourceDraft[],
    createdAt: string
  ): void {
    this.database.prepare(
      `INSERT INTO context_capsule_revisions(
        id, capsule_id, project_id, revision, content, review_state, created_at
      ) VALUES (?, ?, ?, ?, ?, 'unreviewed', ?)`
    ).run(revisionId, capsuleId, projectId, revision, content, createdAt)
    this.database.prepare(
      `INSERT INTO context_capsule_revision_details(
        revision_id, user_text, omissions_json, truncations_json
      ) VALUES (?, ?, ?, ?)`
    ).run(revisionId, userText, JSON.stringify(omissions), JSON.stringify(truncations))

    sources.forEach((source, position) => {
      const sourceRefId = randomUUID()
      const heading = `## ${source.type}: ${source.label} (revision ${source.sourceRevision})`
      const renderedBlock = `${heading}\n${source.contentSnapshot}`
      const redactedBlock = `${heading}\n[Deleted source content redacted]`
      this.database.prepare(
        `INSERT INTO context_capsule_sources(
          id, revision_id, project_id, source_type, source_id, source_revision, position,
          deletion_state
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        sourceRefId,
        revisionId,
        projectId,
        source.type,
        source.id,
        source.sourceRevision,
        position,
        source.deletionState
      )
      this.database.prepare(
        `INSERT INTO context_capsule_source_snapshots(
          source_ref_id, source_label, provenance_json, content_snapshot,
          rendered_block, redacted_block
        ) VALUES (?, ?, ?, ?, ?, ?)`
      ).run(
        sourceRefId,
        source.label,
        JSON.stringify(source.provenance),
        source.contentSnapshot,
        source.deletionState === 'deleted' ? redactedBlock : renderedBlock,
        redactedBlock
      )
    })
  }

  private captureSource(projectId: string, selection: CapsuleSourceSelection): SourceDraft {
    if (
      typeof selection !== 'object' ||
      selection === null ||
      !sourceTypes.has(selection.type) ||
      typeof selection.id !== 'string' ||
      !idPattern.test(selection.id)
    ) {
      throw new ProjectOperationDeniedError()
    }
    if (selection.type === 'conversation') {
      const conversation = this.database.prepare<ConversationRow>(
        `SELECT id, provider, source, source_timestamp, actor, imported_at
         FROM conversations WHERE id = ? AND project_id = ?`
      ).get(selection.id, projectId)
      if (!conversation) throw new ProjectOperationDeniedError()
      const messages = this.database.prepare<MessageRow>(
        `SELECT speaker, content FROM messages
         WHERE project_id = ? AND conversation_id = ? ORDER BY ordinal`
      ).all(projectId, selection.id)
      const body = messages.map((message) => `${message.speaker}: ${message.content}`).join('\n')
      return {
        type: selection.type,
        id: selection.id,
        sourceRevision: conversation.id,
        label: this.safeMetadata(conversation.provider) ?? 'Imported conversation',
        contentSnapshot: this.sanitizeSensitiveText(body),
        deletionState: 'available',
        provenance: {
          provider: this.safeMetadata(conversation.provider),
          source: this.safeMetadata(conversation.source),
          actor: this.safeMetadata(conversation.actor),
          timestamp: this.safeMetadata(conversation.source_timestamp ?? conversation.imported_at)
        }
      }
    }
    if (selection.type === 'memory') {
      const memory = this.database.prepare<MemoryRow>(
        `SELECT i.id, i.current_version, i.source, i.attribution, i.source_timestamp,
                v.id AS version_id, v.content
         FROM memory_items i
         JOIN memory_versions v ON v.memory_id = i.id AND v.project_id = i.project_id
           AND v.version = i.current_version
         WHERE i.id = ? AND i.project_id = ? AND i.status = 'active'`
      ).get(selection.id, projectId)
      if (!memory) throw new ProjectOperationDeniedError()
      return {
        type: selection.type,
        id: selection.id,
        sourceRevision: memory.version_id,
        label: this.safeMetadata(memory.source) ?? 'Project memory',
        contentSnapshot: this.sanitizeSensitiveText(memory.content),
        deletionState: 'available',
        provenance: {
          source: this.safeMetadata(memory.source),
          attribution: this.safeMetadata(memory.attribution),
          timestamp: this.safeMetadata(memory.source_timestamp),
          revision: String(memory.current_version)
        }
      }
    }

    const skill = this.database.prepare<SkillRow>(
      `SELECT s.id, s.name, s.source, s.publisher, v.id AS version_id,
              v.version, v.instruction_content
       FROM skill_selections selected
       JOIN skills s ON s.id = selected.skill_id AND s.project_id = selected.project_id
       JOIN skill_versions v ON v.id = selected.skill_version_id AND v.skill_id = s.id
         AND v.project_id = s.project_id
       WHERE selected.project_id = ? AND selected.skill_id = ? AND s.status = 'active'`
    ).get(projectId, selection.id)
    if (!skill) throw new ProjectOperationDeniedError()
    return {
      type: selection.type,
      id: selection.id,
      sourceRevision: skill.version_id,
      label: `${this.safeMetadata(skill.name) ?? 'Project skill'} (revision ${skill.version})`,
      contentSnapshot: this.sanitizeSensitiveText(skill.instruction_content),
      deletionState: 'available',
      provenance: {
        source: this.safeMetadata(skill.source),
        publisher: this.safeMetadata(skill.publisher),
        revision: String(skill.version)
      }
    }
  }

  private getCurrentRevision(projectId: string, capsuleId: string): CapsuleRevision | null {
    this.requireProject(projectId)
    this.validateId(capsuleId)
    try {
      const capsule = this.database.prepare<CapsuleRow>(
        `SELECT id, project_id, name, current_revision, created_at, updated_at
         FROM context_capsules WHERE id = ?`
      ).get(capsuleId)
      if (!capsule) return null
      if (capsule.project_id !== projectId) throw new ProjectOperationDeniedError()
      return this.getRevision(projectId, capsuleId, capsule.current_revision)
    } catch (error) {
      this.rethrow(error)
    }
  }

  private assemble(
    userText: string,
    sources: SourceDraft[],
    omissions: string[],
    truncations: string[]
  ): string {
    const sections = sources.map((source) => {
      const heading = `## ${source.type}: ${source.label} (revision ${source.sourceRevision})`
      const renderedBlock = `${heading}\n${source.contentSnapshot}`
      return source.deletionState === 'deleted'
        ? `${heading}\n[Deleted source content redacted]`
        : renderedBlock
    })
    if (userText) sections.push(`## User-provided context\n${userText}`)
    if (omissions.length > 0) {
      sections.push(`## Omitted content\n${omissions.map((entry) => `- ${entry}`).join('\n')}`)
    }
    if (truncations.length > 0) {
      sections.push(`## Truncated content\n${truncations.map((entry) => `- ${entry}`).join('\n')}`)
    }
    const content = sections.join('\n\n')
    if (content.length > maximumCapsuleCharacters) {
      throw new ProjectOperationDeniedError()
    }
    return content
  }

  private validateDraft(input: CapsuleDraft): {
    name: string
    sources: CapsuleSourceSelection[]
    userText: string
    omissions: string[]
    truncations: string[]
  } {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new ProjectOperationDeniedError()
    }
    const name = this.validateText(input.name, 120)
    if (!Array.isArray(input.sources) || input.sources.length > 100) {
      throw new ProjectOperationDeniedError()
    }
    const sources = input.sources.map((source) => this.validateSelection(source))
    if (new Set(sources.map(({ type, id }) => `${type}:${id}`)).size !== sources.length) {
      throw new ProjectOperationDeniedError()
    }
    return {
      name,
      sources,
      userText: this.optionalText(input.userText, 100_000) ?? '',
      omissions: this.validateNotes(input.omissions),
      truncations: this.validateNotes(input.truncations)
    }
  }

  private validateEdit(input: CapsuleEdit): {
    userText: string
    sources?: CapsuleSourceSelection[]
    omissions: string[]
    truncations: string[]
  } {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new ProjectOperationDeniedError()
    }
    const sources =
      input.sources === undefined
        ? undefined
        : (() => {
            if (!Array.isArray(input.sources) || input.sources.length > 100) {
              throw new ProjectOperationDeniedError()
            }
            const validated = input.sources.map((source) => this.validateSelection(source))
            if (new Set(validated.map(({ type, id }) => `${type}:${id}`)).size !== validated.length) {
              throw new ProjectOperationDeniedError()
            }
            return validated
          })()
    return {
      userText: this.optionalText(input.userText, 100_000) ?? '',
      sources,
      omissions: this.validateNotes(input.omissions),
      truncations: this.validateNotes(input.truncations)
    }
  }

  private validateSelection(value: unknown): CapsuleSourceSelection {
    if (
      typeof value !== 'object' ||
      value === null ||
      Array.isArray(value) ||
      !sourceTypes.has((value as CapsuleSourceSelection).type) ||
      typeof (value as CapsuleSourceSelection).id !== 'string' ||
      !idPattern.test((value as CapsuleSourceSelection).id)
    ) {
      throw new ProjectOperationDeniedError()
    }
    return { type: (value as CapsuleSourceSelection).type, id: (value as CapsuleSourceSelection).id }
  }

  private validateNotes(value: unknown): string[] {
    if (value === undefined) return []
    if (!Array.isArray(value) || value.length > 100) throw new ProjectOperationDeniedError()
    return value.map((entry) => this.validateText(entry, 500))
  }

  private validateText(value: unknown, maximum: number): string {
    if (typeof value !== 'string' || value.length > maximum || !value.trim()) {
      throw new ProjectOperationDeniedError()
    }
    return this.sanitizeSensitiveText(value)
  }

  private optionalText(value: unknown, maximum: number): string | undefined {
    if (value === undefined) return undefined
    if (typeof value !== 'string' || value.length > maximum) {
      throw new ProjectOperationDeniedError()
    }
    return this.sanitizeSensitiveText(value)
  }

  private sanitizeSensitiveText(value: string): string {
    return value
      .split(/\r?\n/)
      .map((line) => {
        if (sensitiveFieldPattern.test(line)) {
          const separator = line.match(sensitiveFieldPattern)?.[0] ?? ''
          return `${separator}[REDACTED]`
        }
        return line
          .replace(bearerPattern, 'Bearer [REDACTED]')
          .replace(recognizableTokenPattern, '[REDACTED]')
      })
      .join('\n')
  }

  private safeMetadata(value: string | null): string | null {
    if (value === null) return null
    return this.sanitizeSensitiveText(value).slice(0, 500)
  }

  private toRevision(row: RevisionRow): CapsuleRevision {
    const sourceRows = this.database.prepare<SourceRow>(
      `SELECT s.id, s.source_type, s.source_id, s.source_revision,
              d.source_label, d.content_snapshot, s.deletion_state, d.provenance_json
       FROM context_capsule_sources s
       JOIN context_capsule_source_snapshots d ON d.source_ref_id = s.id
       WHERE s.revision_id = ? AND s.project_id = ? ORDER BY s.position`
    ).all(row.id, row.project_id)
    return {
      id: row.id,
      capsuleId: row.capsule_id,
      projectId: row.project_id,
      name: row.name,
      revision: row.revision,
      content: row.content,
      userText: row.user_text,
      omissions: this.parseStringArray(row.omissions_json),
      truncations: this.parseStringArray(row.truncations_json),
      reviewState: row.review_state,
      sources: sourceRows.map((source) => ({
        id: source.id,
        type: source.source_type,
        sourceId: source.source_id,
        sourceRevision: source.source_revision,
        label: source.source_label,
        contentSnapshot: source.content_snapshot,
        deletionState: source.deletion_state,
        provenance: this.parseProvenance(source.provenance_json)
      })),
      createdAt: row.created_at
    }
  }

  private parseStringArray(value: string): string[] {
    try {
      const parsed: unknown = JSON.parse(value)
      if (Array.isArray(parsed) && parsed.every((entry) => typeof entry === 'string')) {
        return parsed
      }
    } catch {
      throw new DatabaseUnavailableError()
    }
    throw new DatabaseUnavailableError()
  }

  private parseProvenance(value: string): Record<string, string | null> {
    try {
      const parsed: unknown = JSON.parse(value)
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        !Array.isArray(parsed) &&
        Object.values(parsed).every((entry) => entry === null || typeof entry === 'string')
      ) {
        return parsed as Record<string, string | null>
      }
    } catch {
      throw new DatabaseUnavailableError()
    }
    throw new DatabaseUnavailableError()
  }

  private toHandoffRecord(row: HandoffRow): CapsuleHandoffRecord {
    return {
      id: row.id,
      projectId: row.project_id,
      capsuleId: row.capsule_id,
      revisionId: row.revision_id,
      operation: row.operation,
      snapshotSha256: row.snapshot_sha256,
      createdAt: row.created_at
    }
  }

  private requireProject(projectId: string): void {
    this.validateId(projectId)
    try {
      const project = this.database.prepare<ProjectRow>(
        "SELECT status FROM projects WHERE id = ? AND status = 'active'"
      ).get(projectId)
      if (!project) throw new ProjectOperationDeniedError()
    } catch (error) {
      this.rethrow(error)
    }
  }

  private validateId(id: string): void {
    if (typeof id !== 'string' || !idPattern.test(id)) {
      throw new ProjectOperationDeniedError()
    }
  }

  private rethrow(error: unknown): never {
    if (error instanceof ProjectOperationDeniedError) throw error
    if (error instanceof DatabaseUnavailableError) throw error
    throw new DatabaseUnavailableError()
  }
}
