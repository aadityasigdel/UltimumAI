# IPC Contract

**Conceptual contract version:** 0.1.0
**Status:** Proposed local boundary; no channels, TypeScript types, or runtime schemas are claimed to exist
**Requirements:** `REQ-SEC-001`, `REQ-SEC-002`, `REQ-WORK-001`, `REQ-MCP-001`, `REQ-REL-001`

## Participants and authority

The local renderer makes narrowly scoped requests to the Electron main process. Main validates the sender, version, operation and payload, rechecks project ownership and local policy, then invokes a constrained application service. The main process is authoritative for local access. Provider web contents receive no IPC bridge; plugins and MCP servers do not receive generic renderer IPC.

## Request and response agreement

Conceptual requests carry a contract version, named operation, correlation identity and validated payload. Responses carry the same correlation identity and either a defined success result or a sanitized error category. Long-running operations expose an explicit lifecycle and cancellation request where supported. Unknown versions/operations and malformed or out-of-scope requests are denied.

Conceptual operation families are project lifecycle, context capsule, memory, known provider-view lifecycle, permission-evidence review, MCP discovery, MCP execution, cancellation, and safe status/audit summaries. They are not literal channel names. No generic invoke, arbitrary JavaScript, arbitrary path, shell command, or privileged provider-page channel is permitted by this contract.

## Authorization, privacy and failure

Bind effective project scope in trusted main/service state. Do not trust model-authored project identifiers, UI state, provider page content or a plugin/server declaration as authorization. Enforce least privilege and default deny per operation. Approval must identify exact action, target and scope; changed payloads require a new decision.

Never return provider cookies, credentials, secret values or session data through ordinary IPC. Redact errors/logs. Bound and sanitize MCP results before they reach the renderer. Renderer receives safe error categories and correlation references, not privileged stack traces.

## Evolution

Version contract semantics and validate every message at runtime. Compatible additive changes may retain a version only when old consumers remain safe. Breaking or meaning-changing changes require a version change and compatibility/migration tests. Unknown versions fail closed. Exact serialization format, runtime validation library and channel naming are future implementation decisions.

See [IPC_CONTRACTS.md](../architecture/IPC_CONTRACTS.md) and [PROCESS_ARCHITECTURE.md](../architecture/PROCESS_ARCHITECTURE.md).
