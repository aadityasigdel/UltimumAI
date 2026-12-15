// Shared types for the host-side MCP slice (REQ-MCP-001..004).
// Everything a transport or server returns is untrusted `unknown`; nothing in
// this module grants authority to a server, a model, or a descriptor.

export type McpTransportKind = 'in-memory' | 'stdio' | 'streamable-http'

export type McpServerConfig = {
  readonly id: string
  readonly kind: McpTransportKind
  // The only project this server may ever act for. Fixed by trusted local
  // configuration; a server or model can never supply or change it.
  readonly projectId: string
}

export type McpServerState =
  | 'configured'
  | 'connecting'
  | 'initializing'
  | 'discovering'
  | 'ready'
  | 'running'
  | 'cancelling'
  | 'indeterminate'
  | 'disconnected'
  | 'disabled'

export interface McpTransport {
  connect(): Promise<void>
  initialize(): Promise<unknown>
  listTools(): Promise<unknown>
  callTool(
    name: string,
    args: Readonly<Record<string, unknown>>,
    signal: AbortSignal
  ): Promise<unknown>
  close(): Promise<void>
}

export type McpTransportFactory = (server: McpServerConfig) => McpTransport

export type ApprovalRequest = {
  readonly executionId: string
  readonly serverId: string
  readonly projectId: string
  readonly toolName: string
  readonly argumentsHash: string
  readonly summary: string
}

export type ApprovalDecision = {
  readonly approved: boolean
  // Must echo the exact request scope; a decision for any other scope is void.
  readonly scope?: {
    readonly executionId: string
    readonly serverId: string
    readonly projectId: string
    readonly toolName: string
    readonly argumentsHash: string
  }
  // Epoch milliseconds. A decision without an explicit expiry is rejected.
  readonly expiresAt?: number
}

export interface ApprovalProvider {
  request(request: ApprovalRequest, signal: AbortSignal): Promise<ApprovalDecision>
}

export type McpAuditEventName =
  | 'connect_denied'
  | 'connect_ok'
  | 'connect_failed'
  | 'discovery_rejected'
  | 'call_denied'
  | 'approval_requested'
  | 'call_dispatched'
  | 'call_completed'
  | 'call_cancelled'
  | 'call_indeterminate'
  | 'reconciled'
  | 'disconnected'

// Deliberately minimal: identifiers, a hash of the arguments, and a reason
// code. Arguments and results are never written to the audit trail.
export type McpAuditEvent = {
  readonly at: string
  readonly event: McpAuditEventName
  readonly serverId: string
  readonly projectId: string
  readonly executionId?: string
  readonly toolName?: string
  readonly argumentsHash?: string
  readonly reason?: string
}

export interface McpAuditSink {
  record(event: McpAuditEvent): void | Promise<void>
}

export type McpFailureCode =
  | 'SERVER_UNKNOWN'
  | 'PROJECT_MISMATCH'
  | 'INVALID_REQUEST'
  | 'INVALID_STATE'
  | 'STDIO_ISOLATION_NOT_DEMONSTRATED'
  | 'REMOTE_MCP_DISABLED'
  | 'CONNECT_FAILED'
  | 'UNSUPPORTED_PROTOCOL'
  | 'MALFORMED_DISCOVERY'
  | 'SERVER_NOT_READY'
  | 'SERVER_BUSY'
  | 'SERVER_INDETERMINATE'
  | 'TOOL_UNKNOWN'
  | 'TOOL_NOT_GRANTED'
  | 'TOOL_NOT_READ_ONLY'
  | 'DESCRIPTOR_CHANGED'
  | 'GRANT_INVALID'
  | 'INVALID_ARGUMENTS'
  | 'PATH_DENIED'
  | 'EXECUTION_ID_REUSED'
  | 'APPROVAL_DENIED'
  | 'APPROVAL_SCOPE_MISMATCH'
  | 'APPROVAL_EXPIRED'
  | 'AUDIT_UNAVAILABLE'
  | 'CANCELLED'
  | 'INDETERMINATE'
  | 'RESULT_REJECTED'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR'

export type McpFailure = {
  ok: false
  error: { code: McpFailureCode; mayHaveCompleted?: boolean }
}

export type McpCallRequest = {
  readonly serverId: string
  readonly projectId: string
  readonly toolName: string
  readonly arguments: unknown
  // Supplied by trusted local code (a UUID v4). Repeating it never re-invokes.
  readonly executionId: string
}

export type McpToolResult = {
  executionId: string
  serverId: string
  projectId: string
  toolName: string
  isError: boolean
  text: string
  truncated: boolean
  omittedCharacters: number
  omittedParts: number
  redactions: number
  provenance: {
    source: 'mcp-server'
    serverId: string
    projectId: string
    descriptorRevision: string
  }
}

export type McpCallResult = { ok: true; value: McpToolResult } | McpFailure

export type McpConnectResult =
  | { ok: true; value: { serverId: string; state: 'ready'; toolCount: number } }
  | McpFailure

export type McpHostLimits = {
  connectTimeoutMs: number
  callTimeoutMs: number
  cancelGraceMs: number
  maxExecutionRecords: number
}

export const DEFAULT_MCP_LIMITS: McpHostLimits = {
  connectTimeoutMs: 10_000,
  callTimeoutMs: 30_000,
  cancelGraceMs: 2_000,
  maxExecutionRecords: 1_000
}
