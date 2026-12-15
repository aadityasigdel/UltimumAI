import { evaluateTransportLaunch } from './McpLaunchGate'
import {
  evaluateToolGrant,
  hashValue,
  validateArguments,
  validateToolDescriptors,
  type ToolGrant,
  type ValidatedTool
} from './McpPolicy'
import { sanitizeToolResult } from './McpResultSanitizer'
import { resolveWithinProjectRoot } from './ProjectPathGuard'
import { renderSafeText } from '../workflows/SafeText'
import {
  DEFAULT_MCP_LIMITS,
  type ApprovalProvider,
  type ApprovalRequest,
  type McpAuditEvent,
  type McpAuditSink,
  type McpCallRequest,
  type McpCallResult,
  type McpConnectResult,
  type McpFailure,
  type McpFailureCode,
  type McpHostLimits,
  type McpServerConfig,
  type McpServerState,
  type McpTransport,
  type McpTransportFactory
} from './McpTypes'

// Host-side MCP runtime (MCP_RUNTIME.md). UAW is the host: it owns lifecycle,
// discovery validation, authorization, approval, cancellation, output handling
// and audit. Every server, descriptor and result is untrusted.
//
// Scope of this slice: logic only, exercised against an in-memory transport.
// stdio and remote transports are denied by McpLaunchGate, so this module
// cannot start a process or open a connection. It is NOT wired to IPC or the
// renderer, and it is not a sandbox.

export type ProjectRootResolver = (projectId: string) => Promise<string | null>

export type McpHostDependencies = {
  servers: readonly McpServerConfig[]
  grants: readonly ToolGrant[]
  transportFactory: McpTransportFactory
  approvals: ApprovalProvider
  audit: McpAuditSink
  projectRoots: ProjectRootResolver
  supportedProtocolVersions?: readonly string[]
  limits?: Partial<McpHostLimits>
  now?: () => number
}

export type ReconciliationResolution =
  | 'user_confirmed_completed'
  | 'user_confirmed_not_completed'
  | 'discarded'

export type GrantedToolSummary = {
  name: string
  description: string
  descriptorRevision: string
}

type ServerRuntime = {
  config: McpServerConfig
  state: McpServerState
  transport: McpTransport | null
  tools: Map<string, ValidatedTool>
  activeExecutionId: string | null
}

type ExecutionRecord = {
  id: string
  serverId: string
  projectId: string
  fingerprint: string
  controller: AbortController
  dispatched: boolean
  cancelRequested: boolean
  outcome: 'pending' | 'completed' | 'denied' | 'cancelled' | 'indeterminate' | 'reconciled'
  indeterminateReason: 'TIMEOUT' | 'CANCEL_UNACKNOWLEDGED' | 'TRANSPORT_ERROR' | null
  result: Promise<McpCallResult>
}

type DispatchOutcome =
  | { kind: 'result'; raw: unknown }
  | { kind: 'cancelled' }
  | { kind: 'indeterminate'; reason: 'TIMEOUT' | 'CANCEL_UNACKNOWLEDGED' | 'TRANSPORT_ERROR' }

const EXECUTION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const DEFAULT_PROTOCOL_VERSIONS: readonly string[] = ['2026-07-28']
const RESOLUTIONS = new Set<string>([
  'user_confirmed_completed',
  'user_confirmed_not_completed',
  'discarded'
])

function failure(code: McpFailureCode, mayHaveCompleted?: boolean): McpFailure {
  return {
    ok: false,
    error: mayHaveCompleted === undefined ? { code } : { code, mayHaveCompleted }
  }
}

