import { parentPort, workerData } from 'node:worker_threads'
import { DatabaseEngine } from './DatabaseEngine.mjs'
import { DatabaseUnavailableError, ProjectOperationDeniedError } from './errors.mjs'
import { ProjectRepository } from '../projects/ProjectRepository.ts'
import { ConversationRepository } from '../workflows/ConversationRepository.ts'
import { MemoryRepository } from '../workflows/MemoryRepository.ts'

if (!parentPort) throw new Error('Database worker requires a parent port')

let database = null
let repository = null
let conversations = null
let memories = null

try {
  database = new DatabaseEngine(
    workerData.databasePath,
    workerData.initialMigration,
    workerData.workflowMigration
  )
  database.open()
  repository = new ProjectRepository(database)
  conversations = new ConversationRepository(database)
  memories = new MemoryRepository(database)
} catch {
  database?.close()
  database = null
}

parentPort.on('message', ({ id, action, payload }) => {
  if (action === 'close') {
    database?.close()
    parentPort.postMessage({ id, ok: true, value: undefined })
    parentPort.close()
    return
  }

  try {
    if (!database || !repository || !conversations || !memories) {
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
