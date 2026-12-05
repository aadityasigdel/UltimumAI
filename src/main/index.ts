import { app, BrowserWindow, ipcMain } from 'electron'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ProviderViewManager } from './providers/ProviderViewManager'
import { DatabaseWorkerClient } from './database/DatabaseWorkerClient'
import { ProjectService } from './projects/ProjectService'
import { IpcAuthorization } from './ipc/IpcAuthorization'

const currentDirectory = dirname(fileURLToPath(import.meta.url))
const projectChannels = [
  'app:health',
  'project:list',
  'project:create',
  'project:open',
  'project:rename',
  'project:archive'
] as const
const denied = { ok: false, error: { code: 'PROJECT_DENIED' } }
let databaseWorker: DatabaseWorkerClient | null = null
let activeAuthorization: IpcAuthorization | null = null
let ipcHandlersRegistered = false

function isTrustedRendererUrl(value: string, expectedValue: string): boolean {
  try {
    const actual = new URL(value)
    const expected = new URL(expectedValue)
    if (expected.protocol === 'file:') {
      return (
        actual.protocol === 'file:' &&
        decodeURIComponent(actual.pathname).toLowerCase() ===
          decodeURIComponent(expected.pathname).toLowerCase()
      )
    }

    return (
      actual.origin === expected.origin &&
      actual.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(actual.hostname)
    )
  } catch {
    return false
  }
}

function registerIpcHandlers(): void {
  if (ipcHandlersRegistered) return
  for (const channel of projectChannels) {
    ipcMain.handle(channel, (event, ...args: unknown[]) => {
      if (!activeAuthorization) return denied
      return activeAuthorization.handle(channel, event, ...args)
    })
  }
  ipcHandlersRegistered = true
}

function createMainWindow(projectService: ProjectService): void {
  const rendererUrl = process.env.ELECTRON_RENDERER_URL
  const rendererFilePath = resolve(currentDirectory, '../renderer/index.html')
  const expectedRendererUrl = rendererUrl ?? pathToFileURL(rendererFilePath).href
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: join(currentDirectory, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  new ProviderViewManager(window)
  const authorization = new IpcAuthorization(
    projectService,
    window.webContents,
    (url) => isTrustedRendererUrl(url, expectedRendererUrl)
  )
  activeAuthorization = authorization
  window.on('closed', () => {
    if (activeAuthorization === authorization) activeAuthorization = null
  })

  if (rendererUrl) {
    void window.loadURL(rendererUrl)
  } else {
    void window.loadFile(rendererFilePath)
  }
}

registerIpcHandlers()

void app.whenReady().then(() => {
  databaseWorker = new DatabaseWorkerClient(join(app.getPath('userData'), 'uaw.sqlite'))
  const projectService = new ProjectService(databaseWorker)
  createMainWindow(projectService)
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow(projectService)
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => {
  void databaseWorker?.close()
})
