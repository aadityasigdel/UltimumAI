# UAW P4 Compatibility and Recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete P4 for a recoverable, packaged, accessible Windows 11 x64 baseline without enabling MCP or provider automation.

**Architecture:** Add a typed main-process backup/recovery service around the existing SQLite worker, expose only preview/create/restore IPC, and keep restore/recovery behavior fail-closed. Add Electron packaging configuration and compatibility/release documentation, plus focused unit, IPC, and E2E checks.

**Tech Stack:** Existing Electron, TypeScript, React, better-sqlite3, Vitest, Playwright, plus the smallest approved Windows packaging tool.

**Spec:** [P4 compatibility and recovery design](../specs/2026-12-04-uaw-p4-compatibility-design.md)

## Global Constraints

- P4 is Windows 11 x64 only; macOS, Linux, ARM64, and non-Windows targets remain unverified.
- Manual provider websites remain the normal workflow.
- MCP remains blocked and P3-002 remains deferred.
- P5-P10 remain roadmap-level work only.
- No provider submission, scraping, extraction, result insertion, executable plugin, or side-effect tool is implemented.
- Backups must exclude provider partitions, cookies, tokens, credentials, and session data.
- Restore must validate exact format, versions, ownership, and scope before changing state.
- Migration failure must preserve existing data and surface recovery guidance.
- Code signing and publishing are deferred until credentials and release approval exist.

## Review Focus

1. Interrupted migration or startup must preserve data and offer recovery, not reset silently. Pin in Task 2.
2. Restore of malformed, unknown-version, project-mismatched, or secret-bearing data must deny safely. Pin in Tasks 2-3.
3. Backup restore must not include provider session storage or credential fields. Pin in Task 3.
4. Packaging native modules and worker entrypoints must be present and launchable in a recorded Windows environment. Pin in Tasks 4-5.
5. Keyboard, semantics, text scaling, and reduced motion must work without pointer-only actions. Pin in Task 5.

---

### Task 1: Reconcile P4 baseline and packaging decision

**Files:**
- Modify: `ROADMAP.md`
- Modify: `docs/implementation/IMPLEMENTATION_PLAN.md`
- Modify: `docs/implementation/PHASE_TRACKER.md`
- Create: `docs/superpowers/specs/2026-12-04-uaw-p4-compatibility-design.md`
- Create: `docs/superpowers/plans/2026-12-04-uaw-p4-compatibility.md`

**Interfaces:**
- Consumes: approved P0-P3 status and P4 requirements `REQ-COMPAT-001`, `REQ-COMPAT-002`, `REQ-COMPAT-003`, `REQ-ACCESS-001`-`REQ-ACCESS-003`, `REQ-REL-002`.
- Produces: consistent P4 in-progress status and a binding P4 design/plan.

- [ ] **Step 1: Verify P4 requirement and roadmap references**

Confirm P4 links to the named compatibility, accessibility, and recovery requirements. Preserve P2/P3 blockers and P5-P10 maturity labels.

- [ ] **Step 2: Add P4 status**

Update ROADMAP, implementation plan, and phase tracker to mark P4 in progress for this implementation slice.

- [ ] **Step 3: Commit**

