import { SUPPORTED_PROVIDER_IDS, isSupportedProviderId, type ProviderId } from '../providers/ProviderPartition'
import { evaluateProviderCapability, type ProviderCapabilityState, type ProviderRuntimeTarget } from '../workflows/ProviderCapabilityPolicy'
import type {
  ProviderCapabilityDraft,
  ProviderCapabilityId,
  ProviderEvidenceSnapshot,
  ProviderPermissionDraft
} from '../workflows/ProviderEvidenceRepository'

type Frame = { readonly url: string }
type RendererContents = { readonly mainFrame: Frame; isDestroyed(): boolean }
type InvokeEvent = { readonly sender: RendererContents; readonly senderFrame: Frame | null }
type EvidenceService = {
  list(): Promise<ProviderEvidenceSnapshot>
  recordPermission(draft: ProviderPermissionDraft): Promise<unknown>
  recordCapability(draft: ProviderCapabilityDraft): Promise<unknown>
}

const capabilityIds: readonly ProviderCapabilityId[] = [
  'provider_submission',
  'automated_extraction',
  'result_insertion'
]
const permissionStatuses = new Set(['unknown','permitted','not_permitted','ambiguous','stale','revoked'])
const capabilityLevels = new Set(['unsupported','manual','assisted','best_effort'])
const denied = { ok: false, error: { code: 'P3_DENIED' } } as const
const unavailable = { ok: false, error: { code: 'P3_UNAVAILABLE' } } as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
}

function hasExactKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  if (!isRecord(value)) return false
  const actual = Reflect.ownKeys(value)
  if (actual.some((key) => typeof key !== 'string')) return false
  const sortedActual = (actual as string[]).sort()
  const sortedExpected = [...keys].sort()
  return sortedActual.length === sortedExpected.length &&
    sortedActual.every((key, index) => key === sortedExpected[index])
}

function hasOnlyKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  if (!isRecord(value)) return false
  const allowed = new Set(keys)
  return Reflect.ownKeys(value).every((key) =>
    typeof key === 'string' && allowed.has(key)
  )
}

function text(value: unknown, max: number, required = true): value is string {
  return typeof value === 'string' &&
    (!required || value.trim().length > 0) &&
    value.trim().length <= max
}

function date(value: unknown): boolean {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function validReference(value: unknown): boolean {
  if (typeof value !== 'string' || value.trim().length === 0 ||
      value.trim().length > 2048) return false
  const trimmed = value.trim()
  if (/^internal:[A-Za-z0-9._:-]{1,200}$/.test(trimmed)) return true
  try {
    const url = new URL(trimmed)
    return url.protocol === 'https:' && !url.username && !url.password &&
      !url.search && !url.hash
  } catch {
    return false
  }
}

function validPermissionDraft(value: unknown): value is ProviderPermissionDraft {
  if (!hasOnlyKeys(value, [
    'providerId','capabilityId','jurisdiction','accountScope','serviceScope','featureScope',
    'status','sourceTitle','sourceReference','sourceVersion','effectiveDate','reviewer',
    'reviewedAt','restrictions','nextReview'
  ])) return false
  for (const key of [
    'providerId','capabilityId','jurisdiction','accountScope','serviceScope','featureScope',
    'status','reviewer','reviewedAt','restrictions'
  ]) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) return false
  }
  if (!isSupportedProviderId(value.providerId) ||
      !capabilityIds.includes(value.capabilityId as ProviderCapabilityId) ||
      !permissionStatuses.has(value.status as string)) return false
  if (!text(value.jurisdiction, 200) || !text(value.accountScope, 200) ||
      !text(value.serviceScope, 200) || !text(value.featureScope, 200) ||
      !text(value.reviewer, 200) || !date(value.reviewedAt) ||
      !text(value.restrictions, 2000, false)) return false
  if (value.status !== 'unknown') {
    if (!text(value.sourceTitle, 500) || !text(value.sourceReference, 2048)) return false
  }
  if (value.sourceTitle !== undefined && !text(value.sourceTitle, 500, false)) return false
  if (value.sourceReference !== undefined && !validReference(value.sourceReference)) return false
  if (value.sourceVersion !== undefined && !text(value.sourceVersion, 100, false)) return false
  if (value.effectiveDate !== undefined && !date(value.effectiveDate)) return false
  if (value.nextReview !== undefined && !date(value.nextReview)) return false
  return true
}

