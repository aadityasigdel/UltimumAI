import { randomUUID } from 'node:crypto'
import { DatabaseUnavailableError, ProjectOperationDeniedError } from '../database/errors.mjs'
import type { DatabaseEngine } from '../database/DatabaseEngine.mjs'

export type MemoryDraft = {
  content: string
  source: string
  attribution?: string
  sourceTimestamp?: string
}

export type MemoryEdit = {
  content: string
  actor?: string
}

export type MemoryItem = {
  id: string
  projectId: string
  content: string
  source: string
  attribution: string | null
  sourceTimestamp: string | null
  version: number
  createdAt: string
  updatedAt: string
}

export type MemoryVersion = {
  id: string
  memoryId: string
  projectId: string
  version: number
  content: string
  source: string
  attribution: string | null
  sourceTimestamp: string | null
  actor: string | null
  createdAt: string
}

type ItemRow = {
  id: string
  project_id: string
  content: string
  source: string
  attribution: string | null
  source_timestamp: string | null
  current_version: number
  created_at: string
  updated_at: string
}

type VersionRow = {
  id: string
  memory_id: string
  project_id: string
  version: number
  content: string
  source: string
  attribution: string | null
  source_timestamp: string | null
  actor: string | null
  created_at: string
}

const projectIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const memoryIdPattern = projectIdPattern

export class MemoryRepository {
  private readonly database: DatabaseEngine

  constructor(database: DatabaseEngine) {
    this.database = database
  }

  create(projectId: string, input: MemoryDraft): MemoryItem {
    this.requireProject(projectId)
    const draft = this.validateDraft(input)
    const id = randomUUID()
    const versionId = randomUUID()
    const now = new Date().toISOString()

    try {
      this.database.transaction(() => {
        this.database.prepare(
          `INSERT INTO memory_items(
            id, project_id, source, attribution, source_timestamp,
            current_version, status, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, 1, 'active', ?, ?)`
        ).run(id, projectId, draft.source, draft.attribution ?? null, draft.sourceTimestamp ?? null, now, now)
        this.insertVersion(versionId, id, projectId, 1, draft, null, now)
        this.database.prepare(
          'INSERT INTO memory_fts(memory_id, project_id, content) VALUES (?, ?, ?)'
        ).run(id, projectId, draft.content)
      })
      const item = this.getActiveItem(projectId, id)
      if (!item) throw new DatabaseUnavailableError()
      return item
    } catch (error) {
      this.rethrow(error)
    }
  }

