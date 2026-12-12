import type { ProjectService } from '../projects/ProjectService'
import type { Project } from '../projects/ProjectRepository'
import type {
  AppHealth,
  ProjectFailureCode,
  ProjectListResult,
  ProjectMetadata,
  ProjectResult,
  ProviderId,
  ProviderOperationResult
} from '../../preload/contracts'
import { isSupportedProviderId } from '../providers/ProviderPartition'
import type { P2Ipc } from './P2Ipc'
import type { P3Ipc } from './P3Ipc'
import type { P4Ipc } from './P4Ipc'

type Frame = { readonly url: string }

type RendererContents = {
  readonly mainFrame: Frame
  isDestroyed(): boolean
}

type InvokeEvent = {
  readonly sender: RendererContents
  readonly senderFrame: Frame | null
}

type ProjectServices = Pick<
  ProjectService,
  'list' | 'create' | 'open' | 'rename' | 'archive'
>

type ProviderControls = {
  openProviderView(provider: ProviderId): Promise<boolean>
  closeProviderView(provider: ProviderId): void
}

const PROJECT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const PROJECT_CHANNELS = new Set([
  'project:list',
  'project:create',
  'project:open',
  'project:rename',
  'project:archive'
])
const PROVIDER_CHANNELS = new Set(['provider:list', 'provider:open', 'provider:close'])
const DENIED: { ok: false; error: { code: 'PROJECT_DENIED' } } = {
  ok: false,
  error: { code: 'PROJECT_DENIED' }
}
const INVALID_PAYLOAD = Symbol('invalid IPC payload')

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  )
}

function hasExactKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  if (!isRecord(value)) return false
  const ownKeys = Reflect.ownKeys(value)
  if (ownKeys.some((key) => typeof key !== 'string')) return false
  const actual = (ownKeys as string[]).sort()
  const expected = [...keys].sort()
  return actual.length === expected.length && actual.every((key, index) => key === expected[index])
}

function validProjectId(value: unknown): value is string {
  return typeof value === 'string' && PROJECT_ID_PATTERN.test(value)
}

function validName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 120
}

function toMetadata(project: Project): ProjectMetadata {
  return {
    id: project.id,
    name: project.name,
    status: project.status,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt
  }
}

function failure<T>(result: { ok: false; error: { code: string } }): {
  ok: false
  error: { code: ProjectFailureCode }
} {
  const code =
    result.error.code === 'DATABASE_UNAVAILABLE' ? 'DATABASE_UNAVAILABLE' : 'PROJECT_DENIED'
  return { ok: false, error: { code } }
}

function safeProjectResult(result: Awaited<ReturnType<ProjectService['open']>>): ProjectResult {
  if (!result.ok) return failure(result)
  return { ok: true, value: toMetadata(result.value) }
}

export class IpcAuthorization {
  private activeProjectId: string | null = null
  private commandQueue: Promise<void> = Promise.resolve()

  constructor(
    private readonly projects: ProjectServices,
    private readonly trustedContents: RendererContents,
    private readonly isTrustedFrameUrl: (url: string) => boolean,
    private readonly providers: ProviderControls,
    private readonly p2: P2Ipc | null = null,
    private readonly p3: P3Ipc | null = null,
    private readonly p4: P4Ipc | null = null
  ) {}

  handle(
    channel: string,
    event: InvokeEvent,
    ...args: unknown[]
  ): Promise<
    AppHealth | ProjectResult | ProjectListResult | ProviderOperationResult | ReturnType<typeof failure>
  > {
    if (!this.isTrustedSender(event)) return Promise.resolve(DENIED)
    if (channel.startsWith('p4:')) return this.p4?.handle(channel, event, ...args) ??
      Promise.resolve(DENIED)
    if (channel.startsWith('p3:')) return this.p3?.handle(channel, event, ...args) ??
      Promise.resolve(DENIED)
    if (channel.startsWith('p2:')) return this.p2?.handle(channel, event, ...args) ??
      Promise.resolve(DENIED)
    if (PROVIDER_CHANNELS.has(channel)) return this.handleRequest(channel, event, args)
    if (!PROJECT_CHANNELS.has(channel)) return this.handleRequest(channel, event, args)

    const result = this.commandQueue.then(
      () => this.handleRequest(channel, event, args),
      () => this.handleRequest(channel, event, args)
    )
    this.commandQueue = result.then(
      () => undefined,
      () => undefined
    )
    return result
  }

