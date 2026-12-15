# UAW Roadmap

**Status:** P0 approved/complete; P1 implemented; P2 partial with MCP blocked; P3-001 implemented; P3-002 deferred; P4 in progress for this implementation slice. P5-P10 are roadmap-level work only.

UAW is built in dependency-ordered phases. Provider websites remain the reasoning interfaces; provider APIs are not the core integration. Any automated provider behavior stays disabled until human-reviewed, provider-specific permission evidence and demonstrated technical feasibility cover the exact capability.

## Delivery sequence

| Phase | Objective | Status | Exit evidence |
|---|---|---|---|
| P0 | Repository and foundation documentation | Approved/complete | Task 6 consistency review and user approval |
| P1 | Electron shell, projects, isolated provider surfaces, local security baseline | Implemented | Windows 11 prototype, IPC/provider isolation tests |
| P2 | Context, memory, skills, imports, and first read-only MCP slice | Partial; MCP blocked | Project isolation and local workflow evidence |
| P3 | Permission-gated assisted provider workflows and sensitive local actions | P3-001 implemented; P3-002 deferred | P3 unit/IPC/E2E evidence-gate tests and local maintainer evidence UI |
| P4 | Windows packaging, updates, accessibility, backup, and portability | In progress; partial evidence | Unsigned package prototype, migration/backup recovery, focused accessibility checks, and recorded Windows 11 x64 matrix evidence exist. ADR-014 remains unresolved: 12 development-tree audit findings, update/rollback, signing/release, clean-install, macOS/Linux/ARM64, and other Windows evidence remain unresolved |
| P5 | Advanced memory retrieval and context ranking | Roadmap-level work only | Provenance, retention, and retrieval-quality benchmarks |
| P6 | Developer workspace integrations | Roadmap-level work only | Project-scoped Git/filesystem evidence and authorization tests |
| P7 | Plugin system | Roadmap-level work only | OS-enforced isolation and hostile-plugin test evidence |
| P8 | Expanded MCP transports and governed side-effect tools | Roadmap-level work only | Duplicate/cancel/retry and approval test evidence |
| P9 | Reliability, observability, performance, and compatibility hardening | Roadmap-level work only | Recorded benchmark and recovery results |
| P10 | Release readiness | Roadmap-level work only | Security, legal/release checklist, signing, and rollback evidence |

## Registry and dependencies

- `TASK-P0-001` — Foundation documentation package. Dependencies: none. Links: `REQ-PROV-001`, `REQ-SEC-004`. Status: Approved/complete.
- `TASK-P1-001` — Electron shell and provider sessions. Dependencies: P0. Links: `REQ-PROV-001`, `REQ-PROV-003`, `REQ-SEC-001`. Status: Implemented.
- `TASK-P1-002` — Project, IPC, database, and renderer trust baseline. Dependencies: P0. Links: `REQ-WORK-001`, `REQ-SEC-002`, `REQ-COMPAT-001`. Status: Implemented.
- `TASK-P2-001` — Context capsules and manual provider handoff. Dependencies: P1. Links: `REQ-CTX-001`–`REQ-CTX-003`, `REQ-PROV-002`. Status: Partial; local workflows implemented.
- `TASK-P2-002` — Memory and data-only skills. Dependencies: P1. Links: `REQ-MEM-001`–`REQ-MEM-003`, `REQ-SKL-001`–`REQ-SKL-003`. Status: Partial; local workflows implemented.
- `TASK-P2-003` — Read-only project-scoped MCP test server. Dependencies: P1; OS sandbox gate. Links: `REQ-MCP-001`–`REQ-MCP-004`. Status: Blocked.
- `TASK-P3-001` — Permission evidence and capability-state workflow. Dependencies: P1. Links: `REQ-PROV-004`, `REQ-PROV-005`, `REQ-REL-003`. Status: Implemented; no provider has verified capability evidence.
- `TASK-P3-002` — Assisted/manual return and sensitive local approvals. Dependencies: P2 and P3-001. Links: `REQ-CTX-003`, `REQ-MCP-003`. Status: Deferred.
- `TASK-P4-001` — Windows packaging, migration, backup, and accessibility. Dependencies: P1-P3. Links: `REQ-COMPAT-001`, `REQ-COMPAT-002`, `REQ-COMPAT-003`, `REQ-ACCESS-001`–`REQ-ACCESS-003`, `REQ-REL-002`. Status: In progress; Task 1 baseline complete.
- `TASK-P5-001` — Retrieval, ranking, retention, and provenance. Dependencies: P2. Links: `REQ-MEM-001`, `REQ-MEM-002`, `REQ-PERF-002`.
- `TASK-P6-001` — Project-scoped developer integrations. Dependencies: P2/P4. Links: `REQ-WORK-002`, `REQ-SEC-002`, `REQ-MCP-003`.
- `TASK-P7-001` — Executable plugin isolation. Dependencies: P4/P6; blocked. Links: `REQ-PLUG-001`–`REQ-PLUG-003`, `REQ-SEC-004`.
- `TASK-P8-001` — HTTP MCP, side-effect tools, and reconciliation. Dependencies: P2/P4/P7 policy review. Links: `REQ-MCP-003`, `REQ-MCP-004`, `REQ-WORK-002`.
- `TASK-P9-001` — Reliability, performance, observability, and compatibility hardening. Dependencies: P4-P8. Links: `REQ-PERF-001`, `REQ-PERF-002`, `REQ-REL-001`–`REQ-REL-003`, `REQ-COMPAT-002`, `REQ-COMPAT-003`.
- `TASK-P10-001` — Release readiness and rollback. Dependencies: P9. Links: all applicable exit requirements.

