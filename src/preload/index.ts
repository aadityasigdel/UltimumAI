import { contextBridge, ipcRenderer } from 'electron'

type AppHealth = { status: 'ok' }

const appApi = Object.freeze({
  health: (): Promise<AppHealth> => ipcRenderer.invoke('app:health')
})

contextBridge.exposeInMainWorld('uaw', appApi)
