import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IpcAuthorization } from '../src/main/ipc/IpcAuthorization'
import type { ProjectListResult, ProjectResult } from '../src/preload/contracts'

const alphaId = '11111111-1111-4111-8111-111111111111'
const betaId = '22222222-2222-4222-8222-222222222222'

function project(id: string, name: string) {
  return {
    id,
    name,
    status: 'active' as const,
    createdAt: '2026-12-04T00:00:00.000Z',
    updatedAt: '2026-12-04T00:00:00.000Z'
  }
}

function createHarness() {
  const trustedUrl = 'file:///uaw/renderer/index.html'
  const mainFrame = { url: trustedUrl }
  const trustedContents = {
    mainFrame,
    isDestroyed: vi.fn(() => false)
  }
  const trustedWindow = { webContents: trustedContents }
  const projects = {
    list: vi.fn(async (): Promise<ProjectListResult> => ({
      ok: true,
      value: [project(alphaId, 'Alpha')]
    })),
    create: vi.fn(async (name: string): Promise<ProjectResult> => ({
      ok: true,
      value: project(betaId, name)
    })),
    open: vi.fn(async (id: string): Promise<ProjectResult> => ({
      ok: true,
      value: project(id, id === alphaId ? 'Alpha' : 'Beta')
    })),
    rename: vi.fn(async (id: string, name: string): Promise<ProjectResult> => ({
      ok: true,
      value: project(id, name)
    })),
    archive: vi.fn(async (id: string): Promise<ProjectResult> => ({
      ok: true,
      value: { ...project(id, 'Archived'), status: 'archived' as const }
    }))
  }
  const providers = {
    openProviderView: vi.fn(),
    closeProviderView: vi.fn()
  }
  const authorization = new IpcAuthorization(
    projects,
    trustedContents,
    (url) => url === trustedUrl,
    providers
  )
  const event = (
    sender = trustedContents,
    senderFrame = sender.mainFrame
  ) => ({ sender, senderFrame })

  return { authorization, projects, providers, trustedContents, trustedWindow, mainFrame, event }
}

