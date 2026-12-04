export type ProjectMetadata = {
  id: string
  name: string
  status: 'active' | 'archived'
  createdAt: string
  updatedAt: string
}

export type ProjectFailureCode = 'DATABASE_UNAVAILABLE' | 'PROJECT_DENIED'

export type ProjectResult =
  | { ok: true; value: ProjectMetadata }
  | { ok: false; error: { code: ProjectFailureCode } }

export type ProjectListResult =
  | { ok: true; value: ProjectMetadata[] }
  | { ok: false; error: { code: ProjectFailureCode } }

export type AppHealth = { status: 'ok' }

export interface UawApi {
  health(): Promise<AppHealth>
  projects: {
    list(): Promise<ProjectListResult>
    create(name: string): Promise<ProjectResult>
    open(projectId: string): Promise<ProjectResult>
    rename(projectId: string, name: string): Promise<ProjectResult>
    archive(projectId: string): Promise<ProjectResult>
  }
}

declare global {
  interface Window {
    uaw: UawApi
  }
}
