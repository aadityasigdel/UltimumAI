# UAW Implementation Plan

**Status:** Phase 0; no application implementation is active.

## Execution order

1. P0 — complete and obtain user approval for foundation documentation.
2. P1 — Electron shell, provider isolation, project/database, narrow IPC, and Windows baseline.
3. P2 — context, memory, skills, imports, and gated read-only MCP test slice.
4. P3 — permission evidence workflow and permission-gated assisted actions.
5. P4 — packaging, backup/recovery, migration, and accessibility.
6. P5-P10 — retrieval, developer integrations, plugin isolation, side-effect MCP, hardening, and release readiness.

## TASK-P0-001 — Foundation package

- Status: In progress.
- Scope: all Phase 0 documents and review.
- Requirement links: P0 acceptance and `REQ-SEC-004`.
- Dependencies: none.
- Test/evidence: link, ID, empty-file, status, and cross-document consistency checks.
- Exit: user approval.

## TASK-P1-001 — Electron and provider isolation

- Status: Not started.
- Dependencies: P0.
- Requirement links: `REQ-PROV-001`, `REQ-PROV-003`, `REQ-SEC-001`, `REQ-COMPAT-001`.
- Exit: isolated sessions, narrow IPC, navigation and teardown tests pass.

## TASK-P1-002 — Projects, database, and local policy

- Status: Not started.
- Dependencies: P0.
- Requirement links: `REQ-WORK-001`, `REQ-SEC-002`, `REQ-SEC-003`, `REQ-COMPAT-003`.
- Exit: project and migration tests pass.

## TASK-P2-001 — Context capsules

- Status: Not started.
- Dependencies: P1.
- Requirement links: `REQ-CTX-001`–`REQ-CTX-003`, `REQ-PROV-002`.
- Exit: explicit, reviewable, attributed handoff/import tests pass.

## TASK-P2-002 — Memory and skills

- Status: Not started.
- Dependencies: P1.
- Requirement links: `REQ-MEM-001`–`REQ-MEM-003`, `REQ-SKL-001`–`REQ-SKL-003`.
- Exit: project isolation, provenance, retention, and non-execution tests pass.

## TASK-P2-003 — Read-only MCP test slice

- Status: Not started.
- Dependencies: P1 and demonstrated OS isolation.
- Requirement links: `REQ-MCP-001`–`REQ-MCP-004`, `REQ-SEC-002`.
- Exit: OS sandbox and MCP security tests pass or server launch remains disabled.

Later phase tasks are registered in [ROADMAP.md](../../ROADMAP.md). Revalidation `REQ-REL-003` depends on evidence `REQ-PROV-005`, not on the provider capability gate `REQ-PROV-004`, so the roadmap has no circular provider-revalidation edge.
