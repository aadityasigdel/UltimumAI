type Frame = { readonly url: string }

type RendererContents = {
  readonly mainFrame: Frame
  isDestroyed(): boolean
}

type InvokeEvent = {
  readonly sender: RendererContents
  readonly senderFrame: Frame | null
}

type Service = Record<string, (...args: any[]) => Promise<any>>

const PROJECT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const DENIED = { ok: false, error: { code: 'P2_DENIED' } } as const
const MCP_STATUS = {
  ok: true,
  value: { enabled: false, reason: 'BLOCKED_OS_ISOLATION_EVIDENCE_REQUIRED' }
} as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
}

function hasExactKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  if (!isRecord(value)) return false
  const actual = Reflect.ownKeys(value)
  if (actual.some((key) => typeof key !== 'string')) return false
  const sortedActual = (actual as string[]).sort()
  const sortedExpected = [...keys].sort()
  return sortedActual.length === sortedExpected.length &&
    sortedActual.every((key, index) => key === sortedExpected[index])
}

function validProjectId(value: unknown): value is string {
  return typeof value === 'string' && PROJECT_ID_PATTERN.test(value)
}

function validText(value: unknown, max = 200_000): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && PROJECT_ID_PATTERN.test(value)
}

export class P2Ipc {
  private activeProjectId: string | null = null

  constructor(
    private readonly imports: Service,
    private readonly memory: Service,
    private readonly skills: Service,
    private readonly capsules: Service,
    private readonly trustedContents: RendererContents,
    private readonly isTrustedFrameUrl: (url: string) => boolean
  ) {}

  setActiveProject(projectId: string | null): void {
    this.activeProjectId = projectId
  }

  async handle(channel: string, event: InvokeEvent, ...args: unknown[]): Promise<unknown> {
    if (!this.isTrustedSender(event)) return DENIED

    const payload = args.length === 0 ? undefined : args.length === 1 ? args[0] : Symbol('invalid')

    try {
      switch (channel) {
        case 'p2:mcp:status':
          return args.length === 0 ? MCP_STATUS : DENIED
        case 'p2:mcp:launch':
          return DENIED
        case 'p2:import:list':
          return this.withProject(payload, ['projectId'], async (projectId) =>
            this.imports.listConversations(projectId))
        case 'p2:import:text':
          return this.importText(payload)
        case 'p2:memory:search':
          return this.withProject(payload, ['projectId', 'query'], async (projectId) =>
            this.memory.search(projectId, payload.query as string))
        case 'p2:memory:create':
          return this.withProject(payload, ['projectId', 'draft'], async (projectId) =>
            this.memory.create(projectId, payload.draft))
        case 'p2:memory:edit':
          return this.withProject(payload, ['projectId', 'memoryId', 'edit'], async (projectId) =>
            this.memory.edit(projectId, payload.memoryId as string, payload.edit))
        case 'p2:memory:delete':
          return this.withProject(payload, ['projectId', 'memoryId'], async (projectId) =>
            this.memory.delete(projectId, payload.memoryId as string))
        case 'p2:memory:versions':
          return this.withProject(payload, ['projectId', 'memoryId'], async (projectId) =>
            this.memory.versions(projectId, payload.memoryId as string))
        case 'p2:skills:list':
          return this.withProject(payload, ['projectId'], async (projectId) =>
            this.skills.list(projectId))
        case 'p2:skills:create':
          return this.withProject(payload, ['projectId', 'draft'], async (projectId) =>
            this.skills.create(projectId, payload.draft))
        case 'p2:skills:update':
          return this.withProject(payload, ['projectId', 'skillId', 'edit'], async (projectId) =>
            this.skills.update(projectId, payload.skillId as string, payload.edit))
        case 'p2:skills:delete':
          return this.withProject(payload, ['projectId', 'skillId'], async (projectId) =>
            this.skills.delete(projectId, payload.skillId as string))
        case 'p2:skills:versions':
          return this.withProject(payload, ['projectId', 'skillId'], async (projectId) =>
            this.skills.versions(projectId, payload.skillId as string))
        case 'p2:skills:select':
          return this.withProject(payload, ['projectId', 'skillId'], async (projectId) =>
            this.skills.select(projectId, payload.skillId as string))
        case 'p2:skills:deselect':
          return this.withProject(payload, ['projectId', 'skillId'], async (projectId) =>
            this.skills.deselect(projectId, payload.skillId as string))
        case 'p2:skills:selected':
          return this.withProject(payload, ['projectId'], async (projectId) =>
            this.skills.selected(projectId))
        case 'p2:capsule:create':
          return this.withProject(payload, ['projectId', 'draft'], async (projectId) =>
            this.capsules.create(projectId, payload.draft))
        case 'p2:capsule:edit':
          return this.withProject(payload, ['projectId', 'capsuleId', 'edit'], async (projectId) =>
            this.capsules.edit(projectId, payload.capsuleId as string, payload.edit))
        case 'p2:capsule:get':
          return this.withProject(payload, ['projectId', 'capsuleId', 'revision'], async (projectId) =>
            this.capsules.getRevision(projectId, payload.capsuleId as string, payload.revision as number))
        case 'p2:capsule:review':
          return this.withProject(payload, ['projectId', 'capsuleId', 'revisionId'], async (projectId) =>
            this.capsules.review(projectId, payload.capsuleId as string, payload.revisionId as string))
        case 'p2:capsule:handoff':
          return this.capsuleHandoff(payload)
        case 'p2:capsule:handoff-records':
          return this.withProject(payload, ['projectId', 'capsuleId', 'revisionId'], async (projectId) =>
            this.capsules.handoffRecords(
              projectId,
              payload.capsuleId as string,
              payload.revisionId as string
            ))
        default:
          return DENIED
      }
    } catch {
      return DENIED
    }
  }

