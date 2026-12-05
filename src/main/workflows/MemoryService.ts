import type { DatabaseWorkerClient } from '../database/DatabaseWorkerClient'
import type {
  MemoryDraft,
  MemoryEdit,
  MemoryItem,
  MemoryVersion
} from './MemoryRepository'

export class MemoryService {
  constructor(private readonly database: DatabaseWorkerClient) {}

  create(projectId: string, input: MemoryDraft): Promise<MemoryItem> {
    return this.database.createMemory(projectId, input)
  }

  edit(projectId: string, memoryId: string, input: MemoryEdit): Promise<MemoryItem> {
    return this.database.editMemory(projectId, memoryId, input)
  }

  delete(projectId: string, memoryId: string): Promise<void> {
    return this.database.deleteMemory(projectId, memoryId)
  }

  search(projectId: string, query: string): Promise<MemoryItem[]> {
    return this.database.searchMemory(projectId, query)
  }

  versions(projectId: string, memoryId: string): Promise<MemoryVersion[]> {
    return this.database.memoryVersions(projectId, memoryId)
  }
}
