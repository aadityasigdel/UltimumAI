import { parentPort, workerData } from 'node:worker_threads'
import { DatabaseEngine } from './DatabaseEngine.mjs'
import { DatabaseUnavailableError, ProjectOperationDeniedError } from './errors.mjs'
import { ProjectRepository } from '../projects/ProjectRepository.ts'
import { ConversationRepository } from '../workflows/ConversationRepository.ts'
import { MemoryRepository } from '../workflows/MemoryRepository.ts'
import { SkillRepository } from '../workflows/SkillRepository.ts'
import { CapsuleRepository } from '../workflows/CapsuleRepository.ts'
import { ProviderEvidenceRepository } from '../workflows/ProviderEvidenceRepository.ts'

if (!parentPort) throw new Error('Database worker requires a parent port')

let database = null
let repository = null
let conversations = null
let memories = null
let skills = null
let capsules = null
let providerEvidence = null
let recoveryHealth = {
  status: 'recovery_required',
  message: 'Database startup has not completed.'
}

try {
  database = new DatabaseEngine(
    workerData.databasePath,
    workerData.initialMigration,
    workerData.workflowMigration,
    workerData.capsuleMigration,
    workerData.providerEvidenceMigration
  )
  database.open()
  repository = new ProjectRepository(database)
  conversations = new ConversationRepository(database)
  memories = new MemoryRepository(database)
  skills = new SkillRepository(database)
  capsules = new CapsuleRepository(database)
  providerEvidence = new ProviderEvidenceRepository(database)
  recoveryHealth = database.health()
} catch {
  recoveryHealth = database?.health() ?? {
    status: 'recovery_required',
    message: 'Database startup failed. Existing data was preserved; review recovery options before retrying.'
  }
  database?.close()
}

parentPort.postMessage({ type: 'health', value: recoveryHealth })

parentPort.on('message', ({ id, action, payload }) => {
  if (action === 'close') {
    database?.close()
    parentPort.postMessage({ id, ok: true, value: undefined })
    parentPort.close()
    return
  }

  try {
    if (action === 'health') {
      parentPort.postMessage({ id, ok: true, value: recoveryHealth })
      return
    }

    if (!database || !repository || !conversations || !memories || !skills || !capsules || !providerEvidence) {
      throw new DatabaseUnavailableError()
    }

    let value
    switch (action) {
      case 'create':
        value = repository.create(payload.name)
        break
      case 'get':
        value = repository.get(payload.id)
        break
      case 'open':
        value = repository.open(payload.id)
        break
      case 'rename':
        value = repository.rename(payload.id, payload.name)
        break
      case 'archive':
        value = repository.archive(payload.id)
        break
      case 'list':
        value = repository.list()
        break
      case 'search':
        value = repository.search(payload.query)
        break
      case 'fts5Available':
        value = database.fts5Available()
        break
      case 'migrationVersions':
        value = database.migrationVersions()
        break
      case 'supportedMigrationVersions':
        value = database.supportedMigrationVersions()
        break
      case 'portableSnapshot':
        value = database.portableSnapshot()
        break
      case 'portableCounts':
        value = database.portableCounts()
        break
      case 'portableSchema':
        value = database.portableSchema()
        break
      case 'portableHasIdentifierConflicts':
        value = database.portableHasIdentifierConflicts(payload)
        break
      case 'importPortableData':
        value = database.importPortableData(payload)
        break
      case 'importText':
        value = conversations.importText(
          payload.projectId,
          payload.content,
          payload.metadata
        )
        break
      case 'getConversation':
        value = conversations.get(payload.projectId, payload.conversationId)
        break
      case 'listConversations':
        value = conversations.list(payload.projectId)
        break
      case 'deleteConversation':
        value = capsules.deleteConversation(payload.projectId, payload.conversationId)
        break
      case 'createCapsule':
        value = capsules.create(payload.projectId, payload.input)
        break
      case 'editCapsule':
        value = capsules.edit(payload.projectId, payload.capsuleId, payload.input)
        break
      case 'getCapsuleRevision':
        value = capsules.getRevision(payload.projectId, payload.capsuleId, payload.revision)
        break
      case 'reviewCapsule':
        value = capsules.review(payload.projectId, payload.capsuleId, payload.revisionId)
        break
      case 'capsuleHandoff':
        value = capsules.handoff(
          payload.projectId,
          payload.capsuleId,
          payload.revisionId,
          payload.operation
        )
        break
      case 'capsuleHandoffRecords':
        value = capsules.handoffRecords(payload.projectId, payload.capsuleId, payload.revisionId)
        break
      case 'createMemory':
        value = memories.create(payload.projectId, payload.input)
        break
      case 'editMemory':
        value = memories.edit(payload.projectId, payload.memoryId, payload.input)
        break
      case 'deleteMemory':
        value = memories.delete(payload.projectId, payload.memoryId)
        break
      case 'searchMemory':
        value = memories.search(payload.projectId, payload.query)
        break
      case 'memoryVersions':
        value = memories.versions(payload.projectId, payload.memoryId)
        break
      case 'createSkill':
        value = skills.create(payload.projectId, payload.input)
        break
      case 'getSkill':
        value = skills.get(payload.projectId, payload.skillId)
        break
      case 'listSkills':
        value = skills.list(payload.projectId)
        break
      case 'updateSkill':
        value = skills.update(payload.projectId, payload.skillId, payload.input)
        break
      case 'deleteSkill':
        value = skills.delete(payload.projectId, payload.skillId)
        break
      case 'skillVersions':
        value = skills.versions(payload.projectId, payload.skillId)
        break
      case 'selectSkill':
        value = skills.select(payload.projectId, payload.skillId)
        break
      case 'deselectSkill':
        value = skills.deselect(payload.projectId, payload.skillId)
        break
      case 'selectedSkills':
        value = skills.selected(payload.projectId)
        break
      case 'recordPermissionReview':
        value = providerEvidence.recordPermissionReview(payload.draft)
        break
      case 'recordCapabilityReview':
        value = providerEvidence.recordCapabilityReview(payload.draft)
        break
      case 'listEvidence':
        value = providerEvidence.listEvidence()
        break
      default:
        throw new ProjectOperationDeniedError()
    }

    parentPort.postMessage({ id, ok: true, value })
  } catch (error) {
    const code =
      error instanceof ProjectOperationDeniedError
        ? 'PROJECT_DENIED'
        : 'DATABASE_UNAVAILABLE'
    parentPort.postMessage({ id, ok: false, code })
  }
})
