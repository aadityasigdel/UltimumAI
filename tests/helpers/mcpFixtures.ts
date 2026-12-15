import { McpHost } from '../../src/main/mcp/McpHost'
import { validateToolDescriptors, type ToolGrant } from '../../src/main/mcp/McpPolicy'
import type {
  ApprovalDecision,
  ApprovalProvider,
  ApprovalRequest,
  McpAuditEvent,
  McpAuditSink,
  McpCallRequest,
  McpHostLimits,
  McpServerConfig,
  McpTransport,
  McpTransportKind
} from '../../src/main/mcp/McpTypes'

export const PROJECT_ID = '11111111-1111-4111-8111-111111111111'
export const OTHER_PROJECT_ID = '22222222-2222-4222-8222-222222222222'
export const SERVER_ID = 'local-test-server'

export const READ_TOOL = {
  name: 'read_note',
  description: 'Reads a note from the selected project',
  inputSchema: {
    type: 'object',
    properties: {
      path: { type: 'string', maxLength: 256 },
      limit: { type: 'integer', minimum: 1, maximum: 100 }
    },
    required: ['path'],
    additionalProperties: false
  },
  annotations: { readOnlyHint: true }
}

export const WRITE_TOOL = {
  name: 'write_note',
  description: 'Writes a note',
  inputSchema: {
    type: 'object',
    properties: { path: { type: 'string' }, body: { type: 'string' } },
    required: ['path', 'body'],
    additionalProperties: false
  },
  annotations: { readOnlyHint: false }
}

export function revisionOf(tool: unknown): string {
  const validated = validateToolDescriptors({ tools: [tool] })
  if (!validated.ok) throw new Error('fixture tool is invalid')
  return validated.tools[0].revision
}

export function grantFor(
  tool: { name: string },
  pathArguments: readonly string[] = ['path']
): ToolGrant {
  return {
    serverId: SERVER_ID,
    toolName: tool.name,
    descriptorRevision: revisionOf(tool),
    pathArguments
  }
}

export function textResult(text: string): unknown {
  return { content: [{ type: 'text', text }] }
}

export function executionId(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
}

export type FakeTransportOptions = {
  initialize?: unknown
  tools?: unknown
  failConnect?: boolean
  onCall?: (
    name: string,
    args: Record<string, unknown>,
    signal: AbortSignal
  ) => Promise<unknown>
}

export class FakeTransport implements McpTransport {
  readonly calls: Array<{ name: string; args: Record<string, unknown> }> = []
  closed = 0
  signal: AbortSignal | null = null

  constructor(private readonly options: FakeTransportOptions = {}) {}

  async connect(): Promise<void> {
    if (this.options.failConnect) throw new Error('connect failed')
  }

  async initialize(): Promise<unknown> {
    return this.options.initialize ?? { protocolVersion: '2026-07-28' }
  }

  async listTools(): Promise<unknown> {
    return this.options.tools ?? { tools: [READ_TOOL] }
  }

  async callTool(
    name: string,
    args: Readonly<Record<string, unknown>>,
    signal: AbortSignal
  ): Promise<unknown> {
    this.calls.push({ name, args: { ...args } })
    this.signal = signal
    return this.options.onCall ? this.options.onCall(name, { ...args }, signal) : textResult('ok')
  }

  async close(): Promise<void> {
    this.closed += 1
  }
}

export class MemoryAudit implements McpAuditSink {
  readonly events: McpAuditEvent[] = []
  failing = false

  record(event: McpAuditEvent): void {
    if (this.failing) throw new Error('audit unavailable')
    this.events.push(event)
  }

  names(): string[] {
    return this.events.map((event) => event.event)
  }
}

export class RecordingApprover implements ApprovalProvider {
  readonly requests: ApprovalRequest[] = []

  constructor(
    private readonly decide: (request: ApprovalRequest) => ApprovalDecision = (request) => ({
      approved: true,
      scope: {
        executionId: request.executionId,
        serverId: request.serverId,
        projectId: request.projectId,
        toolName: request.toolName,
        argumentsHash: request.argumentsHash
      },
      expiresAt: Date.now() + 60_000
    })
  ) {}

  async request(request: ApprovalRequest): Promise<ApprovalDecision> {
    this.requests.push(request)
    return this.decide(request)
  }
}

export type HarnessOptions = {
  kind?: McpTransportKind
  transport?: FakeTransport
  tools?: unknown[]
  grants?: ToolGrant[]
  approvals?: ApprovalProvider
  audit?: MemoryAudit
  projectRoot?: string | null
  limits?: Partial<McpHostLimits>
}

export function makeHarness(options: HarnessOptions = {}) {
  const transport =
    options.transport ?? new FakeTransport({ tools: { tools: options.tools ?? [READ_TOOL] } })
  const audit = options.audit ?? new MemoryAudit()
  const approvals = options.approvals ?? new RecordingApprover()
  const factoryCalls: McpServerConfig[] = []
  const host = new McpHost({
    servers: [{ id: SERVER_ID, kind: options.kind ?? 'in-memory', projectId: PROJECT_ID }],
    grants: options.grants ?? [grantFor(READ_TOOL)],
    transportFactory: (server) => {
      factoryCalls.push(server)
      return transport
    },
    approvals,
    audit,
    projectRoots: async () => options.projectRoot ?? null,
    limits: options.limits
  })
  return { host, transport, audit, approvals, factoryCalls }
}

export function request(
  n: number,
  args: unknown = { path: 'notes/a.txt' },
  overrides: Partial<McpCallRequest> = {}
): McpCallRequest {
  return {
    serverId: SERVER_ID,
    projectId: PROJECT_ID,
    toolName: 'read_note',
    arguments: args,
    executionId: executionId(n),
    ...overrides
  }
}
