# UAW P2 Local Workflows Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build P2 project context, memory, data-only skills, manual handoff, and a read-only MCP host with no provider automation.

**Architecture:** P2 extends P1's project database worker, narrow IPC, and sandboxed renderer. SQLite migrations add conversations, memory, skills, capsules, MCP metadata, and audit records. A main-process service owns validation and authorization; provider pages and MCP servers remain untrusted.

**Tech Stack:** Existing P1 Electron/React/TypeScript stack, better-sqlite3 13.2.0, Vitest, Playwright, and `@modelcontextprotocol/sdk` 1.32.2 pending compatibility validation.

**Spec:** [P2 local workflows design](../specs/2026-12-04-uaw-p2-local-workflows-design.md)

## Global Constraints

- Actual provider websites remain reasoning interfaces; P2 has no provider submission, scraping, extraction, or result insertion.
- Context is assembled only from explicitly selected project sources and reviewed by the user before copy/export.
- Memory and project skills are project-scoped by default; global skills are deferred.
- Memory deletion redacts deleted source content from existing capsule snapshots while preserving capsule provenance.
- Skill and imported text content is inert display data; never HTML, code, instructions to the host, or executable content.
- MCP servers are untrusted. The initial tools are read-only and project-scoped.
- STDIO launch requires demonstrated Windows OS isolation; otherwise remains disabled.
- Streamable HTTP and remote MCP are disabled; outbound project data requires a separate disclosure approval later.
- MCP, skills, model output, and imported content cannot authorize local actions.
- Database operations stay off the renderer and Electron main event loop through the P1 worker boundary.

## Review Focus

1. Memory or skill from Project A must not appear in Project B. Add the test to Task 1 and Task 2.
2. Deleting memory/source content must redact existing capsule copies and exclude future retrieval. Add the test to Tasks 1 and 3.
3. Markdown/imported text must render inert and not execute or alter policy. Add the test to Tasks 2 and 3.
4. Capsule copy/export must use the exact reviewed snapshot and exclude provider secrets. Add the test to Task 3.
5. MCP/skill/server/model text must never authorize itself or launch an unverified server. Add the test to Task 4.

---

### Task 1: P2 persistence, imports, and memory

**Files:**
- Create: `src/main/database/migrations/002_p2_workflows.sql`
- Create: `src/main/workflows/ConversationRepository.ts`
- Create: `src/main/workflows/MemoryRepository.ts`
- Create: `src/main/workflows/ImportService.ts`
- Create: `src/main/workflows/MemoryService.ts`
- Create: `tests/p2Imports.test.ts`
- Create: `tests/p2Memory.test.ts`
- Modify: `src/main/database/DatabaseEngine.mjs`
- Modify: `src/main/database/DatabaseWorker.mjs`

**Interfaces:**
- Consumes: P1 project IDs, worker database, migration engine.
- Produces: conversation/message records, memory item/version records, import metadata, project-scoped memory search/create/edit/delete.

- [ ] **Step 1: Write failing P2 import and memory tests**

Create tests for:

- importing text with complete, partial, and absent metadata;
- project ownership and cross-project denial;
- memory create/edit/delete and immutable revisions;
- memory search and post-deletion exclusion;
- provider/cookie/token fields being absent from persisted import/export records.

Run: `npm test -- --run tests/p2Imports.test.ts tests/p2Memory.test.ts`
Expected: FAIL because P2 repositories and migration do not exist.

- [ ] **Step 2: Add P2 migration**

Create `002_p2_workflows.sql` with project-owned conversations, messages, memory items/versions, context capsules/source references, skills/versions, MCP configuration/executions/audit tables, and FTS entries. Add migration and foreign-key checks.

- [ ] **Step 3: Implement repositories and services**

Implement `ConversationRepository`, `MemoryRepository`, `ImportService`, and `MemoryService`. Enforce project ownership at the worker boundary. A delete creates an excluded/deleted lifecycle state and removes future FTS/retrieval entries.

