import type { DatabaseWorkerClient } from '../database/DatabaseWorkerClient'
import type {
  CapsuleDraft,
  CapsuleEdit,
  CapsuleHandoff,
  CapsuleHandoffOperation,
  CapsuleHandoffRecord,
  CapsuleRevision
} from './CapsuleRepository'

export class CapsuleService {
  constructor(private readonly database: DatabaseWorkerClient) {}

  create(projectId: string, input: CapsuleDraft): Promise<CapsuleRevision> {
    return this.database.createCapsule(projectId, input)
  }

  edit(projectId: string, capsuleId: string, input: CapsuleEdit): Promise<CapsuleRevision> {
    return this.database.editCapsule(projectId, capsuleId, input)
  }

  getRevision(
    projectId: string,
    capsuleId: string,
    revision: number
  ): Promise<CapsuleRevision | null> {
    return this.database.getCapsuleRevision(projectId, capsuleId, revision)
  }

  review(
    projectId: string,
    capsuleId: string,
    revisionId: string
  ): Promise<CapsuleRevision> {
    return this.database.reviewCapsule(projectId, capsuleId, revisionId)
  }

  handoff(
    projectId: string,
    capsuleId: string,
    revisionId: string,
    operation: CapsuleHandoffOperation
  ): Promise<CapsuleHandoff> {
    return this.database.capsuleHandoff(projectId, capsuleId, revisionId, operation)
  }

  handoffRecords(
    projectId: string,
    capsuleId: string,
    revisionId: string
  ): Promise<CapsuleHandoffRecord[]> {
    return this.database.capsuleHandoffRecords(projectId, capsuleId, revisionId)
  }

  deleteConversation(projectId: string, conversationId: string): Promise<void> {
    return this.database.deleteConversation(projectId, conversationId)
  }
}
