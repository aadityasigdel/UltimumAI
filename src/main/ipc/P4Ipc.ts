import { dialog, type BrowserWindow } from 'electron'
import type {
  BackupPreview,
  BackupSnapshot,
  PreparedBackupRestore,
} from '../workflows/BackupRecoveryService'
import {
  BACKUP_CONTENT_WARNING,
  BackupArchiveRejectedError
} from '../workflows/BackupRecoveryService'
import { DatabaseUnavailableError } from '../database/errors.mjs'

type Frame = { readonly url: string }
type RendererContents = { readonly mainFrame: Frame; isDestroyed(): boolean }
type InvokeEvent = { readonly sender: RendererContents; readonly senderFrame: Frame | null }

export type P4FailureCode = 'P4_DENIED' | 'P4_UNAVAILABLE' | 'P4_CANCELLED'
export type P4Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: { code: P4FailureCode } }

type P4Service = {
  preview(): Promise<BackupPreview>
  createBackup(destination: string): Promise<BackupSnapshot>
  prepareRestore(source: string): Promise<PreparedBackupRestore>
  commitRestore(prepared: PreparedBackupRestore): Promise<{
    importedProjectCount: number
    restoredMigrationVersions: number[]
  }>
  health(): { status: 'ok' | 'recovery_required'; message: string }
}

type DialogApi = {
  showSaveDialog(ownerWindow: BrowserWindow | undefined, options: unknown): Promise<{ canceled: boolean; filePath?: string }>
  showOpenDialog(ownerWindow: BrowserWindow | undefined, options: unknown): Promise<{ canceled: boolean; filePaths?: string[] }>
  showMessageBox(ownerWindow: BrowserWindow | undefined, options: unknown): Promise<{ response: number }>
}

const denied = { ok: false, error: { code: 'P4_DENIED' } } as const
const unavailable = { ok: false, error: { code: 'P4_UNAVAILABLE' } } as const
const cancelled = { ok: false, error: { code: 'P4_CANCELLED' } } as const

const electronDialogs: DialogApi = {
  showSaveDialog: (window, options) =>
    dialog.showSaveDialog(window, options as Parameters<typeof dialog.showSaveDialog>[1]),
  showOpenDialog: (window, options) =>
    dialog.showOpenDialog(window, options as Parameters<typeof dialog.showOpenDialog>[1]),
  showMessageBox: (window, options) =>
    dialog.showMessageBox(window, options as Parameters<typeof dialog.showMessageBox>[1])
}

export class P4Ipc {
  constructor(
    private readonly service: P4Service,
    private readonly trustedContents: RendererContents,
    private readonly isTrustedFrameUrl: (url: string) => boolean,
    private readonly dialogs: DialogApi = electronDialogs,
    private readonly ownerWindow?: BrowserWindow
  ) {}

  async handle(channel: string, event: InvokeEvent, ...args: unknown[]): Promise<unknown> {
    if (!this.isTrustedSender(event) || args.length !== 0) return denied

    try {
      switch (channel) {
        case 'p4:backup:preview':
          return { ok: true, value: await this.service.preview() } as P4Result<BackupPreview>
        case 'p4:backup:create':
          return await this.createBackup()
        case 'p4:backup:restore':
          return await this.restoreBackup()
        case 'p4:recovery:health':
          return { ok: true, value: this.service.health() }
        default:
          return denied
      }
    } catch {
      return unavailable
    }
  }

  private async createBackup(): Promise<P4Result<BackupSnapshot>> {
    const result = await this.dialogs.showSaveDialog(this.ownerWindow, {
      title: 'Create portable backup',
      defaultPath: 'ultimumai-backup.uaw',
      filters: [{ name: 'UltimumAI backup', extensions: ['uaw'] }]
    })
    if (result.canceled || !result.filePath) return cancelled
    try {
      return { ok: true, value: await this.service.createBackup(result.filePath) }
    } catch {
      return unavailable
    }
  }

  private async restoreBackup(): Promise<P4Result<{
    importedProjectCount: number
    restoredMigrationVersions: number[]
  }>> {
    const selected = await this.dialogs.showOpenDialog(this.ownerWindow, {
      title: 'Restore portable backup',
      properties: ['openFile'],
      filters: [{ name: 'UltimumAI backup', extensions: ['uaw'] }]
    })
    if (selected.canceled || selected.filePaths?.length !== 1) return cancelled

    let prepared: PreparedBackupRestore
    try {
      prepared = await this.service.prepareRestore(selected.filePaths[0])
    } catch (error) {
      if (error instanceof BackupArchiveRejectedError) return denied
      if (error instanceof DatabaseUnavailableError) return unavailable
      return unavailable
    }

    const preview = prepared.preview
    const confirmation = await this.dialogs.showMessageBox(this.ownerWindow, {
      type: 'warning',
      title: 'Restore backup',
      message: 'Restore this portable backup as new projects?',
      detail:
        `${preview.projectCount} projects, ${preview.conversationCount} conversations, ` +
        `${preview.messageCount} messages, ${preview.memoryItemCount} memory items, ` +
        `${preview.capsuleCount} capsules, and ${preview.skillCount} skills. ` +
        `Existing projects will not be overwritten.\n\n${BACKUP_CONTENT_WARNING}`,
      buttons: ['Restore backup', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      noLink: true
    })
    if (confirmation.response !== 0) return cancelled

    try {
      return { ok: true, value: await this.service.commitRestore(prepared) }
    } catch {
      return unavailable
    }
  }

  private isTrustedSender(event: InvokeEvent): boolean {
    return event.sender === this.trustedContents &&
      event.senderFrame !== null &&
      event.senderFrame === this.trustedContents.mainFrame &&
      !this.trustedContents.isDestroyed() &&
      this.isTrustedFrameUrl(event.senderFrame.url)
  }
}
