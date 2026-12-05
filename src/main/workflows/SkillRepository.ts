import { randomUUID } from 'node:crypto'
import { DatabaseUnavailableError, ProjectOperationDeniedError } from '../database/errors.mjs'
import type { DatabaseEngine } from '../database/DatabaseEngine.mjs'

export type SkillScope = 'project'

export type SkillDraft = {
  name: string
  content?: string
  instructionContent?: string
  source: string
  publisher?: string
  scope?: SkillScope
  attribution?: string
  actor?: string
}

export type SkillEdit = {
  content?: string
  instructionContent?: string
  actor?: string
}

export type Skill = {
  id: string
  projectId: string
  name: string
  content: string
  instructionContent: string
  source: string
  publisher: string | null
  scope: SkillScope
  attribution: string | null
  revision: number
  versionId: string
  createdAt: string
  updatedAt: string
}

export type SkillVersion = {
  id: string
  skillId: string
  projectId: string
  version: number
  content: string
  instructionContent: string
  source: string
  publisher: string | null
  scope: SkillScope
  attribution: string | null
  actor: string | null
  createdAt: string
}

export type SelectedSkill = {
  skillId: string
  skillVersionId: string
  name: string
  revision: number
  content: string
  source: string
  publisher: string | null
  scope: SkillScope
}

type SkillRow = {
  id: string
  project_id: string
  name: string
  instruction_content: string
  source: string
  publisher: string | null
  attribution: string | null
  current_version: number
  created_at: string
  updated_at: string
  version_id: string
  current_version: number
}

type VersionRow = {
  id: string
  skill_id: string
  project_id: string
  version: number
  instruction_content: string
  source: string
  publisher: string | null
  attribution: string | null
  actor: string | null
  created_at: string
}

type SelectionRow = {
  skill_id: string
  skill_version_id: string
  name: string
  instruction_content: string
  source: string
  publisher: string | null
  version: number
}

const idPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export class SkillRepository {
  private readonly database: DatabaseEngine

  constructor(database: DatabaseEngine) {
    this.database = database
    this.ensureSupportSchema()
  }

  create(projectId: string, input: SkillDraft): Skill {
    this.requireProject(projectId)
    const draft = this.validateDraft(input)
    const id = randomUUID()
    const versionId = randomUUID()
    const now = new Date().toISOString()
    try {
      this.database.transaction(() => {
        this.database.prepare(
          `INSERT INTO skills(
            id, project_id, name, source, publisher, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`
        ).run(id, projectId, draft.name, draft.source, draft.publisher ?? null, now, now)
        this.database.prepare(
          `INSERT INTO skill_metadata(skill_id, project_id, attribution, scope)
           VALUES (?, ?, ?, 'project')`
        ).run(id, projectId, draft.attribution ?? null)
        this.database.prepare(
          `INSERT INTO skill_versions(
            id, skill_id, project_id, version, instruction_content,
            imported_at, actor
          ) VALUES (?, ?, ?, 1, ?, ?, ?)`
        ).run(versionId, id, projectId, draft.content, now, draft.actor ?? null)
      })
      const created = this.get(projectId, id)
      if (!created) throw new DatabaseUnavailableError()
      return created
    } catch (error) {
      this.rethrow(error)
    }
  }

  get(projectId: string, skillId: string): Skill | null {
    this.requireProject(projectId)
    this.validateId(skillId)
    try {
      const row = this.database.prepare<SkillRow>(
        `SELECT s.id, s.project_id, s.name, v.instruction_content,
                s.source, s.publisher, s.created_at, s.updated_at,
                v.id AS version_id, v.version AS current_version
         FROM skills s
         JOIN skill_versions v ON v.skill_id = s.id AND v.project_id = s.project_id
          AND v.version = (SELECT MAX(v2.version) FROM skill_versions v2 WHERE v2.skill_id = s.id)
         WHERE s.id = ? AND s.project_id = ? AND s.status = 'active'`
      ).get(skillId, projectId)
      if (!row) return null
      const meta = this.database.prepare<{ attribution: string | null }>(
        `SELECT attribution FROM skill_metadata WHERE skill_id = ? AND project_id = ?`
      ).get(skillId, projectId)
      return this.toSkill(row, meta?.attribution ?? null)
    } catch (error) {
      this.rethrow(error)
    }
  }

  list(projectId: string): Skill[] {
    this.requireProject(projectId)
    try {
      const rows = this.database.prepare<SkillRow>(
        `SELECT s.id, s.project_id, s.name, v.instruction_content,
                s.source, s.publisher, s.created_at, s.updated_at,
                v.id AS version_id, v.version AS current_version
         FROM skills s
         JOIN skill_versions v ON v.skill_id = s.id AND v.project_id = s.project_id
          AND v.version = (SELECT MAX(v2.version) FROM skill_versions v2 WHERE v2.skill_id = s.id)
         WHERE s.project_id = ? AND s.status = 'active'
         ORDER BY s.updated_at DESC, s.id`
      ).all(projectId)
      return rows.map((row) => {
        const meta = this.database.prepare<{ attribution: string | null }>(
          `SELECT attribution FROM skill_metadata WHERE skill_id = ? AND project_id = ?`
        ).get(row.id, projectId)
        return this.toSkill(row, meta?.attribution ?? null)
      })
    } catch (error) {
      this.rethrow(error)
    }
  }

  update(projectId: string, skillId: string, input: SkillEdit): Skill {
    this.requireProject(projectId)
    this.validateId(skillId)
    const edit = this.validateEdit(input)
    const now = new Date().toISOString()
    try {
      this.database.transaction(() => {
        const current = this.database.prepare<{ current_version: number }>(
          `SELECT MAX(version) AS current_version FROM skill_versions
           WHERE skill_id = ? AND project_id = ?`
        ).get(skillId, projectId)
        const exists = this.database.prepare<{ id: string }>(
          `SELECT id FROM skills WHERE id = ? AND project_id = ? AND status = 'active'`
        ).get(skillId, projectId)
        if (!current || !exists) throw new ProjectOperationDeniedError()
        const version = current.current_version + 1
        this.database.prepare(
          `INSERT INTO skill_versions(
            id, skill_id, project_id, version, instruction_content, imported_at, actor
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(randomUUID(), skillId, projectId, version, edit.content, now, edit.actor ?? null)
        this.database.prepare(
          'UPDATE skills SET updated_at = ? WHERE id = ? AND project_id = ?'
        ).run(now, skillId, projectId)
      })
      const updated = this.get(projectId, skillId)
      if (!updated) throw new DatabaseUnavailableError()
      return updated
    } catch (error) {
      this.rethrow(error)
    }
  }

  delete(projectId: string, skillId: string): void {
    this.requireProject(projectId)
    this.validateId(skillId)
    try {
      const now = new Date().toISOString()
      const result = this.database.prepare(
        `UPDATE skills SET status = 'deleted', updated_at = ?
         WHERE id = ? AND project_id = ? AND status = 'active'`
      ).run(now, skillId, projectId)
      if (result.changes !== 1) throw new ProjectOperationDeniedError()
      this.database.prepare(
        'DELETE FROM skill_selections WHERE project_id = ? AND skill_id = ?'
      ).run(projectId, skillId)
    } catch (error) {
      this.rethrow(error)
    }
  }

  versions(projectId: string, skillId: string): SkillVersion[] {
    this.requireProject(projectId)
    this.validateId(skillId)
    try {
      const exists = this.database.prepare<{ id: string }>(
        `SELECT id FROM skills WHERE id = ? AND project_id = ? AND status = 'active'`
      ).get(skillId, projectId)
      if (!exists) throw new ProjectOperationDeniedError()
      const meta = this.database.prepare<{ attribution: string | null }>(
        `SELECT attribution FROM skill_metadata WHERE skill_id = ? AND project_id = ?`
      ).get(skillId, projectId)
      const skill = this.database.prepare<{ source: string; publisher: string | null }>(
        'SELECT source, publisher FROM skills WHERE id = ? AND project_id = ?'
      ).get(skillId, projectId)
      return this.database.prepare<VersionRow>(
        `SELECT id, skill_id, project_id, version, instruction_content,
                imported_at AS created_at, actor
         FROM skill_versions WHERE skill_id = ? AND project_id = ?
         ORDER BY version`
      ).all(skillId, projectId).map((row) =>
        this.toVersion(row, skill?.source ?? 'user', skill?.publisher ?? null, meta?.attribution ?? null)
      )
    } catch (error) {
      this.rethrow(error)
    }
  }

  select(projectId: string, skillId: string): SelectedSkill {
    this.requireProject(projectId)
    this.validateId(skillId)
    try {
      const skill = this.get(projectId, skillId)
      if (!skill) throw new ProjectOperationDeniedError()
      this.database.prepare(
        `INSERT INTO skill_selections(project_id, skill_id, skill_version_id, selected_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(project_id, skill_id) DO UPDATE SET
           skill_version_id = excluded.skill_version_id,
           selected_at = excluded.selected_at`
      ).run(projectId, skillId, skill.versionId, new Date().toISOString())
      return this.selected(projectId).find((item) => item.skillId === skillId) as SelectedSkill
    } catch (error) {
      this.rethrow(error)
    }
  }

  deselect(projectId: string, skillId: string): void {
    this.requireProject(projectId)
    this.validateId(skillId)
    try {
      this.database.prepare(
        'DELETE FROM skill_selections WHERE project_id = ? AND skill_id = ?'
      ).run(projectId, skillId)
    } catch (error) {
      this.rethrow(error)
    }
  }

  selected(projectId: string): SelectedSkill[] {
    this.requireProject(projectId)
    try {
      const rows = this.database.prepare<SelectionRow>(
        `SELECT ss.skill_id, ss.skill_version_id, s.name, v.instruction_content,
                s.source, s.publisher, v.version
         FROM skill_selections ss
         JOIN skills s ON s.id = ss.skill_id AND s.project_id = ss.project_id
         JOIN skill_versions v ON v.id = ss.skill_version_id
          AND v.skill_id = ss.skill_id AND v.project_id = ss.project_id
         WHERE ss.project_id = ? AND s.status = 'active'
         ORDER BY ss.selected_at, ss.skill_id`
      ).all(projectId)
      return rows.map((row) => ({
        skillId: row.skill_id,
        skillVersionId: row.skill_version_id,
        name: row.name,
        revision: row.version,
        content: row.instruction_content,
        source: row.source,
        publisher: row.publisher,
        scope: 'project'
      }))
    } catch (error) {
      this.rethrow(error)
    }
  }

  private ensureSupportSchema(): void {
    try {
      this.database.transaction(() => {
        this.database.prepare(
          `CREATE TABLE IF NOT EXISTS skill_metadata (
            skill_id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            attribution TEXT,
            scope TEXT NOT NULL DEFAULT 'project' CHECK (scope = 'project'),
            FOREIGN KEY (skill_id, project_id)
              REFERENCES skills(id, project_id) ON DELETE CASCADE
          )`
        ).run()
        this.database.prepare(
          `CREATE TABLE IF NOT EXISTS skill_selections (
            project_id TEXT NOT NULL,
            skill_id TEXT NOT NULL,
            skill_version_id TEXT NOT NULL,
            selected_at TEXT NOT NULL,
            PRIMARY KEY (project_id, skill_id),
            FOREIGN KEY (skill_id, project_id)
              REFERENCES skills(id, project_id) ON DELETE CASCADE
          )`
        ).run()
        this.database.prepare(
          `CREATE TRIGGER IF NOT EXISTS skill_versions_immutable
           BEFORE UPDATE ON skill_versions
           BEGIN SELECT RAISE(ABORT, 'skill versions are immutable'); END`
        ).run()
        this.database.prepare(
          `CREATE TRIGGER IF NOT EXISTS skill_versions_no_delete
           BEFORE DELETE ON skill_versions
           BEGIN SELECT RAISE(ABORT, 'skill versions are immutable'); END`
        ).run()
      })
    } catch {
      throw new DatabaseUnavailableError()
    }
  }

  private validateDraft(input: SkillDraft): { name: string; content: string; source: string; publisher?: string; attribution?: string; actor?: string } {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new ProjectOperationDeniedError()
    }
    const contentValue = input.instructionContent ?? input.content
    if (input.scope !== undefined && input.scope !== 'project') throw new ProjectOperationDeniedError()
    return {
      name: this.validateText(input.name, 120),
      content: this.validateText(contentValue, 50_000),
      source: this.validateText(input.source ?? 'user', 500),
      publisher: this.optionalText(input.publisher, 500),
      attribution: this.optionalText(input.attribution, 500),
      actor: this.optionalText(input.actor, 200)
    }
  }

  private validateEdit(input: SkillEdit): { content: string; actor?: string } {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new ProjectOperationDeniedError()
    }
    return {
      content: this.validateText(input.instructionContent ?? input.content, 50_000),
      actor: this.optionalText(input.actor, 200)
    }
  }

  private validateText(value: unknown, maximum: number): string {
    if (typeof value !== 'string' || !value.trim() || value.length > maximum) {
      throw new ProjectOperationDeniedError()
    }
    return value
  }

  private optionalText(value: unknown, maximum: number): string | undefined {
    if (value === undefined) return undefined
    if (typeof value !== 'string' || !value.trim() || value.length > maximum) {
      throw new ProjectOperationDeniedError()
    }
    return value
  }

  private requireProject(projectId: string): void {
    this.validateId(projectId)
    try {
      const project = this.database.prepare<{ status: string }>(
        "SELECT status FROM projects WHERE id = ? AND status = 'active'"
      ).get(projectId)
      if (!project) throw new ProjectOperationDeniedError()
    } catch (error) {
      this.rethrow(error)
    }
  }

  private validateId(id: string): void {
    if (typeof id !== 'string' || !idPattern.test(id)) throw new ProjectOperationDeniedError()
  }

  private toSkill(row: SkillRow, attribution: string | null): Skill {
    return {
      id: row.id,
      projectId: row.project_id,
      name: row.name,
      content: row.instruction_content,
      instructionContent: row.instruction_content,
      source: row.source,
      publisher: row.publisher,
      scope: 'project',
      attribution,
      revision: row.current_version,
      versionId: row.version_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }

  private toVersion(
    row: VersionRow,
    source: string,
    publisher: string | null,
    attribution: string | null
  ): SkillVersion {
    return {
      id: row.id,
      skillId: row.skill_id,
      projectId: row.project_id,
      version: row.version,
      content: row.instruction_content,
      instructionContent: row.instruction_content,
      source,
      publisher,
      scope: 'project',
      attribution,
      actor: row.actor,
      createdAt: row.created_at
    }
  }

  private rethrow(error: unknown): never {
    if (error instanceof ProjectOperationDeniedError) throw error
    if (error instanceof DatabaseUnavailableError) throw error
    throw new DatabaseUnavailableError()
  }
}
