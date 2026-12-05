# MCP Runtime

**Status:** Host/runtime architecture; the initial read-only, project-scoped STDIO slice is conditional on demonstrated OS-enforced isolation
**Requirements:** `REQ-MCP-001`–`REQ-MCP-004`, `REQ-WORK-001`, `REQ-SEC-001`, `REQ-SEC-002`, `REQ-SEC-004`

## Host and client responsibilities

UAW is the MCP host. It owns MCP client connections to configured servers, server lifecycle, transport selection, initialization, feature discovery, schema validation, authorization and any required approval, invocation, cancellation, output sanitization, audit, and disconnection. Provider websites remain the user's reasoning interfaces; they are not described as native MCP clients.

Every MCP server is untrusted, whether local or remote. Discovery metadata, tools, resources, prompts and results are data from that server. Discovery does not grant permission. The local authorization service decides every operation using verified project scope and policy. Model-authored text can at most inform a user-initiated request; it cannot authorize execution.

## Transports and connection lifecycle

Support both required transport families in the design:

- **STDIO:** the host can launch a configured local server process and exchange newline-delimited protocol messages over its standard streams, but STDIO is not enabled or safe by default. Before enabling or launching any local STDIO server, demonstrate OS-enforced isolation that confines it to explicitly selected project data with read-only access and blocks access to unrelated filesystem locations, child-process creation, and network access. If that boundary cannot be demonstrated, do not launch the server and defer this implementation slice. A tool's read-only declaration, server metadata, an allowlist, or user approval does not establish a sandbox. The host owns process startup/exit and cleanup; lifecycle control does not replace OS isolation.
- **Streamable HTTP:** host connects to a configured server endpoint using protocol messages; responses may be JSON or request-scoped SSE. Endpoint identity, authentication, redirect handling and network policy require validation. A remote endpoint is an outbound data-disclosure boundary: the approved action must identify the destination, data category and selected project data, and require explicit user approval before arguments or resources leave the workstation. Endpoint allowlisting alone is not consent for disclosure.

Protocol/library versions are not selected here. The technical research reviewed the 2026-07-28 specification and MCP TypeScript SDK v2 documentation; compatibility and exact APIs remain prototype decisions.

```mermaid
stateDiagram-v2
  [*] --> Configured
  Configured --> Connecting: local request; for STDIO, isolation gate passed
  Connecting --> Initializing: transport established
  Initializing --> Discovering: protocol initialized
  Discovering --> Ready: supported features validated
  Discovering --> Disabled: malformed/unsupported discovery
  Ready --> Running: locally authorized request
  Running --> Ready: completed and audited
  Running --> Cancelling: cancellation requested
  Cancelling --> Ready: cancellation acknowledged
  Running --> Indeterminate: timeout or lost connection
  Indeterminate --> Ready: user-reviewed reconciliation
  Ready --> Disconnected: user action/server loss
  Disconnected --> Connecting: explicit reconnect
  Disabled --> [*]
```

The host may discover tools, resources and prompts where supported. It validates returned descriptors, binds them to the server identity and descriptor revision, and exposes only the subset allowed by the local policy and initial read-only project scope.

## Call lifecycle

1. An explicit user action or user-submitted/imported request creates a local correlation/execution identity.
2. Main/service boundary validates requester, schema, active project and resource scope.
3. Local policy evaluates default-deny rules. Any required approval is shown as a specific request, never supplied by model/server content.
4. Host validates arguments against the selected descriptor revision and invokes the server.
5. Host tracks timeout and cancellation state; server output is treated as untrusted.
6. Host bounds and sanitizes output, redacts secrets according to the policy, attaches provenance, and writes minimal audit outcome.
7. Renderer presents a reviewable result; the user decides whether to copy it to a provider.

The approved first slice remains a local test server and read-only, project-scoped tools, contingent on the STDIO isolation gate above. Until OS-enforced isolation is demonstrated, the server must not be launched; this document does not claim that a sandbox exists or that the slice is enabled. Once gated, tools cannot write files, execute commands, or cause external side effects, and resource access is confined to explicitly selected project data. The host canonicalizes and validates project-root paths, including traversal and symlink boundaries, before any read; those checks complement but do not replace OS enforcement.

## Duplicate protection, retries and failure

The host tracks duplicate local deliveries by execution identity and avoids launching duplicate in-flight work. This protects the local dispatcher only; it does not assert server-side idempotency. On disconnect/timeout with unknown outcome, mark the execution indeterminate and do not auto-replay. Cancellation is best-effort and must report whether the request may have completed. Retries are never used to bypass policy or user review; exact retry and deadline values remain to be tested.

Malformed handshake or discovery, unsupported protocol versions, invalid arguments/results, authentication errors and server crash fail closed. Keep a minimal sanitized diagnostic. A server cannot weaken local policy or access another project by supplying a different project identifier.

## Security and operations

STDIO command, arguments, working directory, environment, secret references and termination are security-sensitive; do not accept them directly from model output. Streamable HTTP endpoints and redirects require allowlisting/validation appropriate to the app's network model to prevent unintended access. Credentials are referenced from protected storage and are not exposed in logs, tool schemas, or exports.

The sandbox design and OS enforcement implementation are not specified or claimed to exist; MCP support itself is not a sandbox. Before enabling any local STDIO server, verify the OS-enforced boundary in the transport environment, including project-only read access and prevention of unrelated filesystem, child-process, and network effects. If verification fails or is unavailable, fail closed and defer the local server slice. Before implementation, also test transport errors, malicious/malformed descriptors, oversized outputs, cancellation, duplicate delivery, path escape, secret leakage, audit completeness and project isolation.
