import { randomUUID } from 'node:crypto'
import { DatabaseUnavailableError, ProjectOperationDeniedError } from '../database/errors.mjs'
import type { DatabaseEngine } from '../database/DatabaseEngine.mjs'

export { ProjectOperationDeniedError } from '../database/errors.mjs'

export type ProjectStatus = 'active' | 'archived'

export type Project = {
  id: string
  name: string
  status: ProjectStatus
  createdAt: string
  updatedAt: string
}

type ProjectRow = {
  id: string
  name: string
  status: ProjectStatus
  created_at: string
  updated_at: string
}

export class ProjectRepository {
  private readonly database: DatabaseEngine

  constructor(database: DatabaseEngine) {
    this.database = database
  }

  create(name: string): Project {
    const cleanName = this.validateName(name)
    const id = randomUUID()
    const now = new Date().toISOString()

    try {
      this.database.prepare(
        `INSERT INTO projects(id, name, status, created_at, updated_at)
         VALUES (?, ?, 'active', ?, ?)`
      ).run(id, cleanName, now, now)
      return this.requireActive(id)
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      if (error instanceof ProjectOperationDeniedError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  get(id: string): Project | null {
    this.validateId(id)
    try {
      const row = this.database.prepare<ProjectRow>(
        'SELECT id, name, status, created_at, updated_at FROM projects WHERE id = ?'
      ).get(id)
      return row ? this.toProject(row) : null
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      if (error instanceof ProjectOperationDeniedError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  open(id: string): Project {
    return this.requireActive(id)
  }

  rename(id: string, name: string): Project {
    this.requireActive(id)
    const cleanName = this.validateName(name)
    const now = new Date().toISOString()

    try {
      const result = this.database.prepare(
        `UPDATE projects SET name = ?, updated_at = ?
         WHERE id = ? AND status = 'active'`
      ).run(cleanName, now, id)
      if (result.changes !== 1) throw new ProjectOperationDeniedError()
      return this.requireActive(id)
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      if (error instanceof ProjectOperationDeniedError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  archive(id: string): Project {
    this.requireActive(id)
    const now = new Date().toISOString()

    try {
      const result = this.database.prepare(
        `UPDATE projects SET status = 'archived', updated_at = ?
         WHERE id = ? AND status = 'active'`
      ).run(now, id)
      if (result.changes !== 1) throw new ProjectOperationDeniedError()
      const row = this.database.prepare<ProjectRow>(
        'SELECT id, name, status, created_at, updated_at FROM projects WHERE id = ?'
      ).get(id)
      if (!row) throw new ProjectOperationDeniedError()
      return this.toProject(row)
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      if (error instanceof ProjectOperationDeniedError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  list(): Project[] {
    try {
      const rows = this.database.prepare<ProjectRow>(
        `SELECT id, name, status, created_at, updated_at
         FROM projects WHERE status = 'active'
         ORDER BY created_at ASC`
      ).all()
      return rows.map((row) => this.toProject(row))
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      if (error instanceof ProjectOperationDeniedError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  search(query: string): Project[] {
    const cleanQuery = query.trim()
    if (!cleanQuery) return []
    const safeQuery = `${cleanQuery.replace(/"/g, '""')}*`

    try {
      const rows = this.database.prepare<ProjectRow>(
        `SELECT p.id, p.name, p.status, p.created_at, p.updated_at
         FROM projects_fts f
         JOIN projects p ON p.id = f.project_id
         WHERE projects_fts MATCH ? AND p.status = 'active'
         ORDER BY p.created_at ASC`
      ).all(safeQuery)
      return rows.map((row) => this.toProject(row))
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      if (error instanceof ProjectOperationDeniedError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  private requireActive(id: string): Project {
    this.validateId(id)
    try {
      const row = this.database.prepare<ProjectRow>(
        `SELECT id, name, status, created_at, updated_at
         FROM projects WHERE id = ? AND status = 'active'`
      ).get(id)
      if (!row) throw new ProjectOperationDeniedError()
      return this.toProject(row)
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      if (error instanceof ProjectOperationDeniedError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  private validateId(id: string): void {
    if (
      typeof id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
    ) {
      throw new ProjectOperationDeniedError()
    }
  }

  private validateName(name: string): string {
    if (typeof name !== 'string') throw new ProjectOperationDeniedError()
    const cleanName = name.trim()
    if (cleanName.length === 0 || cleanName.length > 120) {
      throw new ProjectOperationDeniedError()
    }
    return cleanName
  }

  private toProject(row: ProjectRow): Project {
    return {
      id: row.id,
      name: row.name,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }
}
