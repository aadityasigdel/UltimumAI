import { useState } from 'react'
import type { ProviderId, ProviderOperationResult } from '../../../../preload/contracts'

const providers: ReadonlyArray<{ id: ProviderId; name: string }> = [
  { id: 'chatgpt', name: 'ChatGPT' },
  { id: 'gemini', name: 'Gemini' },
  { id: 'claude', name: 'Claude' },
  { id: 'deepseek', name: 'DeepSeek' },
  { id: 'grok', name: 'Grok' },
  { id: 'qwen', name: 'Qwen' },
  { id: 'kimi', name: 'Kimi' }
]

type ProviderPanelViewProps = {
  activeProvider: ProviderId | null
  busy: boolean
  message: string | null
  onOpen?: (provider: ProviderId) => void
  onClose?: (provider: ProviderId) => void
}

export function ProviderPanelView({
  activeProvider,
  busy,
  message,
  onOpen = () => {},
  onClose = () => {}
}: ProviderPanelViewProps) {
  const activeProviderName = providers.find(({ id }) => id === activeProvider)?.name

  return (
    <section aria-labelledby="providers-heading">
      <header>
        <h2 id="providers-heading">Provider websites</h2>
        <p>Manual browsing only. UAW does not submit prompts, extract conversations, or insert results.</p>
        <p>Provider views appear beside this workspace. Provider pages receive no project access.</p>
      </header>

      {message && <p role="alert">{message}</p>}

      {activeProvider && activeProviderName ? (
        <div>
          <p role="status">{activeProviderName} is open for manual browsing.</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => onClose(activeProvider)}
          >
            Close {activeProviderName}
          </button>
        </div>
      ) : (
        <ul>
          {providers.map(({ id, name }) => (
            <li key={id}>
              <button type="button" disabled={busy} onClick={() => onOpen(id)}>
                Open {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function isFailure(result: ProviderOperationResult): result is Extract<
  ProviderOperationResult,
  { ok: false }
> {
  return !result.ok
}

export function ProvidersPanel() {
  const [activeProvider, setActiveProvider] = useState<ProviderId | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function openProvider(provider: ProviderId): Promise<void> {
    setBusy(true)
    setMessage(null)
    try {
      const result = await window.uaw.providers.open(provider)
      if (!result.ok) {
        setMessage('Could not open this provider website.')
        return
      }
      setActiveProvider(result.value.providerId)
    } catch {
      setMessage('Could not open this provider website.')
    } finally {
      setBusy(false)
    }
  }

  async function closeProvider(provider: ProviderId): Promise<void> {
    setBusy(true)
    setMessage(null)
    try {
      const result = await window.uaw.providers.close(provider)
      if (isFailure(result)) {
        setMessage('Could not close this provider website.')
        return
      }
      setActiveProvider(null)
    } catch {
      setMessage('Could not close this provider website.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ProviderPanelView
      activeProvider={activeProvider}
      busy={busy}
      message={message}
      onOpen={(provider) => void openProvider(provider)}
      onClose={(provider) => void closeProvider(provider)}
    />
  )
}
