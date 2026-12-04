import { useEffect, useState } from 'react'
import type { ProviderId } from '../../../../preload/contracts'
import type { ProviderCapabilityState, ProviderRuntimeTarget } from '../../../../main/workflows/ProviderCapabilityPolicy'
import type {
  ProviderCapabilityId,
  ProviderEvidenceSnapshot,
  ProviderPermissionStatus,
  ProviderCapabilityLevel
} from '../../../../main/workflows/ProviderEvidenceRepository'

const providers: readonly ProviderId[] = [
  'chatgpt',
  'gemini',
  'claude',
  'deepseek',
  'grok',
  'qwen',
  'kimi'
]
const capabilities: readonly ProviderCapabilityId[] = [
  'provider_submission',
  'automated_extraction',
  'result_insertion'
]
const permissionStatuses: readonly ProviderPermissionStatus[] = [
  'unknown',
  'permitted',
  'not_permitted',
  'ambiguous',
  'stale',
  'revoked'
]
const capabilityLevels: readonly ProviderCapabilityLevel[] = [
  'unsupported',
  'manual',
  'assisted',
  'best_effort'
]

function stateLabel(state: ProviderCapabilityState): string {
  if (state.permissionStatus === 'unknown' && state.capabilityLevel === 'unknown') return 'Unknown'
  if (state.permissionStatus === 'stale') return 'Permission review is stale'
  if (state.permissionStatus === 'revoked') return 'Permission review is revoked'
  if (state.permissionStatus === 'ambiguous') return 'Permission evidence is ambiguous'
  if (state.permissionStatus === 'not_permitted') return 'Permission is not permitted'
  if (state.evaluation.eligibleForFutureAutomation) return 'Eligible under recorded gates'
  return 'Disabled'
}

