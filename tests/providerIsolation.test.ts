import { beforeEach, describe, expect, it, vi } from 'vitest'

const electronMocks = vi.hoisted(() => {
  type MockWebContents = {
    events: Map<string, (...args: unknown[]) => void>
    close: ReturnType<typeof vi.fn>
    isDestroyed: ReturnType<typeof vi.fn>
    loadURL: ReturnType<typeof vi.fn>
    setWindowOpenHandler: ReturnType<typeof vi.fn>
    on: ReturnType<typeof vi.fn>
  }

  const views: Array<{
    options: { webPreferences: Record<string, unknown> }
    webContents: MockWebContents
    setBounds: ReturnType<typeof vi.fn>
  }> = []
  const sessions = new Map<
    string,
    {
      permissionRequestHandler?: (...args: unknown[]) => void
      permissionCheckHandler?: (...args: unknown[]) => boolean
      setPermissionRequestHandler: ReturnType<typeof vi.fn>
      setPermissionCheckHandler: ReturnType<typeof vi.fn>
      on: ReturnType<typeof vi.fn>
    }
  >()
  const children: unknown[] = []
  const windowEvents = new Map<string, (...args: unknown[]) => void>()
  let nextLoadURL: (() => Promise<void>) | undefined

  return {
    views,
    sessions,
    children,
    windowEvents,
    setNextLoadURL: (loadURL: (() => Promise<void>) | undefined) => {
      nextLoadURL = loadURL
    },
    session: {
      fromPartition: vi.fn((partition: string) => {
        let providerSession = sessions.get(partition)
        if (!providerSession) {
          providerSession = {
            setPermissionRequestHandler: vi.fn((handler: (...args: unknown[]) => void) => {
              providerSession!.permissionRequestHandler = handler
            }),
            setPermissionCheckHandler: vi.fn((handler: (...args: unknown[]) => boolean) => {
              providerSession!.permissionCheckHandler = handler
            }),
            on: vi.fn()
          }
          sessions.set(partition, providerSession)
        }
        return providerSession
      })
    },
    WebContentsView: class {
      webContents: MockWebContents

      constructor(public options: { webPreferences: Record<string, unknown> }) {
        this.webContents = {
          events: new Map(),
          close: vi.fn(),
          isDestroyed: vi.fn(() => false),
          loadURL: vi.fn(() => nextLoadURL?.() ?? Promise.resolve()),
          setWindowOpenHandler: vi.fn(),
          on: vi.fn((name: string, handler: (...args: unknown[]) => void) => {
            this.webContents.events.set(name, handler)
          })
        }
        views.push(this)
      }

      setBounds = vi.fn()
    },
    window: {
      getContentBounds: vi.fn(() => ({ width: 1200, height: 800 })),
      contentView: {
        addChildView: vi.fn((view: unknown) => children.push(view)),
        removeChildView: vi.fn((view: unknown) => {
          const index = children.indexOf(view)
          if (index >= 0) children.splice(index, 1)
        })
      },
      on: vi.fn((name: string, handler: (...args: unknown[]) => void) => {
        windowEvents.set(name, handler)
      })
    }
  }
})

vi.mock('electron', () => ({
  session: electronMocks.session,
  WebContentsView: electronMocks.WebContentsView
}))

import { getProviderPartitionRecord } from '../src/main/providers/ProviderPartition'
import { ProviderViewManager } from '../src/main/providers/ProviderViewManager'

type ProviderTestView = {
  options: { webPreferences: Record<string, unknown> }
  setBounds: ReturnType<typeof vi.fn>
  webContents: {
    events: Map<
      string,
      (event: { preventDefault: () => void; url?: string }, details?: { url: string }) => void
    >
    close: ReturnType<typeof vi.fn>
    loadURL: ReturnType<typeof vi.fn>
    setWindowOpenHandler: ReturnType<typeof vi.fn>
  }
}

