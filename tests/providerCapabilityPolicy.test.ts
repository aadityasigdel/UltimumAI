import { describe, expect, it } from 'vitest'
import { evaluateProviderCapability } from '../src/main/workflows/ProviderCapabilityPolicy'
import type {
  ProviderCapabilityEvidence,
  ProviderPermissionReview
} from '../src/main/workflows/ProviderEvidenceRepository'

const target = {
  providerId: 'chatgpt',
  capabilityId: 'provider_submission',
  jurisdiction: 'US',
  accountScope: 'consumer',
  serviceScope: 'chatgpt',
  featureScope: 'text',
  applicationVersion: '0.1.0',
  platform: 'win32',
  osVersion: '10.0',
  architecture: 'x64',
  electronVersion: '45.6.1'
} as const

function permission(status: ProviderPermissionReview['status'] = 'permitted'): ProviderPermissionReview {
  return {
    id: 'permission-review',
    permissionRecordId: 'permission-record',
    providerId: 'chatgpt',
    capabilityId: 'provider_submission',
    jurisdiction: 'US',
    accountScope: 'consumer',
    serviceScope: 'chatgpt',
    featureScope: 'text',
    status,
    sourceTitle: 'Policy',
    sourceReference: 'internal:policy',
    reviewer: 'Maintainer',
    reviewedAt: '2026-12-04',
    restrictions: '',
    recordedAt: '2026-12-04T00:00:00.000Z'
  }
}

function capability(level: ProviderCapabilityEvidence['level'] = 'best_effort'): ProviderCapabilityEvidence {
  return {
    id: 'capability-review',
    permissionRecordId: 'permission-record',
    providerId: 'chatgpt',
    capabilityId: 'provider_submission',
    jurisdiction: 'US',
    accountScope: 'consumer',
    serviceScope: 'chatgpt',
    featureScope: 'text',
    level,
    testedApplicationVersion: '0.1.0',
    testedPlatform: 'win32',
    testedOsVersion: '10.0',
    testedArchitecture: 'x64',
    testedElectronVersion: '45.6.1',
    evidenceReference: 'internal:test',
    observationDate: '2026-12-04',
    limitations: '',
    lastVerifiedAt: '2026-12-04',
    reviewer: 'Maintainer',
    recordedAt: '2026-12-04T00:00:00.000Z'
  }
}

describe('provider capability policy', () => {
  it('denies missing evidence', () => {
    expect(evaluateProviderCapability(null, null, target)).toMatchObject({
      eligibleForFutureAutomation: false,
      reasons: expect.arrayContaining(['MISSING_PERMISSION', 'MISSING_CAPABILITY'])
    })
  })

  it.each(['unknown', 'not_permitted', 'ambiguous', 'stale', 'revoked'] as const)(
    'denies %s permission state',
    (status) => {
      expect(evaluateProviderCapability(permission(status), capability(), target).eligibleForFutureAutomation).toBe(false)
    }
  )

  it.each(['unsupported', 'manual', 'assisted'] as const)(
    'requires best-effort capability instead of %s',
    (level) => {
      expect(evaluateProviderCapability(permission(), capability(level), target).eligibleForFutureAutomation).toBe(false)
    }
  )

  it.each([
    ['providerId', 'gemini'],
    ['capabilityId', 'automated_extraction'],
    ['jurisdiction', 'EU'],
    ['accountScope', 'business'],
    ['serviceScope', 'other'],
    ['featureScope', 'image']
  ] as const)('denies mismatched %s scope', (field, value) => {
    const mismatchedPermission = { ...permission(), [field]: value }
    const mismatchedCapability = { ...capability(), [field]: value }
    expect(evaluateProviderCapability(mismatchedPermission as never, mismatchedCapability as never, target).reasons)
      .toContain('SCOPE_MISMATCH')
  })

  it('denies mismatched runtime and unlinked evidence', () => {
    expect(evaluateProviderCapability(permission(), {
      ...capability(),
      testedApplicationVersion: '0.0.9'
    }, target).reasons).toContain('RUNTIME_MISMATCH')
    expect(evaluateProviderCapability(permission(), {
      ...capability(),
      permissionRecordId: 'other-record'
    }, target).reasons).toContain('UNLINKED_CAPABILITY')
  })

  it('denies unhandled restrictions and permits only a complete exact match', () => {
    expect(evaluateProviderCapability({
      ...permission(),
      restrictions: 'No automated use'
    }, capability(), target).reasons).toContain('RESTRICTIONS_UNENFORCEABLE')
    expect(evaluateProviderCapability(permission(), capability(), target)).toEqual({
      eligibleForFutureAutomation: true,
      reasons: []
    })
  })
})
