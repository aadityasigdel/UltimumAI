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

export type ProviderId = 'chatgpt' | 'gemini' | 'claude' | 'deepseek' | 'grok' | 'qwen' | 'kimi'

export type ProviderOperationResult =
  | { ok: true }
  | { ok: false; error: { code: 'PROVIDER_DENIED' } }

export interface UawApi {
  health(): Promise<AppHealth>
  providers: {
    open(provider: ProviderId): Promise<ProviderOperationResult>
    close(provider: ProviderId): Promise<ProviderOperationResult>
  }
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
