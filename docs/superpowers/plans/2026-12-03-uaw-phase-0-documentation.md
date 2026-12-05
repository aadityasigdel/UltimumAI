# UAW Phase 0 Documentation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver an evidence-based, internally consistent Phase 0 product and engineering documentation foundation for UAW, without implementing application code.

**Architecture:** Keep the product a local-first Electron modular monolith using actual provider websites, with user-mediated provider workflows as the default. Keep local MCP execution independent, and make any provider automation capability opt-in, provider-specific, and disabled until permission and technical compatibility are verified.

**Tech Stack:** Documentation only; Markdown, Mermaid diagrams where useful, existing Git and PowerShell commands for validation. No packages or application scaffolding.

**Spec:** `docs/superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md`

## Global Constraints

- Actual provider websites are the intended reasoning interfaces; provider APIs are not the core integration.
- Users open and operate provider websites themselves; copying, importing, response capture, and tool-result handoff are user-mediated by default.
- Automated submission, extraction, and result insertion remain disabled unless provider-specific terms/permission and technical feasibility have both been verified.
- A human maintainer records permission evidence; only clear permission in applicable official terms or explicit written provider authorization is sufficient; ambiguity means disabled.
- Local MCP hosting and authorized tool execution are independent of website automation; the local permission engine, not model output, decides authorization.
- Provider credentials and cookies are never included in workspace exports. Project data is scoped and shared explicitly.
- Remote provider pages are untrusted content and receive no privileged Electron capabilities. Plugins and MCP servers are also untrusted inputs.
- Windows 11 x64 is the initial measured target; performance numbers remain provisional until the benchmark machine/runner is recorded.
- No substantial application implementation or dependency installation before the Phase 0 foundation is reviewed and approved.
- No push or publish. Preserve the existing repository and user work.
- Documentation distinguishes verified facts, proposals, blocked decisions, and untested assumptions; no planned feature is labeled implemented or completed without evidence.

## Review Focus

1. **Provider permission state:** a missing, stale, or ambiguous permission record must leave automation disabled. Pin this in the provider terms matrix and final cross-document review.
2. **Project and session isolation:** no project context or provider credentials may silently cross project/provider boundaries. Pin this in architecture, security, and requirement acceptance criteria.
3. **Tool authorization:** model-generated requests cannot grant themselves permission; local policy and any required user approval remain authoritative. Pin this in the tool protocol, permission model, and MCP requirements.
4. **Untrusted extensions and tool outputs:** plugin/MCP content must not gain privileged access or become trusted instructions. Pin this in plugin/MCP security controls and testing acceptance criteria.
5. **Status and traceability:** no planned or unverified capability may be reported as implemented, tested, or accepted. Pin this in the roadmap, phase tracker, completion report guidance, and final status audit.

---

### Task 1: Recording the repository audit and technical research

**Files:**
- Create: `docs/implementation/REPOSITORY_AUDIT.md`
- Create: `docs/architecture/TECHNICAL_RESEARCH.md`

**Interfaces:**
- Consumes: the baseline audit already performed for branch `main`, HEAD `40d7fd4`, remote `origin`, and the single tracked file `README.md`.
- Produces: a dated repository baseline and source-backed research register for all later documentation.

- [ ] **Step 1: Record the initial repository state**

  Include the root tree, branch, HEAD, initial clean status, remote presence, tracked/untracked/ignored files, README contents, and absence of manifests, `.gitignore`, application source, tests, and dependencies. State that the current docs/design file is subsequent task work, not part of the initial audit baseline.

- [ ] **Step 2: Record research findings and unresolved evidence**

  Cite official Electron, MCP, Node.js/SQLite, and named-provider terms sources with access date, relevant section, verified claim, and limitation. Cover the seven consumer products named in the brief. Mark jurisdiction/account variants and provider automation compatibility as not fully verified; do not infer permission from technical feasibility.

- [ ] **Step 3: Verify the recorded Git baseline**

  Run: `git status --short --branch; git log -1 --oneline; git remote -v; git ls-files --cached --others --exclude-standard; git status --short --ignored`

  Expected: output is accurately reflected in the audit, with current documentation changes distinguished from the initial baseline.