```powershell
git add -- ROADMAP.md docs\implementation\IMPLEMENTATION_PLAN.md docs\implementation\PHASE_TRACKER.md docs\superpowers\specs\2026-12-04-uaw-p4-compatibility-design.md docs\superpowers\plans\2026-12-04-uaw-p4-compatibility.md
git commit -m "docs(p4): define compatibility and recovery plan" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### Task 2: Add migration recovery and database snapshot service

**Files:**
- Modify: `src/main/database/DatabaseEngine.mjs`
- Modify: `src/main/database/DatabaseEngine.d.mts`
- Modify: `src/main/database/DatabaseWorker.mjs`
- Modify: `src/main/database/DatabaseWorkerClient.ts`
- Create: `src/main/workflows/BackupRecoveryService.ts`
- Create: `tests/backupRecovery.test.ts`
- Modify: `tests/sqliteCompatibility.test.ts`

**Interfaces:**
- Consumes: existing database migrations and worker client.
- Produces:
  - `BackupFormat = 'uaw-backup-v1'`
  - `BackupSnapshot = { format: 'uaw-backup-v1'; applicationVersion: string; migrationVersions: number[]; createdAt: string; databaseFileSha256: string }`
  - `BackupRecoveryService.createBackup(destination: string): Promise<BackupSnapshot>`
  - `BackupRecoveryService.restoreBackup(source: string): Promise<{ restoredMigrationVersions: number[] }>`
  - `BackupRecoveryService.health(): { status: 'ok' | 'recovery_required'; message: string }`

- [ ] **Step 1: Write failing recovery tests**

Add tests for migration failure preserving data, unknown migration ordering, malformed snapshot metadata, unsupported format/version, and missing checksum. Assert no delete/reset operation runs on startup failure.

Run: `npm test -- --run tests/backupRecovery.test.ts tests/sqliteCompatibility.test.ts`
Expected: FAIL because backup/recovery types and service do not exist.

- [ ] **Step 2: Implement migration preflight and snapshot metadata**

Before migration, copy the database state to a deterministic recovery snapshot and record format, app version, migration versions, created timestamp, and database SHA-256. Apply migrations transactionally where supported.

- [ ] **Step 3: Implement fail-closed restore validation**

Restore only exact `uaw-backup-v1`, matching supported migration range, exact checksum, and no provider/session/credential fields. Reject unknown top-level or nested fields.

- [ ] **Step 4: Run focused recovery tests**

Run: `npm test -- --run tests/backupRecovery.test.ts tests/sqliteCompatibility.test.ts`
Expected: PASS; prior data remains readable after failed migration and malformed restores are denied.

- [ ] **Step 5: Commit**

```powershell
git add -- src\main\database\DatabaseEngine.mjs src\main\database\DatabaseEngine.d.mts src\main\database\DatabaseWorker.mjs src\main\database\DatabaseWorkerClient.ts src\main\workflows\BackupRecoveryService.ts tests\backupRecovery.test.ts tests\sqliteCompatibility.test.ts
git commit -m "feat(p4): add migration recovery and backup service" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### Task 3: Expose trusted P4 backup IPC and recovery UI

**Files:**
- Create: `src/main/ipc/P4Ipc.ts`
- Modify: `src/main/ipc/IpcAuthorization.ts`
- Modify: `src/main/index.ts`
- Modify: `src/preload/contracts.ts`
- Modify: `src/preload/index.ts`
- Create: `src/renderer/src/features/p4/RecoveryWorkspace.tsx`
- Modify: `src/renderer/src/App.tsx`
- Create: `tests/p4Ipc.test.ts`
- Create: `tests/e2e/p4-recovery.spec.ts`

**Interfaces:**
- Produces:
  - `P4Api.previewBackup(): Promise<P4Result<BackupPreview>>`
  - `P4Api.createBackup(destination: string): Promise<P4Result<BackupSnapshot>>`
  - `P4Api.restoreBackup(source: string): Promise<P4Result<{ restoredMigrationVersions: number[] }>>`
  - `P4Api.health(): Promise<P4Result<{ status: 'ok' | 'recovery_required'; message: string }>>`

- [ ] **Step 1: Write failing P4 IPC/UI tests**

Add tests for trusted sender/subframe denial, exact payload rejection, secret-bearing backup denial, database unavailable state, preview-only recovery UI, and inaccessible provider/session fields.

Run: `npm test -- --run tests/p4Ipc.test.ts`
Expected: FAIL because P4 IPC/API surface does not exist.

- [ ] **Step 2: Implement narrow P4 IPC**

Implement only `p4:backup:preview`, `p4:backup:create`, `p4:backup:restore`, and `p4:recovery:health`. All calls validate the trusted main frame and exact payload shape.

- [ ] **Step 3: Implement recovery workspace**

Add preview/create/restore controls, explicit loading/error/empty states, accessible announcements, and no provider-session access. Rendering must use inert file paths and never fetch arbitrary URLs.

- [ ] **Step 4: Run focused IPC and E2E tests**

Run: `npm test -- --run tests/p4Ipc.test.ts tests/backupRecovery.test.ts && npm run test:e2e -- --grep "P4 recovery"`
Expected: PASS; malformed data and untrusted senders are denied.

