# Local Tool Bridge

**Status:** Conceptual flow; first read-only, project-scoped STDIO slice is conditional on demonstrated OS-enforced isolation
**Requirements:** `REQ-MCP-001`–`REQ-MCP-004`, `REQ-SEC-002`, `REQ-SEC-004`, `REQ-CTX-003`, `REQ-WORK-001`, `REQ-WORK-002`

## Role

The tool bridge is the local boundary between UAW's MCP host and locally authorized tools. It is independent of provider website automation. UAW owns MCP client connections, discovery, validation, policy, approvals, execution lifecycle, cancellation, output handling and audit. Provider websites do not call the bridge and do not become MCP clients.

The approved first slice is a local test server with read-only tools bound to explicitly selected project data, but it is conditional on demonstrated OS-enforced isolation before any local STDIO server is enabled or launched. The isolation must grant read-only access only to that data and block unrelated filesystem access, child-process creation, and network access. If the boundary cannot be demonstrated, do not launch the server and defer the slice. File modification, terminal execution, and external side effects are absent from the intended slice, but tool declarations and host-side policy do not constrain a child process's operating-system authority. A read-only descriptor, server metadata, allowlist, or user approval is not a sandbox; this document does not claim one is implemented. Even after the gate, requests remain subject to local policy and validation.

## Request and result flow

```mermaid
sequenceDiagram
  actor U as User
  participant R as Local renderer
  participant M as Main process and policy service
  participant H as UAW MCP host
  participant S as Untrusted MCP server
  participant A as Audit/data service
  U->>R: Select project and initiate/import a tool request
  R->>M: Narrow request with correlation ID
  M->>M: Validate sender, schema, active project and local policy
  M->>H: Authorized invocation envelope
  H->>S: Protocol call with validated arguments
  S-->>H: Untrusted result or error
  H->>H: Validate, size-bound, sanitize and mark provenance
  H->>A: Record decision and execution outcome
  H-->>M: Sanitized result reference
  M-->>R: Display reviewable result
  R-->>U: User decides whether to copy result to provider
```

The app must not silently parse website content into executable requests, submit tool arguments authored by a model without user initiation, or insert results into a provider page automatically. A user may import or transcribe a request; it still goes through schema validation, local policy, and any required approval.

## Authorization and approval

The local decision includes requester/source, active project, server/tool identity, requested operation and arguments, resource scope, policy version, and any explicit user approval. Default is deny. Approval is separate from permission and must describe the exact action and scope; a changed payload requires a new decision. A model or remote server cannot grant, broaden, or renew authority. The server is never trusted to identify its own scope or represent an approval.

For Streamable HTTP or any future remote transport, data leaving the workstation is a distinct disclosure decision. The approval must name the destination, data category and exact project data to disclose; it must not be inferred from a read-only tool descriptor or an endpoint allowlist. Local-only STDIO remains a separate implementation gate and must not be used as implicit approval for remote transfer.

For the first read-only slice, no write, command, credential-exfiltration, or external-effect capability is exposed. Future sensitive actions require separate design, narrow capability declarations, explicit local policy and user approval, cancellation behavior, tests, and review, as required by `REQ-MCP-003`. Approval by itself cannot override an architecture or product gate.

## Validation and sanitization

- Validate the envelope and arguments against the currently discovered tool schema at execution time; bind the call to the server identity and descriptor revision used for review.
- Reject unknown fields or invalid scope unless a documented compatibility rule says otherwise; never widen scope to make a request pass.
- Bind filesystem-like read access to a canonical project root and reject path traversal or symlink escape. Never accept a model-supplied project root as the trust anchor.
- Apply bounded output handling: validate structure, bound size/depth, redact known secrets, retain source/server/project provenance, and distinguish untrusted content from UAW-authored status.
- Render returned text as data. Do not execute it, treat it as privileged instructions, or automatically feed it into a provider.
- Record enough audit metadata to explain allow/deny and outcome without storing credentials or unnecessary sensitive payloads.

Exact size limits, redaction rules, timeout values, and audit retention are open implementation/security decisions.

## Duplicate protection, retry, timeout and cancellation

Assign a local execution/correlation identity and track lifecycle states such as prepared, denied, approved, running, completed, failed, cancelled, and indeterminate. Repeated delivery of the same local request identity must not launch a second execution while the first is active or completed. This local guard is not a claim that the remote MCP server supports idempotency.

Use protocol cancellation where available and signal process termination for owned stdio children where appropriate. Cancellation is best-effort: report whether cancellation was acknowledged and whether execution may have completed. After timeout or disconnect with unknown outcome, mark indeterminate and do not automatically replay. A retry requires explicit user review and, if side effects ever become allowed, an idempotency/reconciliation policy. Automatic retries are limited to failures proven safe and idempotent by an implementation-specific contract; no such tool is assumed here.

## User-mediated provider handoff

After sanitization, show the result, its source, project scope, and any redaction or truncation. The user chooses whether to copy it. Automatic result insertion into provider websites remains disabled by default and would require the same provider-specific permission/capability gate as any other automation.

## Traceability

See `REQ-MCP-001`, `REQ-MCP-002`, `REQ-MCP-003`, `REQ-MCP-004`, `REQ-SEC-002`, `REQ-SEC-004`, `REQ-CTX-003`, `REQ-WORK-001`, `REQ-WORK-002`, and `REQ-PROV-004` in `REQUIREMENTS.md`.