- [ ] **Step 4: Commit the audit and research records**

  ```text
  docs(audit): record repository baseline and technical research

  Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
  ```

### Task 2: Defining the product and traceable requirements

**Files:**
- Modify: `README.md`
- Create: `AGENTS.md`
- Create: `REQUIREMENTS.md`
- Create: `docs/product/PRODUCT_VISION.md`
- Create: `docs/product/USER_PERSONAS.md`
- Create: `docs/product/FEATURE_CATALOG.md`
- Create: `docs/product/USER_FLOWS.md`
- Create: `docs/product/UX_REQUIREMENTS.md`

**Interfaces:**
- Consumes: Task 1's audit and source register.
- Produces: stable requirement IDs in the format `REQ-<DOMAIN>-<NNN>`, referenced by architecture, roadmap, tests, and security documents.

- [ ] **Step 1: Define requirement domains and statuses**

  Organize functional and non-functional requirements across provider use, memory, context, skills, MCP, plugins, developer workspace, security/privacy, performance, accessibility, reliability, and compatibility. Each requirement definition uses a heading `### REQ-<DOMAIN>-<NNN> — <title>` and includes priority, rationale, dependencies, acceptance criteria, verification method, and implementation phase. Use MoSCoW priorities and explicitly flag provider-term-dependent requirements.

- [ ] **Step 2: Document product vision and personas**

  Describe target users and workflows as product hypotheses, not validated market research. Include goals, non-goals, differentiators, success measures, and the confirmed user-mediated provider baseline.

- [ ] **Step 3: Document feature catalog, user flows, and UX requirements**

  For each major feature, include user value, interactions, dependencies, and maturity. Cover provider setup, manual context handoff, conversation import, MCP setup/approval, skills, project creation, and permission review. Define navigation, accessibility, interaction, loading/error/empty states, and keyboard behavior. Mark provider automation as gated; do not present manual steps as temporary or as a failure.

- [ ] **Step 4: Update README and agent instructions**

  README covers product overview/vision, capabilities, website-not-API distinction, screenshots marked pending, proposed stack, supported platforms, prerequisites, installation/development/build/test status, configuration, local data/privacy, security reporting, documentation index, and current status. Because the repo has no app or scripts, explicitly label setup/build/test commands as not yet available instead of inventing them. `AGENTS.md` establishes project constraints, security, coding/test/documentation expectations, Git/dependency rules, definition of done, and reporting protocol.

- [ ] **Step 5: Validate requirement traceability**

  Run: `$ids = Get-ChildItem -LiteralPath . -Recurse -Filter *.md | Select-String -Pattern '^### REQ-[A-Z]+-[0-9]{3}\b' | ForEach-Object { [regex]::Match($_.Line, 'REQ-[A-Z]+-[0-9]{3}').Value }; $ids | Group-Object | Where-Object { $_.Count -gt 1 }`

  Expected: no output. Review each definition for all required fields and verify requirement references in product docs resolve to a defined ID.

- [ ] **Step 6: Commit product and requirement documents**

  ```text
  docs(product): define UAW vision and traceable requirements

  Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
  ```

### Task 3: Specifying architecture, data ownership, and contracts

**Files:**
- Create: `ARCHITECTURE.md`
- Create: `docs/architecture/SYSTEM_DESIGN.md`
- Create: `docs/architecture/DATA_MODEL.md`
- Create: `docs/architecture/PROCESS_ARCHITECTURE.md`
- Create: `docs/architecture/PROVIDER_ADAPTERS.md`
- Create: `docs/architecture/TOOL_BRIDGE.md`
- Create: `docs/architecture/MEMORY_SYSTEM.md`
- Create: `docs/architecture/CONTEXT_ENGINE.md`
- Create: `docs/architecture/PLUGIN_SYSTEM.md`
- Create: `docs/architecture/SKILLS_SYSTEM.md`
- Create: `docs/architecture/MCP_RUNTIME.md`
- Create: `docs/architecture/DATABASE_DESIGN.md`
- Create: `docs/architecture/IPC_CONTRACTS.md`
- Create: `docs/contracts/PROVIDER_CONTRACT.md`
- Create: `docs/contracts/TOOL_PROTOCOL.md`
- Create: `docs/contracts/MEMORY_CONTRACT.md`
- Create: `docs/contracts/PLUGIN_CONTRACT.md`
- Create: `docs/contracts/SKILL_FORMAT.md`
- Create: `docs/contracts/IPC_CONTRACT.md`

