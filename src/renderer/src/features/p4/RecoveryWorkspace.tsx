import { useEffect, useState } from 'react'
import type { BackupPreview, P4Result } from '../../../../preload/contracts'

type State = 'idle' | 'loading' | 'cancelled' | 'error'

function errorMessage(result: P4Result<unknown>): string {
  switch (result.error.code) {
    case 'P4_DENIED':
      return 'The recovery request was denied.'
    case 'P4_UNAVAILABLE':
      return 'The local database or backup service is unavailable.'
    case 'P4_CANCELLED':
      return 'The dialog was cancelled.'
  }
}

export function RecoveryWorkspace() {
  const [health, setHealth] = useState<'ok' | 'recovery_required' | 'unavailable'>('unavailable')
  const [healthMessage, setHealthMessage] = useState('Checking recovery status…')
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const [state, setState] = useState<State>('idle')
  const [status, setStatus] = useState('')

  async function refreshHealth() {
    const result = await window.uaw.p4.health()
    if (result.ok) {
      setHealth(result.value.status)
      setHealthMessage(result.value.message)
    } else {
      setHealth('unavailable')
      setHealthMessage(errorMessage(result))
    }
  }

  useEffect(() => {
    void refreshHealth()
  }, [])

  async function previewBackup() {
    setState('loading')
    setStatus('Previewing local backup contents…')
    const result = await window.uaw.p4.previewBackup()
    if (!result.ok) {
      setState(result.error.code === 'P4_CANCELLED' ? 'cancelled' : 'error')
      setStatus(errorMessage(result))
      return
    }
    setPreview(result.value)
    setState('idle')
    setStatus('Backup preview is ready.')
  }

  async function createBackup() {
    setState('loading')
    setStatus('Choosing a backup location…')
    const result = await window.uaw.p4.createBackup()
    if (!result.ok) {
      setState(result.error.code === 'P4_CANCELLED' ? 'cancelled' : 'error')
      setStatus(result.error.code === 'P4_CANCELLED' ? 'Backup creation cancelled.' : errorMessage(result))
      return
    }
    setState('idle')
    setStatus('Portable backup created.')
  }

  async function restoreBackup() {
    setState('loading')
    setStatus('Selecting and validating the backup…')
    const result = await window.uaw.p4.restoreBackup()
    if (!result.ok) {
      setState(result.error.code === 'P4_CANCELLED' ? 'cancelled' : 'error')
      setStatus(result.error.code === 'P4_CANCELLED' ? 'Restore cancelled.' : errorMessage(result))
      return
    }
    setState('idle')
    setStatus(`Restored ${result.value.importedProjectCount} new project(s).`)
    await refreshHealth()
  }

  return (
    <section className="recovery-workspace" aria-labelledby="recovery-heading">
      <h2 id="recovery-heading">Backup and recovery</h2>
      <p className={`recovery-health recovery-${health}`}>
        <strong>Recovery status:</strong> {healthMessage}
      </p>
      <p>
        Portable backups include project data but exclude provider, MCP, session, and credential partitions.
        User-authored text is not heuristically scrubbed for secrets. Review archive content before sharing.
      </p>
      <div className="recovery-controls" aria-label="Recovery actions">
        <button type="button" onClick={() => void previewBackup()} disabled={state === 'loading'}>
          Preview backup
        </button>
        <button type="button" onClick={() => void createBackup()} disabled={state === 'loading'}>
          Create backup
        </button>
        <button type="button" onClick={() => void restoreBackup()} disabled={state === 'loading'}>
          Restore backup
        </button>
      </div>
      {state === 'loading' && <p role="status">Working…</p>}
      {preview ? (
        <dl className="recovery-preview" aria-label="Portable backup preview">
          <dt>Projects</dt><dd>{preview.projectCount}</dd>
          <dt>Conversations</dt><dd>{preview.conversationCount}</dd>
          <dt>Messages</dt><dd>{preview.messageCount}</dd>
          <dt>Memory items</dt><dd>{preview.memoryItemCount}</dd>
          <dt>Capsules</dt><dd>{preview.capsuleCount}</dd>
          <dt>Skills</dt><dd>{preview.skillCount}</dd>
        </dl>
      ) : (
        <p>No backup preview loaded.</p>
      )}
      <p className={state === 'error' ? 'recovery-error' : ''} role={state === 'error' ? 'alert' : 'status'} aria-live="polite">
        {status || 'Recovery controls ready.'}
      </p>
    </section>
  )
}
