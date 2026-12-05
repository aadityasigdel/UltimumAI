import { DatabaseUnavailableError, ProjectOperationDeniedError } from '../database/errors.mjs'
import type { DatabaseWorkerClient } from '../database/DatabaseWorkerClient'
import type { Project } from './ProjectRepository'

export type ProjectResult =
  | { ok: true; value: Project }
  | ProjectFailure

export type ProjectListResult =
  | { ok: true; value: Project[] }
  | ProjectFailure

type ProjectFailure = {
  ok: false
  error: { code: 'DATABASE_UNAVAILABLE' | 'PROJECT_DENIED' }
}

export class ProjectService {
  constructor(private readonly database: DatabaseWorkerClient) {}

  create(name: string): Promise<ProjectResult> {
    return this.defer(() => this.database.create(name))
  }

  get(id: string): Promise<ProjectResult> {
    return this.defer(async () => {
      const project = await this.database.get(id)
      if (!project) throw new ProjectOperationDeniedError()
      return project
    })
  }

  open(id: string): Promise<ProjectResult> {
    return this.defer(() => this.database.open(id))
  }

  rename(id: string, name: string): Promise<ProjectResult> {
    return this.defer(() => this.database.rename(id, name))
  }

  archive(id: string): Promise<ProjectResult> {
    return this.defer(() => this.database.archive(id))
  }

  list(): Promise<ProjectListResult> {
    return this.deferList(() => this.database.list())
  }

  private async defer(operation: () => Promise<Project>): Promise<ProjectResult> {
    try {
      return { ok: true, value: await operation() }
    } catch (error) {
      return this.failure(error)
    }
  }

  private async deferList(
    operation: () => Promise<Project[]>
  ): Promise<ProjectListResult> {
    try {
      return { ok: true, value: await operation() }
    } catch (error) {
      return this.failure(error)
    }
  }

  private failure(error: unknown): ProjectFailure {
    if (error instanceof DatabaseUnavailableError) {
      return { ok: false, error: { code: 'DATABASE_UNAVAILABLE' } }
    }
    if (error instanceof ProjectOperationDeniedError) {
      return { ok: false, error: { code: 'PROJECT_DENIED' } }
    }
    return { ok: false, error: { code: 'DATABASE_UNAVAILABLE' } }
  }
}
