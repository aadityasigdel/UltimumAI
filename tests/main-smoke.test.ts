import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const electronMocks = vi.hoisted(() => {
  const windows: Array<{
    options: { webPreferences: Record<string, unknown> }
    webContents: { mainFrame: { url: string }; isDestroyed: () => boolean }
  }> = []
  const handlers = new Map<string, (...args: unknown[]) => unknown>()
  const exposedGlobals: Record<string, unknown> = {}

  return {
    windows,
    handlers,
    exposedGlobals,
    app: {
      whenReady: vi.fn(() => Promise.resolve()),
      on: vi.fn(),
      quit: vi.fn(),
      getPath: vi.fn(() => 'C:\\uaw-test'),
      getVersion: vi.fn(() => '0.1.0')
    },
    ipcMain: {
      handle: vi.fn((channel: string, handler: (...args: unknown[]) => unknown) =>
        handlers.set(channel, handler)
      )
    },
    contextBridge: {
      exposeInMainWorld: vi.fn((key: string, value: unknown) => {
        exposedGlobals[key] = value
      })
    },
    ipcRenderer: { invoke: vi.fn(() => Promise.resolve({ status: 'ok' })) },
    projects: {
      list: vi.fn(async () => ({ ok: true, value: [] })),
      create: vi.fn(async () => ({ ok: true, value: {} })),
      open: vi.fn(async () => ({ ok: true, value: {} })),
      rename: vi.fn(async () => ({ ok: true, value: {} })),
      archive: vi.fn(async () => ({ ok: true, value: {} })),
      close: vi.fn(async () => {})
    }
  }
})

vi.mock('../src/main/database/DatabaseWorkerClient', () => ({
  DatabaseWorkerClient: class {
    constructor() {
      return electronMocks.projects
    }
  }
}))

