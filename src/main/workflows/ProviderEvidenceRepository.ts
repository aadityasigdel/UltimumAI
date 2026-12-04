import { randomUUID } from 'node:crypto'
import { SUPPORTED_PROVIDER_IDS, type ProviderId } from '../providers/ProviderPartition.ts'
import { DatabaseUnavailableError } from '../database/errors.mjs'
import type { DatabaseEngine } from '../database/DatabaseEngine.mjs'

export type ProviderCapabilityId =
  | 'provider_submission'
  | 'automated_extraction'
  | 'result_insertion'
export type ProviderPermissionStatus =
  | 'unknown'
  | 'permitted'
  | 'not_permitted'
  | 'ambiguous'
  | 'stale'
  | 'revoked'
export type ProviderCapabilityLevel =
  | 'unsupported'
  | 'manual'
  | 'assisted'
  | 'best_effort'

export type ProviderEvidenceScope = {
  providerId: ProviderId
  capabilityId: ProviderCapabilityId
  jurisdiction: string
  accountScope: string
  serviceScope: string
  featureScope: string
}

export type ProviderPermissionDraft = ProviderEvidenceScope & {
  status: ProviderPermissionStatus
  sourceTitle?: string
  sourceReference?: string
  sourceVersion?: string
  effectiveDate?: string
  reviewer: string
  reviewedAt: string
  restrictions: string
  nextReview?: string
}

export type ProviderPermissionRecord = {
  id: string
  scope: ProviderEvidenceScope
}

export type ProviderPermissionReview = ProviderPermissionDraft & {
  id: string
  permissionRecordId: string
  recordedAt: string
}

export type ProviderCapabilityDraft = ProviderEvidenceScope & {
  permissionRecordId: string
  level: ProviderCapabilityLevel
  testedApplicationVersion: string
  testedPlatform: string
  testedOsVersion: string
  testedArchitecture: string
  testedElectronVersion: string
  evidenceReference: string
  observationDate: string
  limitations: string
  lastVerifiedAt: string
  reviewer: string
}

export type ProviderCapabilityEvidence = ProviderCapabilityDraft & {
  id: string
  recordedAt: string
}

export type ProviderEvidenceSnapshot = {
  permissionRecords: ProviderPermissionRecord[]
  permissionReviews: ProviderPermissionReview[]
  capabilityReviews: ProviderCapabilityEvidence[]
}

type RecordRow = {
  id: string
  provider_id: ProviderId
  capability_id: ProviderCapabilityId
  jurisdiction: string
  account_scope: string
  service_scope: string
  feature_scope: string
}

type PermissionRow = RecordRow & {
  status: ProviderPermissionStatus
  source_title: string | null
  source_reference: string | null
  source_version: string | null
  effective_date: string | null
  reviewer: string
  reviewed_at: string
  restrictions: string
  next_review: string | null
  recorded_at: string
  permission_record_id: string
  id: string
}

type CapabilityRow = RecordRow & {
  permission_record_id: string
  level: ProviderCapabilityLevel
  tested_application_version: string
  tested_platform: string
  tested_os_version: string
  tested_architecture: string
  tested_electron_version: string
  evidence_reference: string
  observation_date: string
  limitations: string
  last_verified_at: string
  reviewer: string
  recorded_at: string
  id: string
}

const capabilityIds = new Set<ProviderCapabilityId>([
  'provider_submission',
  'automated_extraction',
  'result_insertion'
])
const permissionStatuses = new Set<ProviderPermissionStatus>([
  'unknown',
  'permitted',
  'not_permitted',
  'ambiguous',
  'stale',
  'revoked'
])
const capabilityLevels = new Set<ProviderCapabilityLevel>([
  'unsupported',
  'manual',
  'assisted',
  'best_effort'
])
const datePattern = /^\d{4}-\d{2}-\d{2}$/
const internalReferencePattern = /^internal:[A-Za-z0-9._:-]{1,200}$/

function exactKeys(value: object, allowed: readonly string[]): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw new TypeError(`Unknown evidence field: ${key}`)
  }
}

function bounded(value: unknown, name: string, max: number, required = true): string {
  if (typeof value !== 'string') throw new TypeError(`${name} must be a string`)
  const trimmed = value.trim()
  if (required && !trimmed) throw new TypeError(`${name} is required`)
  if (trimmed.length > max) throw new TypeError(`${name} is too long`)
  return trimmed
}

function date(value: unknown, name: string, required = true): string | undefined {
  if (value === undefined && !required) return undefined
  const trimmed = bounded(value, name, 10, required)
  if (!datePattern.test(trimmed)) throw new TypeError(`${name} must use YYYY-MM-DD`)
  return trimmed
}

