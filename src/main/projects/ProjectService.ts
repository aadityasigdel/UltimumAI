import { DatabaseUnavailableError } from '../database/DatabaseClient'
import {
  Project,
  ProjectOperationDeniedError,
  ProjectRepository
} from './ProjectRepository'

export type ProjectResult =
  | { ok: true; value: Project }
  | {
      ok: false
      error: { code: 'DATABASE_UNAVAILABLE' | 'PROJECT_DENIED' }
    }

export type ProjectListResult =
  | { ok: true; value: Project[] }
  | {
      ok: false
      error: { code: 'DATABASE_UNAVAILABLE' | 'PROJECT_DENIED' }
    }

export class ProjectService {
  constructor(private readonly repository: ProjectRepository) {}

  create(name: string): Promise<ProjectResult> {
    return this.defer(() => this.repository.create(name))
  }

  get(id: string): Promise<ProjectResult> {
    return this.defer(() => {
      const project = this.repository.get(id)
      if (!project) throw new ProjectOperationDeniedError()
      return project
    })
  }

  open(id: string): Promise<ProjectResult> {
    return this.defer(() => this.repository.open(id))
  }

  rename(id: string, name: string): Promise<ProjectResult> {
    return this.defer(() => this.repository.rename(id, name))
  }

  archive(id: string): Promise<ProjectResult> {
    return this.defer(() => this.repository.archive(id))
  }

  list(): Promise<ProjectListResult> {
    return new Promise((resolve) => {
      setImmediate(() => {
        try {
          resolve({ ok: true, value: this.repository.list() })
        } catch (error) {
          resolve(this.failure(error))
        }
      })
    })
  }

  private defer(operation: () => Project): Promise<ProjectResult> {
    return new Promise((resolve) => {
      setImmediate(() => {
        try {
          resolve({ ok: true, value: operation() })
        } catch (error) {
          resolve(this.failure(error))
        }
      })
    })
  }

  private failure(
    error: unknown
  ): ProjectResult {
    if (error instanceof DatabaseUnavailableError) {
      return { ok: false, error: { code: 'DATABASE_UNAVAILABLE' } }
    }
    if (error instanceof ProjectOperationDeniedError) {
      return { ok: false, error: { code: 'PROJECT_DENIED' } }
    }
    return { ok: false, error: { code: 'DATABASE_UNAVAILABLE' } }
  }
}
