import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  useState: vi.fn()
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return { ...actual, useState: mocks.useState }
})

import { ProvidersPanel } from '../src/renderer/src/features/providers/ProvidersPanel'
import type { ProviderId, ProviderOpenResult } from '../src/preload/contracts'

type PanelProps = {
  onOpen: (provider: ProviderId) => void
}

function renderPanelHarness(open: (provider: ProviderId) => Promise<ProviderOpenResult>) {
  const setters = [vi.fn(), vi.fn(), vi.fn()]
  let stateIndex = 0
  mocks.useState.mockImplementation((initialValue: unknown) => [
    initialValue,
    setters[stateIndex++]
  ])
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { uaw: { providers: { open } } }
  })

  const panel = ProvidersPanel() as unknown as { props: PanelProps }
  return { panel, setActiveProvider: setters[0], setMessage: setters[2] }
}

describe('provider panel navigation state', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('marks a provider active only after navigation succeeds', async () => {
    let finishOpen: ((result: ProviderOpenResult) => void) | undefined
    const opening = new Promise<ProviderOpenResult>((resolve) => {
      finishOpen = resolve
    })
    const { panel, setActiveProvider } = renderPanelHarness(() => opening)

    panel.props.onOpen('chatgpt')

    expect(setActiveProvider).not.toHaveBeenCalled()
    finishOpen?.({
      ok: true,
      value: { providerId: 'chatgpt', status: 'open' }
    })
    await vi.waitFor(() => expect(setActiveProvider).toHaveBeenCalledWith('chatgpt'))
  })

  it('shows a sanitized error and leaves the provider inactive after load failure', async () => {
    const { panel, setActiveProvider, setMessage } = renderPanelHarness(async () => ({
      ok: false,
      error: { code: 'PROVIDER_LOAD_FAILED' }
    }))

    panel.props.onOpen('chatgpt')

    await vi.waitFor(() =>
      expect(setMessage).toHaveBeenCalledWith('Could not open this provider website.')
    )
    expect(setActiveProvider).not.toHaveBeenCalled()
  })
})
