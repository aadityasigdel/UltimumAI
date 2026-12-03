# UAW Architecture

**Status:** Proposed architecture direction; conceptual only
**Scope:** Phase 0 foundation. No application source-code types or runtime behavior are claimed to exist.

UAW is a local-first Electron desktop workspace around the user's existing AI-provider websites. Provider websites remain the reasoning interfaces; provider APIs are not the core integration. UAW adds project-scoped context, memory, skills, local MCP hosting, and controlled local tools. User-mediated transfer is the default.

## Authority and decisions

- [Product requirements](REQUIREMENTS.md) is the authoritative catalog of the 39 existing `REQ-*` identifiers. This document references them; it does not redefine them.
- [Approved foundation design](docs/superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md) and [technical research](docs/architecture/TECHNICAL_RESEARCH.md) are the binding direction and evidence.
- [System design](docs/architecture/SYSTEM_DESIGN.md) summarizes boundaries; [process architecture](docs/architecture/PROCESS_ARCHITECTURE.md), [data model](docs/architecture/DATA_MODEL.md), and the topic documents linked below give the detail.
- Contracts under [docs/contracts](docs/contracts/PROVIDER_CONTRACT.md) are versioned conceptual agreements, not implemented TypeScript or runtime schemas.

## Core architecture

Use a modular monolith initially. The Electron main process owns privileged application services and narrow IPC; the local renderer presents the workspace; provider web contents are isolated, untrusted remote pages. Constrained local services provide data, context, memory, MCP connections, and project-scoped read-only tools. Exact package boundaries remain proposals, not a requirement to create packages now.

```mermaid
flowchart LR
  User[User]
  subgraph LocalApp["UAW local application trust zone"]
    UI[Local renderer]
    IPC[Narrow validated IPC]
    Main[Electron main process and authorization]
    Services[Project, context, memory, provider-session services]
    MCP[MCP host and tool broker]
    Store[(Local data store)]
    UI --> IPC --> Main
    Main --> Services
    Main --> MCP
    Services --> Store
    MCP --> Store
  end
  subgraph Remote["Untrusted remote provider origins"]
    Provider[Provider websites]
  end
  UI -. "user-reviewed copy / paste only by default" .-> User
  User -. "manual operation and transfer" .-> Provider
  Provider -. "user-mediated import only" .-> User
  MCP -->|validated, locally authorized calls| Server[Configured MCP servers]
```

Provider session partitions, credential handling, and remote-content isolation are specified in [Provider adapters](docs/architecture/PROVIDER_ADAPTERS.md). Tool authorization and result flow are specified in [Tool bridge](docs/architecture/TOOL_BRIDGE.md) and [MCP runtime](docs/architecture/MCP_RUNTIME.md).

## Non-negotiable boundaries

1. **Provider interaction:** Actual websites are the reasoning interfaces. Context preparation, prompt transfer, response import, and returning tool output are user-mediated by default. Automatic parse, submit, extraction, and result insertion are disabled by default.
2. **Permission versus capability:** Technical capability and provider permission are separate records. Only a human maintainer may record permission evidence. Unknown, stale, ambiguous, conflicting, or out-of-scope evidence disables the affected automation. A model or the app cannot self-certify it.
3. **Remote content:** Provider pages receive no Node integration, privileged preload bridge, or privileged Electron capabilities. They cannot call local tools or IPC directly.
4. **Local authorization:** Models, remote pages, MCP servers, skills, and plugins can request or influence work but cannot authorize it. Local policy decides; required user approval is a separate step.
5. **Initial tool scope:** UAW is the MCP host. Initial tools are read-only and project-scoped. File writes, terminal commands, and external side effects are not part of this first slice.
6. **Skills and plugins:** Skills are reviewed data/instruction packages, never executable code. Executable-plugin isolation and exact package boundaries are unresolved proposals.
7. **Persistence:** SQLite is a proposed metadata store. The SQLite driver and exact storage/package implementation remain pending compatibility evidence.