The revalidation requirement `REQ-REL-003` depends on permission evidence `REQ-PROV-005`, not on the capability gate `REQ-PROV-004`; this keeps provider revalidation from creating a circular requirement dependency.

## Detailed task headings

### TASK-P0-001 — Complete and approve Phase 0 foundation

- Objective: complete the traceable, consistent documentation package.
- Scope: audit, requirements, architecture, contracts, security, ADRs, testing, roadmap, and status.
- Dependencies: none.
- Requirement links: P0 acceptance and `REQ-SEC-004`.
- Priority/status: Must have / In progress.
- Deliverables: completed documentation set.
- Test/evidence: ID/link/empty-file/whitespace checks and principal consistency review.
- Acceptance/exit: Task 6 checks pass and the user approves the foundation.
- Risk/deferred work: provider permission, SQLite, plugin, packaging, and OS sandbox evidence remain open.

### TASK-P1-001 — Build Electron shell and provider sessions

- Objective: establish the desktop shell and isolated provider surfaces.
- Scope: `BaseWindow`/`WebContentsView` prototype, partitions, navigation restrictions, preload and IPC boundaries.
- Dependencies: P0.
- Requirement links: `REQ-PROV-001`, `REQ-PROV-003`, `REQ-SEC-001`, `REQ-COMPAT-001`.
- Priority/status: Must have / Not started.
- Deliverables: measured Windows prototype and isolation tests.
- Test/evidence: Electron lifecycle, session separation, navigation, and IPC sender tests.
- Acceptance/exit: no cross-provider session, privileged bridge, or unvalidated IPC defect.
- Risk/deferred work: exact Electron/runtime versions and automation remain unverified.

### TASK-P1-002 — Establish projects database and authorization

- Objective: create project-scoped application boundaries.
- Scope: project model, SQLite compatibility spike, narrow IPC, migration, and local authorization.
- Dependencies: P0.
- Requirement links: `REQ-WORK-001`, `REQ-SEC-002`, `REQ-SEC-003`, `REQ-COMPAT-003`.
- Priority/status: Must have / Not started.
- Deliverables: migration and permission prototypes.
- Test/evidence: project isolation, transaction, migration, backup, and denied-by-default tests.
- Acceptance/exit: project switching cannot expose another project's data.
- Risk/deferred work: SQLite driver and backup format.

### TASK-P2-001 — Implement context capsules and manual handoff

- Objective: prepare reviewable provider context.
- Scope: context selection, provenance, preview, explicit copy/import, and manual tool-result transfer.
- Dependencies: P1.
- Requirement links: `REQ-CTX-001`–`REQ-CTX-003`, `REQ-PROV-002`.
- Priority/status: Must have / Not started.
- Test/evidence: context isolation and reviewed-handoff tests.
- Acceptance/exit: context sharing is explicit and provider handoff is useful without automation.
- Risk/deferred work: assisted automation stays P3/gated.

### TASK-P2-002 — Implement memory and data-only skills

- Objective: preserve project memory and reusable instructions.
- Scope: provenance, edits, skill rendering, source tracking, and explicit retention.
- Dependencies: P1.
- Requirement links: `REQ-MEM-001`–`REQ-MEM-003`, `REQ-SKL-001`–`REQ-SKL-003`.
- Priority/status: Should have / Not started.
- Test/evidence: memory project isolation, skill non-execution, and provenance tests.
- Acceptance/exit: provider and skill content cannot execute as code or escape project scope.

### TASK-P2-003 — Implement gated read-only MCP test slice

- Objective: prove the local MCP host and read-only tool boundary.
- Scope: local test server, STDIO or Streamable HTTP prototype, descriptor validation, approval, audit, cancel, and result sanitation.
- Dependencies: P1 and demonstrated OS isolation.
- Requirement links: `REQ-MCP-001`–`REQ-MCP-004`, `REQ-SEC-002`.
- Priority/status: Should have / Not started.
- Test/evidence: sandbox, schema, malicious server, timeout, duplicate, cancellation, and project escape tests.
- Acceptance/exit: OS isolation proves read-only project scope or the server remains disabled.
- Risk/deferred work: modifications, terminal execution, external side effects, HTTP server exposure.

Each P3-P10 phase task follows the same requirement/exit evidence pattern in [the implementation plan](docs/implementation/IMPLEMENTATION_PLAN.md).
