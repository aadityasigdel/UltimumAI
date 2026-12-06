import { contextBridge, ipcRenderer } from 'electron'
import type { UawApi } from './contracts'

const appApi = Object.freeze({
  health: () => ipcRenderer.invoke('app:health'),
  providers: Object.freeze({
    open: (provider: Parameters<UawApi['providers']['open']>[0]) =>
      ipcRenderer.invoke('provider:open', { provider }),
    close: (provider: Parameters<UawApi['providers']['close']>[0]) =>
      ipcRenderer.invoke('provider:close', { provider })
  }),
  projects: Object.freeze({
    list: () => ipcRenderer.invoke('project:list'),
    create: (name: string) => ipcRenderer.invoke('project:create', { name }),
    open: (projectId: string) => ipcRenderer.invoke('project:open', { projectId }),
    rename: (projectId: string, name: string) =>
      ipcRenderer.invoke('project:rename', { projectId, name }),
    archive: (projectId: string) => ipcRenderer.invoke('project:archive', { projectId })
  })
}) satisfies UawApi

contextBridge.exposeInMainWorld('uaw', appApi)
