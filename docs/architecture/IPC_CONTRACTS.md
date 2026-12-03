# IPC Contracts

**Status:** Conceptual interface proposal; no TypeScript types or channels exist by virtue of this document
**Requirements:** `REQ-SEC-001`, `REQ-SEC-002`, `REQ-WORK-001`, `REQ-PROV-003`, `REQ-MCP-001`, `REQ-REL-001`

## Boundary

IPC is the narrow request/response channel between the trusted local UI and the Electron main process. It is not a generic bridge to Node, the filesystem, Electron, provider pages, plugins or MCP servers. The main process validates every request independently and remains the final authority for scope and permissions.

Provider web contents receive no privileged preload and cannot use the local renderer's bridge. Validate the sender's owning `webContents`, frame and expected local origin for each request; deny unknown, redirected, detached or remote senders. A valid sender does not make its payload trustworthy.

## Conceptual contract shape

Every request has a conceptual contract version, operation name, correlation identity and validated payload. The main process returns either a defined success value or a sanitized error category with the same correlation identity. Long-running operations expose explicit status/cancel semantics where supported. These names describe protocol responsibilities only; they are not source-code interfaces.

| Operation family | Narrow purpose | Required checks |
|---|---|---|
| Project | List/open/create/archive a project | Main verifies workspace membership and lifecycle |
| Context | Build, inspect, revise and copy a capsule | Main verifies source ownership and explicit user action for export/copy |
| Memory | Query/edit/delete project memory | Main verifies active-project scope and retention rules |
| Provider view | Open/close a known provider view | Main chooses origin and unique provider session partition; no arbitrary URL privilege |
| Permission evidence | Read status/request maintainer review | Only human-maintainer flow may record or update evidence; app/model cannot self-certify |
| MCP discovery | List configured server features | Results marked untrusted; no authorization implied |
| MCP execution | Request an allowed tool operation | Validate server/tool revision, project, arguments, local policy and required approval |
| Cancellation | Request cancellation by local execution identity | Verify ownership/state; report best-effort outcome |
| Audit/status | Retrieve safe status and user-visible event summaries | Redact secrets and minimize content |

No generic `invoke`, arbitrary channel names, arbitrary filesystem path, shell command, JavaScript evaluation, or renderer-selected privilege is part of the conceptual contract.

## Authorization and data rules

Bind project context in trusted main/service state, not solely from a renderer or model-supplied ID. Validate project, capability, arguments, and permitted scope at the point of use. Default-deny unknown operations and versions. Approval must display the exact action, target and scope, and must not be widened after approval. Repeated/altered payloads require a new policy decision.

Never pass provider cookies, tokens, secrets, or session-store contents through routine renderer IPC. Sensitive values use dedicated secret-reference flows and are redacted from errors/logs. Tool outputs are untrusted, bounded and sanitized before crossing back to the renderer. Display them as data.

## Errors and compatibility

Use a finite conceptual set of error categories: invalid request/version, unauthorized sender, out-of-scope, denied by policy, approval required/denied, resource unavailable, operation failed, timed out/indeterminate, cancelled, and internal failure. Return no stack traces or secrets to renderer. Preserve a safe diagnostic/correlation reference for local support.

Contract evolution is versioned. Additions should be compatible where safe; breaking shape/meaning changes require a version change and migration/compatibility tests. Unknown versions fail closed. Exact serialization, schema library and versioning policy are implementation decisions.

See the versioned conceptual [IPC_CONTRACT.md](../contracts/IPC_CONTRACT.md) and security requirements in `REQUIREMENTS.md`.