function sourceReference(value: unknown, name: string): string | undefined {
  if (value === undefined) return undefined
  const trimmed = bounded(value, name, 2048)
  if (internalReferencePattern.test(trimmed)) return trimmed
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw new TypeError(`${name} must be HTTPS or an internal reference`)
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new TypeError(`${name} must be a safe HTTPS URL or internal reference`)
  }
  return trimmed
}

export class ProviderEvidenceRepository {
  private readonly database: DatabaseEngine

  constructor(database: DatabaseEngine) {
    this.database = database
  }

  recordPermissionReview(draft: ProviderPermissionDraft): {
    record: ProviderPermissionRecord
    review: ProviderPermissionReview
  } {
    exactKeys(draft, [
      'providerId','capabilityId','jurisdiction','accountScope','serviceScope','featureScope',
      'status','sourceTitle','sourceReference','sourceVersion','effectiveDate','reviewer',
      'reviewedAt','restrictions','nextReview'
    ])
    const scope = this.validateScope(draft)
    if (!permissionStatuses.has(draft.status)) throw new TypeError('Invalid permission status')
    const reviewer = bounded(draft.reviewer, 'reviewer', 200)
    const reviewedAt = date(draft.reviewedAt, 'reviewedAt')
    if (!reviewedAt) throw new TypeError('reviewedAt is required')
    const restrictions = bounded(draft.restrictions, 'restrictions', 2000, false)
    const effectiveDate = date(draft.effectiveDate, 'effectiveDate', false)
    const nextReview = date(draft.nextReview, 'nextReview', false)
    const sourceTitle = draft.sourceTitle === undefined ? undefined : bounded(draft.sourceTitle, 'sourceTitle', 500, false)
    const sourceRef = sourceReference(draft.sourceReference, 'sourceReference')
    const sourceVersion = draft.sourceVersion === undefined ? undefined : bounded(draft.sourceVersion, 'sourceVersion', 100, false)
    if (draft.status !== 'unknown' && (!sourceTitle || !sourceRef)) {
      throw new TypeError('Source title and reference are required')
    }

    try {
      return this.database.transaction(() => {
        let recordRow = this.database.prepare<RecordRow>(
          `SELECT id, provider_id, capability_id, jurisdiction, account_scope, service_scope, feature_scope
           FROM provider_permission_records
           WHERE provider_id = ? AND capability_id = ? AND jurisdiction = ? AND account_scope = ?
             AND service_scope = ? AND feature_scope = ?`
        ).get(scope.providerId, scope.capabilityId, scope.jurisdiction, scope.accountScope, scope.serviceScope, scope.featureScope)
        if (!recordRow) {
          const id = randomUUID()
          const now = new Date().toISOString()
          this.database.prepare(
            `INSERT INTO provider_permission_records(
               id, provider_id, capability_id, jurisdiction, account_scope, service_scope, feature_scope, created_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(id, scope.providerId, scope.capabilityId, scope.jurisdiction, scope.accountScope, scope.serviceScope, scope.featureScope, now)
          recordRow = this.database.prepare<RecordRow>(
            `SELECT id, provider_id, capability_id, jurisdiction, account_scope, service_scope, feature_scope
             FROM provider_permission_records
             WHERE provider_id = ? AND capability_id = ? AND jurisdiction = ? AND account_scope = ?
               AND service_scope = ? AND feature_scope = ?`
          ).get(scope.providerId, scope.capabilityId, scope.jurisdiction, scope.accountScope, scope.serviceScope, scope.featureScope)!
        }
        const sequenceRow = this.database.prepare<{ sequence: number }>(
          'SELECT COALESCE(MAX(sequence), 0) + 1 AS sequence FROM provider_permission_reviews WHERE permission_record_id = ?'
        ).get(recordRow.id)!
        const id = randomUUID()
        const recordedAt = new Date().toISOString()
        this.database.prepare(
          `INSERT INTO provider_permission_reviews(
             id, permission_record_id, sequence, provider_id, capability_id, jurisdiction,
             account_scope, service_scope, feature_scope, status, source_title, source_reference,
             source_version, effective_date, reviewer, reviewed_at, restrictions, next_review, recorded_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          id, recordRow.id, sequenceRow.sequence, scope.providerId, scope.capabilityId, scope.jurisdiction,
          scope.accountScope, scope.serviceScope, scope.featureScope, draft.status,           sourceTitle ?? null,
          sourceRef ?? null, sourceVersion ?? null, effectiveDate ?? null, reviewer, reviewedAt,
          restrictions, nextReview ?? null, recordedAt
        )
        const record: ProviderPermissionRecord = { id: recordRow.id, scope }
        const review: ProviderPermissionReview = {
          ...scope,
          id,
          permissionRecordId: recordRow.id,
          status: draft.status,
          ...(sourceTitle !== undefined ? { sourceTitle } : {}),
          ...(sourceRef !== undefined ? { sourceReference: sourceRef } : {}),
          ...(sourceVersion !== undefined ? { sourceVersion } : {}),
          ...(effectiveDate !== undefined ? { effectiveDate } : {}),
          reviewer,
          reviewedAt,
          restrictions,
          ...(nextReview !== undefined ? { nextReview } : {}),
          recordedAt
        }
        return { record, review }
      })
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      throw error
    }
  }

  recordCapabilityReview(draft: ProviderCapabilityDraft): ProviderCapabilityEvidence {
    exactKeys(draft, [
      'providerId','capabilityId','jurisdiction','accountScope','serviceScope','featureScope',
      'permissionRecordId','level','testedApplicationVersion','testedPlatform','testedOsVersion',
      'testedArchitecture','testedElectronVersion','evidenceReference','observationDate','limitations',
      'lastVerifiedAt','reviewer'
    ])
    const scope = this.validateScope(draft)
    if (!capabilityLevels.has(draft.level)) throw new TypeError('Invalid capability level')
    const permissionRecord = this.database.prepare<{ id: string; provider_id: ProviderId; capability_id: ProviderCapabilityId; jurisdiction: string; account_scope: string; service_scope: string; feature_scope: string }>(
      `SELECT id, provider_id, capability_id, jurisdiction, account_scope, service_scope, feature_scope
       FROM provider_permission_records WHERE id = ?`
    ).get(draft.permissionRecordId)
    if (
      !permissionRecord ||
      permissionRecord.provider_id !== scope.providerId ||
      permissionRecord.capability_id !== scope.capabilityId ||
      permissionRecord.jurisdiction !== scope.jurisdiction ||
      permissionRecord.account_scope !== scope.accountScope ||
      permissionRecord.service_scope !== scope.serviceScope ||
      permissionRecord.feature_scope !== scope.featureScope
    ) {
      throw new TypeError('Capability evidence is not linked to an exact permission record')
    }
    const fields = [
      ['testedApplicationVersion', draft.testedApplicationVersion, 100],
      ['testedPlatform', draft.testedPlatform, 200],
      ['testedOsVersion', draft.testedOsVersion, 200],
      ['testedArchitecture', draft.testedArchitecture, 200],
      ['testedElectronVersion', draft.testedElectronVersion, 100],
      ['reviewer', draft.reviewer, 200],
      ['limitations', draft.limitations, 2000]
    ] as const
    for (const [name, value, max] of fields) {
      bounded(value, name, max, name !== 'limitations')
    }
    const evidenceReference = sourceReference(draft.evidenceReference, 'evidenceReference')
    if (!evidenceReference) throw new TypeError('evidenceReference is required')
    const observationDate = date(draft.observationDate, 'observationDate')
    const lastVerifiedAt = date(draft.lastVerifiedAt, 'lastVerifiedAt')
    if (!observationDate || !lastVerifiedAt) throw new TypeError('Technical evidence dates are required')

    const id = randomUUID()
    const recordedAt = new Date().toISOString()
    try {
      this.database.prepare(
        `INSERT INTO provider_capability_reviews(
           id, permission_record_id, provider_id, capability_id, jurisdiction, account_scope,
           service_scope, feature_scope, level, tested_application_version, tested_platform,
           tested_os_version, tested_architecture, tested_electron_version, evidence_reference,
           observation_date, limitations, last_verified_at, reviewer, recorded_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id, draft.permissionRecordId, scope.providerId, scope.capabilityId, scope.jurisdiction,
        scope.accountScope, scope.serviceScope, scope.featureScope, draft.level,
        draft.testedApplicationVersion.trim(), draft.testedPlatform.trim(), draft.testedOsVersion.trim(),
        draft.testedArchitecture.trim(), draft.testedElectronVersion.trim(), evidenceReference,
        observationDate, bounded(draft.limitations, 'limitations', 2000, false),
        lastVerifiedAt, bounded(draft.reviewer, 'reviewer', 200), recordedAt
      )
      return {
        ...scope,
        permissionRecordId: draft.permissionRecordId,
        level: draft.level,
        testedApplicationVersion: draft.testedApplicationVersion.trim(),
        testedPlatform: draft.testedPlatform.trim(),
        testedOsVersion: draft.testedOsVersion.trim(),
        testedArchitecture: draft.testedArchitecture.trim(),
        testedElectronVersion: draft.testedElectronVersion.trim(),
        evidenceReference,
        observationDate,
        limitations: bounded(draft.limitations, 'limitations', 2000, false),
        lastVerifiedAt,
        reviewer: bounded(draft.reviewer, 'reviewer', 200),
        id,
        recordedAt
      }
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      throw error
    }
  }

  listEvidence(): ProviderEvidenceSnapshot {
    try {
      const records = this.database.prepare<RecordRow>(
        `SELECT id, provider_id, capability_id, jurisdiction, account_scope, service_scope, feature_scope
         FROM provider_permission_records ORDER BY created_at, id`
      ).all().map((row) => ({
        id: row.id,
        scope: {
          providerId: row.provider_id,
          capabilityId: row.capability_id,
          jurisdiction: row.jurisdiction,
          accountScope: row.account_scope,
          serviceScope: row.service_scope,
          featureScope: row.feature_scope
        }
      }))
      const permissionReviews = this.database.prepare<PermissionRow>(
        `SELECT id, permission_record_id, provider_id, capability_id, jurisdiction, account_scope,
                service_scope, feature_scope, status, source_title, source_reference, source_version,
                effective_date, reviewer, reviewed_at, restrictions, next_review, recorded_at
         FROM provider_permission_reviews ORDER BY permission_record_id, sequence`
      ).all().map((row) => ({
        id: row.id,
        permissionRecordId: row.permission_record_id,
        providerId: row.provider_id,
        capabilityId: row.capability_id,
        jurisdiction: row.jurisdiction,
        accountScope: row.account_scope,
        serviceScope: row.service_scope,
        featureScope: row.feature_scope,
        status: row.status,
        ...(row.source_title !== null ? { sourceTitle: row.source_title } : {}),
        ...(row.source_reference !== null ? { sourceReference: row.source_reference } : {}),
        ...(row.source_version !== null ? { sourceVersion: row.source_version } : {}),
        ...(row.effective_date !== null ? { effectiveDate: row.effective_date } : {}),
        reviewer: row.reviewer,
        reviewedAt: row.reviewed_at,
        restrictions: row.restrictions,
        ...(row.next_review !== null ? { nextReview: row.next_review } : {}),
        recordedAt: row.recorded_at
      }))
      const capabilityReviews = this.database.prepare<CapabilityRow>(
        `SELECT id, permission_record_id, provider_id, capability_id, jurisdiction, account_scope,
                service_scope, feature_scope, level, tested_application_version, tested_platform,
                tested_os_version, tested_architecture, tested_electron_version, evidence_reference,
                observation_date, limitations, last_verified_at, reviewer, recorded_at
         FROM provider_capability_reviews ORDER BY recorded_at, id`
      ).all().map((row) => ({
        id: row.id,
        permissionRecordId: row.permission_record_id,
        providerId: row.provider_id,
        capabilityId: row.capability_id,
        jurisdiction: row.jurisdiction,
        accountScope: row.account_scope,
        serviceScope: row.service_scope,
        featureScope: row.feature_scope,
        level: row.level,
        testedApplicationVersion: row.tested_application_version,
        testedPlatform: row.tested_platform,
        testedOsVersion: row.tested_os_version,
        testedArchitecture: row.tested_architecture,
        testedElectronVersion: row.tested_electron_version,
        evidenceReference: row.evidence_reference,
        observationDate: row.observation_date,
        limitations: row.limitations,
        lastVerifiedAt: row.last_verified_at,
        reviewer: row.reviewer,
        recordedAt: row.recorded_at
      }))
      return { permissionRecords: records, permissionReviews, capabilityReviews }
    } catch (error) {
      if (error instanceof DatabaseUnavailableError) throw error
      throw error
    }
  }

  private validateScope(draft: ProviderEvidenceScope): ProviderEvidenceScope {
    if (!SUPPORTED_PROVIDER_IDS.includes(draft.providerId)) throw new TypeError('Invalid provider')
    if (!capabilityIds.has(draft.capabilityId)) throw new TypeError('Invalid capability')
    return {
      providerId: draft.providerId,
      capabilityId: draft.capabilityId,
      jurisdiction: bounded(draft.jurisdiction, 'jurisdiction', 200),
      accountScope: bounded(draft.accountScope, 'accountScope', 200),
      serviceScope: bounded(draft.serviceScope, 'serviceScope', 200),
      featureScope: bounded(draft.featureScope, 'featureScope', 200)
    }
  }
}
