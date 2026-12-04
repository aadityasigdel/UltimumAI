# UAW P3 Permission Gates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a fail-closed, auditable provider-permission and technical-capability evidence workflow without implementing provider automation.

**Architecture:** Store application-global evidence reviews in the existing SQLite database through the worker boundary. A main-process service evaluates exact provider, behavior, scope, application, and runtime matches; typed IPC exposes evidence recording and status only. A local UI presents the evidence state while provider websites and manual transfer remain the normal workflow.

**Tech Stack:** Existing Electron, TypeScript, React, better-sqlite3 worker, Vitest, and Playwright.

**Spec:** [P3 permission gates design](../specs/2026-12-04-uaw-p3-permission-gates-design.md)

## Global Constraints

- Actual provider websites remain reasoning interfaces; no provider API is required for core chat.
- The initial inventory contains the seven provider IDs already supported by the app (`chatgpt`, `gemini`, `claude`, `deepseek`, `grok`, `qwen`, and `kimi`) and three independent behaviors: provider submission, automated extraction, and result insertion. Every provider/behavior pair starts `unknown` and disabled; no permission or capability evidence is pre-populated.
- Evidence is application-global because it describes provider terms and tested capability, not project data. It is not included in project exports and cannot contain provider cookies, session data, credentials, or tokens.
- Technical evidence is a separate record linked to its exact permission-scope record; neither record substitutes for the other.
- Models and background services have no write path to permission status.
- `manual` and `assisted` describe user-operated workflows and never authorize automated provider interaction.
- Restrictions remain inert text; any restriction that cannot be represented and enforced for the exact capability keeps it disabled.
- Because no universal freshness interval is established, this design does not invent one.
- Existing P2 MCP transport and Windows isolation blockers remain unchanged.
- P3-002 approval integration is deferred until a concrete eligible action and its prerequisites can be verified.
- No provider submission, automated extraction, result insertion, MCP launch, or executable plugin is implemented by this plan.

## Review Focus

1. Missing or incomplete permission/capability evidence must remain unknown or disabled. Test absent records and missing required source/reviewer/scope fields in Tasks 2–3.
2. A permission record for a different provider, behavior, jurisdiction, account, service, or feature scope must not match. Test each exact-scope mismatch in Task 3.
3. `not_permitted`, `ambiguous`, `stale`, and `revoked` permission states must deny eligibility. Test each status in Task 3.
4. `unsupported`, `manual`, `assisted`, or evidence for a different app/runtime environment must not satisfy the technical gate. Test each condition in Task 3.
5. Unknown nested fields, unrepresentable restrictions, and evidence text must not grant access or trigger network fetches. Test IPC rejection, restriction handling, and inert source rendering in Tasks 3–4.

---

### Task 1: Reconcile delivered phase status

**Files:**
- Modify: `ROADMAP.md`
- Modify: `docs/implementation/IMPLEMENTATION_PLAN.md`
- Modify: `docs/implementation/PHASE_TRACKER.md`
- Modify: `docs/superpowers/specs/2026-12-04-uaw-p3-permission-gates-design.md`
- Create: `docs/superpowers/plans/2026-12-04-uaw-p3-permission-gates.md`

**Interfaces:**
- Consumes: approved foundation evidence, commits `59809ed` and `55d704f`, the verified P2 results (86 unit tests, build, and five E2E tests passed), and the approved P3-001 design.
- Produces: consistent P0–P3 status statements that distinguish implemented, partial, blocked, and not-started work.

- [ ] **Step 1: Verify the status evidence**

Confirm the two P2 follow-up commits and their recorded verification results. Preserve P2 as partial and MCP as blocked; do not infer completion from the roadmap objective. Use `PHASE_TRACKER.md` as the current P1/P2 status reference, not the stale `ROADMAP.md` or `IMPLEMENTATION_PLAN.md`.

- [ ] **Step 2: Update the status documents and approved design label**

Update the roadmap header and task registry, implementation-plan header/task statuses, and phase tracker so they agree: P0 is approved/complete, P1 is implemented, P2 is partial with MCP blocked, P3-001 is designed but not implemented, P3-002 is deferred, and P4 is not started. Mark P5–P10 as roadmap-level work only; do not imply those phases have formal requirements or approved implementation designs. Do not edit `REQUIREMENTS.md`; its formal phase vocabulary currently ends at P4. Update the P0 checklist and implementation-plan task statuses consistently. Change the P3 design's status from draft to approved.

