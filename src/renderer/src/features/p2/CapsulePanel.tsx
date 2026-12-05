import { useEffect, useState } from 'react'
import type {
  CapsuleHandoff,
  CapsuleRevision
} from '../../../../main/workflows/CapsuleRepository'

type ReviewAction = (revisionId: string) => Promise<CapsuleRevision | void>
type HandoffAction = (revisionId: string) => Promise<CapsuleHandoff>

type CapsulePanelProps = {
  capsule?: CapsuleRevision | null
  onReview?: ReviewAction
  onCopy?: HandoffAction
  onExport?: HandoffAction
}

export function CapsulePanel({
  capsule = null,
  onReview,
  onCopy,
  onExport
}: CapsulePanelProps) {
  const [snapshot, setSnapshot] = useState(capsule)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setSnapshot(capsule)
    setStatus('')
  }, [capsule])

  if (!snapshot) {
    return (
      <section aria-labelledby="capsules-heading">
        <h2 id="capsules-heading">Context capsules</h2>
        <p>No context capsule selected.</p>
        <p>Capsules include only sources you explicitly select.</p>
      </section>
    )
  }

  const reviewed = snapshot.reviewState === 'reviewed'
  const copyEnabled = reviewed && Boolean(onCopy) && !busy
  const exportEnabled = reviewed && Boolean(onExport) && !busy

  const review = async () => {
    if (!onReview) return
    setBusy(true)
    setStatus('')
    try {
      const result = await onReview(snapshot.id)
      if (result) setSnapshot(result)
      setStatus('This exact snapshot is marked reviewed.')
    } catch {
      setStatus('Review could not be recorded.')
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    if (!onCopy || !copyEnabled) return
    setBusy(true)
    setStatus('')
    try {
      const result = await onCopy(snapshot.id)
      await navigator.clipboard.writeText(result.content)
      setStatus('Reviewed snapshot copied. Transfer it manually to a provider website.')
    } catch {
      setStatus('Copy was not completed.')
    } finally {
      setBusy(false)
    }
  }

  const exportText = async () => {
    if (!onExport || !exportEnabled) return
    setBusy(true)
    setStatus('')
    try {
      const result = await onExport(snapshot.id)
      const url = URL.createObjectURL(
        new Blob([result.content], { type: 'text/plain;charset=utf-8' })
      )
      const link = document.createElement('a')
      link.href = url
      link.download = `${snapshot.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')}.txt`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
      setStatus('Reviewed snapshot exported as plain text.')
    } catch {
      setStatus('Export was not completed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="capsules-heading">
      <h2 id="capsules-heading">Context capsule review</h2>
      <h3>{snapshot.name} — revision {snapshot.revision}</h3>
      <p>Review state: {snapshot.reviewState}</p>

      <h3>Sources and provenance</h3>
      {snapshot.sources.length ? (
        <ul>
          {snapshot.sources.map((source) => (
            <li key={source.id}>
              <strong>{source.type}: {source.label}</strong>
              <span> — revision {source.sourceRevision}; {source.deletionState}</span>
              <dl>
                {Object.entries(source.provenance).map(([field, value]) => (
                  value === null ? null : (
                    <div key={field}>
                      <dt>{field}</dt>
                      <dd>{value}</dd>
                    </div>
                  )
                ))}
              </dl>
              <pre>
                {source.contentSnapshot ||
                  (source.deletionState === 'deleted'
                    ? '[Deleted source content redacted]'
                    : '')}
              </pre>
            </li>
          ))}
        </ul>
      ) : (
        <p>No source records were selected.</p>
      )}

      <h3>Complete handoff snapshot</h3>
      <p>Review the complete snapshot below. Content is rendered as inert plain text.</p>
      <pre>{snapshot.content}</pre>

      <h3>Omissions</h3>
      {snapshot.omissions.length
        ? <ul>{snapshot.omissions.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
        : <p>None recorded.</p>}

      <h3>Truncations</h3>
      {snapshot.truncations.length
        ? <ul>{snapshot.truncations.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
        : <p>None recorded.</p>}

      <p role="note">
        Review all content for sensitive information before handoff. Provider cookies,
        tokens, credentials, session data, and MCP secrets are redacted from recognized
        secret-bearing fields.
      </p>
      {!reviewed && (
        <button type="button" disabled={!onReview || busy} onClick={review}>
          Review this exact snapshot
        </button>
      )}
      <button type="button" disabled={!copyEnabled} onClick={copy}>
        Copy reviewed snapshot
      </button>
      <button type="button" disabled={!exportEnabled} onClick={exportText}>
        Export reviewed snapshot
      </button>
      <p role="status" aria-live="polite">{status}</p>
      <p>Provider submission, scraping, extraction, and result insertion are unavailable.</p>
    </section>
  )
}
