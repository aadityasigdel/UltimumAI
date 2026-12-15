import type {
  CapsuleDraft,
  CapsuleEdit,
  CapsuleHandoff,
  CapsuleHandoffRecord,
  CapsuleRevision
} from '../main/workflows/CapsuleRepository'
import type {
  MemoryDraft,
  MemoryEdit,
  MemoryItem,
  MemoryVersion
} from '../main/workflows/MemoryRepository'
import type {
  SelectedSkill,
  Skill,
  SkillDraft,
  SkillEdit,
  SkillVersion
} from '../main/workflows/SkillRepository'
import type {
  ProviderCapabilityDraft,
  ProviderCapabilityEvidence,
  ProviderEvidenceSnapshot,
  ProviderPermissionDraft,
  ProviderPermissionRecord,
  ProviderPermissionReview
} from '../main/workflows/ProviderEvidenceRepository'
import type {
  ProviderCapabilityState,
  ProviderRuntimeTarget
} from '../main/workflows/ProviderCapabilityPolicy'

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

export type P3Result<T = unknown> =
  | { ok: true; value: T }
  | { ok: false; error: { code: 'P3_DENIED' | 'P3_UNAVAILABLE' } }

export type BackupPreview = {
  projectCount: number
  conversationCount: number
  messageCount: number
  memoryItemCount: number
  capsuleCount: number
  skillCount: number
}

export type BackupSnapshot = {
  format: 'uaw-backup-v1'
  applicationVersion: string
  migrationVersions: number[]
  createdAt: string
  payloadSha256: string
}

export type P4FailureCode = 'P4_DENIED' | 'P4_UNAVAILABLE' | 'P4_CANCELLED'

export type P4Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: { code: P4FailureCode } }

export interface P4Api {
  previewBackup(): Promise<P4Result<BackupPreview>>
  createBackup(): Promise<P4Result<BackupSnapshot>>
  restoreBackup(): Promise<P4Result<{
    importedProjectCount: number
    restoredMigrationVersions: number[]
  }>>
  health(): Promise<P4Result<{ status: 'ok' | 'recovery_required'; message: string }>>
}

export interface P3Api {
  listStates(): Promise<P3Result<{
    runtime: ProviderRuntimeTarget
    states: ProviderCapabilityState[]
    evidence: ProviderEvidenceSnapshot
  }>>
  recordPermission(
    draft: ProviderPermissionDraft
  ): Promise<P3Result<{ record: ProviderPermissionRecord; review: ProviderPermissionReview }>>
  recordCapability(draft: ProviderCapabilityDraft): Promise<P3Result<ProviderCapabilityEvidence>>
}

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
  searchMemory(projectId: string, query: string): Promise<P2Result<MemoryItem[]>>
  createMemory(projectId: string, draft: MemoryDraft): Promise<P2Result<MemoryItem>>
  editMemory(projectId: string, memoryId: string, edit: MemoryEdit): Promise<P2Result<MemoryItem>>
  deleteMemory(projectId: string, memoryId: string): Promise<P2Result<void>>
  memoryVersions(projectId: string, memoryId: string): Promise<P2Result<MemoryVersion[]>>
  listSkills(projectId: string): Promise<P2Result<Skill[]>>
  createSkill(projectId: string, draft: SkillDraft): Promise<P2Result<Skill>>
  updateSkill(projectId: string, skillId: string, edit: SkillEdit): Promise<P2Result<Skill>>
  deleteSkill(projectId: string, skillId: string): Promise<P2Result<void>>
  skillVersions(projectId: string, skillId: string): Promise<P2Result<SkillVersion[]>>
  selectSkill(projectId: string, skillId: string): Promise<P2Result<SelectedSkill>>
  deselectSkill(projectId: string, skillId: string): Promise<P2Result<void>>
  selectedSkills(projectId: string): Promise<P2Result<SelectedSkill[]>>
  createCapsule(projectId: string, draft: CapsuleDraft): Promise<P2Result<CapsuleRevision>>
  editCapsule(projectId: string, capsuleId: string, edit: CapsuleEdit): Promise<P2Result<CapsuleRevision>>
  getCapsule(projectId: string, capsuleId: string, revision: number): Promise<P2Result<CapsuleRevision | null>>
  reviewCapsule(projectId: string, capsuleId: string, revisionId: string): Promise<P2Result<CapsuleRevision>>
  handoffCapsule(projectId: string, capsuleId: string, revisionId: string, operation: 'copy' | 'export'): Promise<P2Result<CapsuleHandoff>>
  capsuleHandoffRecords(projectId: string, capsuleId: string, revisionId: string): Promise<P2Result<CapsuleHandoffRecord[]>>
}

export interface UawApi {
  health(): Promise<AppHealth>
  p2: P2Api
  p3: P3Api
  p4: P4Api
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
