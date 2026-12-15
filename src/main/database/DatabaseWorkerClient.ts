import { Worker } from 'node:worker_threads'
import initialMigration from './migrations/001_initial.sql?raw'
import workflowMigration from './migrations/002_p2_workflows.sql?raw'
import capsuleMigration from './migrations/003_p2_capsule_handoff.sql?raw'
import providerEvidenceMigration from './migrations/004_p3_provider_evidence.sql?raw'
import { DatabaseUnavailableError, ProjectOperationDeniedError } from './errors.mjs'
import type { DatabaseHealth, PortablePayload } from './DatabaseEngine.mjs'
import type { Project } from '../projects/ProjectRepository'
import type { ImportMetadata, ImportedConversation } from '../workflows/ConversationRepository'
import type {
  CapsuleDraft,
  CapsuleEdit,
  CapsuleHandoff,
  CapsuleHandoffOperation,
  CapsuleHandoffRecord,
  CapsuleRevision
} from '../workflows/CapsuleRepository'
import type { MemoryDraft, MemoryEdit, MemoryItem, MemoryVersion } from '../workflows/MemoryRepository'
import type {
  SelectedSkill,
  Skill,
  SkillDraft,
  SkillEdit,
  SkillVersion
} from '../workflows/SkillRepository'
import type {
  ProviderCapabilityEvidence,
  ProviderCapabilityDraft,
  ProviderEvidenceSnapshot,
  ProviderPermissionDraft,
  ProviderPermissionRecord,
  ProviderPermissionReview
} from '../workflows/ProviderEvidenceRepository'

type WorkerResponse =
  | { id: number; ok: true; value: unknown }
  | { id: number; ok: false; code: 'DATABASE_UNAVAILABLE' | 'PROJECT_DENIED' }
type WorkerHealthMessage = { type: 'health'; value: DatabaseHealth }

export class DatabaseWorkerClient {
  private readonly worker: Worker
  private readonly pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >()
  private nextId = 0
  private failed = false
  private closed = false
  private closePromise: Promise<void> | null = null
  private latestHealth: DatabaseHealth = {
    status: 'recovery_required',
    message: 'Database startup has not completed.'
  }

  constructor(databasePath: string) {
    this.worker = new Worker(new URL('./DatabaseWorker.mjs', import.meta.url), {
      workerData: {
        databasePath,
        initialMigration,
        workflowMigration,
        capsuleMigration,
        providerEvidenceMigration
      }
    })
    this.worker.on('message', (response: WorkerResponse | WorkerHealthMessage) =>
      this.onMessage(response)
    )
    this.worker.on('error', () => this.failPending())
    this.worker.on('exit', () => {
      if (!this.closed) this.failPending()
    })
  }

  get threadId(): number {
    return this.worker.threadId
  }

  create(name: string): Promise<Project> {
    return this.request<Project>('create', { name })
  }

  get(id: string): Promise<Project | null> {
    return this.request<Project | null>('get', { id })
  }

  open(id: string): Promise<Project> {
    return this.request<Project>('open', { id })
  }

  rename(id: string, name: string): Promise<Project> {
    return this.request<Project>('rename', { id, name })
  }

  archive(id: string): Promise<Project> {
    return this.request<Project>('archive', { id })
  }

  list(): Promise<Project[]> {
    return this.request<Project[]>('list')
  }

  search(query: string): Promise<Project[]> {
    return this.request<Project[]>('search', { query })
  }

  fts5Available(): Promise<boolean> {
    return this.request<boolean>('fts5Available')
  }

  migrationVersions(): Promise<number[]> {
    return this.request<number[]>('migrationVersions')
  }

  supportedMigrationVersions(): Promise<number[]> {
    return this.request<number[]>('supportedMigrationVersions')
  }

  portableSnapshot(): Promise<{ migrationVersions: number[]; payload: PortablePayload }> {
    return this.request('portableSnapshot')
  }

  portableCounts(): Promise<{
    projectCount: number
    conversationCount: number
    messageCount: number
    memoryItemCount: number
    capsuleCount: number
    skillCount: number
  }> {
    return this.request('portableCounts')
  }

  portableSchema(): Promise<Record<string, string[]>> {
    return this.request('portableSchema')
  }

  portableHasIdentifierConflicts(payload: PortablePayload): Promise<boolean> {
    return this.request<boolean>('portableHasIdentifierConflicts', payload)
  }

  importPortableData(payload: PortablePayload): Promise<void> {
    return this.request<void>('importPortableData', payload)
  }

  health(): DatabaseHealth {
    return this.latestHealth
  }

  recordPermissionReview(
    draft: ProviderPermissionDraft
  ): Promise<{ record: ProviderPermissionRecord; review: ProviderPermissionReview }> {
    return this.request('recordPermissionReview', { draft })
  }

  recordCapabilityReview(draft: ProviderCapabilityDraft): Promise<ProviderCapabilityEvidence> {
    return this.request<ProviderCapabilityEvidence>('recordCapabilityReview', { draft })
  }

  listEvidence(): Promise<ProviderEvidenceSnapshot> {
    return this.request<ProviderEvidenceSnapshot>('listEvidence')
  }

  importText(
    projectId: string,
    content: string,
    metadata?: ImportMetadata
  ): Promise<ImportedConversation> {
    return this.request<ImportedConversation>('importText', {
      projectId,
      content,
      metadata
    })
  }

  getConversation(
    projectId: string,
    conversationId: string
  ): Promise<ImportedConversation | null> {
    return this.request<ImportedConversation | null>('getConversation', {
      projectId,
      conversationId
    })
  }

  listConversations(projectId: string): Promise<ImportedConversation[]> {
    return this.request<ImportedConversation[]>('listConversations', { projectId })
  }

