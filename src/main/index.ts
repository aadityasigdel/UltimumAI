import { app, BrowserWindow, ipcMain } from 'electron'
import { dirname, join, resolve } from 'node:path'
import { release } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ProviderViewManager } from './providers/ProviderViewManager'
import { DatabaseWorkerClient } from './database/DatabaseWorkerClient'
import { ProjectService } from './projects/ProjectService'
import { IpcAuthorization } from './ipc/IpcAuthorization'
import { P2Ipc } from './ipc/P2Ipc'
import { ImportService } from './workflows/ImportService'
import { MemoryService } from './workflows/MemoryService'
import { SkillService } from './workflows/SkillService'
import { CapsuleService } from './workflows/CapsuleService'
import { ProviderEvidenceService } from './workflows/ProviderEvidenceService'
import { P3Ipc } from './ipc/P3Ipc'
import { P4Ipc } from './ipc/P4Ipc'
import { BackupRecoveryService } from './workflows/BackupRecoveryService'

const currentDirectory = dirname(fileURLToPath(import.meta.url))
const ipcChannels = [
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
] as const
const denied = { ok: false, error: { code: 'PROJECT_DENIED' } }
let databaseWorker: DatabaseWorkerClient | null = null
let activeAuthorization: IpcAuthorization | null = null
let ipcHandlersRegistered = false

function isTrustedRendererUrl(value: string, expectedValue: string): boolean {
  try {
    const actual = new URL(value)
    const expected = new URL(expectedValue)
    if (actual.href !== expected.href) return false

    if (expected.protocol === 'file:') {
      return true
    }

    return (
      actual.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(actual.hostname)
    )
  } catch {
    return false
  }
}

function registerIpcHandlers(): void {
  if (ipcHandlersRegistered) return
  for (const channel of ipcChannels) {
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
      preload: join(currentDirectory, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  const providerViews = new ProviderViewManager(window)
  const p2 = databaseWorker
    ? new P2Ipc(
        new ImportService(databaseWorker),
        new MemoryService(databaseWorker),
        new SkillService(databaseWorker),
        new CapsuleService(databaseWorker),
        window.webContents,
        (url) => isTrustedRendererUrl(url, expectedRendererUrl)
      )
    : null
  const electronVersion = process.versions.electron
  const applicationVersion =
    typeof app.getVersion === 'function' ? app.getVersion() : ''
  const p3 = databaseWorker &&
    applicationVersion &&
    process.platform &&
    release() &&
    process.arch &&
    electronVersion
    ? new P3Ipc(
        new ProviderEvidenceService(databaseWorker),
        {
          applicationVersion,
          platform: process.platform,
          osVersion: release(),
          architecture: process.arch,
          electronVersion
        },
        window.webContents,
        (url) => isTrustedRendererUrl(url, expectedRendererUrl)
      )
    : null
  const p4 = databaseWorker && applicationVersion
    ? new P4Ipc(
        new BackupRecoveryService(databaseWorker, applicationVersion),
        window.webContents,
        (url) => isTrustedRendererUrl(url, expectedRendererUrl),
        undefined,
        window
      )
    : null
  const authorization = new IpcAuthorization(
    projectService,
    window.webContents,
    (url) => isTrustedRendererUrl(url, expectedRendererUrl),
    providerViews,
    p2,
    p3,
    p4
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
