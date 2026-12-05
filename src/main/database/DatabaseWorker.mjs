import { parentPort, workerData } from 'node:worker_threads'
import { DatabaseEngine } from './DatabaseEngine.mjs'
import { DatabaseUnavailableError, ProjectOperationDeniedError } from './errors.mjs'
import { ProjectRepository } from '../projects/ProjectRepository.ts'

if (!parentPort) throw new Error('Database worker requires a parent port')

let database = null
let repository = null

try {
  database = new DatabaseEngine(workerData.databasePath, workerData.initialMigration)
  database.open()
  repository = new ProjectRepository(database)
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
    if (!database || !repository) throw new DatabaseUnavailableError()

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