- [ ] **Step 3: Check document consistency**

Run: `git diff --check`
Expected: no whitespace errors; all status statements use the same maturity labels and link to the approved P3 design. Manually verify the design and requirements links resolve.

- [ ] **Step 4: Commit**

```powershell
git add -- ROADMAP.md docs\implementation\IMPLEMENTATION_PLAN.md docs\implementation\PHASE_TRACKER.md docs\superpowers\specs\2026-12-04-uaw-p3-permission-gates-design.md docs\superpowers\plans\2026-12-04-uaw-p3-permission-gates.md
git commit -m "docs: reconcile phase status and record P3 plan" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### Task 2: Persist application-global evidence reviews

**Files:**
- Create: `src/main/database/migrations/004_p3_provider_evidence.sql`
- Create: `src/main/workflows/ProviderEvidenceRepository.ts`
- Create: `src/main/workflows/ProviderEvidenceService.ts`
- Modify: `src/main/database/DatabaseEngine.mjs`
- Modify: `src/main/database/DatabaseEngine.d.mts`
- Modify: `src/main/database/DatabaseClient.ts`
- Modify: `src/main/database/DatabaseWorker.mjs`
- Modify: `src/main/database/DatabaseWorkerClient.ts`
- Modify: `tests/databaseWorker.test.ts`
- Modify: `tests/sqliteCompatibility.test.ts`
- Create: `tests/providerEvidenceRepository.test.ts`

**Interfaces:**
- Consumes: project-independent worker database and provider IDs from `src/main/providers/ProviderPartition.ts`.
- Produces:
  - `ProviderCapabilityId = 'provider_submission' | 'automated_extraction' | 'result_insertion'`
  - `ProviderPermissionStatus = 'unknown' | 'permitted' | 'not_permitted' | 'ambiguous' | 'stale' | 'revoked'`
  - `ProviderCapabilityLevel = 'unsupported' | 'manual' | 'assisted' | 'best_effort'`
  - `ProviderEvidenceScope = { providerId: ProviderId; capabilityId: ProviderCapabilityId; jurisdiction: string; accountScope: string; serviceScope: string; featureScope: string }`
  - `ProviderPermissionDraft = ProviderEvidenceScope & { status: ProviderPermissionStatus; sourceTitle?: string; sourceReference?: string; sourceVersion?: string; effectiveDate?: string; reviewer: string; reviewedAt: string; restrictions: string; nextReview?: string }`. Require source title/reference unless status is `unknown`.
  - `ProviderPermissionRecord = { id: string; scope: ProviderEvidenceScope }`, one stable row per exact scope.
  - `ProviderPermissionReview = ProviderPermissionDraft & { id: string; permissionRecordId: string; recordedAt: string }`
  - `ProviderCapabilityDraft = ProviderEvidenceScope & { permissionRecordId: string; level: ProviderCapabilityLevel; testedApplicationVersion: string; testedPlatform: string; testedOsVersion: string; testedArchitecture: string; testedElectronVersion: string; evidenceReference: string; observationDate: string; limitations: string; lastVerifiedAt: string; reviewer: string }`
  - `ProviderCapabilityEvidence = ProviderCapabilityDraft & { id: string; recordedAt: string }`
  - `ProviderEvidenceSnapshot = { permissionRecords: ProviderPermissionRecord[]; permissionReviews: ProviderPermissionReview[]; capabilityReviews: ProviderCapabilityEvidence[] }`
  - Worker repository methods: `recordPermissionReview(draft: ProviderPermissionDraft): { record: ProviderPermissionRecord; review: ProviderPermissionReview }`, `recordCapabilityReview(draft: ProviderCapabilityDraft): ProviderCapabilityEvidence`, and `listEvidence(): ProviderEvidenceSnapshot`
  - `DatabaseWorkerClient` methods with the same names return `Promise` of the corresponding record/snapshot.

- [ ] **Step 1: Write failing repository and worker tests**

Add `records permission and capability reviews separately`, `appends a new review without changing prior evidence`, and `rejects invalid provider, capability, status, scope, and unknown fields`. Assert evidence records have no `projectId` and remain application-global. Validate bounded scope/source fields, safe source references, and the absence of credential/session/cookie/token fields. Update migration expectations to `[1, 2, 3, 4]`.

Run: `npm test -- --run tests/providerEvidenceRepository.test.ts tests/databaseWorker.test.ts tests/sqliteCompatibility.test.ts`
Expected: FAIL because migration 004 and the evidence repository/worker methods do not exist.

- [ ] **Step 2: Add migration 004 and append-only review tables**

Create a stable permission-record table with a unique BINARY-equality key for exact provider/action/scope, an append-only permission-review table, and an append-only technical-capability-review table. Trim scope strings at validation, then match them exactly without case folding, aliasing, or inferred equivalence. Each technical review must reference the stable permission-record ID and repeat its tested scope; reject the review if that ID does not match the submitted scope. Store the human reviewer and recording timestamp. Use an increasing row sequence to identify the latest review for a record while retaining prior events. Reject updates and deletes to evidence records/reviews. Do not add a project foreign key. Recording a technical review requires first creating a permission record, which may have an explicit `unknown` review; this preserves independent gate status while satisfying the requirement that the evidence records are linked.

- [ ] **Step 3: Implement typed repository, service, and worker calls**

Implement the synchronous repository methods inside the worker and asynchronous `DatabaseWorkerClient` methods on the main side. Generate record/review IDs and a distinct ISO `recordedAt` timestamp for each event. `reviewedAt`, `observationDate`, `lastVerifiedAt`, and optional effective/next-review dates are human assertions in `YYYY-MM-DD` form, not timestamps inferred by the application. Bound scope and reviewer fields to 200 characters, titles to 500, source/evidence references to 2,048, restrictions/limitations to 2,000, and version fields to 100. Require non-empty scope/reviewer fields and known enum values. Accept only an HTTPS source URL without userinfo, query, or fragment, or an `internal:` reference containing 1–200 letters, digits, periods, underscores, colons, or hyphens. Store references and short review metadata only, never raw provider page or session content. Do not fetch or linkify references. Preserve previous reviews when a new review is recorded.

- [ ] **Step 4: Run focused worker and repository tests**

Run: `npm test -- --run tests/providerEvidenceRepository.test.ts tests/databaseWorker.test.ts tests/sqliteCompatibility.test.ts`
Expected: PASS; migration versions are `[1, 2, 3, 4]`, both record types persist independently, and prior review rows remain unchanged.

- [ ] **Step 5: Commit**

```powershell
git add -- src\main\database\migrations\004_p3_provider_evidence.sql src\main\database\DatabaseEngine.mjs src\main\database\DatabaseEngine.d.mts src\main\database\DatabaseClient.ts src\main\database\DatabaseWorker.mjs src\main\database\DatabaseWorkerClient.ts src\main\workflows\ProviderEvidenceRepository.ts src\main\workflows\ProviderEvidenceService.ts tests\databaseWorker.test.ts tests\sqliteCompatibility.test.ts tests\providerEvidenceRepository.test.ts
git commit -m "feat(p3): persist provider evidence reviews" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### Task 3: Evaluate gates and expose narrow P3 IPC

