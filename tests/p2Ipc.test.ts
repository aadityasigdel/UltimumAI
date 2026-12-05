import { describe, expect, it, vi } from 'vitest'
import { P2Ipc } from '../src/main/ipc/P2Ipc'

const alphaId = '11111111-1111-4111-8111-111111111111'
const betaId = '22222222-2222-4222-8222-222222222222'
const denied = { ok: false, error: { code: 'P2_DENIED' } }

function createHarness() {
  const trustedUrl = 'file:///uaw/renderer/index.html'
  const trustedContents = {
    mainFrame: { url: trustedUrl },
    isDestroyed: vi.fn(() => false)
  }
  const event = (
    sender = trustedContents,
    senderFrame = sender.mainFrame
  ) => ({ sender, senderFrame })
  const imports = {
    importText: vi.fn(),
    listConversations: vi.fn(async () => [])
  }
  const memory = {
    create: vi.fn(),
    edit: vi.fn(),
    delete: vi.fn(),
    search: vi.fn(async () => []),
    versions: vi.fn(async () => [])
  }
  const skills = {
    create: vi.fn(),
    list: vi.fn(async () => []),
    update: vi.fn(),
    delete: vi.fn(),
    versions: vi.fn(async () => []),
    select: vi.fn(),
    deselect: vi.fn(),
    selected: vi.fn(async () => [])
  }
  const capsules = {
    create: vi.fn(),
    edit: vi.fn(),
    getRevision: vi.fn(),
    review: vi.fn(),
    handoff: vi.fn(),
    handoffRecords: vi.fn(async () => [])
  }
  const p2 = new P2Ipc(
    imports,
    memory,
    skills,
    capsules,
    trustedContents,
    (url) => url === trustedUrl
  )
  p2.setActiveProject(alphaId)

  return { p2, event, trustedContents, trustedUrl, imports, memory, skills, capsules }
}