**Interfaces:**
- Consumes: Task 2's requirement IDs and Task 1's research.
- Produces: a consistent system/process/data architecture and versioned conceptual contracts; no source-code types are claimed to exist yet.

- [ ] **Step 1: Document system and process boundaries**

  Define architectural style, system context, components, process/deployment architecture, main process, local renderer, untrusted provider web contents, constrained runtime services, data flow, failure handling, extensibility, and trade-offs. Add Mermaid diagrams where they materially clarify trust boundaries, IPC, provider manual handoff, local MCP execution, and failure isolation.

- [ ] **Step 2: Document provider capability and permission records**

  Specify separate technical-capability and permission-evidence records, including capability levels `unsupported`, `manual`, `assisted`, and `best_effort`; permission status, evidence fields, human reviewer, recheck conditions, fail-closed behavior, manual fallback, and user-facing maturity claims. Detail provider session partitioning and remote-content isolation.

- [ ] **Step 3: Document MCP, tool bridge, and contract flow**

  Specify host/client responsibilities, STDIO and Streamable HTTP transports, discovery of tools/resources/prompts where supported, lifecycle, validation, authorization/approval/execution/audit/cancellation, sanitized results, duplicate protection, retry/timeout behavior, and user-mediated transfer. Keep automatic parse/submit/result insertion disabled by default.

- [ ] **Step 4: Document data model, memory, context, skills, plugins, and IPC**

  Define the workspaces, projects, providers/sessions, conversations/messages, memory/sources/versions, context capsules/sources, skills/versions, plugins/permissions, MCP servers/credentials/tools/executions, permission policies, attachments, snapshots, audit events, and migrations. Document ownership, project boundaries, provenance, retention/deletion, versioned context capsules, data-only skill behavior, plugin manifests/capabilities/lifecycle/hooks, and narrow typed IPC contracts. Mark SQLite driver, executable-plugin sandbox, and exact package boundaries as pending decisions where evidence is incomplete.

- [ ] **Step 5: Verify the isolation and authorization review focus**

  Check that every provider uses an isolated session, exports exclude credentials/cookies, context sharing is explicit, and no model-authored tool request can authorize itself. Cross-reference the affected `REQ-*` definitions.

- [ ] **Step 6: Commit architecture and contract documentation**

  ```text
  docs(architecture): specify UAW boundaries and contracts

  Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
  ```

### Task 4: Establishing security controls and architecture decisions

**Files:**
- Create: `SECURITY.md`
- Create: `docs/security/THREAT_MODEL.md`
- Create: `docs/security/SECURITY_CONTROLS.md`
- Create: `docs/security/PERMISSION_MODEL.md`
- Create: `docs/security/DATA_PRIVACY.md`
- Create: `docs/security/PLUGIN_SECURITY.md`
- Create: `docs/security/PROVIDER_ISOLATION.md`
- Create: `docs/decisions/ADR/ADR_TEMPLATE.md`
- Create: `docs/decisions/ADR/ADR-001-modular-monolith.md`
- Create: `docs/decisions/ADR/ADR-002-electron-desktop.md`
- Create: `docs/decisions/ADR/ADR-003-provider-websites.md`
- Create: `docs/decisions/ADR/ADR-004-provider-session-isolation.md`
- Create: `docs/decisions/ADR/ADR-005-basewindow-webcontentsview.md`
- Create: `docs/decisions/ADR/ADR-006-browser-mediated-tool-execution.md`
- Create: `docs/decisions/ADR/ADR-007-mcp-runtime.md`
- Create: `docs/decisions/ADR/ADR-008-sqlite-driver.md`
- Create: `docs/decisions/ADR/ADR-009-memory-retrieval.md`
- Create: `docs/decisions/ADR/ADR-010-plugin-isolation.md`
- Create: `docs/decisions/ADR/ADR-011-skills-format.md`
- Create: `docs/decisions/ADR/ADR-012-monorepo-package-management.md`
- Create: `docs/decisions/ADR/ADR-013-logging.md`
- Create: `docs/decisions/ADR/ADR-014-packaging.md`
- Create: `docs/decisions/ADR/ADR-015-backup-portability.md`

