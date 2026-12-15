import { describe, expect, it, vi } from 'vitest'
import { P4Ipc } from '../src/main/ipc/P4Ipc'
import { BackupArchiveRejectedError } from '../src/main/workflows/BackupRecoveryService'
import { DatabaseUnavailableError } from '../src/main/database/errors.mjs'

const denied = { ok: false, error: { code: 'P4_DENIED' } }
const cancelled = { ok: false, error: { code: 'P4_CANCELLED' } }
const unavailable = { ok: false, error: { code: 'P4_UNAVAILABLE' } }

function createHarness() {
  const trustedUrl = 'file:///uaw/renderer/index.html'
  const trustedContents = {
    mainFrame: { url: trustedUrl },
    isDestroyed: vi.fn(() => false)
  }
  const event = (sender = trustedContents, senderFrame = sender.mainFrame) => ({
    sender,
    senderFrame
  })
  const service = {
    preview: vi.fn(async () => ({
      projectCount: 1,
      conversationCount: 2,
      messageCount: 3,
      memoryItemCount: 4,
      capsuleCount: 5,
      skillCount: 6
    })),
    createBackup: vi.fn(async () => ({
      format: 'uaw-backup-v1',
      applicationVersion: '0.1.0',
      migrationVersions: [1],
      createdAt: '2026-12-04T00:00:00.000Z',
      payloadSha256: 'a'.repeat(64)
    })),
    prepareRestore: vi.fn(async () => ({
      preview: {
        projectCount: 1,
        conversationCount: 2,
        messageCount: 3,
        memoryItemCount: 4,
        capsuleCount: 5,
        skillCount: 6
      },
      payload: { projects: [] }
    })),
    commitRestore: vi.fn(async () => ({
      importedProjectCount: 1,
      restoredMigrationVersions: [1]
    })),
    restoreBackup: vi.fn(),
    health: vi.fn(() => ({ status: 'ok', message: 'Local database ready.' }))
  }
  const dialogs = {
    showSaveDialog: vi.fn(async () => ({
      canceled: false,
      filePath: 'C:\\Users\\test\\backup.uaw'
    })),
    showOpenDialog: vi.fn(async () => ({
      canceled: false,
      filePaths: ['C:\\Users\\test\\backup.uaw']
    })),
    showMessageBox: vi.fn(async () => ({ response: 0, checkboxChecked: false }))
  }
  const p4 = new P4Ipc(
    service as never,
    trustedContents as never,
    (url) => url === trustedUrl,
    dialogs as never
  )
  return { p4, event, trustedContents, trustedUrl, service, dialogs }
}