  private async handleRequest(
    channel: string,
    event: InvokeEvent,
    args: unknown[]
  ): Promise<
    AppHealth | ProjectResult | ProjectListResult | ProviderOperationResult | ReturnType<typeof failure>
  > {
    if (!this.isTrustedSender(event)) return DENIED

    const payload = args.length === 0 ? undefined : args.length === 1 ? args[0] : INVALID_PAYLOAD
    try {
      switch (channel) {
        case 'app:health':
          return args.length === 0 ? { status: 'ok' } : DENIED
        case 'project:list':
          return args.length === 0 ? this.listProjects() : DENIED
        case 'project:create':
          if (!hasExactKeys(payload, ['name']) || !validName(payload.name)) return DENIED
          return safeProjectResult(await this.projects.create(payload.name))
        case 'project:open':
          if (!hasExactKeys(payload, ['projectId']) || !validProjectId(payload.projectId)) {
            return DENIED
          }
          return this.openProject(payload.projectId)
        case 'project:rename':
          if (
            !hasExactKeys(payload, ['projectId', 'name']) ||
            !validProjectId(payload.projectId) ||
            !validName(payload.name) ||
            payload.projectId !== this.activeProjectId
          ) {
            return DENIED
          }
          return this.renameProject(payload.projectId, payload.name)
        case 'project:archive':
          if (
            !hasExactKeys(payload, ['projectId']) ||
            !validProjectId(payload.projectId) ||
            payload.projectId !== this.activeProjectId
          ) {
            return DENIED
          }
          return this.archiveProject(payload.projectId)
        case 'provider:open':
          return this.openProvider(payload)
        case 'provider:close':
          return this.closeProvider(payload)
        default:
          return DENIED
      }
    } catch {
      return DENIED
    }
  }

  private async openProvider(payload: unknown): Promise<ProviderOperationResult> {
    if (!hasExactKeys(payload, ['provider']) || !isSupportedProviderId(payload.provider)) {
      return { ok: false, error: { code: 'PROVIDER_DENIED' } }
    }

    try {
      const loaded = await this.providers.openProviderView(payload.provider)
      return loaded
        ? { ok: true, value: { providerId: payload.provider, status: 'open' } }
        : { ok: false, error: { code: 'PROVIDER_LOAD_FAILED' } }
    } catch {
      return { ok: false, error: { code: 'PROVIDER_DENIED' } }
    }
  }

  private closeProvider(payload: unknown): ProviderOperationResult {
    if (!hasExactKeys(payload, ['provider']) || !isSupportedProviderId(payload.provider)) {
      return { ok: false, error: { code: 'PROVIDER_DENIED' } }
    }

    try {
      this.providers.closeProviderView(payload.provider)
      return { ok: true }
    } catch {
      return { ok: false, error: { code: 'PROVIDER_DENIED' } }
    }
  }

  private isTrustedSender(event: InvokeEvent): boolean {
    return (
      event.sender === this.trustedContents &&
      event.senderFrame !== null &&
      event.senderFrame === this.trustedContents.mainFrame &&
      !this.trustedContents.isDestroyed() &&
      this.isTrustedFrameUrl(event.senderFrame.url)
    )
  }

  private async listProjects(): Promise<ProjectListResult> {
    const result = await this.projects.list()
    if (!result.ok) return failure(result)
    return { ok: true, value: result.value.map(toMetadata) }
  }

  private async openProject(projectId: string): Promise<ProjectResult> {
    const result = await this.projects.open(projectId)
    if (!result.ok) return failure(result)
    if (result.value.id !== projectId || result.value.status !== 'active') return DENIED
    this.activeProjectId = projectId
    this.p2?.setActiveProject(projectId)
    return { ok: true, value: toMetadata(result.value) }
  }

  private async renameProject(projectId: string, name: string): Promise<ProjectResult> {
    const result = await this.projects.rename(projectId, name)
    if (!result.ok) return failure(result)
    if (result.value.id !== projectId || result.value.status !== 'active') return DENIED
    return { ok: true, value: toMetadata(result.value) }
  }

  private async archiveProject(projectId: string): Promise<ProjectResult> {
    const result = await this.projects.archive(projectId)
    if (!result.ok) return failure(result)
    if (result.value.id !== projectId || result.value.status !== 'archived') return DENIED
    this.activeProjectId = null
    this.p2?.setActiveProject(null)
    return { ok: true, value: toMetadata(result.value) }
  }
}