## Architecture document map

| Document | Responsibility |
|---|---|
| [SYSTEM_DESIGN](docs/architecture/SYSTEM_DESIGN.md) | Context, component map, major data flows, failure policy, trade-offs |
| [PROCESS_ARCHITECTURE](docs/architecture/PROCESS_ARCHITECTURE.md) | Processes, trust zones, lifecycle, IPC boundary |
| [DATA_MODEL](docs/architecture/DATA_MODEL.md) | Logical entities, ownership, project boundaries, provenance, retention |
| [PROVIDER_ADAPTERS](docs/architecture/PROVIDER_ADAPTERS.md) | Separate technical capability and permission evidence; isolated sessions |
| [TOOL_BRIDGE](docs/architecture/TOOL_BRIDGE.md) | Local authorization, MCP tool flow, validation, audit, user handoff |
| [MCP_RUNTIME](docs/architecture/MCP_RUNTIME.md) | Host/client responsibilities, transports, discovery and lifecycle |
| [DATABASE_DESIGN](docs/architecture/DATABASE_DESIGN.md) | Persistence proposal, records, migrations, driver decision gate |
| [MEMORY_SYSTEM](docs/architecture/MEMORY_SYSTEM.md) | Project memory, versioning, provenance, deletion |
| [CONTEXT_ENGINE](docs/architecture/CONTEXT_ENGINE.md) | Versioned context capsules and explicit handoff |
| [SKILLS_SYSTEM](docs/architecture/SKILLS_SYSTEM.md) | Data-only instruction package lifecycle |
| [PLUGIN_SYSTEM](docs/architecture/PLUGIN_SYSTEM.md) | Manifest/capability concept and blocked executable runtime |
| [IPC_CONTRACTS](docs/architecture/IPC_CONTRACTS.md) | Narrow local-renderer/main-process conceptual interface |

## Requirement trace

- Provider boundaries: `REQ-PROV-001`, `REQ-PROV-002`, `REQ-PROV-003`, `REQ-PROV-004`, `REQ-PROV-005`, `REQ-REL-003`.
- Memory/context/skills: `REQ-MEM-001`, `REQ-MEM-002`, `REQ-MEM-003`, `REQ-CTX-001`, `REQ-CTX-002`, `REQ-CTX-003`, `REQ-SKL-001`, `REQ-SKL-002`, `REQ-SKL-003`.
- MCP/plugins/projects: `REQ-MCP-001`, `REQ-MCP-002`, `REQ-MCP-003`, `REQ-MCP-004`, `REQ-PLUG-001`, `REQ-PLUG-002`, `REQ-PLUG-003`, `REQ-WORK-001`, `REQ-WORK-002`, `REQ-WORK-003`.
- Trust and reliability: `REQ-SEC-001`, `REQ-SEC-002`, `REQ-SEC-003`, `REQ-SEC-004`, `REQ-REL-001`, `REQ-REL-002`.
- Cross-cutting UI and compatibility constraints remain defined in `REQUIREMENTS.md`: `REQ-PERF-001`, `REQ-PERF-002`, `REQ-ACCESS-001`, `REQ-ACCESS-002`, `REQ-ACCESS-003`, `REQ-COMPAT-001`, `REQ-COMPAT-002`, `REQ-COMPAT-003`.

These are references to the authoritative definitions, not new requirements or dependency changes. The previously noted dependency cycle between `REQ-PROV-004` and `REQ-REL-003` remains deferred for Task 5/6 triage; no roadmap dependency is finalized here.

## Decision status

**Direction:** modular local desktop application, provider websites as reasoning interfaces, user-mediated transfer, local MCP host and authorization.
**Proposals:** Electron view composition, SQLite metadata persistence, conceptual contract versions, project-scoped service boundaries.
**Pending evidence:** exact Electron/runtime/library versions, SQLite driver and Windows packaging, executable-plugin sandbox, and exact package boundaries. Nothing in this documentation asserts implementation, test, or legal approval.