- [ ] **Step 4: Run focused and worker tests**

Run: `npm test -- --run tests/p2Imports.test.ts tests/p2Memory.test.ts tests/databaseWorker.test.ts`
Expected: PASS with project isolation and deletion behavior.

- [ ] **Step 5: Commit**

Commit: `feat(p2): add imports memory and migrations`

### Task 2: Data-only skills and inert rendering

**Files:**
- Create: `src/main/workflows/SkillRepository.ts`
- Create: `src/main/workflows/SkillService.ts`
- Create: `src/main/workflows/SafeText.ts`
- Create: `src/renderer/src/features/p2/SkillPanel.tsx`
- Create: `tests/p2Skills.test.ts`
- Create: `tests/p2SafeText.test.ts`
- Modify: `src/main/database/DatabaseWorker.mjs`

**Interfaces:**
- Consumes: P1 project identity, P2 migration, worker boundary.
- Produces: project-scoped skill CRUD/version records, sanitized text rendering, skill selection APIs.

- [ ] **Step 1: Write failing skill and inert-render tests**

Assert project skill isolation, immutable versions, source/scope metadata, deselection, HTML/script rejection, bounded text, and no skill API/policy bridge.

Run: `npm test -- --run tests/p2Skills.test.ts tests/p2SafeText.test.ts`
Expected: FAIL because skill/render modules do not exist.

- [ ] **Step 2: Implement skill repository and service**

Store Markdown as text only. Creating/updating a skill creates a new immutable revision. Project skills are not visible in another project.

- [ ] **Step 3: Implement safe text and skill UI**

Implement plain-text/sanitized rendering with input and rendered-size bounds. No HTML, script, link, or host instruction is executable.

- [ ] **Step 4: Run tests**

Run: `npm test -- --run tests/p2Skills.test.ts tests/p2SafeText.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

Commit: `feat(p2): add data-only project skills`

### Task 3: Context capsules and manual handoff

**Files:**
- Create: `src/main/database/migrations/003_p2_capsule_handoff.sql`
- Modify: `src/main/database/DatabaseEngine.mjs`
- Modify: `src/main/database/DatabaseEngine.d.mts`
- Modify: `src/main/database/DatabaseClient.ts`
- Modify: `src/main/database/DatabaseWorkerClient.ts`
- Modify: `tests/databaseWorker.test.ts`
- Modify: `tests/sqliteCompatibility.test.ts`
- Create: `src/main/workflows/CapsuleRepository.ts`
- Create: `src/main/workflows/CapsuleService.ts`
- Create: `src/renderer/src/features/p2/CapsulePanel.tsx`
- Create: `tests/p2Capsules.test.ts`
- Create: `tests/p2Export.test.ts`
- Modify: `src/main/database/DatabaseWorker.mjs`

**Interfaces:**
- Consumes: P2 memory, skills, imports, project identity.
- Produces: capsule revisions, source snapshots, exact review/copy/export records, redacted source deletion behavior.

- [ ] **Step 1: Write failing capsule/export tests**

Assert capsule source provenance, exact snapshot review, new revision on edit, project isolation, deleted-source redaction, secret exclusion, and explicit copy/export only.

Run: `npm test -- --run tests/p2Capsules.test.ts tests/p2Export.test.ts`
Expected: FAIL because capsule modules do not exist.

- [ ] **Step 2: Add the capsule migration and implement repository/service**

Add the capsule handoff schema as migration 003. Create immutable capsule revisions with source references and exact text snapshots. On source deletion, redact deleted source content while retaining capsule/deletion provenance. Keep all reads/writes behind the database worker.

- [ ] **Step 3: Implement review and handoff UI**

Show sources, skill versions, complete text, omissions/truncations, and sensitive-content warning. Copy/export requires an explicit action and exports no provider credentials/cookies.

- [ ] **Step 4: Run tests**

Run: `npm test -- --run tests/p2Capsules.test.ts tests/p2Export.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

