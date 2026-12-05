import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const electronMocks = vi.hoisted(() => {
  const windows: Array<{ options: { webPreferences: Record<string, unknown> } }> = []
  const handlers = new Map<string, unknown>()
  const exposedGlobals: Record<string, unknown> = {}

  return {
    windows,
    handlers,
    exposedGlobals,
    app: {
      whenReady: vi.fn(() => Promise.resolve()),
      on: vi.fn(),
      quit: vi.fn()
    },
    ipcMain: {
      handle: vi.fn((channel: string, handler: unknown) => handlers.set(channel, handler))
    },
    contextBridge: {
      exposeInMainWorld: vi.fn((key: string, value: unknown) => {
        exposedGlobals[key] = value
      })
    },
    ipcRenderer: {
      invoke: vi.fn(() => Promise.resolve({ status: 'ok' }))
    }
  }
})

vi.mock('electron', () => ({
  app: electronMocks.app,
  ipcMain: electronMocks.ipcMain,
  contextBridge: electronMocks.contextBridge,
  ipcRenderer: electronMocks.ipcRenderer,
  BrowserWindow: class {
    constructor(public options: { webPreferences: Record<string, unknown> }) {
      electronMocks.windows.push({ options })
    }

    loadURL = vi.fn()
    loadFile = vi.fn()
    on = vi.fn()
    isDestroyed = vi.fn(() => false)
  }
}))

describe('Electron foundation smoke', () => {
  beforeEach(() => {
    electronMocks.windows.length = 0
    electronMocks.handlers.clear()
    Object.keys(electronMocks.exposedGlobals).forEach((key) => delete electronMocks.exposedGlobals[key])
    vi.clearAllMocks()
  })

  it('defines the requested development, build, test, and e2e commands', () => {
    const manifest = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8')
    ) as { scripts: Record<string, string> }

    expect(manifest.scripts).toMatchObject({
      dev: 'electron-vite dev',
      build: 'electron-vite build',
      test: 'vitest run',
      'test:e2e': 'playwright test'
    })
  })

  it('opens a sandboxed app window and exposes only the typed health check', async () => {
    await import('../src/main/index')
    await vi.waitFor(() => expect(electronMocks.windows).toHaveLength(1))

    const preferences = electronMocks.windows[0].options.webPreferences
    expect(preferences.preload).toMatch(/preload[\\/]index\.mjs$/)
    expect(preferences).toMatchObject({
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    })
    expect([...electronMocks.handlers.keys()]).toEqual(['app:health'])

    const healthCheck = electronMocks.handlers.get('app:health') as () => unknown
    expect(await healthCheck()).toEqual({ status: 'ok' })
  })

  it('exposes only the health API through the uaw preload bridge', async () => {
    await import('../src/preload/index')

    expect(electronMocks.contextBridge.exposeInMainWorld).toHaveBeenCalledTimes(1)
    expect(Object.keys(electronMocks.exposedGlobals)).toEqual(['uaw'])

    const uawApi = electronMocks.exposedGlobals.uaw as { health: () => Promise<unknown> }
    expect(Object.keys(uawApi)).toEqual(['health'])
    await expect(uawApi.health()).resolves.toEqual({ status: 'ok' })
    expect(electronMocks.ipcRenderer.invoke).toHaveBeenCalledWith('app:health')
  })
})
