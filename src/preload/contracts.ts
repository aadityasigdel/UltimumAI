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

export type P2Result<T = unknown> =
  | { ok: true; value: T }
  | { ok: false; error: { code: 'P2_DENIED' } }

export type ImportMetadata = {
  provider?: string
  source?: string
  sourceTimestamp?: string
  actor?: string
}

export interface P2Api {
  mcpStatus(): Promise<P2Result<{ enabled: false; reason: 'BLOCKED_OS_ISOLATION_EVIDENCE_REQUIRED' }>>
  importText(projectId: string, content: string, metadata?: ImportMetadata): Promise<P2Result>
  listImports(projectId: string): Promise<P2Result>
  searchMemory(projectId: string, query: string): Promise<P2Result>
  createMemory(projectId: string, draft: unknown): Promise<P2Result>
  editMemory(projectId: string, memoryId: string, edit: unknown): Promise<P2Result>
  deleteMemory(projectId: string, memoryId: string): Promise<P2Result>
  memoryVersions(projectId: string, memoryId: string): Promise<P2Result>
  listSkills(projectId: string): Promise<P2Result>
  createSkill(projectId: string, draft: unknown): Promise<P2Result>
  updateSkill(projectId: string, skillId: string, edit: unknown): Promise<P2Result>
  deleteSkill(projectId: string, skillId: string): Promise<P2Result>
  skillVersions(projectId: string, skillId: string): Promise<P2Result>
  selectSkill(projectId: string, skillId: string): Promise<P2Result>
  deselectSkill(projectId: string, skillId: string): Promise<P2Result>
  selectedSkills(projectId: string): Promise<P2Result>
  createCapsule(projectId: string, draft: unknown): Promise<P2Result>
  editCapsule(projectId: string, capsuleId: string, edit: unknown): Promise<P2Result>
  getCapsule(projectId: string, capsuleId: string, revision: number): Promise<P2Result>
  reviewCapsule(projectId: string, capsuleId: string, revisionId: string): Promise<P2Result>
  handoffCapsule(projectId: string, capsuleId: string, revisionId: string, operation: 'copy' | 'export'): Promise<P2Result>
  capsuleHandoffRecords(projectId: string, capsuleId: string, revisionId: string): Promise<P2Result>
}

export interface UawApi {
  health(): Promise<AppHealth>
  p2: P2Api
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