**Files:**
- Create: `src/main/workflows/ProviderCapabilityPolicy.ts`
- Create: `src/main/ipc/P3Ipc.ts`
- Modify: `src/main/index.ts`
- Modify: `src/main/ipc/IpcAuthorization.ts`
- Modify: `src/preload/contracts.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/main/workflows/ProviderEvidenceService.ts`
- Create: `tests/providerCapabilityPolicy.test.ts`
- Create: `tests/p3Ipc.test.ts`

**Interfaces:**
- Consumes: Task 2 evidence types and worker methods.
- Produces:
  - `ProviderRuntimeTarget = { applicationVersion: string; platform: string; osVersion: string; architecture: string; electronVersion: string }`
  - `ProviderCapabilityTarget = ProviderEvidenceScope & ProviderRuntimeTarget`
  - `evaluateProviderCapability(permission: ProviderPermissionReview | null, capability: ProviderCapabilityEvidence | null, target: ProviderCapabilityTarget): ProviderCapabilityEvaluation`
  - `ProviderCapabilityEvaluation = { eligibleForFutureAutomation: boolean; reasons: ProviderCapabilityBlockReason[] }`, where reasons identify every failed evidence gate.
  - `ProviderCapabilityBlockReason = 'MISSING_PERMISSION' | 'PERMISSION_UNKNOWN' | 'PERMISSION_NOT_PERMITTED' | 'PERMISSION_AMBIGUOUS' | 'PERMISSION_STALE' | 'PERMISSION_REVOKED' | 'MISSING_CAPABILITY' | 'CAPABILITY_UNSUPPORTED' | 'CAPABILITY_MANUAL' | 'CAPABILITY_ASSISTED' | 'SCOPE_MISMATCH' | 'UNLINKED_CAPABILITY' | 'RUNTIME_MISMATCH' | 'RESTRICTIONS_UNENFORCEABLE' | 'INCOMPLETE_EVIDENCE'`
  - `ProviderCapabilityState = { providerId: ProviderId; capabilityId: ProviderCapabilityId; scope: ProviderEvidenceScope | null; permissionRecordId: string | null; permissionStatus: ProviderPermissionStatus | 'unknown'; capabilityLevel: ProviderCapabilityLevel | 'unknown'; evaluation: ProviderCapabilityEvaluation }`
  - `P3Result<T> = { ok: true; value: T } | { ok: false; error: { code: 'P3_DENIED' | 'P3_UNAVAILABLE' } }`
  - `P3Api.listStates(): Promise<P3Result<{ runtime: ProviderRuntimeTarget; states: ProviderCapabilityState[]; evidence: ProviderEvidenceSnapshot }>>`
  - `P3Api.recordPermission(draft: ProviderPermissionDraft): Promise<P3Result<{ record: ProviderPermissionRecord; review: ProviderPermissionReview }>>`
  - `P3Api.recordCapability(draft: ProviderCapabilityDraft): Promise<P3Result<ProviderCapabilityEvidence>>`

