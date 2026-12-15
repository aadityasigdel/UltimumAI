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
- Portable backups exclude provider partitions, cookies, tokens, structured credentials, provider evidence, MCP configuration/execution state, and session data; they warn that arbitrary user-authored text is not heuristically scrubbed.
- Task 2's SHA-256 covers only the portable payload and is not archive authenticity; preview returns counts only and exposes an explicit no-heuristic-scrubbing warning.
- Restore rejects archives above `50 * 1024 * 1024` bytes before reading/parsing, caps the aggregate allowlisted payload at `100000` rows before relationship validation/import, and uses one-pass project/record indexes for relation checks.
- Migration recovery uses a private SQLite-native staging snapshot that includes committed WAL state; migrations are applied to the staged copy and promoted only after all checks pass.
- Renderer IPC never accepts arbitrary filesystem paths; main-process native dialogs select backup/restore paths.
- Restore must validate exact format, versions, ownership, and scope before importing project data.
- Migration failure must preserve existing data and surface recovery guidance.
- Code signing and publishing are deferred until credentials and release approval exist.

## Review Focus

1. Interrupted migration or startup must preserve data and offer recovery, not reset silently. Pin in Task 2.
2. Restore of malformed, unknown-version, project-mismatched, or structured provider/session/credential data must deny safely. Pin in Tasks 2-3.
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
- Modify: `docs/superpowers/specs/2026-12-04-uaw-p4-compatibility-design.md`
- Modify: `docs/superpowers/plans/2026-12-04-uaw-p4-compatibility.md`

**Interfaces:**
- Consumes: existing database migrations and worker client.
- Produces:
  - `BackupFormat = 'uaw-backup-v1'`
  - `BackupPreview = { projectCount: number; conversationCount: number; messageCount: number; memoryItemCount: number; capsuleCount: number; skillCount: number }`
  - `BackupSnapshot = { format: 'uaw-backup-v1'; applicationVersion: string; migrationVersions: number[]; createdAt: string; payloadSha256: string }`
  - `BackupRecoveryService.preview(): Promise<BackupPreview>`
  - `BackupRecoveryService.createBackup(destination: string): Promise<BackupSnapshot>`
  - `BackupRecoveryService.restoreBackup(source: string): Promise<{ importedProjectCount: number; restoredMigrationVersions: number[] }>`
  - `BackupRecoveryService.health(): { status: 'ok' | 'recovery_required'; message: string }`

- [ ] **Step 1: Write failing recovery tests**

Add tests for migration failure preserving data in the original database, unknown migration ordering, malformed metadata, unsupported format/application/migration versions, checksum mismatch, unknown fields, excluded provider/MCP/credential tables, and all-or-nothing rejection on project/record ID conflicts.

Run: `npm test -- --run tests/backupRecovery.test.ts tests/sqliteCompatibility.test.ts`
Expected: FAIL because backup/recovery types and service do not exist.

- [ ] **Step 2: Implement WAL-safe migration preflight**

Create the staging snapshot with parameterized SQLite `VACUUM INTO ?`, which captures committed WAL state without copying the live database file. Apply migrations and integrity/foreign-key checks only to the staged copy; close it and atomically promote it after all checks pass. On snapshot/migration failure, preserve the original database unchanged and expose a recovery-required health state.

- [ ] **Step 3: Implement an allowlisted portable backup format**

Serialize only these tables: `projects`, `conversations`, `messages`, `memory_items`, `memory_versions`, `context_capsules`, `context_capsule_revisions`, `context_capsule_sources`, `context_capsule_revision_details`, `context_capsule_source_snapshots`, `capsule_handoff_records`, `skills`, `skill_versions`, `skill_metadata`, `skill_selections`, and `audit_events`. Rebuild derived FTS tables; exclude provider evidence, MCP configuration/execution, session state, and structured credential fields. Hash the portable payload. Restore only exact `uaw-backup-v1`, supported app/migration versions, valid project ownership/relationships, exact checksum and schema, and reject unknown fields. Import as new projects without overwriting existing data; reject the whole archive on any ID conflict and apply accepted restores atomically.

The preview returns the six defined counts only. Surface the explicit user-content warning separately, and describe the payload SHA-256 as integrity checking only, not authenticity.

Before parsing, bound the selected archive to `50 * 1024 * 1024` bytes (including a bounded read for file-size races). Before relational validation, sum rows across all allowlisted tables and reject totals above `100000`. Build project and record identifier indexes once and use indexed membership/lookups for ownership, version, revision, and source relationships.

- [ ] **Step 4: Run focused recovery tests**

Run: `npm test -- --run tests/backupRecovery.test.ts tests/sqliteCompatibility.test.ts`
Expected: PASS; prior data remains readable after failed migration and malformed restores are denied.

- [ ] **Step 5: Commit**