Commit: `feat(p2): add context capsules and handoff`

### Task 4: Gated MCP host and local test protocol

**Files:**
- Create: `src/main/mcp/McpConfiguration.ts`
- Create: `src/main/mcp/McpHost.ts`
- Create: `src/main/mcp/McpPolicy.ts`
- Create: `src/main/mcp/McpOutputSanitizer.ts`
- Create: `src/main/mcp/McpLocalTestServer.mjs`
- Create: `tests/mcpHost.test.ts`
- Create: `tests/mcpSecurity.test.ts`
- Modify: `package.json`
- Modify: `electron.vite.config.ts`

**Interfaces:**
- Consumes: P1 local authorization, P2 project services, MCP SDK.
- Produces: local host lifecycle, descriptor validation, default-deny policy, sanitized execution results, audit metadata.

- [ ] **Step 1: Write failing MCP security tests**

Assert read-only descriptor allowlist, project scope, duplicate/cancel/indeterminate handling, malicious/oversized output denial, and no server/model/skill authorization.

Run: `npm test -- --run tests/mcpHost.test.ts tests/mcpSecurity.test.ts`
Expected: FAIL because MCP host modules do not exist.

- [ ] **Step 2: Run MCP/transport compatibility spike**

Add `@modelcontextprotocol/sdk` 1.32.2 only after manifest change. Verify SDK/Windows runtime compatibility and the 2026-07-28 transport model. If incompatible, rule in the ledger and defer P2 MCP rather than weakening gates.

- [ ] **Step 3: Implement MCP host and local test server**

Implement discovery, descriptor validation, exact invocation approval, timeout/cancel/duplicate state, result bounds/redaction/provenance/audit. Implement only read-only local test tools. STDIO launch stays disabled until OS isolation is demonstrated.

- [ ] **Step 4: Run MCP tests**

Run: `npm test -- --run tests/mcpHost.test.ts tests/mcpSecurity.test.ts`
Expected: PASS. Streamable HTTP and remote servers remain disabled.

- [ ] **Step 5: Commit**

Commit: `feat(p2): add gated read-only MCP host`

### Task 5: P2 IPC, UI integration, E2E, and status

**Files:**
- Create: `src/main/ipc/P2Ipc.ts`
- Create: `src/renderer/src/features/p2/P2Workspace.tsx`
- Create: `tests/p2Ipc.test.ts`
- Create: `tests/e2e/p2-local-workflows.spec.ts`
- Modify: `src/main/index.ts`
- Modify: `src/preload/contracts.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/renderer/src/App.tsx`
- Modify: `package.json`
- Modify: `README.md`
- Modify: `docs/implementation/PHASE_TRACKER.md`

**Interfaces:**
- Consumes: P2 repositories/services, MCP host, P1 IPC authorization.
- Produces: typed P2 IPC, project tabs/panels, P2 E2E smoke, truthful P2 status.

- [ ] **Step 1: Write failing P2 IPC/E2E tests**

Assert exact payload/sender validation, project isolation, P2 UI states, capsule review/copy/export, skill selection, MCP denied-by-default, and no provider submission.

Run: `npm test -- --run tests/p2Ipc.test.ts`
Expected: FAIL because P2 IPC does not exist.

- [ ] **Step 2: Implement P2 IPC and UI**

Register narrow P2 channels and integrate the P2 workspace. MCP launch remains disabled without OS isolation evidence; remote MCP is disabled.

- [ ] **Step 3: Run P2 unit/build/E2E verification**

Run: `npm test && npm run build && npm run test:e2e`
Expected: PASS.

- [ ] **Step 4: Update status truthfully**

Mark P2 complete only if MCP host isolation evidence and the read-only local test slice both pass; otherwise mark P2 partial and MCP blocked.

- [ ] **Step 5: Commit**

Commit: `test(p2): add local workflows smoke coverage`