function validCapabilityDraft(value: unknown): value is ProviderCapabilityDraft {
  if (!hasExactKeys(value, [
    'providerId','capabilityId','jurisdiction','accountScope','serviceScope','featureScope',
    'permissionRecordId','level','testedApplicationVersion','testedPlatform','testedOsVersion',
    'testedArchitecture','testedElectronVersion','evidenceReference','observationDate','limitations',
    'lastVerifiedAt','reviewer'
  ])) return false
  if (!isSupportedProviderId(value.providerId) ||
      !capabilityIds.includes(value.capabilityId as ProviderCapabilityId) ||
      !capabilityLevels.has(value.level as string) ||
      !text(value.permissionRecordId, 100) ||
      !text(value.jurisdiction, 200) || !text(value.accountScope, 200) ||
      !text(value.serviceScope, 200) || !text(value.featureScope, 200) ||
      !text(value.testedApplicationVersion, 100) || !text(value.testedPlatform, 200) ||
      !text(value.testedOsVersion, 200) || !text(value.testedArchitecture, 200) ||
      !text(value.testedElectronVersion, 100) || !validReference(value.evidenceReference) ||
      !date(value.observationDate) || !text(value.limitations, 2000, false) ||
      !date(value.lastVerifiedAt) || !text(value.reviewer, 200)) return false
  return true
}

export class P3Ipc {
  constructor(
    private readonly evidence: EvidenceService,
    private readonly runtime: ProviderRuntimeTarget,
    private readonly trustedContents: RendererContents,
    private readonly isTrustedFrameUrl: (url: string) => boolean
  ) {}

  async handle(channel: string, event: InvokeEvent, ...args: unknown[]): Promise<unknown> {
    if (!this.isTrustedSender(event)) return denied
    const payload = args.length === 1 ? args[0] : Symbol('invalid')
    try {
      switch (channel) {
        case 'p3:evidence:list':
          if (args.length !== 0) return denied
          return await this.listStates()
        case 'p3:permission:record':
          if (!validPermissionDraft(payload)) return denied
          return { ok: true, value: await this.evidence.recordPermission(payload) }
        case 'p3:capability:record':
          if (!validCapabilityDraft(payload)) return denied
          return { ok: true, value: await this.evidence.recordCapability(payload) }
        default:
          return denied
      }
    } catch {
      return unavailable
    }
  }

  private async listStates(): Promise<unknown> {
    const snapshot = await this.evidence.list()
    const states: ProviderCapabilityState[] = []
    for (const providerId of SUPPORTED_PROVIDER_IDS) {
      for (const capabilityId of capabilityIds) {
        const records = snapshot.permissionRecords.filter((record) =>
          record.scope.providerId === providerId &&
          record.scope.capabilityId === capabilityId
        )
        if (records.length === 0) {
          states.push({
            providerId,
            capabilityId,
            scope: null,
            permissionRecordId: null,
            permissionStatus: 'unknown',
            capabilityLevel: 'unknown',
            evaluation: evaluateProviderCapability(null, null, {
              providerId,
              capabilityId,
              jurisdiction: '',
              accountScope: '',
              serviceScope: '',
              featureScope: '',
              ...this.runtime
            })
          })
          continue
        }
        for (const record of records) {
          const permission = [...snapshot.permissionReviews]
            .filter((review) => review.permissionRecordId === record.id)
            .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0] ?? null
          const capability = [...snapshot.capabilityReviews]
            .filter((review) => review.permissionRecordId === record.id)
            .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0] ?? null
          states.push({
            providerId,
            capabilityId,
            scope: record.scope,
            permissionRecordId: record.id,
            permissionStatus: permission?.status ?? 'unknown',
            capabilityLevel: capability?.level ?? 'unknown',
            evaluation: evaluateProviderCapability(permission, capability, {
              ...record.scope,
              ...this.runtime
            })
          })
        }
      }
    }
    return { ok: true, value: { runtime: this.runtime, states, evidence: snapshot } }
  }

  private isTrustedSender(event: InvokeEvent): boolean {
    return event.sender === this.trustedContents &&
      event.senderFrame !== null &&
      event.senderFrame === this.trustedContents.mainFrame &&
      !this.trustedContents.isDestroyed() &&
      this.isTrustedFrameUrl(event.senderFrame.url)
  }
}