```powershell
git add -- src\main\database\DatabaseEngine.mjs src\main\database\DatabaseEngine.d.mts src\main\database\DatabaseWorker.mjs src\main\database\DatabaseWorkerClient.ts src\main\workflows\BackupRecoveryService.ts tests\backupRecovery.test.ts tests\sqliteCompatibility.test.ts docs\superpowers\specs\2026-12-04-uaw-p4-compatibility-design.md docs\superpowers\plans\2026-12-04-uaw-p4-compatibility.md
git commit -m "feat(p4): add migration recovery and backup service" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### Task 3: Expose trusted P4 backup IPC and recovery UI

**Files:**
- Create: `src/main/ipc/P4Ipc.ts`
- Modify: `src/main/ipc/IpcAuthorization.ts`
- Modify: `src/main/index.ts`
- Modify: `src/preload/contracts.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/main/workflows/BackupRecoveryService.ts`
- Create: `src/renderer/src/features/p4/RecoveryWorkspace.tsx`
- Modify: `src/renderer/src/App.tsx`
- Create: `tests/p4Ipc.test.ts`
- Create: `tests/e2e/p4-recovery.spec.ts`
- Modify: `tests/backupRecovery.test.ts`
- Modify: `docs/superpowers/specs/2026-12-04-uaw-p4-compatibility-design.md`
- Modify: `docs/superpowers/plans/2026-12-04-uaw-p4-compatibility.md`

**Interfaces:**
- Produces:
  - `P4FailureCode = 'P4_DENIED' | 'P4_UNAVAILABLE' | 'P4_CANCELLED'`
  - `P4Result<T> = { ok: true; value: T } | { ok: false; error: { code: P4FailureCode } }`
  - `P4Api.previewBackup(): Promise<P4Result<BackupPreview>>`
  - `P4Api.createBackup(): Promise<P4Result<BackupSnapshot>>`
  - `P4Api.restoreBackup(): Promise<P4Result<{ importedProjectCount: number; restoredMigrationVersions: number[] }>>`
  - `P4Api.health(): Promise<P4Result<{ status: 'ok' | 'recovery_required'; message: string }>>`

- [x] **Step 1: Write failing P4 IPC/UI tests**

Add tests for trusted sender/subframe denial, exact zero-argument payload shape, provider/session/MCP/credential-field exclusion, database unavailable state, dialog cancellation, count-only restore preview, explicit confirmation, and no import when confirmation is cancelled.

Run: `npm test -- --run tests/p4Ipc.test.ts`
Expected: FAIL because P4 IPC/API surface does not exist.

- [x] **Step 2: Implement narrow P4 IPC**
Implement only `p4:backup:preview`, `p4:backup:create`, `p4:backup:restore`, and `p4:recovery:health`. All calls validate the trusted main frame and exact zero-argument shape. Use main-process native dialogs for paths; renderer IPC never accepts or returns paths. For restore, validate the selected archive once, display a count-only preview and warning in a trusted confirmation dialog, then import that same validated in-memory archive only after explicit confirmation. Return `P4_CANCELLED` if the user cancels a dialog.

- [x] **Step 3: Implement recovery workspace**

Add preview/create/restore controls, explicit loading/error/empty states, accessible announcements, and no provider-session access. The restore action invokes a trusted main-process count-only confirmation and warning before import; UI copy warns that arbitrary user-authored text is not heuristically scrubbed. Import new projects only; never overwrite existing projects.

- [x] **Step 4: Run focused IPC and E2E tests**

Run: `npm test -- --run tests/p4Ipc.test.ts tests/backupRecovery.test.ts && npm run test:e2e -- --grep "P4 recovery"`
Expected: PASS; malformed data and untrusted senders are denied.

- [ ] **Step 5: Commit**

```powershell
git add -- src\main\ipc\P4Ipc.ts src\main\ipc\IpcAuthorization.ts src\main\index.ts src\preload\contracts.ts src\preload\index.ts src\main\workflows\BackupRecoveryService.ts src\renderer\src\features\p4\RecoveryWorkspace.tsx src\renderer\src\App.tsx tests\p4Ipc.test.ts tests\e2e\p4-recovery.spec.ts tests\backupRecovery.test.ts docs\superpowers\specs\2026-12-04-uaw-p4-compatibility-design.md docs\superpowers\plans\2026-12-04-uaw-p4-compatibility.md
git commit -m "feat(p4): add trusted recovery workspace" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### Task 4: Prototype and verify Windows packaging

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `electron-builder.yml`
- Modify: `electron.vite.config.ts`
- Create: `scripts/verify-windows-package.cjs`
- Modify: `README.md`
- Modify: `docs/decisions/ADR/ADR-014-packaging.md`
- Create: `tests/packageConfig.test.ts`

**Interfaces:**
- Consumes: existing Electron/Vite build and better-sqlite3 native module.
- Produces, only if prototype evidence supports the candidate:
  - `npm run package:win` script
  - `npm run verify:win-package` script
  - Windows NSIS x64 artifact and package manifest in `dist/`

- [ ] **Step 1: Add failing package verification test**

Add a test that runs after build and asserts package config names x64 NSIS, excludes provider partitions/secrets, includes `DatabaseWorker.mjs`, and exposes no signing secret in config.

Run: `npm test -- --run tests/packageConfig.test.ts`
Expected: FAIL because package config/scripts do not exist.

- [ ] **Step 2: Prototype a packaging candidate before deciding**

Evaluate electron-builder as a candidate under ADR-014. Add it as a development dependency only for the prototype, then record install/launch, runtime, security, native-module, worker and update/rollback evidence. Keep the decision provisional if any required evidence is missing.

- [ ] **Step 3: Select and configure only a verified candidate**

After the candidate prototype passes, record the decision in ADR-014 and add a repeatable unsigned Windows x64 package configuration with app ID/name/version and no signing credentials. If the evidence does not support selection, stop at the documented prototype and leave packaging unresolved.

- [ ] **Step 4: Verify package layout**

Run: `npm run build && npm run package:win && npm run verify:win-package`
Expected: PASS for evidence actually available; report installer launch, signing, update, rollback, or Windows-environment checks as unverified when they cannot be run.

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
