# Local Permission Model

**Status:** Conceptual policy; no permission engine is implemented.
**Requirements:** `REQ-SEC-002`, `REQ-MCP-001`–`REQ-MCP-004`, `REQ-WORK-001`–`REQ-WORK-003`, `REQ-PROV-004`–`REQ-PROV-005`.

## Authority and decision rules

The local permission engine is authoritative for local operations. A decision is bound to the requester, operation/capability, active project, exact target and scope, and policy version. Evaluate at point of use. Deny unknown operations, unrecognized identities, unsupported scopes, malformed requests and policy conflicts. User approval can satisfy a local approval requirement only for the exact displayed action and scope; changed arguments or target require a new decision.

Model output, a remote page, MCP server, plugin, skill, UI-supplied project identifier, or successful technical probe cannot grant, broaden, renew, or record local authority. An approval for local tool use does not imply provider permission for automating a provider website. Provider permission is a separate, human-maintainer-owned evidence record as defined in [PROVIDER_ISOLATION.md](PROVIDER_ISOLATION.md).

## Permission tiers

| Tier | Scope and examples | Default / required policy |
|---|---|---|
| Safe metadata | Read non-sensitive app status, project labels, capability states and minimal audit summaries | Allow only defined safe fields; redact secret or content-bearing details |
| Scoped read | Read explicitly selected project files, memory or MCP resources | Deny unless project ownership, canonical scope and requested capability are validated; initial MCP tools are read-only and remain gated on STDIO OS isolation |
| Controlled modification | Change project records or files, update memory, import/delete data | Deny by default; require narrow capability, exact target/scope, policy approval and explicit user confirmation where required; no such MCP write capability in the initial slice |
| Development execution | Run a command, child process, build/test tool or repository operation | Deny by default; require a separately designed capability and OS-enforced boundary; never accept command intent/configuration directly from model output |
| Sensitive operations | Access credentials, export/share data, change permissions, alter security settings, or perform external side effects | Deny unless specifically designed, least-privilege policy permits it, and exact action is reviewed/approved; provider website automation additionally requires provider permission evidence and technical capability |
| Unrestricted access | Arbitrary filesystem, shell, network, cross-project data, generic Electron/main-process APIs or ambient credentials | Denied; no user approval, plugin manifest or MCP declaration can grant unrestricted authority |

## Remote disclosure

Sending project data or tool arguments to a remote MCP endpoint is an outbound disclosure, separate from a read-only tool capability and from provider automation permission. The approved disclosure must name the endpoint or destination, data category and exact project scope, and it must require an explicit user decision. A local policy allowlist, tool schema, read-only label or prior local-tool approval does not authorize disclosure. The initial implementation should keep remote MCP disabled unless this disclosure gate is implemented and verified.

## Approval, audit, and lifecycle

Approval is operation-specific and scope-limited, not a blanket grant. Record a minimal decision/outcome with actor, scope, capability, policy version and correlation identity; do not log secrets or unnecessary payloads. Revoke or expire grants according to future policy and recheck when project, capability, target, or security context changes. Expiry intervals and exact storage mechanisms are open implementation decisions.

## Traceability

See `REQ-SEC-002`, `REQ-MCP-002`–`REQ-MCP-004`, `REQ-WORK-001`, `REQ-WORK-002`, `REQ-PROV-004`, and `REQ-PROV-005` in `REQUIREMENTS.md`, plus [IPC_CONTRACT.md](../contracts/IPC_CONTRACT.md) and [TOOL_PROTOCOL.md](../contracts/TOOL_PROTOCOL.md). These boundaries are proposed, not implementation evidence.