vi.mock('electron', () => ({
  app: electronMocks.app,
  ipcMain: electronMocks.ipcMain,
  contextBridge: electronMocks.contextBridge,
  ipcRenderer: electronMocks.ipcRenderer,
  BrowserWindow: class {
    public webContents: { mainFrame: { url: string }; isDestroyed: () => boolean }
    private readonly frame: { url: string }

    constructor(public options: { webPreferences: Record<string, unknown> }) {
      this.frame = { url: '' }
      this.webContents = {
        mainFrame: this.frame,
        isDestroyed: vi.fn(() => false)
      }
      electronMocks.windows.push({ options, webContents: this.webContents })
    }

    loadURL = vi.fn((url: string) => {
      this.frame.url = url
      return Promise.resolve()
    })
    loadFile = vi.fn((path: string) => {
      this.frame.url = `file:///${path.replace(/\\/g, '/')}`
      return Promise.resolve()
    })
    on = vi.fn()
    isDestroyed = vi.fn(() => false)
    getContentBounds = vi.fn(() => ({ width: 1200, height: 800 }))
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
      test: 'vitest run --exclude tests/e2e/**',
      'test:e2e': 'playwright test'
    })
  })

  it('opens a sandboxed app window and registers only narrow typed operations', async () => {
    await import('../src/main/index')
    await vi.waitFor(() => expect(electronMocks.windows).toHaveLength(1))

    const preferences = electronMocks.windows[0].options.webPreferences
    expect(preferences.preload).toMatch(/preload[\\/]index\.cjs$/)
    expect(preferences).toMatchObject({
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    })
    expect([...electronMocks.handlers.keys()]).toEqual([
      'app:health',
      'project:list',
      'project:create',
      'project:open',
      'project:rename',
      'project:archive',
      'provider:open',
      'provider:close',
      'p2:mcp:status',
      'p2:mcp:launch',
      'p2:import:list',
      'p2:import:text',
      'p2:memory:search',
      'p2:memory:create',
      'p2:memory:edit',
      'p2:memory:delete',
      'p2:memory:versions',
      'p2:skills:list',
      'p2:skills:create',
      'p2:skills:update',
      'p2:skills:delete',
      'p2:skills:versions',
      'p2:skills:select',
      'p2:skills:deselect',
      'p2:skills:selected',
      'p2:capsule:create',
      'p2:capsule:edit',
      'p2:capsule:get',
      'p2:capsule:review',
      'p2:capsule:handoff',
      'p2:capsule:handoff-records',
      'p3:evidence:list',
      'p3:permission:record',
      'p3:capability:record',
      'p4:backup:preview',
      'p4:backup:create',
      'p4:backup:restore',
      'p4:recovery:health'
    ])

    const window = electronMocks.windows[0]
    const healthCheck = electronMocks.handlers.get('app:health')
    expect(await healthCheck?.({
      sender: window.webContents,
      senderFrame: window.webContents.mainFrame
    })).toEqual({ status: 'ok' })
  })

  it('denies same-origin alternate development renderer URLs', async () => {
    const previousRendererUrl = process.env.ELECTRON_RENDERER_URL
    process.env.ELECTRON_RENDERER_URL = 'http://localhost:5173/'
    vi.resetModules()

    try {
      await import('../src/main/index')
      await vi.waitFor(() => expect(electronMocks.windows).toHaveLength(1))

      const window = electronMocks.windows[0]
      const healthCheck = electronMocks.handlers.get('app:health')
      const expectedUrl = process.env.ELECTRON_RENDERER_URL
      const denied = { ok: false, error: { code: 'PROJECT_DENIED' } }
      const event = {
        sender: window.webContents,
        senderFrame: window.webContents.mainFrame
      }

      for (const alternate of ['/alternate', '/?query=unexpected', '/#fragment']) {
        window.webContents.mainFrame.url = new URL(alternate, expectedUrl).href
        await expect(healthCheck?.(event)).resolves.toEqual(denied)
      }
    } finally {
      if (previousRendererUrl === undefined) delete process.env.ELECTRON_RENDERER_URL
      else process.env.ELECTRON_RENDERER_URL = previousRendererUrl
    }
  })

  it('exposes only typed health, project, and provider APIs through the preload bridge', async () => {
    await import('../src/preload/index')

    expect(electronMocks.contextBridge.exposeInMainWorld).toHaveBeenCalledTimes(1)
    expect(Object.keys(electronMocks.exposedGlobals)).toEqual(['uaw'])

    const uawApi = electronMocks.exposedGlobals.uaw as {
      health: () => Promise<unknown>
      p2: Record<string, (...args: unknown[]) => Promise<unknown>>
      p3: Record<string, (...args: unknown[]) => Promise<unknown>>
      p4: Record<string, (...args: unknown[]) => Promise<unknown>>
      providers: Record<string, (...args: unknown[]) => Promise<unknown>>
      projects: Record<string, (...args: unknown[]) => Promise<unknown>>
    }
    expect(Object.keys(uawApi)).toEqual(['health', 'p2', 'p3', 'p4', 'providers', 'projects'])
    expect(Object.keys(uawApi.p2)).toContain('mcpStatus')
    expect(Object.keys(uawApi.p2)).not.toContain('launchMcp')
    expect(Object.keys(uawApi.p3)).toEqual(['listStates', 'recordPermission', 'recordCapability'])
    expect(Object.keys(uawApi.p3).join(' ')).not.toMatch(/submit|extract|insert/i)
    expect(Object.keys(uawApi.p4)).toEqual([
      'previewBackup',
      'createBackup',
      'restoreBackup',
      'health'
    ])
    expect(Object.keys(uawApi.providers)).toEqual(['open', 'close'])
    expect(Object.keys(uawApi.projects)).toEqual(['list', 'create', 'open', 'rename', 'archive'])
    await expect(uawApi.health()).resolves.toEqual({ status: 'ok' })
    expect(electronMocks.ipcRenderer.invoke).toHaveBeenCalledWith('app:health')
    await uawApi.projects.open('11111111-1111-4111-8111-111111111111')
    expect(electronMocks.ipcRenderer.invoke).toHaveBeenLastCalledWith('project:open', {
      projectId: '11111111-1111-4111-8111-111111111111'
    })
    await uawApi.providers.open('chatgpt')
    expect(electronMocks.ipcRenderer.invoke).toHaveBeenLastCalledWith('provider:open', {
      provider: 'chatgpt'
    })
    await uawApi.providers.close('chatgpt')
    expect(electronMocks.ipcRenderer.invoke).toHaveBeenLastCalledWith('provider:close', {
      provider: 'chatgpt'
    })
  })
})
