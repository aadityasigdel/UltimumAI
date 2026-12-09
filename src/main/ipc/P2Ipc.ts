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

function hasOnlyKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  if (!isRecord(value)) return false
  const allowed = new Set(keys)
  return Reflect.ownKeys(value).every((key) => typeof key === 'string' && allowed.has(key))
}

function hasRequiredKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return keys.every((key) => Object.prototype.hasOwnProperty.call(value, key))
}

function validProjectId(value: unknown): value is string {
  return typeof value === 'string' && PROJECT_ID_PATTERN.test(value)
}

function validText(value: unknown, max = 200_000): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max
}

function validOptionalText(value: unknown, max: number): boolean {
  return value === undefined || (typeof value === 'string' && value.length <= max)
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && PROJECT_ID_PATTERN.test(value)
}

function validMemoryDraft(value: unknown): boolean {
  return hasOnlyKeys(value, ['content', 'source', 'attribution', 'sourceTimestamp']) &&
    hasRequiredKeys(value, ['content', 'source']) &&
    validText(value.content, 50_000) &&
    validText(value.source, 500) &&
    validOptionalText(value.attribution, 500) &&
    validOptionalText(value.sourceTimestamp, 100)
}

function validMemoryEdit(value: unknown): boolean {
  return hasOnlyKeys(value, ['content', 'actor']) &&
    hasRequiredKeys(value, ['content']) &&
    validText(value.content, 50_000) &&
    validOptionalText(value.actor, 200)
}

function validSkillDraft(value: unknown): boolean {
  if (!hasOnlyKeys(value, [
    'name', 'content', 'instructionContent', 'source', 'publisher', 'scope', 'attribution', 'actor'
  ]) || !hasRequiredKeys(value, ['name'])) return false
  const content = value.instructionContent ?? value.content
  return validText(value.name, 120) &&
    validText(content, 50_000) &&
    validOptionalText(value.content, 50_000) &&
    validOptionalText(value.instructionContent, 50_000) &&
    validText(value.source, 500) &&
    validOptionalText(value.publisher, 500) &&
    (value.scope === undefined || value.scope === 'project') &&
    validOptionalText(value.attribution, 500) &&
    validOptionalText(value.actor, 200)
}

function validSkillEdit(value: unknown): boolean {
  if (!hasOnlyKeys(value, ['content', 'instructionContent', 'actor'])) return false
  const content = value.instructionContent ?? value.content
  return validText(content, 50_000) &&
    validOptionalText(value.content, 50_000) &&
    validOptionalText(value.instructionContent, 50_000) &&
    validOptionalText(value.actor, 200)
}

function validCapsuleSources(value: unknown): boolean {
  if (!Array.isArray(value) || value.length > 100) return false
  const selections = new Set<string>()
  for (const selection of value) {
    if (!hasExactKeys(selection, ['type', 'id']) ||
      !['conversation', 'memory', 'skill'].includes(selection.type as string) ||
      !validId(selection.id)) return false
    const key = `${selection.type}:${selection.id}`
    if (selections.has(key)) return false
    selections.add(key)
  }
  return true
}

function validCapsuleNotes(value: unknown): boolean {
  return value === undefined || (
    Array.isArray(value) &&
    value.length <= 100 &&
    value.every((entry) => validText(entry, 500))
  )
}

function validCapsuleDraft(value: unknown): boolean {
  return hasOnlyKeys(value, ['name', 'sources', 'userText', 'omissions', 'truncations']) &&
    hasRequiredKeys(value, ['name', 'sources']) &&
    validText(value.name, 120) &&
    validCapsuleSources(value.sources) &&
    validOptionalText(value.userText, 100_000) &&
    validCapsuleNotes(value.omissions) &&
    validCapsuleNotes(value.truncations)
}

function validCapsuleEdit(value: unknown): boolean {
  return hasOnlyKeys(value, ['userText', 'sources', 'omissions', 'truncations']) &&
    validOptionalText(isRecord(value) ? value.userText : undefined, 100_000) &&
    validCapsuleSourcesIfPresent(isRecord(value) ? value.sources : undefined) &&
    validCapsuleNotes(isRecord(value) ? value.omissions : undefined) &&
    validCapsuleNotes(isRecord(value) ? value.truncations : undefined)
}

function validCapsuleSourcesIfPresent(value: unknown): boolean {
  return value === undefined || validCapsuleSources(value)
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
          return this.withProject(payload, ['projectId', 'draft'], async (projectId) => {
            if (!validMemoryDraft(payload.draft)) throw new Error('Invalid memory draft')
            return this.memory.create(projectId, payload.draft)
          })
        case 'p2:memory:edit':
          return this.withProject(payload, ['projectId', 'memoryId', 'edit'], async (projectId) => {
            if (!validId(payload.memoryId) || !validMemoryEdit(payload.edit)) {
              throw new Error('Invalid memory edit')
            }
            return this.memory.edit(projectId, payload.memoryId, payload.edit)
          })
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
          return this.withProject(payload, ['projectId', 'draft'], async (projectId) => {
            if (!validSkillDraft(payload.draft)) throw new Error('Invalid skill draft')
            return this.skills.create(projectId, payload.draft)
          })
        case 'p2:skills:update':
          return this.withProject(payload, ['projectId', 'skillId', 'edit'], async (projectId) => {
            if (!validId(payload.skillId) || !validSkillEdit(payload.edit)) {
              throw new Error('Invalid skill edit')
            }
            return this.skills.update(projectId, payload.skillId, payload.edit)
          })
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
          return this.withProject(payload, ['projectId', 'draft'], async (projectId) => {
            if (!validCapsuleDraft(payload.draft)) throw new Error('Invalid capsule draft')
            return this.capsules.create(projectId, payload.draft)
          })
        case 'p2:capsule:edit':
          return this.withProject(payload, ['projectId', 'capsuleId', 'edit'], async (projectId) => {
            if (!validId(payload.capsuleId) || !validCapsuleEdit(payload.edit)) {
              throw new Error('Invalid capsule edit')
            }
            return this.capsules.edit(projectId, payload.capsuleId, payload.edit)
          })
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
      validOptionalText(metadata[key as string], 1_000)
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
