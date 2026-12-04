import { randomUUID } from 'node:crypto'
import { DatabaseUnavailableError, ProjectOperationDeniedError } from '../database/errors.mjs'
import type { DatabaseEngine } from '../database/DatabaseEngine.mjs'

export type ImportMetadata = {
  provider?: string
  source?: string
  sourceTimestamp?: string
  actor?: string
}

export type ImportedMessage = {
  id: string
  projectId: string
  ordinal: number
  speaker: 'imported_text'
  content: string
  createdAt: string
}

export type ImportedConversation = {
  id: string
  projectId: string
  origin: 'user_import'
  metadataStatus: 'complete' | 'partial' | 'absent'
  metadata: ImportMetadata
  importedAt: string
  createdAt: string
  messages: ImportedMessage[]
}

type ConversationRow = {
  id: string
  project_id: string
  origin: 'user_import'
  metadata_status: ImportedConversation['metadataStatus']
  provider: string | null
  source: string | null
  source_timestamp: string | null
  actor: string | null
  imported_at: string
  created_at: string
}

type MessageRow = {
  id: string
  project_id: string
  ordinal: number
  speaker: 'imported_text'
  content: string
  created_at: string
}

const projectIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const conversationIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export class ConversationRepository {
  private readonly database: DatabaseEngine

  constructor(database: DatabaseEngine) {
    this.database = database
  }

  importText(
    projectId: string,
    content: string,
    metadata?: ImportMetadata
  ): ImportedConversation {
    this.requireProject(projectId)
    if (typeof content !== 'string' || content.length === 0 || content.length > 200_000) {
      throw new ProjectOperationDeniedError()
    }

    const cleanMetadata = this.cleanMetadata(metadata)
    const fields = Object.keys(cleanMetadata).length
    const metadataStatus =
      fields === 0
        ? 'absent'
        : fields === 4
          ? 'complete'
          : 'partial'
    const id = randomUUID()
    const messageId = randomUUID()
    const now = new Date().toISOString()

    try {
      this.database.transaction(() => {
        this.database.prepare(
          `INSERT INTO conversations(
            id, project_id, origin, metadata_status, provider, source,
            source_timestamp, actor, imported_at, created_at
          ) VALUES (?, ?, 'user_import', ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          id,
          projectId,
          metadataStatus,
          cleanMetadata.provider ?? null,
          cleanMetadata.source ?? null,
          cleanMetadata.sourceTimestamp ?? null,
          cleanMetadata.actor ?? null,
          now,
          now
        )
        this.database.prepare(
          `INSERT INTO messages(id, conversation_id, project_id, ordinal, speaker, content, created_at)
           VALUES (?, ?, ?, 0, 'imported_text', ?, ?)`
        ).run(messageId, id, projectId, content, now)
      })
      const conversation = this.get(projectId, id)
      if (!conversation) throw new DatabaseUnavailableError()
      return conversation
    } catch (error) {
      if (error instanceof ProjectOperationDeniedError) throw error
      if (error instanceof DatabaseUnavailableError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  get(projectId: string, conversationId: string): ImportedConversation | null {
    this.requireProject(projectId)
    this.validateId(conversationId, conversationIdPattern)
    try {
      const row = this.database.prepare<ConversationRow>(
        `SELECT id, project_id, origin, metadata_status, provider, source,
                source_timestamp, actor, imported_at, created_at
         FROM conversations WHERE id = ?`
      ).get(conversationId)
      if (!row) return null
      if (row.project_id !== projectId) throw new ProjectOperationDeniedError()
      return this.toConversation(row)
    } catch (error) {
      if (error instanceof ProjectOperationDeniedError) throw error
      if (error instanceof DatabaseUnavailableError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  list(projectId: string): ImportedConversation[] {
    this.requireProject(projectId)
    try {
      const rows = this.database.prepare<ConversationRow>(
        `SELECT id, project_id, origin, metadata_status, provider, source,
                source_timestamp, actor, imported_at, created_at
         FROM conversations WHERE project_id = ? ORDER BY created_at, id`
      ).all(projectId)
      return rows.map((row) => this.toConversation(row))
    } catch (error) {
      if (error instanceof ProjectOperationDeniedError) throw error
      if (error instanceof DatabaseUnavailableError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  private toConversation(row: ConversationRow): ImportedConversation {
    const messages = this.database.prepare<MessageRow>(
      `SELECT id, project_id, ordinal, speaker, content, created_at
       FROM messages WHERE conversation_id = ? AND project_id = ? ORDER BY ordinal`
    ).all(row.id, row.project_id)
    const metadata: ImportMetadata = {}
    if (row.provider !== null) metadata.provider = row.provider
    if (row.source !== null) metadata.source = row.source
    if (row.source_timestamp !== null) metadata.sourceTimestamp = row.source_timestamp
    if (row.actor !== null) metadata.actor = row.actor

    return {
      id: row.id,
      projectId: row.project_id,
      origin: row.origin,
      metadataStatus: row.metadata_status,
      metadata,
      importedAt: row.imported_at,
      createdAt: row.created_at,
      messages: messages.map((message) => ({
        id: message.id,
        projectId: message.project_id,
        ordinal: message.ordinal,
        speaker: message.speaker,
        content: message.content,
        createdAt: message.created_at
      }))
    }
  }

  private cleanMetadata(metadata: ImportMetadata | undefined): ImportMetadata {
    if (metadata === undefined) return {}
    if (typeof metadata !== 'object' || metadata === null || Array.isArray(metadata)) {
      throw new ProjectOperationDeniedError()
    }
    const result: ImportMetadata = {}
    for (const key of ['provider', 'source', 'sourceTimestamp', 'actor'] as const) {
      const value = metadata[key]
      if (value === undefined) continue
      if (typeof value !== 'string' || !value.trim() || value.length > 500) {
        throw new ProjectOperationDeniedError()
      }
      result[key] = value.trim()
    }
    return result
  }

  private requireProject(projectId: string): void {
    this.validateId(projectId, projectIdPattern)
    try {
      const project = this.database.prepare<{ status: string }>(
        "SELECT status FROM projects WHERE id = ? AND status = 'active'"
      ).get(projectId)
      if (!project) throw new ProjectOperationDeniedError()
    } catch (error) {
      if (error instanceof ProjectOperationDeniedError) throw error
      if (error instanceof DatabaseUnavailableError) throw error
      throw new DatabaseUnavailableError()
    }
  }

  private validateId(id: string, pattern: RegExp): void {
    if (typeof id !== 'string' || !pattern.test(id)) {
      throw new ProjectOperationDeniedError()
    }
  }
}