  deleteConversation(projectId: string, conversationId: string): Promise<void> {
    return this.request<void>('deleteConversation', { projectId, conversationId })
  }

  createCapsule(projectId: string, input: CapsuleDraft): Promise<CapsuleRevision> {
    return this.request<CapsuleRevision>('createCapsule', { projectId, input })
  }

  editCapsule(projectId: string, capsuleId: string, input: CapsuleEdit): Promise<CapsuleRevision> {
    return this.request<CapsuleRevision>('editCapsule', { projectId, capsuleId, input })
  }

  getCapsuleRevision(
    projectId: string,
    capsuleId: string,
    revision: number
  ): Promise<CapsuleRevision | null> {
    return this.request<CapsuleRevision | null>('getCapsuleRevision', {
      projectId,
      capsuleId,
      revision
    })
  }

  reviewCapsule(
    projectId: string,
    capsuleId: string,
    revisionId: string
  ): Promise<CapsuleRevision> {
    return this.request<CapsuleRevision>('reviewCapsule', {
      projectId,
      capsuleId,
      revisionId
    })
  }

  capsuleHandoff(
    projectId: string,
    capsuleId: string,
    revisionId: string,
    operation: CapsuleHandoffOperation
  ): Promise<CapsuleHandoff> {
    return this.request<CapsuleHandoff>('capsuleHandoff', {
      projectId,
      capsuleId,
      revisionId,
      operation
    })
  }

  capsuleHandoffRecords(
    projectId: string,
    capsuleId: string,
    revisionId: string
  ): Promise<CapsuleHandoffRecord[]> {
    return this.request<CapsuleHandoffRecord[]>('capsuleHandoffRecords', {
      projectId,
      capsuleId,
      revisionId
    })
  }

  createMemory(projectId: string, input: MemoryDraft): Promise<MemoryItem> {
    return this.request<MemoryItem>('createMemory', { projectId, input })
  }

  editMemory(projectId: string, memoryId: string, input: MemoryEdit): Promise<MemoryItem> {
    return this.request<MemoryItem>('editMemory', { projectId, memoryId, input })
  }

  deleteMemory(projectId: string, memoryId: string): Promise<void> {
    return this.request<void>('deleteMemory', { projectId, memoryId })
  }

  searchMemory(projectId: string, query: string): Promise<MemoryItem[]> {
    return this.request<MemoryItem[]>('searchMemory', { projectId, query })
  }

  memoryVersions(projectId: string, memoryId: string): Promise<MemoryVersion[]> {
    return this.request<MemoryVersion[]>('memoryVersions', { projectId, memoryId })
  }

  createSkill(projectId: string, input: SkillDraft): Promise<Skill> {
    return this.request<Skill>('createSkill', { projectId, input })
  }

  getSkill(projectId: string, skillId: string): Promise<Skill | null> {
    return this.request<Skill | null>('getSkill', { projectId, skillId })
  }

  listSkills(projectId: string): Promise<Skill[]> {
    return this.request<Skill[]>('listSkills', { projectId })
  }

  updateSkill(projectId: string, skillId: string, input: SkillEdit): Promise<Skill> {
    return this.request<Skill>('updateSkill', { projectId, skillId, input })
  }

  deleteSkill(projectId: string, skillId: string): Promise<void> {
    return this.request<void>('deleteSkill', { projectId, skillId })
  }

  skillVersions(projectId: string, skillId: string): Promise<SkillVersion[]> {
    return this.request<SkillVersion[]>('skillVersions', { projectId, skillId })
  }

  selectSkill(projectId: string, skillId: string): Promise<SelectedSkill> {
    return this.request<SelectedSkill>('selectSkill', { projectId, skillId })
  }

  deselectSkill(projectId: string, skillId: string): Promise<void> {
    return this.request<void>('deselectSkill', { projectId, skillId })
  }

  selectedSkills(projectId: string): Promise<SelectedSkill[]> {
    return this.request<SelectedSkill[]>('selectedSkills', { projectId })
  }

  close(): Promise<void> {
    if (!this.closePromise) {
      this.closePromise = this.closeWorker()
    }
    return this.closePromise
  }

  private async closeWorker(): Promise<void> {
    if (!this.failed && !this.closed) {
      try {
        await this.request<void>('close')
      } catch {
        this.failed = true
      }
    }
    this.closed = true
    await this.worker.terminate()
  }

  private request<T>(action: string, payload?: Record<string, unknown>): Promise<T> {
    if (this.failed || this.closed) {
      return Promise.reject(new DatabaseUnavailableError())
    }

    const id = ++this.nextId
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject
      })
      try {
        this.worker.postMessage({ id, action, payload })
      } catch {
        this.pending.delete(id)
        reject(new DatabaseUnavailableError())
      }
    })
  }

  private onMessage(response: WorkerResponse | WorkerHealthMessage): void {
    if ('type' in response) {
      this.latestHealth = response.value
      return
    }

    const pending = this.pending.get(response.id)
    if (!pending) return
    this.pending.delete(response.id)

    if (response.ok) {
      pending.resolve(response.value)
    } else if (response.code === 'PROJECT_DENIED') {
      pending.reject(new ProjectOperationDeniedError())
    } else {
      pending.reject(new DatabaseUnavailableError())
    }
  }

  private failPending(): void {
    this.failed = true
    this.latestHealth = {
      status: 'recovery_required',
      message:
        'Database worker failed. Existing data was preserved; review recovery options before retrying.'
    }
    for (const pending of this.pending.values()) {
      pending.reject(new DatabaseUnavailableError())
    }
    this.pending.clear()
  }
}