- [ ] **Step 1: Write failing policy tests**

Add `denies missing evidence`, `denies non-permitted permission states`, `requires best-effort capability`, `denies mismatched provider/action/scope`, `denies mismatched application/runtime`, `denies unlinked capability evidence`, and `denies unhandled restrictions`. Parameterize exact-scope mismatch cases for provider, behavior, jurisdiction, account, service, and feature scope. Treat conflicting permission evidence as `ambiguous` until a human records a new review. Assert only a complete exact-scope `permitted` review and linked `best_effort` capability review yield `eligibleForFutureAutomation: true`; it must not invoke an operation.

Run: `npm test -- --run tests/providerCapabilityPolicy.test.ts`
Expected: FAIL because the evaluator does not exist.

- [ ] **Step 2: Implement the pure fail-closed evaluator**

Compare the permission record ID, provider, capability, jurisdiction, account scope, service scope, feature scope, application version, platform, OS version, architecture, and Electron version exactly against the target. Require permission status `permitted` and technical level `best_effort`. Keep any non-empty restriction disabled because this phase has no structured restriction enforcement. Return stable denial reasons for every failed gate. A runtime mismatch remains disabled and is surfaced as stale-for-current-runtime; it does not rewrite the append-only evidence record.

- [ ] **Step 3: Write failing P3 IPC tests**

Add `denies untrusted senders`, `denies provider-view senders`, `rejects extra top-level and nested fields`, `records only explicitly submitted permission evidence`, `surfaces database failures`, and `does not expose provider-action invocation`. Assert P3 channels only list states or record evidence and every request checks the trusted main frame.

Run: `npm test -- --run tests/p3Ipc.test.ts`
Expected: FAIL because the P3 IPC/API surface does not exist.

- [ ] **Step 4: Add typed IPC and trusted runtime context**