  edit(projectId: string, memoryId: string, input: MemoryEdit): MemoryItem {
    this.requireProject(projectId)
    this.validateId(memoryId, memoryIdPattern)
    const edit = this.validateEdit(input)
    const now = new Date().toISOString()

    try {
      this.database.transaction(() => {
        const current = this.database.prepare<{
          source: string
          attribution: string | null
          source_timestamp: string | null
          current_version: number
        }>(
          `SELECT source, attribution, source_timestamp, current_version
           FROM memory_items WHERE id = ? AND project_id = ? AND status = 'active'`
        ).get(memoryId, projectId)
        if (!current) throw new ProjectOperationDeniedError()

        const version = current.current_version + 1
        this.database.prepare(
          'UPDATE memory_items SET current_version = ?, updated_at = ? WHERE id = ? AND project_id = ?'
        ).run(version, now, memoryId, projectId)
        this.database.prepare(
          `INSERT INTO memory_versions(
            id, memory_id, project_id, version, content, source,
            attribution, source_timestamp, actor, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          randomUUID(),
          memoryId,
          projectId,
          version,
          edit.content,
          current.source,
          current.attribution,
          current.source_timestamp,
          edit.actor ?? null,
          now
        )
        this.database.prepare('DELETE FROM memory_fts WHERE memory_id = ?').run(memoryId)
        this.database.prepare(
          'INSERT INTO memory_fts(memory_id, project_id, content) VALUES (?, ?, ?)'
        ).run(memoryId, projectId, edit.content)
      })
      const item = this.getActiveItem(projectId, memoryId)
      if (!item) throw new DatabaseUnavailableError()
      return item
    } catch (error) {
      this.rethrow(error)
    }
  }

  delete(projectId: string, memoryId: string): void {
    this.requireProject(projectId)
    this.validateId(memoryId, memoryIdPattern)
    try {
      this.database.transaction(() => {
        const result = this.database.prepare(
          `UPDATE memory_items SET status = 'deleted', deleted_at = ?, updated_at = ?
           WHERE id = ? AND project_id = ? AND status = 'active'`
        ).run(new Date().toISOString(), new Date().toISOString(), memoryId, projectId)
        if (result.changes !== 1) throw new ProjectOperationDeniedError()
      })
    } catch (error) {
      this.rethrow(error)
    }
  }

  search(projectId: string, query: string): MemoryItem[] {
    this.requireProject(projectId)
    if (typeof query !== 'string' || query.length > 256) {
      throw new ProjectOperationDeniedError()
    }
    const cleanQuery = query.trim()
    if (!cleanQuery) return []

    try {
      const rows = this.database.prepare<ItemRow>(
        `SELECT i.id, i.project_id, v.content, i.source, i.attribution,
                i.source_timestamp, i.current_version, i.created_at, i.updated_at
         FROM memory_fts f
         JOIN memory_items i ON i.id = f.memory_id AND i.project_id = f.project_id
         JOIN memory_versions v
           ON v.memory_id = i.id AND v.project_id = i.project_id AND v.version = i.current_version
         WHERE memory_fts MATCH ? AND i.project_id = ? AND i.status = 'active'
         ORDER BY i.updated_at DESC, i.id`
      ).all(`"${cleanQuery.replace(/"/g, '""')}"`, projectId)
      return rows.map((row) => this.toItem(row))
    } catch (error) {
      this.rethrow(error)
    }
  }

  versions(projectId: string, memoryId: string): MemoryVersion[] {
    this.requireProject(projectId)
    this.validateId(memoryId, memoryIdPattern)
    try {
      const exists = this.database.prepare<{ id: string }>(
        `SELECT id FROM memory_items
         WHERE id = ? AND project_id = ? AND status = 'active'`
      ).get(memoryId, projectId)
      if (!exists) throw new ProjectOperationDeniedError()
      return this.database.prepare<VersionRow>(
        `SELECT id, memory_id, project_id, version, content, source,
                attribution, source_timestamp, actor, created_at
         FROM memory_versions WHERE memory_id = ? AND project_id = ? ORDER BY version`
      ).all(memoryId, projectId).map((row) => this.toVersion(row))
    } catch (error) {
      this.rethrow(error)
    }
  }

  private getActiveItem(projectId: string, memoryId: string): MemoryItem | null {
    const row = this.database.prepare<ItemRow>(
      `SELECT i.id, i.project_id, v.content, i.source, i.attribution,
              i.source_timestamp, i.current_version, i.created_at, i.updated_at
       FROM memory_items i JOIN memory_versions v
         ON v.memory_id = i.id AND v.project_id = i.project_id AND v.version = i.current_version
       WHERE i.id = ? AND i.project_id = ? AND i.status = 'active'`
    ).get(memoryId, projectId)
    return row ? this.toItem(row) : null
  }

  private insertVersion(
    versionId: string,
    memoryId: string,
    projectId: string,
    version: number,
    draft: MemoryDraft,
    actor: string | null,
    createdAt: string
  ): void {
    this.database.prepare(
      `INSERT INTO memory_versions(
        id, memory_id, project_id, version, content, source,
        attribution, source_timestamp, actor, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      versionId,
      memoryId,
      projectId,
      version,
      draft.content,
      draft.source,
      draft.attribution ?? null,
      draft.sourceTimestamp ?? null,
      actor,
      createdAt
    )
  }

  private validateDraft(input: MemoryDraft): MemoryDraft {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new ProjectOperationDeniedError()
    }
    const content = this.validateText(input.content, 50_000)
    const source = this.validateText(input.source, 500)
    return {
      content,
      source,
      attribution: this.optionalText(input.attribution, 500),
      sourceTimestamp: this.optionalText(input.sourceTimestamp, 100)
    }
  }

  private validateEdit(input: MemoryEdit): MemoryEdit {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new ProjectOperationDeniedError()
    }
    return {
      content: this.validateText(input.content, 50_000),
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
    this.validateId(projectId, projectIdPattern)
    try {
      const project = this.database.prepare<{ status: string }>(
        "SELECT status FROM projects WHERE id = ? AND status = 'active'"
      ).get(projectId)
      if (!project) throw new ProjectOperationDeniedError()
    } catch (error) {
      this.rethrow(error)
    }
  }

  private validateId(id: string, pattern: RegExp): void {
    if (typeof id !== 'string' || !pattern.test(id)) {
      throw new ProjectOperationDeniedError()
    }
  }

  private toItem(row: ItemRow): MemoryItem {
    return {
      id: row.id,
      projectId: row.project_id,
      content: row.content,
      source: row.source,
      attribution: row.attribution,
      sourceTimestamp: row.source_timestamp,
      version: row.current_version,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }

  private toVersion(row: VersionRow): MemoryVersion {
    return {
      id: row.id,
      memoryId: row.memory_id,
      projectId: row.project_id,
      version: row.version,
      content: row.content,
      source: row.source,
      attribution: row.attribution,
      sourceTimestamp: row.source_timestamp,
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
