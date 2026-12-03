# Process Architecture

**Status:** Proposed process model; no runtime has been implemented
**Requirements:** `REQ-SEC-001`, `REQ-SEC-002`, `REQ-PROV-003`, `REQ-MCP-001`, `REQ-MCP-002`

## Proposed process and trust zones

```mermaid
flowchart LR
  subgraph Trusted["UAW-controlled local application"]
    Main["Electron main process\nprivileged owner and policy enforcement"]
    Renderer["Local renderer\nunprivileged application UI"]
    DB["Persistence service\nproposed SQLite-backed repositories"]
    Main <-->|narrow validated IPC| Renderer
    Main --> DB
    Main --> MCPClient["MCP host/client service"]
  end
  subgraph RemoteProvider["Remote, untrusted provider content"]
    P1["Provider A webContents\nunique session partition"]
    P2["Provider B webContents\nunique session partition"]
  end
  subgraph MCPZone["Configured, untrusted MCP servers"]
    S1["STDIO child server"]
    S2["Streamable HTTP server"]
  end
  Main --> P1
  Main --> P2
  MCPClient <--> S1
  MCPClient <--> S2
  User["User"] -. "manual transfer; not a privileged channel" .-> RemoteProvider
```

This is a conceptual deployment view, not a claim that the proposed process topology is already secured. The technical research describes `BaseWindow` plus `WebContentsView` as a candidate. `BrowserView` is deprecated. The choice, Electron release, bundled Node version, and lifecycle behavior must be prototyped.

## Ownership and isolation

- **Main process:** sole owner of privileged services, provider `webContents`, session partitions, local policy checks, and IPC handler registration. Validate the requesting frame/window/origin and payload on every boundary crossing.
- **Local renderer:** runs the UAW interface with context isolation and renderer sandboxing. Its preload surface, if selected, is narrow and explicit; it is not a generic Node bridge.
- **Provider web contents:** use a dedicated, provider-specific Electron session partition. Persistent partitions may be considered for login continuity, but distinct partition names and lifecycle must be enforced. Never reuse a partition across providers. No application preload or privileged Electron capability is exposed to these remote pages.
- **MCP runtime:** connections and child process lifecycle are owned by the local host. A server is untrusted even when configured locally. Its requests, metadata, instructions and results are validated and remain subject to local authorization. Host-side checks and tool declarations do not constrain a child process's OS authority: do not enable or launch a local STDIO server until OS-enforced isolation is demonstrated to confine it to explicitly selected project data with read-only access and block unrelated filesystem access, child-process creation, and network access. Otherwise, defer the local server slice; metadata, an allowlist, and user approval are not a sandbox.
- **Data services:** project-scoped services enforce ownership rather than relying on renderer filters. Credentials and provider cookies are outside workspace records and exports.

Partitioning is a storage separation mechanism, not proof against all provider-origin or Electron vulnerabilities. Provider navigation, redirects, popups, downloads, permissions, logout and explicit `webContents` cleanup require implementation tests. Closing the parent window alone must not be assumed to destroy all views.

## Interaction flows

### Provider website

1. Main process creates/owns a provider view in the provider's own session partition.
2. User navigates and reasons in the remote provider page.
3. UAW prepares context only after project/source selection; user sees the complete draft and chooses what to copy.
4. User manually pastes and submits to the provider.
5. User may explicitly import or record a response; provenance marks it as user-provided/imported.

There is no direct channel from provider content into the renderer's privileged API or MCP runtime. The user-mediated transfer is the default path. Any future automated behavior is separately gated in [PROVIDER_ADAPTERS.md](PROVIDER_ADAPTERS.md).

### Local MCP tool

The renderer asks the main process for a user-visible local action. The main process validates source, project and payload, and the MCP host applies a local policy decision. The intended first slice is a local test server with read-only tools scoped to explicitly selected project data, but it remains deferred until the OS-enforced STDIO isolation gate above is demonstrated. Results return through a narrow service response after sanitization and audit. The user reviews results and manually transfers them to a provider if desired.

## Failure isolation and shutdown

Provider view failures must not break project storage or MCP service state. An MCP server crash must not grant fallback access or silently affect another server/project. Renderer failure is treated as an unavailable UI, not authorization. Main-process or database failure denies operations rather than weakening checks.

On project switch, clear transient project-scoped selections and bind subsequent requests to the new active project after authorization. On shutdown, stop accepting new requests, cancel operations where supported, mark uncertain outcomes, close child server processes owned by the host, explicitly close each provider view's `webContents`, then release persistence resources. Do not retry an operation with unknown completion automatically.

## Implementation gates

Before selecting the Electron composition, test sender validation, isolated sessions, remote navigation/popup/download permissions, teardown, and packaged Windows 11 behavior. Before enabling a local STDIO server, demonstrate OS-enforced isolation that confines it to explicitly selected project data with read-only access and blocks unrelated filesystem access, child-process creation, and network access; otherwise do not launch it and defer the local slice. Before allowing any MCP transport, validate lifecycle, credential handling, cancellation, malformed input, result sanitization and audit behavior. This document specifies target boundaries; it is not a security certification and does not claim that the sandbox is implemented.
