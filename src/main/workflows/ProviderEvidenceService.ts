import type { DatabaseWorkerClient } from '../database/DatabaseWorkerClient'
import type {
  ProviderCapabilityEvidence,
  ProviderCapabilityDraft,
  ProviderEvidenceSnapshot,
  ProviderPermissionDraft,
  ProviderPermissionRecord,
  ProviderPermissionReview
} from './ProviderEvidenceRepository'

export class ProviderEvidenceService {
  constructor(private readonly client: DatabaseWorkerClient) {}

  recordPermission(
    draft: ProviderPermissionDraft
  ): Promise<{ record: ProviderPermissionRecord; review: ProviderPermissionReview }> {
    return this.client.recordPermissionReview(draft)
  }

  recordCapability(draft: ProviderCapabilityDraft): Promise<ProviderCapabilityEvidence> {
    return this.client.recordCapabilityReview(draft)
  }

  list(): Promise<ProviderEvidenceSnapshot> {
    return this.client.listEvidence()
  }
}