- [ ] **Step 5: Commit**

```powershell
git add -- src\main\ipc\P4Ipc.ts src\main\ipc\IpcAuthorization.ts src\main\index.ts src\preload\contracts.ts src\preload\index.ts src\renderer\src\features\p4\RecoveryWorkspace.tsx src\renderer\src\App.tsx tests\p4Ipc.test.ts tests\e2e\p4-recovery.spec.ts
git commit -m "feat(p4): add trusted recovery workspace" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### Task 4: Add signed/unsigned Windows packaging configuration

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `electron-builder.yml`
- Modify: `electron.vite.config.ts`
- Create: `scripts/verify-windows-package.cjs`
- Modify: `README.md`

**Interfaces:**
- Consumes: existing Electron/Vite build and better-sqlite3 native module.
- Produces:
  - `npm run package:win` script
  - `npm run verify:win-package` script
  - Windows NSIS x64 artifact and package manifest in `dist/`

- [ ] **Step 1: Add failing package verification test**

Add a test that runs after build and asserts package config names x64 NSIS, excludes provider partitions/secrets, includes `DatabaseWorker.mjs`, and exposes no signing secret in config.

Run: `npm test -- --run tests/packageConfig.test.ts`
Expected: FAIL because package config/scripts do not exist.

- [ ] **Step 2: Approve and add the packaging dependency**

Add the smallest maintained Electron packaging tool approved for this P4 design. Run manifest install only after this manifest change.

- [ ] **Step 3: Configure Windows x64 package**

Add electron-builder x64 NSIS configuration, app ID/name/version, and no signing credentials. Keep package creation unsigned unless a separate signing certificate is supplied.

- [ ] **Step 4: Verify package layout**

Run: `npm run build && npm run package:win && npm run verify:win-package`
Expected: PASS; package contains app, worker, native SQLite module, and no provider session data.

- [ ] **Step 5: Commit**

```powershell
git add -- package.json package-lock.json electron-builder.yml electron.vite.config.ts scripts\verify-windows-package.cjs README.md tests\packageConfig.test.ts
git commit -m "feat(p4): add Windows package and verification" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### Task 5: Complete P4 accessibility and compatibility evidence

**Files:**
- Create: `tests/p4Accessibility.test.ts`
- Create: `tests/e2e/p4-accessibility.spec.ts`
- Create: `docs/compatibility/WINDOWS_11_X64_MATRIX.md`
- Modify: `README.md`
- Modify: `ROADMAP.md`
- Modify: `docs/implementation/PHASE_TRACKER.md`

**Interfaces:**
- Produces: measured Windows matrix and P4 status based on verification evidence.

- [ ] **Step 1: Write failing accessibility checks**

Add unit/E2E checks for labels, roles, status announcements, keyboard activation, visible focus, text scaling, and reduced motion. Update existing P1-P3 screens only where a directly relevant gap is found.

Run: `npm test -- --run tests/p4Accessibility.test.ts && npm run test:e2e -- --grep "P4 accessibility"`
Expected: FAIL for the first real accessibility gap.

- [ ] **Step 2: Fix directly relevant accessibility gaps**

Make minimal UAW-owned UI fixes for labels, focus, semantics, text scaling, or reduced motion.

- [ ] **Step 3: Record compatibility evidence**

Record OS edition/build, architecture, Electron version, Node runtime, better-sqlite3 ABI/build, package path/result, and test outcomes. Mark macOS/Linux/ARM64 and signing/release unverified.

- [ ] **Step 4: Run complete verification**

Run: `npm test && npm run build && npm run package:win && npm run verify:win-package && npm run test:e2e`
Expected: PASS or explicitly report unavailable Windows launch/signing evidence.

- [ ] **Step 5: Commit**

```powershell
git add -- tests\p4Accessibility.test.ts tests\e2e\p4-accessibility.spec.ts docs\compatibility\WINDOWS_11_X64_MATRIX.md README.md ROADMAP.md docs\implementation\PHASE_TRACKER.md
git commit -m "feat(p4): document compatibility and accessibility evidence" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```
