# UAW System Design

**Status:** Proposed, evidence-constrained; conceptual architecture only
**Requirements:** `REQ-PROV-001`–`REQ-PROV-005`, `REQ-WORK-001`, `REQ-SEC-001`, `REQ-SEC-002`, `REQ-MCP-001`, `REQ-MCP-002`

## System context

UAW is a local-first desktop workspace that surrounds, rather than replaces, the user's provider websites. A user selects a project, composes and reviews context in UAW, operates the provider's actual website, then explicitly imports or copies relevant material. Provider APIs are not the core. UAW separately hosts MCP clients and locally authorizes tools; a provider website is not thereby an MCP client.

The local application owns workspace organization, project data, permission decisions, provider-view lifecycle, local MCP connections, and audit records. Provider services own their remote conversation and authentication state. UAW only stores provider content that a user explicitly imports or records in its local conversation model. It does not silently mirror provider conversations.

## Component responsibilities

| Component | Responsibility | Must not do |
|---|---|---|
| Electron main process | Own windows and web contents, provider partitions, narrow IPC, application service composition, local authorization, capability brokers | Accept model-authored authorization; expose generic privileged APIs |
| Local renderer | Render project UI, context previews, approvals and sanitized results; request user-visible operations | Access Node, arbitrary filesystem, provider cookies, or MCP servers directly |
| Provider web contents | Display provider pages for user-operated reasoning sessions | Receive UAW preload, Node integration, privileged Electron access, or local tool authority |
| Project/data services | Enforce ownership and project scope; persist data through repositories | Treat UI or model-supplied project identifiers as authorization |
| MCP host/runtime | Connect to configured servers, discover protocol features, validate calls, consult policy, audit and sanitize results | Let a server/model grant itself permissions or silently return results to a provider |
| Local authorization service | Evaluate principal, project, operation, scope, and policy; enforce deny-by-default | Infer consent from provider capability or model content |
| Optional future extensions | Declare requested capabilities through a manifest | Gain executable privileges merely by being installed or selected |

The main process and local services form the privileged local trust zone. Remote provider pages, MCP servers, imported files, model output, and skill/plugin content are untrusted inputs. The proposed structure is a modular monolith; splitting into packages or processes is an implementation decision subject to evidence.

## Trust boundaries and data flow

```mermaid
flowchart TB
  subgraph UserZone["User decision boundary"]
    User[User reviews content and initiates transfer]
  end
  subgraph UAW["UAW local trust zone"]
    Renderer[Local renderer]
    Main[Main process]
    Policy[Local policy and approval]
    ProjectSvc[Project/context/memory services]
    MCPHost[MCP host and tool broker]
    DB[(Proposed local metadata store)]
    Renderer -->|validated narrow request| Main
    Main --> Policy
    Main --> ProjectSvc
    ProjectSvc --> DB
    Main --> MCPHost
    MCPHost --> Policy
    MCPHost --> DB
  end
  subgraph Untrusted["Untrusted external inputs"]
    Site[Provider website]
    MCPServer[Configured MCP server]
    Imports[Imported files and model text]
  end
  User --> Renderer
  User -->|manual prompt/context copy| Site
  Site -->|user-selected content only| User
  MCPHost <-->|MCP transport; validated and untrusted| MCPServer
  Imports --> ProjectSvc
```

Provider transfer is distinct from MCP execution:

```mermaid
sequenceDiagram
  actor U as User
  participant C as UAW context service
  participant R as Local renderer
  participant P as Provider website
  U->>C: Select project sources and skills
  C->>R: Draft versioned capsule with provenance
  R->>U: Show complete content, sources, scope and warnings
  U->>R: Edit and explicitly copy/export
  U->>P: Paste and operate website manually
  P->>U: Render provider response
  U->>R: Explicitly import selected response if desired
  R->>C: Store user-provided material with provenance
```

No automatic page parsing, prompt submission, response extraction, or tool-result insertion is implied. Those behaviors remain disabled until both provider-specific permission evidence and a matching demonstrated technical capability pass the gate in [PROVIDER_ADAPTERS.md](PROVIDER_ADAPTERS.md).

## Failure handling and isolation

| Failure | Safe behavior |
|---|---|
| Permission record absent, stale, ambiguous, conflicting, or out of scope | Deny affected automation; keep manual website use and transfer available |
| Provider page navigation/authentication failure | Keep project data intact; report provider-view error; do not retry an automated action |
| Provider UI drift or adapter failure | Mark technical capability unavailable/needs review; do not infer permission or claim success |
| MCP server unavailable or protocol-invalid | Do not invoke; preserve server identity and failure event; allow explicit reconnect |
| Tool call timeout/disconnect with unknown completion | Mark outcome indeterminate; do not automatically replay; require user review before any retry |
| Invalid schema or oversized/hostile result | Reject or truncate under a documented result policy; retain safe metadata for audit; never render as trusted instructions |
| Database/migration failure | Stop writes that could corrupt data, surface recovery guidance, preserve recoverable state and migration evidence |
| Renderer/IPC failure | Deny the request; main process validates sender and payload independently |
| App/window closure | Explicitly dispose owned provider webContents and cancel or mark active MCP work according to its state |

Exact retry, timeout, size, retention, and recovery values remain implementation decisions and must be tested before release. See `REQ-REL-001`, `REQ-REL-002`, and `REQ-SEC-004`.

## Extensibility and trade-offs

A modular monolith keeps the trust and authorization path inspectable while early boundaries evolve. Interfaces should be explicit enough to test, but do not require one package per concept. MCP tools and provider-specific adapters remain separately governed: a provider adapter cannot invoke tools, and an MCP server cannot authorize provider automation. Data-only skills are not plugins. Executable plugins remain blocked pending an OS-enforced isolation design and hostile-plugin evidence.

The design favors a useful manual baseline over brittle convenience automation. It adds user steps and limits early tool scope, but preserves utility when a provider UI or permission changes. Exact package boundaries, plugin sandboxing, SQLite driver, and runtime/API versions are not selected by this conceptual design.

## Traceability

See the authoritative definitions in `REQUIREMENTS.md`: `REQ-PROV-001`–`REQ-PROV-005`, `REQ-CTX-001`–`REQ-CTX-003`, `REQ-MCP-001`–`REQ-MCP-004`, `REQ-SEC-001`–`REQ-SEC-004`, `REQ-WORK-001`–`REQ-WORK-003`, and `REQ-REL-002`–`REQ-REL-003`.