  private isTrustedSender(event: InvokeEvent): boolean {
    return event.sender === this.trustedContents &&
      event.senderFrame !== null &&
      event.senderFrame === this.trustedContents.mainFrame &&
      !this.trustedContents.isDestroyed() &&
      this.isTrustedFrameUrl(event.senderFrame.url)
  }

  private async withProject(
    payload: unknown,
    keys: readonly string[],
    operation: (projectId: string) => Promise<unknown>
  ): Promise<{ ok: true; value: unknown } | typeof DENIED> {
    if (!hasExactKeys(payload, keys) || !validProjectId(payload.projectId)) return DENIED
    if (payload.projectId !== this.activeProjectId) return DENIED
    try {
      return { ok: true, value: await operation(payload.projectId) }
    } catch {
      return DENIED
    }
  }

  private async importText(payload: unknown): Promise<{ ok: true; value: unknown } | typeof DENIED> {
    const keys = isRecord(payload) && Object.prototype.hasOwnProperty.call(payload, 'metadata')
      ? ['projectId', 'content', 'metadata']
      : ['projectId', 'content']
    if (!hasExactKeys(payload, keys)) return DENIED
    if (!validProjectId(payload.projectId) || payload.projectId !== this.activeProjectId ||
      !validText(payload.content)) return DENIED
    if (Object.prototype.hasOwnProperty.call(payload, 'metadata')) {
      if (!isRecord(payload.metadata)) return DENIED
      if (!this.validImportMetadata(payload.metadata)) return DENIED
    }
    try {
      const value = await this.imports.importText(
        payload.projectId,
        payload.content,
        isRecord(payload.metadata) ? payload.metadata : undefined
      )
      return { ok: true, value }
    } catch {
      return DENIED
    }
  }

  private validImportMetadata(metadata: Record<string, unknown>): boolean {
    const allowed = new Set(['provider', 'source', 'sourceTimestamp', 'actor'])
    if (!Reflect.ownKeys(metadata).every((key) =>
      typeof key === 'string' && allowed.has(key) &&
      (typeof metadata[key as string] === 'string')
    )) return false
    return Reflect.ownKeys(metadata).length <= 4
  }

  private async capsuleHandoff(payload: unknown): Promise<unknown> {
    if (!hasExactKeys(payload, ['projectId', 'capsuleId', 'revisionId', 'operation'])) {
      return DENIED
    }
    if (!validProjectId(payload.projectId) || payload.projectId !== this.activeProjectId ||
      !validId(payload.capsuleId) || !validId(payload.revisionId) ||
      (payload.operation !== 'copy' && payload.operation !== 'export')) return DENIED
    try {
      const value = await this.capsules.handoff(
        payload.projectId,
        payload.capsuleId,
        payload.revisionId,
        payload.operation
      )
      return { ok: true, value }
    } catch {
      return DENIED
    }
  }
}