describe('P4 trusted backup IPC', () => {
  it('denies untrusted senders and subframes and requires exact zero arguments', async () => {
    const { p4, event, trustedContents } = createHarness()
    const other = { mainFrame: { url: 'https://example.com' }, isDestroyed: () => false }

    await expect(p4.handle('p4:backup:preview', event(other as never))).resolves.toEqual(denied)
    await expect(
      p4.handle('p4:backup:preview', event(trustedContents, { url: trustedContents.mainFrame.url }))
    ).resolves.toEqual(denied)
    await expect(p4.handle('p4:backup:preview', event(), { extra: true })).resolves.toEqual(denied)
  })

  it('returns count-only backup previews without provider or session fields', async () => {
    const { p4, event, service } = createHarness()
    const result = await p4.handle('p4:backup:preview', event())

    expect(result).toEqual({
      ok: true,
      value: {
        projectCount: 1,
        conversationCount: 2,
        messageCount: 3,
        memoryItemCount: 4,
        capsuleCount: 5,
        skillCount: 6
      }
    })
    expect(result).not.toHaveProperty('payload')
    expect(result).not.toHaveProperty('provider')
    expect(result).not.toHaveProperty('credential')
    expect(result).not.toHaveProperty('session')
    expect(service.preview).toHaveBeenCalledOnce()
  })

  it('maps save-dialog cancellation to P4_CANCELLED', async () => {
    const { p4, event, dialogs, service } = createHarness()
    dialogs.showSaveDialog.mockResolvedValueOnce({ canceled: true })

    await expect(p4.handle('p4:backup:create', event())).resolves.toEqual(cancelled)
    expect(service.createBackup).not.toHaveBeenCalled()
  })

  it('maps a rejected save dialog to P4_UNAVAILABLE', async () => {
    const { p4, event, dialogs } = createHarness()
    dialogs.showSaveDialog.mockRejectedValueOnce(new Error('save dialog failed'))

    await expect(p4.handle('p4:backup:create', event())).resolves.toEqual(unavailable)
  })

  it('validates once, shows count-only confirmation, and commits only after explicit confirmation', async () => {
    const { p4, event, dialogs, service } = createHarness()

    await expect(p4.handle('p4:backup:restore', event())).resolves.toEqual({
      ok: true,
      value: {
        importedProjectCount: 1,
        restoredMigrationVersions: [1]
      }
    })
    expect(service.prepareRestore).toHaveBeenCalledOnce()
    expect(service.commitRestore).toHaveBeenCalledOnce()
    expect(service.restoreBackup).not.toHaveBeenCalled()
    expect(dialogs.showMessageBox).toHaveBeenCalledOnce()
    const options = dialogs.showMessageBox.mock.calls[0][1]
    expect(options.detail).toContain('1 projects')
    expect(options.detail).toContain('not heuristically scrubbed')
  })

  it('cancels restore confirmation without importing', async () => {
    const { p4, event, dialogs, service } = createHarness()
    dialogs.showMessageBox.mockResolvedValueOnce({ response: 1, checkboxChecked: false })

    await expect(p4.handle('p4:backup:restore', event())).resolves.toEqual(cancelled)
    expect(service.prepareRestore).toHaveBeenCalledOnce()
    expect(service.commitRestore).not.toHaveBeenCalled()
  })

  it('maps a rejected open dialog to P4_UNAVAILABLE', async () => {
    const { p4, event, dialogs } = createHarness()
    dialogs.showOpenDialog.mockRejectedValueOnce(new Error('open dialog failed'))

    await expect(p4.handle('p4:backup:restore', event())).resolves.toEqual(unavailable)
  })

  it('maps a rejected restore confirmation dialog to P4_UNAVAILABLE', async () => {
    const { p4, event, dialogs, service } = createHarness()
    dialogs.showMessageBox.mockRejectedValueOnce(new Error('confirmation dialog failed'))

    await expect(p4.handle('p4:backup:restore', event())).resolves.toEqual(unavailable)
    expect(service.commitRestore).not.toHaveBeenCalled()
  })

  it('maps invalid archive preparation to P4_DENIED', async () => {
    const { p4, event, service, dialogs } = createHarness()
    service.prepareRestore.mockRejectedValueOnce(
      new BackupArchiveRejectedError('The backup archive is invalid.')
    )

    await expect(p4.handle('p4:backup:restore', event())).resolves.toEqual(denied)
    expect(dialogs.showMessageBox).not.toHaveBeenCalled()
  })

  it('maps database failures during restore preparation to P4_UNAVAILABLE', async () => {
    const { p4, event, service, dialogs } = createHarness()
    service.prepareRestore.mockRejectedValueOnce(new DatabaseUnavailableError())

    await expect(p4.handle('p4:backup:restore', event())).resolves.toEqual(unavailable)
    expect(dialogs.showMessageBox).not.toHaveBeenCalled()
  })

  it('maps raw SQLite or service failures during restore preparation to P4_UNAVAILABLE', async () => {
    const { p4, event, service, dialogs } = createHarness()
    service.prepareRestore.mockRejectedValueOnce(new Error('SQLITE_BUSY'))

    await expect(p4.handle('p4:backup:restore', event())).resolves.toEqual(unavailable)
    expect(dialogs.showMessageBox).not.toHaveBeenCalled()
  })

  it('returns unavailable health explicitly for database failures', async () => {
    const { p4, event, service } = createHarness()
    service.health.mockImplementation(() => {
      throw new Error('database unavailable')
    })

    await expect(p4.handle('p4:recovery:health', event())).resolves.toEqual({
      ok: false,
      error: { code: 'P4_UNAVAILABLE' }
    })
  })
})