describe('P2 IPC authorization', () => {
  it('denies untrusted senders and subframes', async () => {
    const { p2, event, trustedContents } = createHarness()
    const other = { mainFrame: { url: 'https://chatgpt.com' }, isDestroyed: () => false }

    await expect(p2.handle('p2:memory:search', event(other as never))).resolves.toEqual(denied)
    await expect(
      p2.handle('p2:memory:search', event(trustedContents, { url: trustedContents.mainFrame.url }))
    ).resolves.toEqual(denied)
  })

  it('uses exact payload shapes and validates active project membership', async () => {
    const { p2, event, memory } = createHarness()

    await expect(
      p2.handle('p2:memory:search', event(), { projectId: betaId, query: 'Alpha' })
    ).resolves.toEqual(denied)
    await expect(
      p2.handle('p2:memory:search', event(), { projectId: alphaId, query: 'Alpha', extra: true })
    ).resolves.toEqual(denied)
    await expect(
      p2.handle('p2:memory:search', event(), { projectId: alphaId, query: 'Alpha' })
    ).resolves.toEqual({ ok: true, value: [] })
    expect(memory.search).toHaveBeenCalledWith(alphaId, 'Alpha')
  })

  it('rejects unknown fields inside nested workflow drafts and edits', async () => {
    const { p2, event, imports, memory, skills, capsules } = createHarness()
    const capsuleId = '33333333-3333-4333-8333-333333333333'

    await expect(p2.handle('p2:import:text', event(), {
      projectId: alphaId,
      content: 'Imported text',
      metadata: { source: 'user paste', unexpected: 'ignored by service' }
    })).resolves.toEqual(denied)
    await expect(p2.handle('p2:memory:create', event(), {
      projectId: alphaId,
      draft: { content: 'Memory', source: 'user', unexpected: 'ignored by service' }
    })).resolves.toEqual(denied)
    await expect(p2.handle('p2:memory:edit', event(), {
      projectId: alphaId,
      memoryId: capsuleId,
      edit: { content: 'Edited memory', unexpected: 'ignored by service' }
    })).resolves.toEqual(denied)
    await expect(p2.handle('p2:skills:create', event(), {
      projectId: alphaId,
      draft: {
        name: 'Skill',
        content: 'Plain text',
        source: 'user',
        unexpected: 'ignored by service'
      }
    })).resolves.toEqual(denied)
    await expect(p2.handle('p2:skills:update', event(), {
      projectId: alphaId,
      skillId: capsuleId,
      edit: { content: 'Edited skill', unexpected: 'ignored by service' }
    })).resolves.toEqual(denied)
    await expect(p2.handle('p2:capsule:create', event(), {
      projectId: alphaId,
      draft: {
        name: 'Capsule',
        sources: [{ type: 'conversation', id: capsuleId, unexpected: true }]
      }
    })).resolves.toEqual(denied)
    await expect(p2.handle('p2:capsule:edit', event(), {
      projectId: alphaId,
      capsuleId,
      edit: { userText: 'Edited capsule', unexpected: 'ignored by service' }
    })).resolves.toEqual(denied)

    expect(imports.importText).not.toHaveBeenCalled()
    expect(memory.create).not.toHaveBeenCalled()
    expect(memory.edit).not.toHaveBeenCalled()
    expect(skills.create).not.toHaveBeenCalled()
    expect(skills.update).not.toHaveBeenCalled()
    expect(capsules.create).not.toHaveBeenCalled()
    expect(capsules.edit).not.toHaveBeenCalled()
  })

  it('keeps imports, memory, skills, and capsules project isolated', async () => {
    const { p2, event, imports, memory, skills, capsules } = createHarness()

    await p2.handle('p2:import:text', event(), {
      projectId: alphaId,
      content: 'Hello',
      metadata: { provider: 'Example', source: 'user paste' }
    })
    await p2.handle('p2:memory:search', event(), { projectId: alphaId, query: 'Hello' })
    await p2.handle('p2:skills:list', event(), { projectId: alphaId })
    await p2.handle('p2:capsule:handoff-records', event(), {
      projectId: alphaId,
      capsuleId: '33333333-3333-4333-8333-333333333333',
      revisionId: '44444444-4444-4444-8444-444444444444'
    })

    expect(imports.importText).toHaveBeenCalledWith(alphaId, 'Hello', {
      provider: 'Example',
      source: 'user paste'
    })
    expect(memory.search).toHaveBeenCalledWith(alphaId, 'Hello')
    expect(skills.list).toHaveBeenCalledWith(alphaId)
    expect(capsules.handoffRecords).toHaveBeenCalledWith(
      alphaId,
      '33333333-3333-4333-8333-333333333333',
      '44444444-4444-4444-8444-444444444444'
    )
  })

  it('denies MCP launch/status and never exposes provider submission', async () => {
    const { p2, event } = createHarness()

    await expect(p2.handle('p2:mcp:launch', event(), {
      projectId: alphaId,
      server: 'blocked'
    })).resolves.toEqual(denied)
    await expect(p2.handle('p2:mcp:status', event())).resolves.toEqual({
      ok: true,
      value: { enabled: false, reason: 'BLOCKED_OS_ISOLATION_EVIDENCE_REQUIRED' }
    })
  })

  it('allows capsule review and copy/export only as exact reviewed operations', async () => {
    const { p2, event, capsules } = createHarness()
    const capsuleId = '33333333-3333-4333-8333-333333333333'
    const revisionId = '44444444-4444-4444-8444-444444444444'
    capsules.review.mockResolvedValue({ id: revisionId, reviewState: 'reviewed' })
    capsules.handoff.mockResolvedValue({ content: 'safe handoff', record: {} })

    await expect(p2.handle('p2:capsule:review', event(), {
      projectId: alphaId,
      capsuleId,
      revisionId
    })).resolves.toMatchObject({ ok: true })
    await expect(p2.handle('p2:capsule:handoff', event(), {
      projectId: alphaId,
      capsuleId,
      revisionId,
      operation: 'copy'
    })).resolves.toMatchObject({ ok: true, value: { content: 'safe handoff' } })
    await expect(p2.handle('p2:capsule:handoff', event(), {
      projectId: alphaId,
      capsuleId,
      revisionId,
      operation: 'submit'
    })).resolves.toEqual(denied)
  })
})
