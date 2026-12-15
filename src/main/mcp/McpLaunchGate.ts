import type { McpTransportKind } from './McpTypes'

// Fail-closed transport gate (MCP_RUNTIME.md, ADR-007).
//
// - 'stdio' is denied: OS-enforced isolation (project-only read access, no
//   unrelated filesystem access, no child-process creation, no network) has
//   NOT been demonstrated. A read-only declaration, an allowlist, or user
//   approval is not a sandbox.
// - 'streamable-http' is denied: remote MCP is disabled, and an outbound
//   endpoint is a data-disclosure boundary that needs its own approval design.
// - 'in-memory' is inert test plumbing: it never starts a process or opens a
//   socket. Production wiring injects no factory for it.
//
// Enabling 'stdio' requires an evidence-backed change here together with the
// isolation evidence and updates to the requirement and phase documents. It
// must not become a runtime flag, an environment variable, or a setting.

export type LaunchDecision =
  | { allowed: true }
  | {
      allowed: false
      reason: 'STDIO_ISOLATION_NOT_DEMONSTRATED' | 'REMOTE_MCP_DISABLED'
    }

export function evaluateTransportLaunch(kind: McpTransportKind): LaunchDecision {
  switch (kind) {
    case 'in-memory':
      return { allowed: true }
    case 'stdio':
      return { allowed: false, reason: 'STDIO_ISOLATION_NOT_DEMONSTRATED' }
    case 'streamable-http':
      return { allowed: false, reason: 'REMOTE_MCP_DISABLED' }
    default:
      return { allowed: false, reason: 'STDIO_ISOLATION_NOT_DEMONSTRATED' }
  }
}