function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), milliseconds)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export class McpHost {
  private readonly servers = new Map<string, ServerRuntime>()
  private readonly executions = new Map<string, ExecutionRecord>()
  private readonly limits: McpHostLimits
  private readonly protocolVersions: readonly string[]
  private readonly now: () => number

  constructor(private readonly deps: McpHostDependencies) {
    this.limits = { ...DEFAULT_MCP_LIMITS, ...deps.limits }
    this.protocolVersions = deps.supportedProtocolVersions ?? DEFAULT_PROTOCOL_VERSIONS
    this.now = deps.now ?? Date.now
    for (const config of deps.servers) {
      if (this.servers.has(config.id)) throw new Error('Duplicate MCP server id')
      this.servers.set(config.id, {
        config,
        state: 'configured',
        transport: null,
        tools: new Map(),
        activeExecutionId: null
      })
    }
  }

  status(serverId: string): McpServerState | null {
    return this.servers.get(serverId)?.state ?? null
  }

  async connect(serverId: string, projectId: string): Promise<McpConnectResult> {
    const runtime = this.servers.get(serverId)
    if (!runtime) return this.deniedConnect(serverId, projectId, 'SERVER_UNKNOWN')
    if (runtime.config.projectId !== projectId) {
      return this.deniedConnect(serverId, projectId, 'PROJECT_MISMATCH')
    }
    if (runtime.state !== 'configured' && runtime.state !== 'disconnected') {
      return this.deniedConnect(serverId, projectId, 'INVALID_STATE')
    }
    const gate = evaluateTransportLaunch(runtime.config.kind)
    if (!gate.allowed) return this.deniedConnect(serverId, projectId, gate.reason)

    runtime.state = 'connecting'
    await this.closeTransport(runtime)
    try {
      const transport = this.deps.transportFactory(runtime.config)
      runtime.transport = transport
      await withTimeout(transport.connect(), this.limits.connectTimeoutMs)

      runtime.state = 'initializing'
      const init = await withTimeout(transport.initialize(), this.limits.connectTimeoutMs)
      if (
        !isRecord(init) ||
        typeof init.protocolVersion !== 'string' ||
        !this.protocolVersions.includes(init.protocolVersion)
      ) {
        return await this.disable(runtime, 'UNSUPPORTED_PROTOCOL')
      }

      runtime.state = 'discovering'
      const discovery = validateToolDescriptors(
        await withTimeout(transport.listTools(), this.limits.connectTimeoutMs)
      )
      if (!discovery.ok) return await this.disable(runtime, 'MALFORMED_DISCOVERY')

      runtime.tools = new Map(discovery.tools.map((tool) => [tool.name, tool]))
      runtime.state = 'ready'
      await this.audit({ event: 'connect_ok', serverId, projectId }, false)
      return { ok: true, value: { serverId, state: 'ready', toolCount: runtime.tools.size } }
    } catch {
      await this.closeTransport(runtime)
      runtime.tools = new Map()
      runtime.state = 'disconnected'
      await this.audit({ event: 'connect_failed', serverId, projectId }, false)
      return failure('CONNECT_FAILED')
    }
  }

  // Discovery is informational. Only tools that pass the local grant check are
  // surfaced, and their descriptions are sanitised because they are untrusted.
  listGrantedTools(serverId: string, projectId: string): GrantedToolSummary[] {
    const runtime = this.servers.get(serverId)
    if (!runtime || runtime.config.projectId !== projectId) return []
    if (runtime.state !== 'ready' && runtime.state !== 'running') return []
    const summaries: GrantedToolSummary[] = []
    for (const tool of runtime.tools.values()) {
      if (!evaluateToolGrant(serverId, tool, this.deps.grants).allowed) continue
      summaries.push({
        name: tool.name,
        description: renderSafeText(tool.description, 2_000).text,
        descriptorRevision: tool.revision
      })
    }
    return summaries
  }

  async callTool(request: McpCallRequest): Promise<McpCallResult> {
    const early = await this.prepareCall(request)
    if ('result' in early) return early.result
    return early.record.result
  }

  async cancel(
    executionId: string
  ): Promise<{ ok: true; mayHaveCompleted: boolean } | McpFailure> {
    const record = this.executions.get(executionId)
    if (!record || record.outcome !== 'pending') return failure('NOT_FOUND')
    const runtime = this.servers.get(record.serverId)
    if (!runtime) return failure('NOT_FOUND')
    record.cancelRequested = true
    if (record.dispatched) runtime.state = 'cancelling'
    record.controller.abort()
    // Best-effort: once dispatched the server may already have completed.
    return { ok: true, mayHaveCompleted: record.dispatched }
  }

  async reconcile(
    executionId: string,
    resolution: ReconciliationResolution
  ): Promise<{ ok: true } | McpFailure> {
    if (!RESOLUTIONS.has(resolution)) return failure('INVALID_REQUEST')
    const record = this.executions.get(executionId)
    if (!record) return failure('NOT_FOUND')
    const runtime = this.servers.get(record.serverId)
    if (
      !runtime ||
      runtime.state !== 'indeterminate' ||
      runtime.activeExecutionId !== executionId ||
      record.outcome !== 'indeterminate'
    ) {
      return failure('INVALID_STATE')
    }
    record.outcome = 'reconciled'
    runtime.activeExecutionId = null
    if (record.indeterminateReason === 'TRANSPORT_ERROR') {
      // The connection was lost: an explicit reconnect is required.
      await this.closeTransport(runtime)
      runtime.tools = new Map()
      runtime.state = 'disconnected'
    } else {
      runtime.state = 'ready'
    }
    await this.audit(
      {
        event: 'reconciled',
        serverId: record.serverId,
        projectId: record.projectId,
        executionId,
        reason: resolution
      },
      false
    )
    return { ok: true }
  }

  async disconnect(serverId: string): Promise<{ ok: true } | McpFailure> {
    const runtime = this.servers.get(serverId)
    if (!runtime) return failure('SERVER_UNKNOWN')
    if (
      runtime.state === 'running' ||
      runtime.state === 'cancelling' ||
      runtime.state === 'indeterminate'
    ) {
      return failure('SERVER_BUSY')
    }
    await this.closeTransport(runtime)
    runtime.tools = new Map()
    runtime.state = 'disconnected'
    await this.audit(
      { event: 'disconnected', serverId, projectId: runtime.config.projectId },
      false
    )
    return { ok: true }
  }

  private async prepareCall(
    request: McpCallRequest
  ): Promise<{ result: McpCallResult } | { record: ExecutionRecord }> {
    const deny = async (
      code: McpFailureCode,
      extra: Partial<McpAuditEvent> = {}
    ): Promise<{ result: McpCallResult }> => {
      await this.audit(
        {
          event: 'call_denied',
          serverId: typeof request?.serverId === 'string' ? request.serverId : 'unknown',
          projectId: typeof request?.projectId === 'string' ? request.projectId : 'unknown',
          reason: code,
          ...extra
        },
        false
      )
      return { result: failure(code) }
    }

    if (
      !isRecord(request) ||
      typeof request.serverId !== 'string' ||
      typeof request.projectId !== 'string' ||
      typeof request.toolName !== 'string' ||
      typeof request.executionId !== 'string' ||
      !EXECUTION_ID_PATTERN.test(request.executionId)
    ) {
      return deny('INVALID_REQUEST')
    }

    const runtime = this.servers.get(request.serverId)
    if (!runtime) return deny('SERVER_UNKNOWN')
    if (runtime.config.projectId !== request.projectId) return deny('PROJECT_MISMATCH')

    const tool = runtime.tools.get(request.toolName)
    if (!tool) return deny('TOOL_UNKNOWN', { toolName: request.toolName })
    const grant = evaluateToolGrant(request.serverId, tool, this.deps.grants)
    if (!grant.allowed) return deny(grant.reason, { toolName: tool.name })

    const args = validateArguments(tool.inputSchema, request.arguments)
    if (!args) return deny('INVALID_ARGUMENTS', { toolName: tool.name })
    const argumentsHash = hashValue(args)
    const fingerprint = hashValue({
      serverId: request.serverId,
      projectId: request.projectId,
      tool: tool.name,
      revision: tool.revision,
      argumentsHash
    })

    // Duplicate delivery: never launch duplicate work, never replay.
    const existing = this.executions.get(request.executionId)
    if (existing) {
      if (existing.fingerprint !== fingerprint) {
        return deny('EXECUTION_ID_REUSED', {
          executionId: request.executionId,
          toolName: tool.name
        })
      }
      return { record: existing }
    }

    if (runtime.state === 'indeterminate') return deny('SERVER_INDETERMINATE', { toolName: tool.name })
    if (runtime.state === 'running' || runtime.state === 'cancelling') {
      return deny('SERVER_BUSY', { toolName: tool.name })
    }
    if (runtime.state !== 'ready') return deny('SERVER_NOT_READY', { toolName: tool.name })

    runtime.state = 'running'
    runtime.activeExecutionId = request.executionId
    const record: ExecutionRecord = {
      id: request.executionId,
      serverId: request.serverId,
      projectId: request.projectId,
      fingerprint,
      controller: new AbortController(),
      dispatched: false,
      cancelRequested: false,
      outcome: 'pending',
      indeterminateReason: null,
      result: Promise.resolve(failure('INTERNAL_ERROR'))
    }
    this.executions.set(record.id, record)
    this.trimExecutions()
    record.result = this.execute(record, runtime, tool, grant.grant, args, argumentsHash)
    return { record }
  }

  private async execute(
    record: ExecutionRecord,
    runtime: ServerRuntime,
    tool: ValidatedTool,
    grant: ToolGrant,
    initialArguments: Record<string, unknown>,
    argumentsHash: string
  ): Promise<McpCallResult> {
    const base = {
      serverId: record.serverId,
      projectId: record.projectId,
      executionId: record.id,
      toolName: tool.name,
      argumentsHash
    }
    const refuse = async (code: McpFailureCode): Promise<McpCallResult> => {
      record.outcome = code === 'CANCELLED' ? 'cancelled' : 'denied'
      this.release(runtime, record)
      await this.audit(
        { ...base, event: code === 'CANCELLED' ? 'call_cancelled' : 'call_denied', reason: code },
        false
      )
      return failure(code, code === 'CANCELLED' ? false : undefined)
    }

    try {
      const approvalRequest: ApprovalRequest = {
        executionId: record.id,
        serverId: record.serverId,
        projectId: record.projectId,
        toolName: tool.name,
        argumentsHash,
        summary: `Run read-only tool "${tool.name}" for the selected project`
      }
      await this.audit({ ...base, event: 'approval_requested' }, false)

      let decision: unknown
      try {
        decision = await this.deps.approvals.request(approvalRequest, record.controller.signal)
      } catch {
        return await refuse('APPROVAL_DENIED')
      }
      if (record.cancelRequested) return await refuse('CANCELLED')
      const approvalFailure = this.checkApproval(decision, approvalRequest)
      if (approvalFailure) return await refuse(approvalFailure)

      const args: Record<string, unknown> = { ...initialArguments }
      const present = grant.pathArguments.filter((name) =>
        Object.prototype.hasOwnProperty.call(args, name)
      )
      if (present.length > 0) {
        const root = await this.deps.projectRoots(record.projectId)
        if (root === null) return await refuse('PATH_DENIED')
        for (const name of present) {
          const resolved = await resolveWithinProjectRoot(root, args[name])
          if (!resolved.ok) return await refuse('PATH_DENIED')
          args[name] = resolved.path
        }
      }
      if (record.cancelRequested) return await refuse('CANCELLED')
      // The approval may have aged while paths were resolved: re-check.
      const lateFailure = this.checkApproval(decision, approvalRequest)
      if (lateFailure) return await refuse(lateFailure)

      // Audit completeness: an unaudited call is never dispatched.
      if (!(await this.audit({ ...base, event: 'call_dispatched' }, true))) {
        return await refuse('AUDIT_UNAVAILABLE')
      }
      const transport = runtime.transport
      if (!transport) return await refuse('SERVER_NOT_READY')

      const outcome = await this.dispatch(record, transport, tool.name, args)
      return await this.settle(record, runtime, tool, base, outcome)
    } catch {
      if (record.dispatched) {
        return await this.markIndeterminate(record, runtime, base, 'TRANSPORT_ERROR')
      }
      record.outcome = 'denied'
      this.release(runtime, record)
      return failure('INTERNAL_ERROR')
    }
  }

  private dispatch(
    record: ExecutionRecord,
    transport: McpTransport,
    toolName: string,
    args: Readonly<Record<string, unknown>>
  ): Promise<DispatchOutcome> {
    record.dispatched = true
    const call = transport.callTool(toolName, args, record.controller.signal)
    return new Promise<DispatchOutcome>((resolve) => {
      let settled = false
      let cancelTimer: ReturnType<typeof setTimeout> | undefined
      const finish = (outcome: DispatchOutcome): void => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (cancelTimer) clearTimeout(cancelTimer)
        resolve(outcome)
      }
      const timer = setTimeout(() => {
        record.controller.abort()
        finish({ kind: 'indeterminate', reason: 'TIMEOUT' })
      }, this.limits.callTimeoutMs)
      record.controller.signal.addEventListener('abort', () => {
        if (!record.cancelRequested || settled) return
        cancelTimer = setTimeout(
          () => finish({ kind: 'indeterminate', reason: 'CANCEL_UNACKNOWLEDGED' }),
          this.limits.cancelGraceMs
        )
      })
      call.then(
        (raw) => finish(record.cancelRequested ? { kind: 'cancelled' } : { kind: 'result', raw }),
        () =>
          finish(
            record.cancelRequested
              ? { kind: 'cancelled' }
              : { kind: 'indeterminate', reason: 'TRANSPORT_ERROR' }
          )
      )
    })
  }

  private async settle(
    record: ExecutionRecord,
    runtime: ServerRuntime,
    tool: ValidatedTool,
    base: Omit<McpAuditEvent, 'at' | 'event'>,
    outcome: DispatchOutcome
  ): Promise<McpCallResult> {
    if (outcome.kind === 'indeterminate') {
      return this.markIndeterminate(record, runtime, base, outcome.reason)
    }
    if (outcome.kind === 'cancelled') {
      record.outcome = 'cancelled'
      this.release(runtime, record)
      await this.audit({ ...base, event: 'call_cancelled', reason: 'CANCELLED' }, false)
      // The server may have completed before it noticed the cancellation.
      return failure('CANCELLED', true)
    }
    const sanitized = sanitizeToolResult(outcome.raw)
    record.outcome = 'completed'
    this.release(runtime, record)
    if (!sanitized.ok) {
      await this.audit({ ...base, event: 'call_completed', reason: 'RESULT_REJECTED' }, false)
      return failure('RESULT_REJECTED', true)
    }
    await this.audit({ ...base, event: 'call_completed' }, false)
    return {
      ok: true,
      value: {
        executionId: record.id,
        serverId: record.serverId,
        projectId: record.projectId,
        toolName: tool.name,
        ...sanitized.value,
        provenance: {
          source: 'mcp-server',
          serverId: record.serverId,
          projectId: record.projectId,
          descriptorRevision: tool.revision
        }
      }
    }
  }

  private async markIndeterminate(
    record: ExecutionRecord,
    runtime: ServerRuntime,
    base: Omit<McpAuditEvent, 'at' | 'event'>,
    reason: 'TIMEOUT' | 'CANCEL_UNACKNOWLEDGED' | 'TRANSPORT_ERROR'
  ): Promise<McpCallResult> {
    // Never replayed automatically: the outcome on the server is unknown.
    record.outcome = 'indeterminate'
    record.indeterminateReason = reason
    runtime.state = 'indeterminate'
    runtime.activeExecutionId = record.id
    await this.audit({ ...base, event: 'call_indeterminate', reason }, false)
    return failure('INDETERMINATE', true)
  }

  private checkApproval(decision: unknown, request: ApprovalRequest): McpFailureCode | null {
    if (!isRecord(decision) || decision.approved !== true) return 'APPROVAL_DENIED'
    const scope = decision.scope
    if (
      !isRecord(scope) ||
      scope.executionId !== request.executionId ||
      scope.serverId !== request.serverId ||
      scope.projectId !== request.projectId ||
      scope.toolName !== request.toolName ||
      scope.argumentsHash !== request.argumentsHash
    ) {
      return 'APPROVAL_SCOPE_MISMATCH'
    }
    const expiresAt = decision.expiresAt
    if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt) || expiresAt <= this.now()) {
      return 'APPROVAL_EXPIRED'
    }
    return null
  }

  private release(runtime: ServerRuntime, record: ExecutionRecord): void {
    if (runtime.activeExecutionId === record.id) runtime.activeExecutionId = null
    if (runtime.state === 'running' || runtime.state === 'cancelling') runtime.state = 'ready'
  }

  private async disable(runtime: ServerRuntime, code: McpFailureCode): Promise<McpFailure> {
    await this.closeTransport(runtime)
    runtime.tools = new Map()
    runtime.state = 'disabled'
    await this.audit(
      {
        event: 'discovery_rejected',
        serverId: runtime.config.id,
        projectId: runtime.config.projectId,
        reason: code
      },
      false
    )
    return failure(code)
  }

  private async deniedConnect(
    serverId: string,
    projectId: string,
    code: McpFailureCode
  ): Promise<McpFailure> {
    await this.audit({ event: 'connect_denied', serverId, projectId, reason: code }, false)
    return failure(code)
  }

  private async closeTransport(runtime: ServerRuntime): Promise<void> {
    const transport = runtime.transport
    runtime.transport = null
    if (!transport) return
    try {
      await withTimeout(transport.close(), this.limits.connectTimeoutMs)
    } catch {
      // Best-effort cleanup; a failing close never blocks fail-closed handling.
    }
  }

  private async audit(
    event: Omit<McpAuditEvent, 'at'>,
    mandatory: boolean
  ): Promise<boolean> {
    try {
      await this.deps.audit.record({ ...event, at: new Date(this.now()).toISOString() })
      return true
    } catch {
      return !mandatory
    }
  }

  private trimExecutions(): void {
    if (this.executions.size <= this.limits.maxExecutionRecords) return
    for (const [id, record] of this.executions) {
      if (this.executions.size <= this.limits.maxExecutionRecords) return
      // Only finished records are evictable; a pending or indeterminate one
      // is still needed for duplicate suppression and reconciliation.
      if (record.outcome !== 'pending' && record.outcome !== 'indeterminate') {
        this.executions.delete(id)
      }
    }
  }
}
