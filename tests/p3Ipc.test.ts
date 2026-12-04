import { describe, expect, it, vi } from 'vitest'
import { P3Ipc } from '../src/main/ipc/P3Ipc'

const denied = { ok: false, error: { code: 'P3_DENIED' } }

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
  const evidence = {
    list: vi.fn(async () => ({
      permissionRecords: [],
      permissionReviews: [],
      capabilityReviews: []
    })),
    recordPermission: vi.fn(),
    recordCapability: vi.fn()
  }
  const runtime = {
    applicationVersion: '0.1.0',
    platform: 'win32',
    osVersion: '10.0',
    architecture: 'x64',
    electronVersion: '45.6.1'
  }
  const p3 = new P3Ipc(
    evidence,
    runtime,
    trustedContents,
    (url) => url === trustedUrl
  )
  return { p3, event, evidence, trustedContents, trustedUrl, runtime }
}

describe('P3 IPC authorization', () => {
  it('denies untrusted senders and subframes', async () => {
    const { p3, event, trustedContents } = createHarness()
    const other = { mainFrame: { url: 'https://chatgpt.com' }, isDestroyed: () => false }

    await expect(p3.handle('p3:evidence:list', event(other as never))).resolves.toEqual(denied)
    await expect(
      p3.handle('p3:evidence:list', event(trustedContents, { url: trustedContents.mainFrame.url }))
    ).resolves.toEqual(denied)
  })

  it('rejects extra top-level and nested fields', async () => {
    const { p3, event, evidence } = createHarness()
    const draft = {
      providerId: 'chatgpt',
      capabilityId: 'provider_submission',
      jurisdiction: 'US',
      accountScope: 'consumer',
      serviceScope: 'chatgpt',
      featureScope: 'text',
      status: 'unknown',
      reviewer: 'Maintainer',
      reviewedAt: '2026-12-04',
      restrictions: '',
      extra: true
    }

    await expect(p3.handle('p3:permission:record', event(), draft)).resolves.toEqual(denied)
    await expect(p3.handle('p3:permission:record', event(), {
      ...draft,
      extra: undefined
    })).resolves.toEqual(denied)
    await expect(p3.handle('p3:permission:record', event(), {
      providerId: 'chatgpt',
      capabilityId: 'provider_submission',
      jurisdiction: 'US',
      accountScope: 'consumer',
      serviceScope: 'chatgpt',
      featureScope: 'text',
      status: 'permitted',
      sourceTitle: 'Policy',
      sourceReference: 'http://example.com/policy',
      sourceVersion: undefined,
      effectiveDate: '2026-12-04',
      nextReview: '2027-12-04',
      reviewer: 'Maintainer',
      reviewedAt: '2026-12-04',
      restrictions: ''
    })).resolves.toEqual(denied)
    expect(evidence.recordPermission).not.toHaveBeenCalled()
  })

  it('records only explicitly submitted permission evidence and exposes no action invocation', async () => {
    const { p3, event, evidence } = createHarness()
    evidence.recordPermission.mockResolvedValue({
      record: { id: 'record', scope: { providerId: 'chatgpt' } },
      review: { id: 'review', status: 'unknown' }
    })
    const draft = {
      providerId: 'chatgpt',
      capabilityId: 'provider_submission',
      jurisdiction: 'US',
      accountScope: 'consumer',
      serviceScope: 'chatgpt',
      featureScope: 'text',
      status: 'unknown',
      reviewer: 'Maintainer',
      reviewedAt: '2026-12-04',
      restrictions: ''
    }

    await expect(p3.handle('p3:permission:record', event(), draft)).resolves.toEqual({
      ok: true,
      value: evidence.recordPermission.mock.results[0].value
        ? { record: { id: 'record', scope: { providerId: 'chatgpt' } }, review: { id: 'review', status: 'unknown' } }
        : undefined
    })
    await expect(p3.handle('p3:provider:submit', event(), {
      providerId: 'chatgpt'
    })).resolves.toEqual(denied)
  })

  it('surfaces database failures instead of success-shaped defaults', async () => {
    const { p3, event, evidence } = createHarness()
    evidence.list.mockRejectedValue(new Error('database unavailable'))
    await expect(p3.handle('p3:evidence:list', event())).resolves.toEqual({
      ok: false,
      error: { code: 'P3_UNAVAILABLE' }
    })
  })
})
