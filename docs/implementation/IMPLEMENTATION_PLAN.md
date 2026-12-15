# UAW Implementation Plan

**Status:** P0 approved/complete; P1 implemented; P2 partial with MCP blocked; P3-001 implemented; P3-002 deferred; P4 in progress for this implementation slice. P5-P10 are roadmap-level work only.

## Execution order

1. P0 — complete and approved foundation documentation.
2. P1 — implemented Electron shell, provider isolation, project/database, narrow IPC, and Windows baseline.
3. P2 — partial local context, memory, skills, and imports; MCP remains blocked.
4. P3 — P3-001 implemented; P3-002 deferred.
5. P4 — packaging, backup/recovery, migration, and accessibility; in progress, baseline reconciled, implementation evidence pending.
6. P5-P10 — retrieval, developer integrations, plugin isolation, side-effect MCP, hardening, and release readiness.

## TASK-P0-001 — Foundation package

- Status: Approved/complete.
- Scope: all Phase 0 documents and review.
- Requirement links: P0 acceptance and `REQ-SEC-004`.
- Dependencies: none.
- Test/evidence: link, ID, empty-file, status, and cross-document consistency checks.
- Exit: user approval.

## TASK-P1-001 — Electron and provider isolation

- Status: Implemented.
- Dependencies: P0.
- Requirement links: `REQ-PROV-001`, `REQ-PROV-003`, `REQ-SEC-001`, `REQ-COMPAT-001`.
- Exit: isolated sessions, narrow IPC, navigation and teardown tests pass.

## TASK-P1-002 — Projects, database, and local policy

- Status: Implemented.
- Dependencies: P0.
- Requirement links: `REQ-WORK-001`, `REQ-SEC-002`, `REQ-SEC-003`, `REQ-COMPAT-003`.
- Exit: project and migration tests pass.

## TASK-P2-001 — Context capsules

- Status: Partial; local workflows implemented.
- Dependencies: P1.
- Requirement links: `REQ-CTX-001`–`REQ-CTX-003`, `REQ-PROV-002`.
- Exit: explicit, reviewable, attributed handoff/import tests pass.

## TASK-P2-002 — Memory and skills

- Status: Partial; local workflows implemented.
- Dependencies: P1.
- Requirement links: `REQ-MEM-001`–`REQ-MEM-003`, `REQ-SKL-001`–`REQ-SKL-003`.
- Exit: project isolation, provenance, retention, and non-execution tests pass.

## TASK-P2-003 — Read-only MCP test slice

- Status: Blocked.
- Dependencies: P1 and demonstrated OS isolation.
- Requirement links: `REQ-MCP-001`–`REQ-MCP-004`, `REQ-SEC-002`.
- Exit: OS sandbox and MCP security tests pass or server launch remains disabled.

## TASK-P3-001 — Permission evidence and capability state

- Status: Implemented; no provider has verified capability evidence.
- Dependencies: P1.
- Requirement links: `REQ-PROV-004`, `REQ-PROV-005`, `REQ-REL-003`.
- Exit: local evidence repository, fail-closed policy/IPC, and maintainer UI tests pass.

## TASK-P3-002 — Assisted/manual return and sensitive local approvals

- Status: Deferred.
- Dependencies: P2 and P3-001.
- Requirement links: `REQ-CTX-003`, `REQ-MCP-003`.
- Exit: not established; MCP and concrete eligible-action boundaries remain blockers.

## TASK-P4-001 — Windows packaging, migration, backup, and accessibility

- Status: In progress; Task 1 baseline reconciled and P4 design/plan approved.
- Dependencies: P1-P3.
- Requirement links: `REQ-COMPAT-001`, `REQ-COMPAT-002`, `REQ-COMPAT-003`, `REQ-ACCESS-001`–`REQ-ACCESS-003`, `REQ-REL-002`.
- Exit: actual Windows 11 x64 package, migration/backup recovery, accessibility, and compatibility evidence; signing and publishing remain deferred.

Later phase tasks are registered in [ROADMAP.md](../../ROADMAP.md). Revalidation `REQ-REL-003` depends on evidence `REQ-PROV-005`, not on the provider capability gate `REQ-PROV-004`, so the roadmap has no circular provider-revalidation edge.
