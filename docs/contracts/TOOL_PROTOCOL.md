# Local Tool Protocol Contract

**Conceptual contract version:** 0.1.0
**Status:** Proposed host agreement; not an implementation or MCP protocol redefinition
**Requirements:** `REQ-MCP-001`–`REQ-MCP-004`, `REQ-SEC-002`, `REQ-CTX-003`

## Ownership

UAW is the MCP host and owns client connections. MCP defines transport/protocol exchange; this conceptual contract defines UAW's local validation, policy, execution, result and handoff responsibilities. It does not grant MCP servers authority and does not make provider websites MCP clients.

## Lifecycle and discovery

The host configures a server, connects over STDIO or Streamable HTTP, initializes, and discovers tools, resources and prompts where supported. It binds descriptors to the server identity and revision and validates their shape. Discovery is informational; an item is not executable until local policy permits it. Exact protocol/SDK version and implementation API remain open pending compatibility testing.

## Invocation flow

1. Require explicit user initiation or user-submitted/imported request.
2. Validate local request identity, active project, server/tool identity, descriptor revision, schema and arguments.
3. Apply local default-deny policy; obtain a separate user approval when required.
4. Invoke only after authorization; bind the operation to the approved scope.
5. Track lifecycle, cancellation, timeout, duplicate delivery and indeterminate outcomes.
6. Validate, bound and sanitize output; attach source/project provenance and redact secrets.
7. Audit decision/outcome with minimal sensitive content.
8. Present the result for user review; user alone chooses whether to transfer it to a provider.

## Initial scope and safety

Initial tools are read-only and project-scoped. File writes, terminal execution, and external side effects are unavailable. Path access must be bounded to a canonical project root. A model-authored tool request, server response, discovered schema, plugin/skill text, or remote provider page cannot authorize itself or alter the active project scope.

## Reliability

Use a local execution identity to suppress duplicate delivery. This is not a remote idempotency guarantee. If timeout/disconnect leaves completion unknown, mark indeterminate and do not replay automatically. Cancellation is best-effort and reports potential completion. Retry only when an implementation has established safety and the user-visible policy allows it.

## Result handling

Results are untrusted data. Validate and bound structure, redact secrets, preserve source and scope, and display truncation/sanitization. Never execute returned text, present it as verified fact, or insert it into a provider page automatically.

See [MCP_RUNTIME.md](../architecture/MCP_RUNTIME.md) and [TOOL_BRIDGE.md](../architecture/TOOL_BRIDGE.md).
