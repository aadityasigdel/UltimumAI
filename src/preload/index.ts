import { contextBridge, ipcRenderer } from 'electron'
import type { UawApi } from './contracts'

const appApi = Object.freeze({
  health: () => ipcRenderer.invoke('app:health'),
  p2: Object.freeze({
    mcpStatus: () => ipcRenderer.invoke('p2:mcp:status'),
    importText: (projectId: string, content: string, metadata?: Parameters<UawApi['p2']['importText']>[2]) =>
      ipcRenderer.invoke('p2:import:text', { projectId, content, ...(metadata ? { metadata } : {}) }),
    listImports: (projectId: string) =>
      ipcRenderer.invoke('p2:import:list', { projectId }),
    searchMemory: (projectId: string, query: string) =>
      ipcRenderer.invoke('p2:memory:search', { projectId, query }),
    createMemory: (projectId: string, draft: unknown) =>
      ipcRenderer.invoke('p2:memory:create', { projectId, draft }),
    editMemory: (projectId: string, memoryId: string, edit: unknown) =>
      ipcRenderer.invoke('p2:memory:edit', { projectId, memoryId, edit }),
    deleteMemory: (projectId: string, memoryId: string) =>
      ipcRenderer.invoke('p2:memory:delete', { projectId, memoryId }),
    memoryVersions: (projectId: string, memoryId: string) =>
      ipcRenderer.invoke('p2:memory:versions', { projectId, memoryId }),
    listSkills: (projectId: string) =>
      ipcRenderer.invoke('p2:skills:list', { projectId }),
    createSkill: (projectId: string, draft: unknown) =>
      ipcRenderer.invoke('p2:skills:create', { projectId, draft }),
    updateSkill: (projectId: string, skillId: string, edit: unknown) =>
      ipcRenderer.invoke('p2:skills:update', { projectId, skillId, edit }),
    deleteSkill: (projectId: string, skillId: string) =>
      ipcRenderer.invoke('p2:skills:delete', { projectId, skillId }),
    skillVersions: (projectId: string, skillId: string) =>
      ipcRenderer.invoke('p2:skills:versions', { projectId, skillId }),
    selectSkill: (projectId: string, skillId: string) =>
      ipcRenderer.invoke('p2:skills:select', { projectId, skillId }),
    deselectSkill: (projectId: string, skillId: string) =>
      ipcRenderer.invoke('p2:skills:deselect', { projectId, skillId }),
    selectedSkills: (projectId: string) =>
      ipcRenderer.invoke('p2:skills:selected', { projectId }),
    createCapsule: (projectId: string, draft: unknown) =>
      ipcRenderer.invoke('p2:capsule:create', { projectId, draft }),
    editCapsule: (projectId: string, capsuleId: string, edit: unknown) =>
      ipcRenderer.invoke('p2:capsule:edit', { projectId, capsuleId, edit }),
    getCapsule: (projectId: string, capsuleId: string, revision: number) =>
      ipcRenderer.invoke('p2:capsule:get', { projectId, capsuleId, revision }),
    reviewCapsule: (projectId: string, capsuleId: string, revisionId: string) =>
      ipcRenderer.invoke('p2:capsule:review', { projectId, capsuleId, revisionId }),
    handoffCapsule: (
      projectId: string,
      capsuleId: string,
      revisionId: string,
      operation: 'copy' | 'export'
    ) => ipcRenderer.invoke('p2:capsule:handoff', {
      projectId,
      capsuleId,
      revisionId,
      operation
    }),
    capsuleHandoffRecords: (projectId: string, capsuleId: string, revisionId: string) =>
      ipcRenderer.invoke('p2:capsule:handoff-records', { projectId, capsuleId, revisionId })
  }),
  p3: Object.freeze({
    listStates: () => ipcRenderer.invoke('p3:evidence:list'),
    recordPermission: (draft: unknown) =>
      ipcRenderer.invoke('p3:permission:record', draft),
    recordCapability: (draft: unknown) =>
      ipcRenderer.invoke('p3:capability:record', draft)
  }),
  p4: Object.freeze({
    previewBackup: () => ipcRenderer.invoke('p4:backup:preview'),
    createBackup: () => ipcRenderer.invoke('p4:backup:create'),
    restoreBackup: () => ipcRenderer.invoke('p4:backup:restore'),
    health: () => ipcRenderer.invoke('p4:recovery:health')
  }),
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
