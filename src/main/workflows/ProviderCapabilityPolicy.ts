import type {
  ProviderCapabilityEvidence,
  ProviderCapabilityId,
  ProviderEvidenceScope,
  ProviderPermissionStatus,
  ProviderPermissionReview
} from './ProviderEvidenceRepository'
import type { ProviderId } from '../providers/ProviderPartition'

export type ProviderRuntimeTarget = {
  applicationVersion: string
  platform: string
  osVersion: string
  architecture: string
  electronVersion: string
}

export type ProviderCapabilityTarget = ProviderEvidenceScope &
  ProviderRuntimeTarget

export type ProviderCapabilityBlockReason =
  | 'MISSING_PERMISSION'
  | 'PERMISSION_UNKNOWN'
  | 'PERMISSION_NOT_PERMITTED'
  | 'PERMISSION_AMBIGUOUS'
  | 'PERMISSION_STALE'
  | 'PERMISSION_REVOKED'
  | 'MISSING_CAPABILITY'
  | 'CAPABILITY_UNSUPPORTED'
  | 'CAPABILITY_MANUAL'
  | 'CAPABILITY_ASSISTED'
  | 'SCOPE_MISMATCH'
  | 'UNLINKED_CAPABILITY'
  | 'RUNTIME_MISMATCH'
  | 'RESTRICTIONS_UNENFORCEABLE'
  | 'INCOMPLETE_EVIDENCE'

export type ProviderCapabilityEvaluation = {
  eligibleForFutureAutomation: boolean
  reasons: ProviderCapabilityBlockReason[]
}

export type ProviderCapabilityState = {
  providerId: ProviderId
  capabilityId: ProviderCapabilityId
  scope: ProviderEvidenceScope | null
  permissionRecordId: string | null
  permissionStatus: ProviderPermissionStatus | 'unknown'
  capabilityLevel: ProviderCapabilityEvidence['level'] | 'unknown'
  evaluation: ProviderCapabilityEvaluation
}

function scopeMatches(
  left: { providerId: ProviderId; capabilityId: ProviderCapabilityId; jurisdiction: string; accountScope: string; serviceScope: string; featureScope: string },
  right: ProviderEvidenceScope
): boolean {
  return (
    left.providerId === right.providerId &&
    left.capabilityId === right.capabilityId &&
    left.jurisdiction === right.jurisdiction &&
    left.accountScope === right.accountScope &&
    left.serviceScope === right.serviceScope &&
    left.featureScope === right.featureScope
  )
}

export function evaluateProviderCapability(
  permission: ProviderPermissionReview | null,
  capability: ProviderCapabilityEvidence | null,
  target: ProviderCapabilityTarget
): ProviderCapabilityEvaluation {
  const reasons: ProviderCapabilityBlockReason[] = []
  if (!permission) reasons.push('MISSING_PERMISSION')
  else {
    const statusReasons: Partial<Record<ProviderPermissionStatus, ProviderCapabilityBlockReason>> = {
      unknown: 'PERMISSION_UNKNOWN',
      not_permitted: 'PERMISSION_NOT_PERMITTED',
      ambiguous: 'PERMISSION_AMBIGUOUS',
      stale: 'PERMISSION_STALE',
      revoked: 'PERMISSION_REVOKED'
    }
    const statusReason = statusReasons[permission.status]
    if (statusReason) reasons.push(statusReason)
    if (!scopeMatches(permission, target)) reasons.push('SCOPE_MISMATCH')
    if (
      !permission.id ||
      !permission.permissionRecordId ||
      !permission.reviewer ||
      !permission.reviewedAt ||
      permission.sourceTitle === undefined ||
      permission.sourceReference === undefined
    ) {
      reasons.push('INCOMPLETE_EVIDENCE')
    }
    if (permission.restrictions.trim()) reasons.push('RESTRICTIONS_UNENFORCEABLE')
  }
  if (!capability) reasons.push('MISSING_CAPABILITY')
  else {
    if (!scopeMatches(capability, target)) reasons.push('SCOPE_MISMATCH')
    if (permission && capability.permissionRecordId !== permission.permissionRecordId) {
      reasons.push('UNLINKED_CAPABILITY')
    } else if (!permission) {
      reasons.push('UNLINKED_CAPABILITY')
    }
    if (
      capability.testedApplicationVersion !== target.applicationVersion ||
      capability.testedPlatform !== target.platform ||
      capability.testedOsVersion !== target.osVersion ||
      capability.testedArchitecture !== target.architecture ||
      capability.testedElectronVersion !== target.electronVersion
    ) {
      reasons.push('RUNTIME_MISMATCH')
    }
    if (capability.level === 'unsupported') reasons.push('CAPABILITY_UNSUPPORTED')
    if (capability.level === 'manual') reasons.push('CAPABILITY_MANUAL')
    if (capability.level === 'assisted') reasons.push('CAPABILITY_ASSISTED')
    if (
      !capability.permissionRecordId ||
      !capability.evidenceReference ||
      !capability.observationDate ||
      !capability.lastVerifiedAt ||
      !capability.reviewer
    ) {
      reasons.push('INCOMPLETE_EVIDENCE')
    }
  }
  if (permission?.status === 'permitted' && capability?.level === 'best_effort' &&
      scopeMatches(permission, target) && scopeMatches(capability, target) &&
      permission.permissionRecordId === capability.permissionRecordId &&
      !permission.restrictions.trim()) {
    const sameRuntime =
      capability.testedApplicationVersion === target.applicationVersion &&
      capability.testedPlatform === target.platform &&
      capability.testedOsVersion === target.osVersion &&
      capability.testedArchitecture === target.architecture &&
      capability.testedElectronVersion === target.electronVersion
    if (sameRuntime && reasons.length === 0) {
      return { eligibleForFutureAutomation: true, reasons: [] }
    }
  }
  return { eligibleForFutureAutomation: false, reasons: [...new Set(reasons)] }
}
