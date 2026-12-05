# UAW P1 Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build and test the Windows 11 P1 foundation: Electron shell, provider isolation, project persistence, narrow IPC, and default-deny local authorization.

**Architecture:** Electron main process owns windows, provider views, partitions, SQLite, IPC, and authorization. A sandboxed React renderer uses a narrow typed preload API. Provider `webContents` remain untrusted and receive no Node or privileged IPC.

**Tech Stack:** Electron 45.6.1, electron-vite 6.0.0, React 19.3.1, Vite 8.4.1, TypeScript 7.0.2, Vitest 5.1.2, Playwright 1.65.2, better-sqlite3 13.2.0.

**Spec:** [P1 foundation design](../specs/2026-12-04-uaw-p1-foundation-design.md)

## Global Constraints

- Actual provider websites remain reasoning interfaces; P1 adds no provider automation.
- Provider pages receive no Node integration or privileged preload bridge.
- Provider sessions use distinct persistent partitions and explicit teardown.
- Project operations are project-scoped and default-deny.
- MCP, plugins, memory, context, provider APIs, file editing, terminal execution, external network tools, and side effects are not P1 scope.
- Exact SQLite driver selection remains gated by Electron/Windows compatibility evidence.
- Use TDD; watch each new behavior test fail before implementing it.

## Review Focus

1. A stale project ID must deny before database or UI mutation; add the test to Task 4.
2. Database failure must deny project operations and must not disable user-mediated provider browsing; add the test to Task 3.
3. Provider pages must not receive Node integration, privileged preload, or generic IPC; add the test to Task 2.
4. Switching or archiving a project must clear transient state and prevent cross-project mutation; add the test to Task 4.
5. Native SQLite selection must be proven against the actual Electron runtime and Windows x64; add the evidence test/spike to Task 3.

---

### Task 1: Scaffold and baseline test harness

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `electron.vite.config.ts`
- Create: `src/main/index.ts`
- Create: `src/preload/index.ts`
- Create: `src/renderer/index.html`
- Create: `src/renderer/src/main.tsx`
- Create: `src/renderer/src/App.tsx`
- Create: `tests/main-smoke.test.ts`
- Create: `tests/renderer-smoke.test.ts`

**Interfaces:**
- Consumes: no application code.
- Produces: build scripts, test scripts, Electron main entry, narrow preload entry, and renderer entry.

- [ ] **Step 1: Create manifest and TypeScript/Vite configuration**

Pin exact dependencies and scripts:

```json
{
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build",
    "test": "vitest run",
    "test:e2e": "playwright test"
  }
}
```

Use dependencies exactly as specified in the plan header and add `@electron-toolkit/utils`, `@vitejs/plugin-react` 6.3.1, `@types/node` 26.6.11, `@types/react` 19.3.3, `@types/react-dom` 19.3.0.

- [ ] **Step 2: Write failing smoke tests**

Create tests that assert the package scripts exist and that the renderer entry renders the text `UltimumAI P1`.

Run: `npm test -- --run tests/renderer-smoke.test.ts tests/main-smoke.test.ts`
Expected: FAIL because application entries do not exist.

- [ ] **Step 3: Implement minimal Electron shell**

Create the main entry, preload entry, and React renderer. Main entry must create a sandboxed renderer window and register no privileged IPC beyond a typed health check.

- [ ] **Step 4: Run smoke tests**

Run: `npm test -- --run tests/renderer-smoke.test.ts tests/main-smoke.test.ts`
Expected: PASS.

- [ ] **Step 5: Build and commit**

Run: `npm run build`
Expected: PASS with zero build errors.

Commit: `feat(p1): scaffold Electron foundation`

### Task 2: Provider isolation and window lifecycle

**Files:**
- Create: `src/main/providers/ProviderViewManager.ts`
- Create: `src/main/providers/ProviderPartition.ts`
- Create: `tests/providerIsolation.test.ts`
- Modify: `src/main/index.ts`
- Modify: `src/preload/index.ts`

**Interfaces:**
- Consumes: Electron main window and narrow preload.
- Produces: `ProviderViewManager`, provider partition records, and restricted navigation/permission behavior.

- [ ] **Step 1: Write failing provider isolation test**

Assert two provider partitions differ, provider views disable `nodeIntegration`, context isolation remains enabled, sandbox remains enabled, and teardown calls `webContents.close()`.

Run: `npm test -- --run tests/providerIsolation.test.ts`
Expected: FAIL because `ProviderViewManager` is missing.

- [ ] **Step 2: Implement provider partition and view lifecycle**

Create distinct `persist:<provider>` partitions. Use `BaseWindow` and `WebContentsView` when supported by the selected Electron runtime. Refuse `BrowserView`. Restrict navigation, popups, external protocols, and permissions. Do not expose IPC to provider pages.

