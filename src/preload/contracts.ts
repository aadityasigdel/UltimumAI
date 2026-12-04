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

export type ProviderOpenResult =
  | { ok: true; value: { providerId: ProviderId; status: 'open' } }
  | { ok: false; error: { code: 'PROVIDER_DENIED' | 'PROVIDER_LOAD_FAILED' } }

export type ProviderCloseResult =
  | { ok: true }
  | { ok: false; error: { code: 'PROVIDER_DENIED' } }

export type ProviderOperationResult = ProviderOpenResult | ProviderCloseResult

export interface UawApi {
  health(): Promise<AppHealth>
  providers: {
    open(provider: ProviderId): Promise<ProviderOpenResult>
    close(provider: ProviderId): Promise<ProviderCloseResult>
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
