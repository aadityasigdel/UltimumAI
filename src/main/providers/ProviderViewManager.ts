import { session, WebContentsView, type BaseWindow, type WebContents } from 'electron'
import {
  getProviderPartitionRecord,
  isAllowedProviderUrl,
  type ProviderId
} from './ProviderPartition'

export class ProviderViewManager {
  private readonly views = new Map<ProviderId, WebContentsView>()
  private readonly pendingLoads = new Map<
    ProviderId,
    Promise<{ ok: true; value: WebContentsView } | { ok: false }>
  >()
  private readonly configuredPartitions = new Set<ProviderId>()
  private disposed = false

  constructor(private readonly window: BaseWindow) {
    this.window.on('closed', () => this.dispose(false))
    this.window.on('resize', () => this.layoutProviderViews())
  }

  async createProviderView(
    provider: ProviderId,
    initialUrl: string
  ): Promise<{ ok: true; value: WebContentsView } | { ok: false }> {
    if (this.disposed) throw new Error('Provider view manager is disposed')
    const record = getProviderPartitionRecord(provider)
    if (initialUrl !== record.entryUrl || !isAllowedProviderUrl(provider, initialUrl)) {
      throw new TypeError(`URL is not allowed for provider: ${provider}`)
    }

    const pendingLoad = this.pendingLoads.get(provider)
    if (pendingLoad) return pendingLoad
    if (this.views.has(provider)) throw new Error(`Provider view already exists: ${provider}`)

    this.configurePartition(provider, record.partition)

    const view = new WebContentsView({
      webPreferences: {
        partition: record.partition,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        webviewTag: false,
        webSecurity: true,
        allowRunningInsecureContent: false,
        devTools: false
      }
    })

    this.restrictWebContents(view.webContents, provider)
    this.views.set(provider, view)
    this.window.contentView.addChildView(view)
    this.setViewBounds(view)

    let loadPromise: Promise<{ ok: true; value: WebContentsView } | { ok: false }>
    loadPromise = Promise.resolve()
      .then(() => view.webContents.loadURL(initialUrl))
      .then(() => ({ ok: true as const, value: view }))
      .catch(() => {
        this.views.delete(provider)
        this.window.contentView.removeChildView(view)
        this.closeWebContents(view.webContents)
        return { ok: false as const }
      })
      .finally(() => {
        if (this.pendingLoads.get(provider) === loadPromise) this.pendingLoads.delete(provider)
      })
    this.pendingLoads.set(provider, loadPromise)
    return loadPromise
  }

  async openProviderView(provider: ProviderId): Promise<boolean> {
    const record = getProviderPartitionRecord(provider)
    const pendingLoad = this.pendingLoads.get(provider)
    if (pendingLoad) return (await pendingLoad).ok
    if (this.views.has(provider)) return true
    if (this.views.size > 0) throw new Error('Close the open provider view before switching')
    const result = await this.createProviderView(provider, record.entryUrl)
    return result.ok
  }

  closeProviderView(provider: ProviderId): void {
    getProviderPartitionRecord(provider)
    const view = this.views.get(provider)
    if (!view) return

    this.views.delete(provider)
    this.window.contentView.removeChildView(view)
    this.closeWebContents(view.webContents)
  }

  dispose(detachViews = true): void {
    if (this.disposed) return
    this.disposed = true

    for (const [provider, view] of this.views) {
      this.views.delete(provider)
      if (detachViews) this.window.contentView.removeChildView(view)
      this.closeWebContents(view.webContents)
    }
  }

  private configurePartition(provider: ProviderId, partition: string): void {
    if (this.configuredPartitions.has(provider)) return

    const providerSession = session.fromPartition(partition)
    providerSession.setPermissionRequestHandler((_contents, _permission, callback) => {
      callback(false)
    })
    providerSession.setPermissionCheckHandler(() => false)
    providerSession.on('will-download', (event) => event.preventDefault())
    this.configuredPartitions.add(provider)
  }

  private restrictWebContents(contents: WebContents, provider: ProviderId): void {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))

    const cancelUnlessAllowed = (event: Electron.Event, url: string): void => {
      if (!isAllowedProviderUrl(provider, url)) event.preventDefault()
    }

    contents.on('will-navigate', cancelUnlessAllowed)
    contents.on('will-redirect', cancelUnlessAllowed)
    contents.on('will-frame-navigate', (event) => {
      if (!isAllowedProviderUrl(provider, event.url)) event.preventDefault()
    })
  }

  private closeWebContents(contents: WebContents): void {
    if (!contents.isDestroyed()) contents.close()
  }

  private layoutProviderViews(): void {
    for (const view of this.views.values()) this.setViewBounds(view)
  }

  private setViewBounds(view: WebContentsView): void {
    const { width, height } = this.window.getContentBounds()
    const leftWidth = Math.floor(width / 2)
    view.setBounds({ x: leftWidth, y: 0, width: width - leftWidth, height })
  }
}