describe('project IPC authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('allows only project index metadata from the trusted main frame', async () => {
    const { authorization, event, projects } = createHarness()
    const withPrivateRecords = {
      ...project(alphaId, 'Alpha'),
      conversations: ['must not cross IPC']
    }
    projects.list.mockResolvedValue({
      ok: true,
      value: [withPrivateRecords]
    })

    await expect(authorization.handle('project:list', event())).resolves.toEqual({
      ok: true,
      value: [project(alphaId, 'Alpha')]
    })
    expect(projects.list).toHaveBeenCalledOnce()
  })

  it('denies project requests from another window, a subframe, or a provider page', async () => {
    const { authorization, event, trustedContents, projects } = createHarness()
    const denied = { ok: false, error: { code: 'PROJECT_DENIED' } }
    const otherContents = {
      mainFrame: { url: 'file:///uaw/renderer/index.html' },
      isDestroyed: () => false
    }

    await expect(
      authorization.handle('project:list', event(otherContents as never))
    ).resolves.toEqual(denied)
    await expect(
      authorization.handle('project:list', event(trustedContents, { url: trustedContents.mainFrame.url }))
    ).resolves.toEqual(denied)
    await expect(
      authorization.handle('project:list', event(
        { mainFrame: { url: 'https://chatgpt.com' }, isDestroyed: () => false } as never
      ))
    ).resolves.toEqual(denied)
    trustedContents.mainFrame.url = 'https://chatgpt.com'
    await expect(authorization.handle('project:list', event())).resolves.toEqual(denied)
    trustedContents.mainFrame.url = 'file:///uaw/renderer/index.html'
    trustedContents.isDestroyed.mockReturnValue(true)
    await expect(authorization.handle('project:list', event())).resolves.toEqual(denied)
    expect(projects.list).not.toHaveBeenCalled()
  })

  it('rejects unknown operations and payloads that are not exact', async () => {
    const { authorization, event, projects } = createHarness()
    const denied = { ok: false, error: { code: 'PROJECT_DENIED' } }

    await expect(authorization.handle('project:search', event())).resolves.toEqual(denied)
    await expect(
      authorization.handle('project:create', event(), { name: 'New', projectId: alphaId })
    ).resolves.toEqual(denied)
    const hiddenPropertyPayload = { name: 'New' }
    Object.defineProperty(hiddenPropertyPayload, 'extra', { value: true })
    await expect(
      authorization.handle('project:create', event(), hiddenPropertyPayload)
    ).resolves.toEqual(denied)
    await expect(authorization.handle('app:health', event(), {})).resolves.toEqual(denied)
    expect(projects.create).not.toHaveBeenCalled()
  })

  it('opens only allowlisted provider IDs without accepting renderer-supplied URLs', async () => {
    const { authorization, event, providers } = createHarness()
    providers.openProviderView.mockResolvedValue(true)

    await expect(
      authorization.handle('provider:open', event(), { provider: 'chatgpt' })
    ).resolves.toEqual({
      ok: true,
      value: { providerId: 'chatgpt', status: 'open' }
    })
    expect(providers.openProviderView).toHaveBeenCalledWith('chatgpt')

    await expect(
      authorization.handle('provider:open', event(), {
        provider: 'chatgpt',
        url: 'https://example.com'
      })
    ).resolves.toEqual({ ok: false, error: { code: 'PROVIDER_DENIED' } })
    await expect(
      authorization.handle('provider:open', event(), { provider: 'unknown' })
    ).resolves.toEqual({ ok: false, error: { code: 'PROVIDER_DENIED' } })
    expect(providers.openProviderView).toHaveBeenCalledOnce()
  })

  it('does not resolve provider open IPC before navigation finishes', async () => {
    const { authorization, event, providers } = createHarness()
    let finishOpen: ((loaded: boolean) => void) | undefined
    providers.openProviderView.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishOpen = resolve
        })
    )
    const opening = authorization.handle('provider:open', event(), { provider: 'chatgpt' })
    let settled = false
    void opening.then(() => {
      settled = true
    })

    await Promise.resolve()
    expect(settled).toBe(false)
    finishOpen?.(true)
    await expect(opening).resolves.toEqual({
      ok: true,
      value: { providerId: 'chatgpt', status: 'open' }
    })
  })

  it('keeps project IPC responsive while provider navigation is pending', async () => {
    const { authorization, event, projects, providers } = createHarness()
    let finishOpen: ((loaded: boolean) => void) | undefined
    providers.openProviderView.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishOpen = resolve
        })
    )

    let providerOpenSettled = false
    const providerOpen = authorization
      .handle('provider:open', event(), { provider: 'chatgpt' })
      .then((result) => {
        providerOpenSettled = true
        return result
      })
    const projectList = authorization.handle('project:list', event())
    let didProjectListResolve = false
    const projectListResult = await Promise.race([
      projectList.then((result) => {
        didProjectListResolve = true
        return result
      }),
      new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 50))
    ])

    expect(didProjectListResolve).toBe(true)
    expect(projectListResult).toEqual({ ok: true, value: [project(alphaId, 'Alpha')] })
    expect(projects.list).toHaveBeenCalledOnce()
    expect(providerOpenSettled).toBe(false)

    finishOpen?.(true)
    await expect(providerOpen).resolves.toEqual({
      ok: true,
      value: { providerId: 'chatgpt', status: 'open' }
    })
  })

  it('reports provider navigation failure without exposing provider error details', async () => {
    const { authorization, event, providers } = createHarness()
    providers.openProviderView.mockResolvedValue(false)

    await expect(
      authorization.handle('provider:open', event(), { provider: 'chatgpt' })
    ).resolves.toEqual({
      ok: false,
      error: { code: 'PROVIDER_LOAD_FAILED' }
    })
  })

  it('closes only an allowlisted provider view', async () => {
    const { authorization, event, providers } = createHarness()

    await expect(
      authorization.handle('provider:close', event(), { provider: 'claude' })
    ).resolves.toEqual({ ok: true })
    expect(providers.closeProviderView).toHaveBeenCalledWith('claude')
    await expect(
      authorization.handle('provider:close', event(), { provider: 'unknown' })
    ).resolves.toEqual({ ok: false, error: { code: 'PROVIDER_DENIED' } })
    expect(providers.closeProviderView).toHaveBeenCalledOnce()
  })

  it('requires an active project and denies stale or mismatched IDs', async () => {
    const { authorization, event, projects } = createHarness()
    const denied = { ok: false, error: { code: 'PROJECT_DENIED' } }

    await expect(
      authorization.handle('project:rename', event(), { projectId: alphaId, name: 'Other' })
    ).resolves.toEqual(denied)
    await expect(
      authorization.handle('project:open', event(), { projectId: 'stale-id' })
    ).resolves.toEqual(denied)
    projects.open.mockResolvedValueOnce({
      ok: false,
      error: { code: 'PROJECT_DENIED' }
    })
    await expect(
      authorization.handle('project:open', event(), {
        projectId: '33333333-3333-4333-8333-333333333333'
      })
    ).resolves.toEqual(denied)
    expect(projects.rename).not.toHaveBeenCalled()
  })

  it('allows archive only for the active project and updates active identity on switch', async () => {
    const { authorization, event, projects } = createHarness()

    await authorization.handle('project:open', event(), { projectId: alphaId })
    await expect(
      authorization.handle('project:archive', event(), { projectId: betaId })
    ).resolves.toEqual({ ok: false, error: { code: 'PROJECT_DENIED' } })
    expect(projects.archive).not.toHaveBeenCalled()

    await authorization.handle('project:open', event(), { projectId: betaId })
    await expect(
      authorization.handle('project:rename', event(), { projectId: alphaId, name: 'Wrong project' })
    ).resolves.toEqual({ ok: false, error: { code: 'PROJECT_DENIED' } })
    await expect(
      authorization.handle('project:archive', event(), { projectId: betaId })
    ).resolves.toMatchObject({ ok: true, value: { id: betaId, status: 'archived' } })
    expect(projects.archive).toHaveBeenCalledOnce()
  })

  it('serializes a project switch before later archive requests', async () => {
    const { authorization, event, projects } = createHarness()
    await authorization.handle('project:open', event(), { projectId: alphaId })

    let finishOpen: ((result: Awaited<ReturnType<typeof projects.open>>) => void) | undefined
    projects.open.mockImplementationOnce((id) => {
      if (id === alphaId) {
        return Promise.resolve({ ok: true, value: project(alphaId, 'Alpha') })
      }
      return new Promise((resolve) => {
        finishOpen = resolve
      })
    })

    const switching = authorization.handle('project:open', event(), { projectId: betaId })
    const archivingOldProject = authorization.handle(
      'project:archive',
      event(),
      { projectId: alphaId }
    )
    await Promise.resolve()

    expect(projects.archive).not.toHaveBeenCalled()
    finishOpen?.({ ok: true, value: project(betaId, 'Beta') })
    await switching
    await expect(archivingOldProject).resolves.toEqual({
      ok: false,
      error: { code: 'PROJECT_DENIED' }
    })
    expect(projects.archive).not.toHaveBeenCalled()
  })
})