- [ ] **Step 3: Add teardown verification**

Assert window close closes provider view `webContents` and releases provider resources.

Run: `npm test -- --run tests/providerIsolation.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

Commit: `feat(p1): isolate provider sessions`

### Task 3: SQLite compatibility spike and project repository

**Files:**
- Create: `src/main/database/DatabaseClient.ts`
- Create: `src/main/database/migrations/001_initial.sql`
- Create: `src/main/projects/ProjectRepository.ts`
- Create: `src/main/projects/ProjectService.ts`
- Create: `tests/sqliteCompatibility.test.ts`
- Create: `tests/projectRepository.test.ts`

**Interfaces:**
- Consumes: Electron runtime and provider-isolated main process.
- Produces: project CRUD methods, migration versioning, database outage behavior.

- [ ] **Step 1: Write failing project repository tests**

Assert create/rename/open/archive, invalid project IDs, database transaction rollback, stale project denial, and project record isolation.

Run: `npm test -- --run tests/projectRepository.test.ts tests/sqliteCompatibility.test.ts`
Expected: FAIL because project/database modules do not exist.

- [ ] **Step 2: Run an Electron/Windows SQLite compatibility spike**

Document actual Electron bundled Node, native module loading, FTS5, migration, build, and packaging evidence. If `better-sqlite3` fails ABI or packaging validation, stop and rule on `node:sqlite` or native fallback in the ledger.

- [ ] **Step 3: Implement migrations and project repository**

Use the proven driver. Add transactions and a single migration table. Run database work outside renderer/UI code and avoid blocking the main-process event loop when a worker boundary is available.

- [ ] **Step 4: Run project and compatibility tests**

Run: `npm test -- --run tests/projectRepository.test.ts tests/sqliteCompatibility.test.ts`
Expected: PASS. Database failure must deny project operations.

- [ ] **Step 5: Commit**

Commit: `feat(p1): add project persistence`

### Task 4: Narrow IPC and default-deny project authorization

**Files:**
- Create: `src/main/ipc/IpcAuthorization.ts`
- Create: `src/preload/contracts.ts`
- Create: `src/renderer/src/features/projects/ProjectsPanel.tsx`
- Modify: `src/main/index.ts`
- Modify: `src/preload/index.ts`
- Create: `tests/ipcAuthorization.test.ts`
- Create: `tests/projectsUi.test.ts`

**Interfaces:**
- Consumes: `ProjectService`, provider view manager, preload.
- Produces: typed project commands, default-deny authorization, stale-ID denial, and project-switch UI state.

- [ ] **Step 1: Write failing IPC and project UI tests**

Assert sender validation, stale and mismatched project IDs deny, unknown operations deny, project switch clears transient state, and archive cannot mutate a different project.

Run: `npm test -- --run tests/ipcAuthorization.test.ts tests/projectsUi.test.ts`
Expected: FAIL because authorization/UI modules are missing.

- [ ] **Step 2: Implement narrow IPC contracts**

Register only project list, create, open, rename, archive, and health actions. List is a read-only project-index operation and does not expose another project's records. Validate sender frame/window, exact payload, and active project ID. Add explicit denials and sanitized diagnostics.

- [ ] **Step 3: Implement project UI**

Add the P1 project list and create/rename/archive actions. Show loading, empty, error, and database-failure states. Keep provider browsing independently available.

- [ ] **Step 4: Run tests**

Run: `npm test -- --run tests/ipcAuthorization.test.ts tests/projectsUi.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

Commit: `feat(p1): enforce project authorization`

### Task 5: P1 browser smoke and whole-branch validation

**Files:**
- Create: `playwright.config.ts`
- Create: `tests/e2e/p1-foundation.spec.ts`
- Modify: `package.json`
- Modify: `README.md`

**Interfaces:**
- Consumes: completed P1 shell, provider view manager, project repository, and IPC.
- Produces: Windows smoke evidence and P1 status documentation.

- [ ] **Step 1: Write failing P1 E2E test**

Assert app startup, P1 renderer text, project creation/open/archive, provider partition selection, and database-failure denial behavior.

Run: `npm run test:e2e`
Expected: FAIL until the P1 app is runnable.

- [ ] **Step 2: Implement E2E harness**

Add Playwright Electron launch configuration and a single P1 foundation smoke suite.

- [ ] **Step 3: Run full verification**

Run: `npm test && npm run build && npm run test:e2e`
Expected: PASS with no warnings or failures.

- [ ] **Step 4: Update P1 status truthfully**

Update README and phase tracker only to record verified P1 behavior. Do not claim MCP, plugin, provider automation, packaging, or release support.

- [ ] **Step 5: Commit**

Commit: `test(p1): add foundation smoke coverage`