**Interfaces:**
- Consumes: Task 1's evidence and Task 3's boundaries/contracts.
- Produces: threat model, enforceable permission policy, and 15 decision records with explicit accepted/proposed/blocked status.

- [ ] **Step 1: Define threats and security controls**

  Cover remote content, prompt injection, confused deputy, invalid IPC sender, malicious MCP server/output, plugin compromise, path/symlink escape, command execution, secret/export leakage, cross-project data exposure, backup compromise, and provider session leakage. For each threat, record boundary, control, owner, and planned verification evidence.

- [ ] **Step 2: Define permission tiers and privacy handling**

  Document safe metadata, scoped read, controlled modification, development execution, sensitive operations, and denied-by-default unrestricted access. State that the local permission engine is authoritative and that user approval does not imply provider permission for website automation.

- [ ] **Step 3: Write ADRs using evidence-sensitive statuses**

  Cover all 15 named decisions. Each record includes status, context, decision/proposal, alternatives, advantages/disadvantages, security implications, consequences, and references. Use `Proposed` or `Needs prototype` rather than claiming certainty for WebContentsView, SQLite driver, plugin isolation, packaging, and backup details still awaiting validation.

- [ ] **Step 4: Verify the provider automation gate and extension boundary**

  For each named provider, record a current evidence state and reviewed scope; an unknown, ambiguous, stale, or unreviewed condition must map to disabled automation. Confirm no plugin or MCP server gets unrestricted Electron/main-process access and no plugin/skill text runs as code.

- [ ] **Step 5: Commit security and ADR documentation**

  ```text
  docs(security): define trust boundaries and decision records

  Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
  ```

### Task 5: Defining roadmap, quality, and contribution workflows

**Files:**
- Create: `ROADMAP.md`
- Create: `MEMORY.md`
- Create: `CONTRIBUTING.md`
- Create: `CHANGELOG.md`
- Create: `docs/testing/TEST_STRATEGY.md`
- Create: `docs/testing/UNIT_TESTING.md`
- Create: `docs/testing/INTEGRATION_TESTING.md`
- Create: `docs/testing/E2E_TESTING.md`
- Create: `docs/testing/SECURITY_TESTING.md`
- Create: `docs/testing/PROVIDER_COMPATIBILITY.md`
- Create: `docs/testing/PERFORMANCE_BENCHMARKS.md`
- Create: `docs/implementation/IMPLEMENTATION_PLAN.md`
- Create: `docs/implementation/PHASE_TRACKER.md`
- Create: `docs/implementation/DEVELOPMENT_LOG.md`
- Create: `docs/implementation/KNOWN_LIMITATIONS.md`
- Create: `docs/implementation/RELEASE_CHECKLIST.md`

**Interfaces:**
- Consumes: requirements, architecture, security controls, ADR status.
- Produces: task IDs in the format `TASK-P<phase>-<NNN>`, dependency-aware phase plan, verification strategy, and accurate initial project memory. Define task headings as `### TASK-P<phase>-<NNN> — <title>`.

- [ ] **Step 1: Create phase roadmap and task registry**

  Cover phases 0-10 from the master prompt. Each phase/task records objective, scope, ID, requirement links, dependencies, priority/status, deliverables, test evidence, acceptance/exit criteria, risk, and deferred work. Start all future phases as `Not started`; label Phase 0 documentation work `In progress` until Task 6 is accepted.

- [ ] **Step 2: Define testing and quality gates**

  Cover unit, integration, provider compatibility, security, E2E, performance, Windows packaging, migration, backup/recovery, and accessibility. Provider compatibility tests must assert truthful capability status and manual fallback; performance targets remain provisional until the measured reference machine is recorded.