export function ProviderEvidenceWorkspace() {
  const [runtime, setRuntime] = useState<ProviderRuntimeTarget | null>(null)
  const [snapshot, setSnapshot] = useState<ProviderEvidenceSnapshot>({
    permissionRecords: [],
    permissionReviews: [],
    capabilityReviews: []
  })
  const [states, setStates] = useState<ProviderCapabilityState[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [providerId, setProviderId] = useState<ProviderId>('chatgpt')
  const [capabilityId, setCapabilityId] = useState<ProviderCapabilityId>('provider_submission')
  const [jurisdiction, setJurisdiction] = useState('US')
  const [accountScope, setAccountScope] = useState('consumer')
  const [serviceScope, setServiceScope] = useState('chatgpt')
  const [featureScope, setFeatureScope] = useState('text')
  const [permissionStatus, setPermissionStatus] = useState<ProviderPermissionStatus>('unknown')
  const [permissionReviewer, setPermissionReviewer] = useState('')
  const [permissionReviewedAt, setPermissionReviewedAt] = useState('')
  const [sourceTitle, setSourceTitle] = useState('')
  const [sourceReference, setSourceReference] = useState('')
  const [restrictions, setRestrictions] = useState('')
  const [technicalLevel, setTechnicalLevel] = useState<ProviderCapabilityLevel>('unsupported')
  const [technicalReviewer, setTechnicalReviewer] = useState('')
  const [technicalReference, setTechnicalReference] = useState('')
  const [observationDate, setObservationDate] = useState('')
  const [lastVerifiedAt, setLastVerifiedAt] = useState('')
  const [limitations, setLimitations] = useState('')

  async function reload(): Promise<void> {
    setLoading(true)
    setError(null)
    try {
      const result = await window.uaw.p3.listStates()
      if (!result.ok) {
        setError('Provider evidence is unavailable.')
        return
      }
      setRuntime(result.value.runtime)
      setSnapshot(result.value.evidence)
      setStates(result.value.states)
    } catch {
      setError('Provider evidence is unavailable.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void reload()
  }, [])

  function selectedState(): ProviderCapabilityState | null {
    return states.find((state) =>
      state.providerId === providerId &&
      state.capabilityId === capabilityId &&
      state.scope?.jurisdiction === jurisdiction &&
      state.scope?.accountScope === accountScope &&
      state.scope?.serviceScope === serviceScope &&
      state.scope?.featureScope === featureScope
    ) ?? states.find((state) =>
      state.providerId === providerId &&
      state.capabilityId === capabilityId &&
      state.scope === null
    ) ?? null
  }

  async function recordPermission(): Promise<void> {
    setMessage(null)
    setError(null)
    try {
      const draft = {
        providerId,
        capabilityId,
        jurisdiction,
        accountScope,
        serviceScope,
        featureScope,
        status: permissionStatus,
        ...(permissionStatus !== 'unknown'
          ? { sourceTitle, sourceReference }
          : {}),
        reviewer: permissionReviewer,
        reviewedAt: permissionReviewedAt,
        restrictions
      }
      const result = await window.uaw.p3.recordPermission(draft)
      if (!result.ok) {
        setError(result.error.code === 'P3_UNAVAILABLE'
          ? 'Provider evidence is unavailable.'
          : 'Permission evidence was denied.')
        return
      }
      setMessage('Permission evidence recorded.')
      await reload()
    } catch {
      setError('Permission evidence was denied.')
    }
  }

  async function recordCapability(): Promise<void> {
    setMessage(null)
    setError(null)
    const selected = selectedState()
    if (!selected?.permissionRecordId || !runtime) {
      setError('Record a permission review before linking technical evidence.')
      return
    }
    try {
      const result = await window.uaw.p3.recordCapability({
        providerId,
        capabilityId,
        jurisdiction,
        accountScope,
        serviceScope,
        featureScope,
        permissionRecordId: selected.permissionRecordId,
        level: technicalLevel,
        testedApplicationVersion: runtime.applicationVersion,
        testedPlatform: runtime.platform,
        testedOsVersion: runtime.osVersion,
        testedArchitecture: runtime.architecture,
        testedElectronVersion: runtime.electronVersion,
        evidenceReference: technicalReference,
        observationDate,
        limitations,
        lastVerifiedAt,
        reviewer: technicalReviewer
      })
      if (!result.ok) {
        setError(result.error.code === 'P3_UNAVAILABLE'
          ? 'Provider evidence is unavailable.'
          : 'Technical evidence was denied.')
        return
      }
      setMessage('Technical evidence recorded.')
      await reload()
    } catch {
      setError('Technical evidence was denied.')
    }
  }

  const permissionReviews = snapshot.permissionReviews.filter((review) =>
    review.providerId === providerId &&
    review.capabilityId === capabilityId &&
    review.jurisdiction === jurisdiction &&
    review.accountScope === accountScope &&
    review.serviceScope === serviceScope &&
    review.featureScope === featureScope
  )
  const capabilityReviews = snapshot.capabilityReviews.filter((review) =>
    review.providerId === providerId &&
    review.capabilityId === capabilityId &&
    review.jurisdiction === jurisdiction &&
    review.accountScope === accountScope &&
    review.serviceScope === serviceScope &&
    review.featureScope === featureScope
  )
  const state = selectedState()

  return (
    <section className="evidence-workspace" aria-labelledby="evidence-heading">
      <header>
        <h2 id="evidence-heading">Provider permission evidence</h2>
        <p>Gate eligibility is not an implemented automation feature. It only reports whether recorded evidence could support a future, separately authorized capability.</p>
      </header>

      {loading && <p role="status">Loading provider evidence...</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      <div className="evidence-layout">
        <section aria-label="Provider and capability states">
          {providers.flatMap((provider) =>
            capabilities.map((capability) => {
              const pairState = states.find((item) =>
                item.providerId === provider &&
                item.capabilityId === capability &&
                item.scope === null
              )
              const exactState = states.find((item) =>
                item.providerId === provider &&
                item.capabilityId === capability &&
                item.scope !== null
              )
              const displayState = exactState ?? pairState
              return (
                <article
                  key={`${provider}:${capability}`}
                  data-testid="provider-evidence-state"
                  className="evidence-state"
                >
                  <strong>{provider}</strong>
                  <span>{capability.replaceAll('_', ' ')}</span>
                  <span className="state-label">{displayState ? stateLabel(displayState) : 'Unknown'}</span>
                  {displayState?.evaluation.reasons.includes('MISSING_CAPABILITY') && (
                    <span>Missing capability evidence</span>
                  )}
                  {displayState?.evaluation.reasons.length
                    ? <span>{displayState.evaluation.reasons.join(', ')}</span>
                    : null}
                </article>
              )
            })
          )}
        </section>

        <section aria-labelledby="evidence-editor-heading">
          <h3 id="evidence-editor-heading">Evidence editor</h3>
          <div className="evidence-controls">
            <label>Provider
              <select value={providerId} onChange={(event) => setProviderId(event.target.value as ProviderId)}>
                {providers.map((provider) => <option key={provider} value={provider}>{provider}</option>)}
              </select>
            </label>
            <label>Capability
              <select value={capabilityId} onChange={(event) => setCapabilityId(event.target.value as ProviderCapabilityId)}>
                {capabilities.map((capability) => <option key={capability} value={capability}>{capability}</option>)}
              </select>
            </label>
          </div>

          {runtime && (
            <p className="runtime-target">
              Runtime target: {runtime.applicationVersion} / {runtime.platform} / {runtime.osVersion} / {runtime.architecture} / Electron {runtime.electronVersion}
            </p>
          )}

          <fieldset>
            <legend>Permission review</legend>
            <div className="evidence-controls">
              <label>Jurisdiction<input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} /></label>
              <label>Account scope<input value={accountScope} onChange={(event) => setAccountScope(event.target.value)} /></label>
              <label>Service scope<input value={serviceScope} onChange={(event) => setServiceScope(event.target.value)} /></label>
              <label>Feature scope<input value={featureScope} onChange={(event) => setFeatureScope(event.target.value)} /></label>
              <label>Permission status
                <select value={permissionStatus} onChange={(event) => setPermissionStatus(event.target.value as ProviderPermissionStatus)}>
                  {permissionStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
              </label>
              <label>Permission reviewer<input value={permissionReviewer} onChange={(event) => setPermissionReviewer(event.target.value)} /></label>
              <label>Permission source title<input value={sourceTitle} onChange={(event) => setSourceTitle(event.target.value)} /></label>
              <label>Permission source reference<input value={sourceReference} onChange={(event) => setSourceReference(event.target.value)} /></label>
              <label>Permission reviewed at<input type="date" value={permissionReviewedAt} onChange={(event) => setPermissionReviewedAt(event.target.value)} /></label>
              <label>Restrictions<textarea value={restrictions} onChange={(event) => setRestrictions(event.target.value)} /></label>
            </div>
            <button type="button" onClick={() => void recordPermission()}>Record permission review</button>
          </fieldset>

          <fieldset>
            <legend>Technical evidence</legend>
            <div className="evidence-controls">
              <label>Capability level
                <select value={technicalLevel} onChange={(event) => setTechnicalLevel(event.target.value as ProviderCapabilityLevel)}>
                  {capabilityLevels.map((level) => <option key={level} value={level}>{level}</option>)}
                </select>
              </label>
              <label>Technical reviewer<input value={technicalReviewer} onChange={(event) => setTechnicalReviewer(event.target.value)} /></label>
              <label>Technical evidence reference<input value={technicalReference} onChange={(event) => setTechnicalReference(event.target.value)} /></label>
              <label>Observation date<input type="date" value={observationDate} onChange={(event) => setObservationDate(event.target.value)} /></label>
              <label>Last verified at<input type="date" value={lastVerifiedAt} onChange={(event) => setLastVerifiedAt(event.target.value)} /></label>
              <label>Limitations<textarea value={limitations} onChange={(event) => setLimitations(event.target.value)} /></label>
            </div>
            <button type="button" onClick={() => void recordCapability()}>Record technical evidence</button>
          </fieldset>

          {state && !state.evaluation.eligibleForFutureAutomation && (
            <p role="status">
              {state.permissionStatus === 'stale'
                ? 'Permission review is stale'
                : state.evaluation.reasons.includes('MISSING_CAPABILITY')
                  ? 'Missing capability evidence'
                  : 'Capability remains disabled'}
            </p>
          )}

          <section aria-labelledby="review-history-heading">
            <h3 id="review-history-heading">Append-only review history</h3>
            {permissionReviews.length === 0 && capabilityReviews.length === 0
              ? <p>No evidence reviews recorded for this exact scope.</p>
              : null}
            {permissionReviews.map((review) => (
              <article key={review.id}>
                <strong>Permission: {review.status}</strong>
                <p>Reviewer: {review.reviewer}; reviewed: {review.reviewedAt}</p>
                {review.sourceTitle && <p>Source: {review.sourceTitle}</p>}
                {review.sourceReference && <p>Reference: {review.sourceReference}</p>}
                {review.restrictions && <p>Restrictions: {review.restrictions}</p>}
              </article>
            ))}
            {capabilityReviews.map((review) => (
              <article key={review.id}>
                <strong>Technical: {review.level}</strong>
                <p>Reviewer: {review.reviewer}; verified: {review.lastVerifiedAt}</p>
                <p>Reference: {review.evidenceReference}</p>
                {review.limitations && <p>Limitations: {review.limitations}</p>}
              </article>
            ))}
          </section>
        </section>
      </div>
    </section>
  )
}