Implement only `p3:evidence:list`, `p3:permission:record`, and `p3:capability:record`. Construct the runtime target in the main process from `app.getVersion()`, `process.platform`, `os.release()`, `process.arch`, and `process.versions.electron`; never accept it from the renderer. If a runtime field is unavailable, fail closed with `P3_UNAVAILABLE` rather than guessing. Route P3 calls through `IpcAuthorization` after sender validation, and have `P3Ipc` validate the trusted main frame as well. Return `P3_DENIED` for invalid or unauthorized requests and `P3_UNAVAILABLE` for database/evaluator failures so the UI can show an error rather than a default success-shaped state. `listStates` returns one default unknown state for every provider/action pair, then additional exact-scope state rows as evidence exists.

- [ ] **Step 5: Run focused P3 policy and IPC tests**

Run: `npm test -- --run tests/providerCapabilityPolicy.test.ts tests/p3Ipc.test.ts`
Expected: PASS; all missing, incomplete, mismatched, stale, revoked, ambiguous, and unsupported cases are denied, and infrastructure failures are surfaced.

- [ ] **Step 6: Commit**

```powershell
git add -- src\main\workflows\ProviderCapabilityPolicy.ts src\main\workflows\ProviderEvidenceService.ts src\main\ipc\P3Ipc.ts src\main\ipc\IpcAuthorization.ts src\main\index.ts src\preload\contracts.ts src\preload\index.ts tests\providerCapabilityPolicy.test.ts tests\p3Ipc.test.ts
git commit -m "feat(p3): add fail-closed capability gate" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```

### Task 4: Add maintainer evidence UI and phase status

**Files:**
- Create: `src/renderer/src/features/p3/ProviderEvidenceWorkspace.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `tests/e2e/p3-permission-evidence.spec.ts`
- Modify: `README.md`
- Modify: `ROADMAP.md`
- Modify: `docs/implementation/PHASE_TRACKER.md`

**Interfaces:**
- Consumes: `window.uaw.p3` from Task 3.
- Produces: a local status and evidence editor for all 21 provider/action pairs; it does not expose a provider-action executor.

- [ ] **Step 1: Write failing P3 Electron E2E tests**

Add tests that show all 21 pairs start `unknown` and disabled, importing conversation text that claims permission does not change any evidence state, a recorded permission with missing technical evidence remains disabled, a new `stale` permission review disables the prior `permitted` state while preserving history, a `manual` or `assisted` capability remains disabled, and evidence remains visible after switching projects. Verify source references render as inert text without navigation/fetch, the manual provider website controls remain available, and the interface explains that gate eligibility is not an implemented automation feature.

Run: `npm run test:e2e -- --grep "P3 permission evidence"`
Expected: FAIL because the P3 evidence workspace is not present.

- [ ] **Step 2: Implement the evidence workspace**

Create an accessible provider/action status list, separate permission and technical evidence forms, explicit loading/error states, and a reason for every disabled state. Permission status choices are `unknown`, `permitted`, `not_permitted`, `ambiguous`, `stale`, and `revoked`; technical level choices are `unsupported`, `manual`, `assisted`, and `best_effort`. Require a permission record (including explicit `unknown`) before a technical review can be linked to it. Make recording a `stale` permission review the explicit human re-review action when terms, authorization, account, or region conditions change; do not invent automatic expiry. Show reviewer/source/date, scope, restrictions, technical limitations, and append-only review history. Render evidence as inert text, not links. Show the runtime target supplied by the main process; do not fetch evidence URLs.

- [ ] **Step 3: Update maturity/status documentation**

Mark P3-001 implemented only after the tests pass. Keep P3 partial while P3-002 is deferred, P2 MCP blocked, and no provider capability has verified evidence. Keep P4 not started and P5–P10 identified as roadmap-level work only.

- [ ] **Step 4: Run complete verification**

Run these commands in order, stopping if one fails:

```powershell
npm test
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run test:e2e
```

Expected: PASS; P3 evidence UI and gate states work without enabling provider automation or MCP.

- [ ] **Step 5: Commit**

```powershell
git add -- src\renderer\src\features\p3\ProviderEvidenceWorkspace.tsx src\renderer\src\App.tsx tests\e2e\p3-permission-evidence.spec.ts README.md ROADMAP.md docs\implementation\PHASE_TRACKER.md
git commit -m "feat(p3): add provider evidence workspace" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```
