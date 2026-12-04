import type { DatabaseWorkerClient } from '../database/DatabaseWorkerClient'
import type { ImportMetadata, ImportedConversation } from './ConversationRepository'

export class ImportService {
  constructor(private readonly database: DatabaseWorkerClient) {}

  importText(
    projectId: string,
    content: string,
    metadata?: ImportMetadata
  ): Promise<ImportedConversation> {
    return this.database.importText(projectId, content, metadata)
  }

  getConversation(
    projectId: string,
    conversationId: string
  ): Promise<ImportedConversation | null> {
    return this.database.getConversation(projectId, conversationId)
  }

  listConversations(projectId: string): Promise<ImportedConversation[]> {
    return this.database.listConversations(projectId)
  }
}