describe('provider session isolation', () => {
  beforeEach(() => {
    electronMocks.views.length = 0
    electronMocks.sessions.clear()
    electronMocks.children.length = 0
    electronMocks.windowEvents.clear()
    electronMocks.setNextLoadURL(undefined)
    vi.clearAllMocks()
  })

  it('assigns each supported provider its own persistent partition', () => {
    const chatgpt = getProviderPartitionRecord('chatgpt')
    const claude = getProviderPartitionRecord('claude')

    expect(chatgpt.partition).toBe('persist:chatgpt')
    expect(claude.partition).toBe('persist:claude')
    expect(chatgpt.partition).not.toBe(claude.partition)
    expect(() => getProviderPartitionRecord('unknown')).toThrow()
  })

  it('waits for provider navigation before exposing a successfully loaded view', async () => {
    const manager = new ProviderViewManager(electronMocks.window as never)

    let finishNavigation: (() => void) | undefined
    const navigation = new Promise<void>((resolve) => {
      finishNavigation = resolve
    })
    electronMocks.setNextLoadURL(() => navigation)
    const createPromise = manager.createProviderView('chatgpt', 'https://chatgpt.com/')
    let settled = false
    void createPromise.then(() => {
      settled = true
    })
    await Promise.resolve()
    expect(settled).toBe(false)
    finishNavigation?.()
    const result = await createPromise

    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error('Expected provider navigation to succeed')
    const view = result.value as unknown as ProviderTestView
    expect(view.options.webPreferences).toMatchObject({
      partition: 'persist:chatgpt',
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webviewTag: false
    })
    expect(view.options.webPreferences).not.toHaveProperty('preload')
    expect(electronMocks.children).toEqual([view])
    expect(view.webContents.loadURL).toHaveBeenCalledWith('https://chatgpt.com/')
    expect(view.setBounds).toHaveBeenCalledWith({ x: 600, y: 0, width: 600, height: 800 })
  })

  it('waits for one shared navigation before resolving concurrent provider opens', async () => {
    const manager = new ProviderViewManager(electronMocks.window as never)

    let finishNavigation: (() => void) | undefined
    const navigation = new Promise<void>((resolve) => {
      finishNavigation = resolve
    })
    electronMocks.setNextLoadURL(() => navigation)

    const firstOpen = manager.openProviderView('chatgpt')
    const secondOpen = manager.openProviderView('chatgpt')
    let firstSettled = false
    let secondSettled = false
    void firstOpen.then(() => {
      firstSettled = true
    })
    void secondOpen.then(() => {
      secondSettled = true
    })

    await Promise.resolve()

    expect(electronMocks.views[0].webContents.loadURL).toHaveBeenCalledOnce()
    expect([firstSettled, secondSettled]).toEqual([false, false])

    finishNavigation?.()
    await expect(Promise.all([firstOpen, secondOpen])).resolves.toEqual([true, true])
  })

  it('rejects an invalid URL even while that provider is loading', async () => {
    const manager = new ProviderViewManager(electronMocks.window as never)

    let finishNavigation: (() => void) | undefined
    const navigation = new Promise<void>((resolve) => {
      finishNavigation = resolve
    })
    electronMocks.setNextLoadURL(() => navigation)
    const validOpen = manager.createProviderView('chatgpt', 'https://chatgpt.com/')
    const invalidOpen = manager.createProviderView('chatgpt', 'https://example.com/')

    finishNavigation?.()
    await validOpen

    await expect(invalidOpen).rejects.toThrow()
    expect(electronMocks.views).toHaveLength(1)
  })

  it('reports provider navigation failure and removes the failed view', async () => {
    const manager = new ProviderViewManager(electronMocks.window as never)
    electronMocks.setNextLoadURL(() => Promise.reject(new Error('Sensitive provider detail')))
    const resultPromise = manager.createProviderView('chatgpt', 'https://chatgpt.com/')
    const createdView = electronMocks.views[0] as unknown as ProviderTestView

    const result = await resultPromise

    expect(result).toEqual({ ok: false })
    expect(createdView.webContents.close).toHaveBeenCalledOnce()
    expect(electronMocks.children).toHaveLength(0)
  })

  it('resizes provider views with the main window', () => {
    const manager = new ProviderViewManager(electronMocks.window as never)
    void manager.createProviderView(
      'chatgpt',
      'https://chatgpt.com/'
    )
    const view = electronMocks.views[0] as unknown as ProviderTestView
    const onResize = electronMocks.windowEvents.get('resize')!
    electronMocks.window.getContentBounds.mockReturnValue({ width: 800, height: 600 })
    view.setBounds.mockClear()

    onResize()

    expect(view.setBounds).toHaveBeenCalledWith({ x: 400, y: 0, width: 400, height: 600 })
  })

  it('blocks untrusted navigation, popups, external protocols, and permissions', () => {
    const manager = new ProviderViewManager(electronMocks.window as never)
    void manager.createProviderView(
      'chatgpt',
      'https://chatgpt.com/'
    )
    const view = electronMocks.views[0] as unknown as ProviderTestView
    const popupHandler = view.webContents.setWindowOpenHandler.mock.calls[0][0] as (
      details: { url: string }
    ) => { action: string }
    const navigate = view.webContents.events.get('will-navigate')!
    const redirect = view.webContents.events.get('will-redirect')!
    const frameNavigate = view.webContents.events.get('will-frame-navigate')!
    const permissionSession = electronMocks.sessions.get('persist:chatgpt')!
    const requestPermission = permissionSession.permissionRequestHandler!
    const checkPermission = permissionSession.permissionCheckHandler!
    const preventDefault = vi.fn()

    expect(popupHandler({ url: 'https://example.com' })).toEqual({ action: 'deny' })

    navigate({ preventDefault }, { url: 'https://example.com/' })
    expect(preventDefault).toHaveBeenCalledOnce()

    preventDefault.mockClear()
    redirect({ preventDefault }, { url: 'mailto:outside@example.com' })
    expect(preventDefault).toHaveBeenCalledOnce()

    preventDefault.mockClear()
    frameNavigate({ preventDefault, url: 'https://claude.ai/' })
    expect(preventDefault).toHaveBeenCalledOnce()

    const permissionResult = vi.fn()
    requestPermission({} as never, 'media', permissionResult, {} as never)
    expect(permissionResult).toHaveBeenCalledWith(false)
    expect(checkPermission({} as never, 'media', 'https://chatgpt.com', {} as never)).toBe(false)
  })

  it('rejects an initial URL outside the provider allowlist', async () => {
    const manager = new ProviderViewManager(electronMocks.window as never)

    await expect(
      manager.createProviderView('chatgpt', 'https://example.com/')
    ).rejects.toThrow()
    expect(electronMocks.views).toHaveLength(0)
  })

  it('rejects provider URLs other than the exact supported entry URL', async () => {
    const manager = new ProviderViewManager(electronMocks.window as never)

    await expect(
      manager.createProviderView('chatgpt', 'https://chatgpt.com/custom-path')
    ).rejects.toThrow()
    expect(electronMocks.views).toHaveLength(0)
  })

  it('closes provider webContents when the window closes', () => {
    const manager = new ProviderViewManager(electronMocks.window as never)
    void manager.createProviderView(
      'claude',
      'https://claude.ai/new'
    )
    const view = electronMocks.views[0] as unknown as ProviderTestView
    const onClosed = electronMocks.windowEvents.get('closed')!

    onClosed()

    expect(view.webContents.close).toHaveBeenCalledOnce()
    manager.dispose()
    expect(view.webContents.close).toHaveBeenCalledOnce()
  })

  it('detaches and closes a provider view during explicit teardown', () => {
    const manager = new ProviderViewManager(electronMocks.window as never)
    void manager.createProviderView(
      'claude',
      'https://claude.ai/new'
    )
    const view = electronMocks.views[0] as unknown as ProviderTestView

    manager.closeProviderView('claude')

    expect(view.webContents.close).toHaveBeenCalledOnce()
    expect(electronMocks.window.contentView.removeChildView).toHaveBeenCalledWith(view)
    expect(electronMocks.children).toHaveLength(0)
  })
})
