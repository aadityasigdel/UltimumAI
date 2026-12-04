import { afterEach, describe, expect, it } from 'vitest'
import { DatabaseClient } from '../src/main/database/DatabaseClient'
import { ProviderEvidenceRepository } from '../src/main/workflows/ProviderEvidenceRepository'

const clients: DatabaseClient[] = []

afterEach(() => {
  for (const client of clients.splice(0)) client.close()
})

function openEvidenceRepository(): {
  client: DatabaseClient
  repository: ProviderEvidenceRepository
} {
  const client = new DatabaseClient(':memory:')
  clients.push(client)
  client.open()
  return { client, repository: new ProviderEvidenceRepository(client) }
}

describe('provider evidence repository', () => {
  it('records permission and capability reviews separately', () => {
    const { repository } = openEvidenceRepository()
    const scope = {
      providerId: 'chatgpt',
      capabilityId: 'provider_submission',
      jurisdiction: 'US',
      accountScope: 'consumer',
      serviceScope: 'chatgpt',
      featureScope: 'text'
    } as const

    const permission = repository.recordPermissionReview({
      ...scope,
      status: 'permitted',
      sourceTitle: 'ChatGPT usage policy',
      sourceReference: 'https://example.com/policy',
      reviewer: 'Maintainer',
      reviewedAt: '2026-12-04',
      restrictions: ''
    })
    const capability = repository.recordCapabilityReview({
      ...scope,
      permissionRecordId: permission.record.id,
      level: 'best_effort',
      testedApplicationVersion: '0.1.0',
      testedPlatform: 'win32',
      testedOsVersion: '10.0',
      testedArchitecture: 'x64',
      testedElectronVersion: '45.6.1',
      evidenceReference: 'internal:manual-capability-test',
      observationDate: '2026-12-04',
      limitations: '',
      lastVerifiedAt: '2026-12-04',
      reviewer: 'Maintainer'
    })

    expect(permission.review.permissionRecordId).toBe(permission.record.id)
    expect(capability.permissionRecordId).toBe(permission.record.id)
    expect(repository.listEvidence()).toEqual({
      permissionRecords: [permission.record],
      permissionReviews: [permission.review],
      capabilityReviews: [capability]
    })
  })

  it('appends new reviews without changing prior evidence', () => {
    const { repository } = openEvidenceRepository()
    const scope = {
      providerId: 'chatgpt',
      capabilityId: 'automated_extraction',
      jurisdiction: 'US',
      accountScope: 'consumer',
      serviceScope: 'chatgpt',
      featureScope: 'text'
    } as const
    const first = repository.recordPermissionReview({
      ...scope,
      status: 'permitted',
      sourceTitle: 'Policy',
      sourceReference: 'internal:policy-review',
      reviewer: 'A',
      reviewedAt: '2026-12-03',
      restrictions: ''
    })
    const second = repository.recordPermissionReview({
      ...scope,
      status: 'stale',
      sourceTitle: 'Policy',
      sourceReference: 'internal:policy-review',
      reviewer: 'B',
      reviewedAt: '2026-12-04',
      restrictions: ''
    })

    expect(second.record.id).toBe(first.record.id)
    expect(repository.listEvidence().permissionReviews).toHaveLength(2)
  })

  it('rejects invalid and cross-scoped evidence', () => {
    const { repository } = openEvidenceRepository()
    expect(() =>
      repository.recordPermissionReview({
        providerId: 'unknown',
        capabilityId: 'provider_submission',
        jurisdiction: 'US',
        accountScope: 'consumer',
        serviceScope: 'chatgpt',
        featureScope: 'text',
        status: 'unknown',
        reviewer: 'Maintainer',
        reviewedAt: '2026-12-04',
        restrictions: ''
      } as never)
    ).toThrow()

    const permission = repository.recordPermissionReview({
      providerId: 'chatgpt',
      capabilityId: 'provider_submission',
      jurisdiction: 'US',
      accountScope: 'consumer',
      serviceScope: 'chatgpt',
      featureScope: 'text',
      status: 'unknown',
      reviewer: 'Maintainer',
      reviewedAt: '2026-12-04',
      restrictions: ''
    })

    expect(() =>
      repository.recordCapabilityReview({
        providerId: 'gemini',
        capabilityId: 'provider_submission',
        jurisdiction: 'US',
        accountScope: 'consumer',
        serviceScope: 'chatgpt',
        featureScope: 'text',
        permissionRecordId: permission.record.id,
        level: 'best_effort',
        testedApplicationVersion: '0.1.0',
        testedPlatform: 'win32',
        testedOsVersion: '10.0',
        testedArchitecture: 'x64',
        testedElectronVersion: '45.6.1',
        evidenceReference: 'internal:test',
        observationDate: '2026-12-04',
        limitations: '',
        lastVerifiedAt: '2026-12-04',
        reviewer: 'Maintainer'
      })
    ).toThrow()
  })
})