- [ ] **Step 3: Define contributor and release guidance**

  Document Windows development prerequisites as known/unknown without inventing commands, branch/Conventional Commit guidance, pull-request and review expectations, coding/documentation standards, safe Git preflight, dependency review, security/reporting expectations, release signing/update decisions, and checks required before claiming a release-ready capability.

- [ ] **Step 4: Record actual status and limitations**

  MEMORY, CHANGELOG, DEVELOPMENT_LOG, PHASE_TRACKER, and KNOWN_LIMITATIONS contain only verified repository and documentation progress. Identify `main` and baseline commit `40d7fd4`; do not claim application features, tests, or phases are complete. Start CHANGELOG with an `Unreleased` section; record only completed documentation changes and define the planned versioning policy without fabricating a release.

- [ ] **Step 5: Verify roadmap and tool authorization review focus**

  Check that read-only, project-scoped MCP tools are the first proposed implementation slice; modifications, terminal execution, and external side effects require later review. Confirm that every phase exit criterion links to a requirement and a test/evidence method.

- [ ] **Step 6: Commit roadmap and engineering guidance**

  ```text
  docs(project): add roadmap testing and contributor guidance

  Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
  ```

### Task 6: Reviewing the complete documentation package

**Files:**
- Review: all files listed in Tasks 1-5
- Modify: any documentation that fails cross-document checks

**Interfaces:**
- Consumes: all authored documentation and the approved Phase 0 design.
- Produces: a consistency-reviewed package, verified Markdown references, and a final initialization report.

- [ ] **Step 1: Check completeness and empty files**

  Run: `Get-ChildItem -LiteralPath . -Recurse -Filter *.md | Where-Object { $_.Length -eq 0 }`

  Expected: no empty Markdown documents.

- [ ] **Step 2: Check requirement/task ID uniqueness**

  Run: `$ids = Get-ChildItem -LiteralPath . -Recurse -Filter *.md | Select-String -Pattern '^### (REQ-[A-Z]+-[0-9]{3}|TASK-P[0-9]{1,2}-[0-9]{3})\b' | ForEach-Object { [regex]::Match($_.Line, '(REQ-[A-Z]+-[0-9]{3}|TASK-P[0-9]{1,2}-[0-9]{3})').Value }; $ids | Group-Object | Where-Object { $_.Count -gt 1 }`

  Expected: no output. Confirm every task ID and requirement reference resolves to one definition.

- [ ] **Step 3: Check local links and source citations**

  Run this PowerShell check from the repository root; expected output is empty:

  ```powershell
  Get-ChildItem -LiteralPath . -Recurse -Filter *.md | ForEach-Object {
    $source = $_
    $text = Get-Content -LiteralPath $source.FullName -Raw
    [regex]::Matches($text, '\[[^\]]+\]\(([^)]+)\)') | ForEach-Object {
      $target = $_.Groups[1].Value
      if ($target -notmatch '^(https?://|mailto:|#|[A-Za-z][A-Za-z0-9+.-]*:)') {
        $relative = $target.Split('#')[0]
        if ($relative -and -not (Test-Path -LiteralPath (Join-Path $source.DirectoryName $relative))) {
          '{0}: {1}' -f $source.FullName, $target
        }
      }
    }
  }
  ```

  Then confirm all external technical/legal claims have official sources and access dates, and no provider permission is inferred from an unverified technical capability.

- [ ] **Step 4: Run the five-item review-focus audit**

  Confirm provider gate fail-closed behavior; project/session and secret isolation; local authority over tool execution; constrained plugin/MCP boundaries; and truthful status/traceability across requirements, roadmap, memory, changelog, and completion report.

- [ ] **Step 5: Perform the independent principal-architect consistency review**

  Review for contradictions, unsupported assumptions, missing security controls, circular dependencies, requirements without acceptance criteria/tests, inaccurate implementation status, and drift from the approved design. Fix any finding in the smallest owning document and re-run affected checks.

- [ ] **Step 6: Report and stop for foundation review**

  Report actual files, findings, sources, validation commands/results, Git status/HEAD, unverified risks, and the recommended first implementation batch. Do not start that batch, push, publish, or report Phase 0 accepted until the user reviews and approves the documentation foundation.
