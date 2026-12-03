# Product requirements

**Baseline:** UAW Phase 0 product requirements

**Source of truth:** the approved foundation design, Task 1 audit/research, and the product documents in `docs/product/`.

**Implementation status:** this repository contains documentation only; none of these requirements is implemented or verified by application tests.

## How to read this document

Requirement IDs are stable references in the format `REQ-<DOMAIN>-<NNN>`. Do not reuse, renumber, or duplicate an ID. If a requirement is retired, retain its entry and mark it `Deferred` or `Retired` with a rationale. Product, architecture, roadmap, security, test, and implementation documents should reference these IDs rather than copying definitions.

Every definition includes a MoSCoW priority, status, implementation phase, provider-term dependency, rationale, dependencies, acceptance criteria, and a verification method.

### Priority vocabulary

- **Must:** required to satisfy the product baseline for its planned phase.
- **Should:** important; a documented reason is required to defer it.
- **Could:** useful if it fits without weakening Must requirements.
- **Won't (this baseline):** explicitly outside the current product baseline; not a promise for a later release.

### Status vocabulary

- **Baseline:** accepted as a product requirement by the approved design; not a statement of implementation.
- **Proposed:** needs product-owner review before it becomes binding.
- **Gated:** must remain disabled until named evidence and feasibility gates pass.
- **Blocked:** not eligible for implementation until its stated prerequisite is met.
- **Deferred:** intentionally assigned to a later phase.
- **Implemented / Verified:** reserved for evidence-backed implementation tracking; not currently assigned to any requirement.

### Phase vocabulary

- **P0 — Foundation:** define, link, and review documentation; no application code.
- **P1 — Secure shell:** establish the desktop shell, trust boundaries, provider website access, and project foundation.
- **P2 — Local workflows:** add project-scoped context, memory, skills, import, and read-only MCP workflows.
- **P3 — Expanded integrations:** consider broader developer workflows and optional provider-specific automation only after its gates.
- **P4 — Compatibility expansion:** evaluate additional operating systems/architectures after the Windows 11 x64 baseline.

These are sequencing labels, not schedules or claims of delivery. The requirement baseline is approved in the [foundation design](docs/superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md); technical evidence and open questions are in the [research register](docs/architecture/TECHNICAL_RESEARCH.md).

## Provider use

### REQ-PROV-001 — Keep provider websites as reasoning interfaces

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1
- **Provider-term-dependent:** No for this architectural boundary; provider terms still apply to users' own provider accounts.
- **Rationale:** The product explicitly centers actual provider websites rather than making provider APIs its core.
- **Dependencies:** None.
- **Acceptance criteria:** Product architecture and user flows use the provider's actual website for reasoning; no provider API is required for core chat; provider websites are not described as native UAW MCP clients.
- **Verification method:** Review architecture, provider flows, and dependency/service boundaries against this requirement.

### REQ-PROV-002 — Support user-mediated provider workflows

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1–P2
- **Provider-term-dependent:** No product-defined automation permission gate; provider-specific terms remain applicable to the user's own website use.
- **Rationale:** UAW must deliver useful workflow value without website automation.
- **Dependencies:** REQ-PROV-001, REQ-CTX-001.
- **Acceptance criteria:** For each supported provider, users can operate the website themselves and manually transfer a prepared prompt/context and reviewed result; the manual workflow is presented as a complete, first-class path, not a temporary fallback.
- **Verification method:** Walk the documented provider setup and handoff flow for all named providers; later, conduct usability tests with automation unavailable.

### REQ-PROV-003 — Isolate provider sessions

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1
- **Provider-term-dependent:** No; this is a local session-isolation requirement.
- **Rationale:** Provider authentication state must not leak between providers or into project exports.
- **Dependencies:** REQ-SEC-002, REQ-COMPAT-001.
- **Acceptance criteria:** Each provider session has an independently owned storage partition; one provider's cookies/session state cannot be read from another provider context or bundled in project exports; logout/clear-data behavior is documented and testable.
- **Verification method:** Security design review and automated integration tests proving cross-provider storage isolation and cleanup.

### REQ-PROV-004 — Gate provider automation per capability

- **Priority:** Must
- **Status:** Gated
- **Phase:** P3
- **Provider-term-dependent:** **Yes — exact provider, account/service scope, jurisdiction, behavior, and current terms or explicit written authorization.**
- **Rationale:** Published consumer terms and provider-specific policies differ; technical feasibility never implies permission.
- **Dependencies:** REQ-PROV-005, REQ-SEC-001, REQ-REL-003.
- **Acceptance criteria:** Submission, automated extraction, and result insertion are independently disabled by default per provider/capability. Enablement requires both a human-reviewed, current permission record for the exact use and a demonstrated technical compatibility record. Missing, stale, ambiguous, or conflicting evidence keeps that capability disabled; manual operation remains available.
- **Verification method:** Review the evidence record and test denial behavior for each missing/failed gate; test independent capabilities and providers separately.

### REQ-PROV-005 — Record provider permission evidence

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P0–P3
- **Provider-term-dependent:** **Yes — evidence content is provider- and capability-specific.**
- **Rationale:** Permission decisions need human accountability, source traceability, and re-review when terms change; permission and technical capability must remain distinct records.
- **Dependencies:** None.
- **Acceptance criteria:** The permission record captures provider, capability/use case, region/jurisdiction, account/service scope, official source or written authorization, version/effective date where available, review date, human reviewer, restrictions, and permission state. A separate technical-capability record captures feasibility evidence and is linked to the permission record; neither record substitutes for the other. A human maintainer—not the application, agent, or model—owns the permission determination.
- **Verification method:** Audit each provider/capability record for required fields, source traceability, reviewer, and disabled-by-default handling.

## Memory

### REQ-MEM-001 — Scope memory to its owning project

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No.
- **Rationale:** Project memory must not silently cross-contaminate unrelated workspaces.
- **Dependencies:** REQ-WORK-001, REQ-SEC-002.
- **Acceptance criteria:** Every memory item has an explicit project scope; retrieval and export return only items authorized for the active project unless the user explicitly shares them.
- **Verification method:** Integration tests with two projects, including retrieval, search, and export isolation cases.

### REQ-MEM-002 — Preserve memory provenance and edits

- **Priority:** Should
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No.
- **Rationale:** Users need to understand where remembered information came from and correct it.
- **Dependencies:** REQ-MEM-001, REQ-CTX-002.
- **Acceptance criteria:** A memory item exposes its origin/source, creation or import time, and user edits; users can inspect, correct, and delete an item, with deletion reflected in subsequent retrieval.
- **Verification method:** Data-model review and tests covering source attribution, edit, deletion, and retrieval after deletion.

### REQ-MEM-003 — Keep provider authentication outside workspace exports

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1–P2
- **Provider-term-dependent:** No; local privacy constraint.
- **Rationale:** Exporting useful project data must not expose provider credentials or cookies.
- **Dependencies:** REQ-PROV-003, REQ-SEC-003.
- **Acceptance criteria:** Workspace export schemas exclude provider cookies, tokens, and session databases; export review rejects or redacts secret-bearing fields before writing an archive.
- **Verification method:** Schema review plus seeded-secret export tests confirming that no secret appears in archive contents or logs.

## Context

### REQ-CTX-001 — Prepare reviewable context capsules

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No.
- **Rationale:** Context assembly is a core user-mediated value when the provider website is operated manually.
- **Dependencies:** REQ-WORK-001, REQ-MEM-001.
- **Acceptance criteria:** A user can select project-scoped context, inspect the assembled content and sources, edit it, and copy/export it for manual use with a provider. Nothing is submitted automatically by this requirement.
- **Verification method:** Workflow tests for selection, source inspection, editing, copy/export, and project-scope enforcement.

### REQ-CTX-002 — Preserve source attribution in imported context

- **Priority:** Should
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No for user-initiated import; automated retrieval is covered by REQ-PROV-004.
- **Rationale:** Context and memory are more trustworthy when users can distinguish source material from generated or edited summaries.
- **Dependencies:** REQ-MEM-002, REQ-PROV-002.
- **Acceptance criteria:** Imported items retain available source/provider, project, time, and user-provided attribution; UAW labels inferred or missing metadata instead of presenting it as verified.
- **Verification method:** Import tests with complete, partial, and absent metadata; verify display labels and persisted provenance.

### REQ-CTX-003 — Require user review before provider handoff

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** **Yes for any automated handoff; manual copy by the user is the baseline.**
- **Rationale:** Users need control over sensitive context and the exact content sent to a provider.
- **Dependencies:** REQ-CTX-001, REQ-PROV-002.
- **Acceptance criteria:** The user can inspect/edit a complete handoff payload before copying or using it; no project context is automatically submitted or inserted into a provider page by default.
- **Verification method:** UI workflow tests and event/IPC review demonstrating an explicit user action and no implicit submission path.

## Skills

### REQ-SKL-001 — Treat skills as reviewed data

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No.
- **Rationale:** Skills are reusable instructions, not trusted executable extensions.
- **Dependencies:** REQ-SEC-001.
- **Acceptance criteria:** Markdown/instruction skills cannot execute code or grant permissions; their source and content can be inspected before use.
- **Verification method:** Architecture review and tests confirming the skill loader/rendering path does not invoke skill content as code.

### REQ-SKL-002 — Make skill use user-controlled

- **Priority:** Should
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No for user-selected rendering; provider-specific automated interaction remains gated by REQ-PROV-004.
- **Rationale:** Users should understand and control which reusable instructions enter a provider conversation.
- **Dependencies:** REQ-SKL-001, REQ-CTX-003.
- **Acceptance criteria:** Users can inspect, select, deselect, and edit skill text before it is included in a context capsule; selected skills are identified in the handoff preview.
- **Verification method:** UI and data-flow tests for selection state, preview, and omission of deselected skills.

### REQ-SKL-003 — Track skill source and scope

- **Priority:** Should
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No.
- **Rationale:** Imported or shared instructions need provenance and a clear project/global scope.
- **Dependencies:** REQ-MEM-001, REQ-CTX-002.
- **Acceptance criteria:** Each skill has a source and declared scope; project-scoped skills are not automatically available in another project.
- **Verification method:** Data-model and cross-project retrieval tests.

## MCP and local tools

### REQ-MCP-001 — Implement UAW as the MCP host

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No; MCP availability does not imply provider website integration.
- **Rationale:** Local MCP tools are a separate integration path and must not be conflated with provider website automation.
- **Dependencies:** REQ-SEC-001, REQ-SEC-002.
- **Acceptance criteria:** UAW owns MCP connection lifecycle, server/tool discovery, schema validation, authorization, approval, cancellation, output handling, and audit records; provider websites are not described as MCP clients.
- **Verification method:** Architecture review and protocol integration tests against a local test server.

### REQ-MCP-002 — Limit the first MCP slice to read-only project-scoped tools

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No.
- **Rationale:** A narrow initial scope reduces risk while proving the host and permission boundary.
- **Dependencies:** REQ-MCP-001, REQ-WORK-001, REQ-SEC-002.
- **Acceptance criteria:** Initial tools are read-only and bound to an explicitly selected project; file modification, terminal execution, and external side effects are unavailable in this slice.
- **Verification method:** Tool inventory and negative tests proving disallowed write/command/side-effect tools cannot be invoked.

### REQ-MCP-003 — Require approval for sensitive local actions

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P2–P3
- **Provider-term-dependent:** No.
- **Rationale:** A model or remote server must not exercise local authority without user-controlled policy.
- **Dependencies:** REQ-MCP-001, REQ-SEC-002.
- **Acceptance criteria:** Sensitive actions are denied unless the trusted local policy permits them and the required explicit user approval is recorded; approval names the action and scope; cancellation prevents pending work where technically possible.
- **Verification method:** Authorization tests for allow, deny, altered scope, cancel, and expired approval paths.

### REQ-MCP-004 — Sanitize and audit tool results

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No; automatic return to a provider is separately gated.
- **Rationale:** Tool outputs may contain secrets, hostile instructions, or data outside the active project.
- **Dependencies:** REQ-MCP-001, REQ-SEC-003, REQ-CTX-003.
- **Acceptance criteria:** Tool result previews identify source and scope, apply defined redaction/sanitization, and are auditable; provider handoff remains user-reviewed and manual unless REQ-PROV-004 passes.
- **Verification method:** Tests with secret-bearing, oversized, malformed, and prompt-injection-like outputs; inspect audit events and handoff path.

## Plugins

### REQ-PLUG-001 — Declare plugin capabilities

- **Priority:** Should
- **Status:** Baseline
- **Phase:** P3
- **Provider-term-dependent:** No.
- **Rationale:** Users and the host need to understand the resources an extension requests.
- **Dependencies:** REQ-SEC-002.
- **Acceptance criteria:** An extension manifest declares identity, version, capabilities, and requested access; undeclared capabilities are denied.
- **Verification method:** Schema validation and negative tests for malformed or undeclared capabilities.

### REQ-PLUG-002 — Keep skills separate from executable plugins

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P2–P3
- **Provider-term-dependent:** No.
- **Rationale:** Instruction content must not acquire code privileges by being installed as a skill.
- **Dependencies:** REQ-SKL-001, REQ-PLUG-001.
- **Acceptance criteria:** The data-only skill path is distinct from any future plugin runtime; skills cannot load executable plugin modules or access host APIs.
- **Verification method:** Code-boundary review and tests of import/loader paths.

### REQ-PLUG-003 — Block executable plugins until isolation is proven

- **Priority:** Must
- **Status:** Blocked
- **Phase:** P3
- **Provider-term-dependent:** No.
- **Rationale:** A separate process alone does not demonstrate adequate isolation for untrusted code.
- **Dependencies:** REQ-PLUG-001, REQ-SEC-001.
- **Acceptance criteria:** Executable plugins remain unavailable until OS-enforced isolation, capability restrictions, lifecycle/update controls, and hostile-plugin tests are reviewed and approved.
- **Verification method:** Security architecture review, isolation tests, and explicit release-gate evidence before enabling any executable plugin.

## Developer workspace

### REQ-WORK-001 — Create explicitly scoped projects

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1
- **Provider-term-dependent:** No.
- **Rationale:** Projects organize local conversations, memory, skills, and tools without implicit cross-project sharing.
- **Dependencies:** REQ-SEC-002.
- **Acceptance criteria:** A user can create, name, open, and archive a project; project-owned data and MCP permissions carry the project identifier and are not globally visible by default.
- **Verification method:** Project lifecycle and two-project isolation tests.

### REQ-WORK-002 — Keep developer integrations project-scoped

- **Priority:** Should
- **Status:** Baseline
- **Phase:** P3
- **Provider-term-dependent:** No; local filesystem/Git operations require their own local authorization.
- **Rationale:** Developer workflows can expose or alter sensitive files and must not escape the selected project.
- **Dependencies:** REQ-WORK-001, REQ-SEC-002, REQ-MCP-002.
- **Acceptance criteria:** Any future repository/filesystem integration resolves and displays its project root, rejects path traversal/symlink escape, and does not access another project unless explicitly granted.
- **Verification method:** Filesystem boundary tests including traversal, symlink, case-variation, and cross-project attempts.

### REQ-WORK-003 — Make export and sharing explicit

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P2
- **Provider-term-dependent:** No.
- **Rationale:** Local-first storage does not mean data may be shared implicitly.
- **Dependencies:** REQ-WORK-001, REQ-MEM-003, REQ-SEC-003.
- **Acceptance criteria:** Export/share actions identify included project data and destination before execution; provider session data and secrets are excluded.
- **Verification method:** Export preview tests and seeded-secret exclusion tests.

## Security and privacy

### REQ-SEC-001 — Isolate remote and untrusted content

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1–P3
- **Provider-term-dependent:** No.
- **Rationale:** Provider pages and third-party content must not gain privileged application capabilities.
- **Dependencies:** REQ-COMPAT-001.
- **Acceptance criteria:** Remote provider pages receive no Node integration or privileged preload bridge; context isolation and renderer sandboxing are enabled; navigation, popups, permissions, and IPC senders are constrained and validated.
- **Verification method:** Electron security checklist review plus adversarial integration tests for navigation, popup, permission, and IPC-origin cases.

### REQ-SEC-002 — Enforce local least-privilege authorization

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1–P3
- **Provider-term-dependent:** No.
- **Rationale:** Models, plugins, and MCP servers are untrusted requesters and cannot authorize their own access.
- **Dependencies:** REQ-WORK-001.
- **Acceptance criteria:** Local policy checks identity, project, capability, and scope before sensitive operations; default is deny; user approval cannot expand beyond the displayed request; decisions are auditable.
- **Verification method:** Threat-model review and authorization tests for denial, scope mismatch, escalation, and audit completeness.

### REQ-SEC-003 — Protect secrets and sensitive local data

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1–P2
- **Provider-term-dependent:** No.
- **Rationale:** Provider sessions and local projects can contain credentials and confidential material.
- **Dependencies:** REQ-PROV-003, REQ-MEM-003.
- **Acceptance criteria:** Secrets are not written to ordinary logs, project exports, or provider handoffs without explicit user review; storage, redaction, deletion, and retention boundaries are documented before implementation.
- **Verification method:** Data-flow review, secret-scanning, and seeded-secret tests across logs, exports, and handoff previews.

### REQ-SEC-004 — Threat-model untrusted inputs and boundary failures

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1–P3
- **Provider-term-dependent:** No.
- **Rationale:** Prompt injection, malicious servers, malformed imports, path escape, and confused-deputy behavior cross multiple trust boundaries.
- **Dependencies:** REQ-SEC-001, REQ-SEC-002, REQ-MCP-004, REQ-WORK-002.
- **Acceptance criteria:** Threat models cover remote pages, imports, MCP servers, skills/plugins, secrets, project boundaries, and local side effects; mitigations have corresponding tests or are clearly recorded as unresolved release blockers.
- **Verification method:** Security review traces each threat to a control, test, owner, and unresolved-risk state.

## Performance

### REQ-PERF-001 — Measure performance on a recorded baseline

- **Priority:** Should
- **Status:** Baseline
- **Phase:** P1–P2
- **Provider-term-dependent:** No.
- **Rationale:** Performance claims are meaningful only with a reproducible machine and workload.
- **Dependencies:** REQ-COMPAT-001.
- **Acceptance criteria:** Before publishing performance budgets, record Windows edition/build, CPU, RAM, storage, app/runtime versions, workload, sample count, and percentile method; label targets provisional until measured.
- **Verification method:** Review benchmark report for complete environment, repeatable workloads, and separately reported measured results versus targets.

### REQ-PERF-002 — Keep interactive work responsive

- **Priority:** Should
- **Status:** Proposed
- **Phase:** P1–P2
- **Provider-term-dependent:** No.
- **Rationale:** Blocking local work can make context preparation and tool review unusable.
- **Dependencies:** REQ-PERF-001, REQ-REL-001.
- **Acceptance criteria:** Expensive local work does not block the UI thread; loading/progress and cancellation behavior are defined for long-running work; numeric latency budgets are proposed only after baseline measurement and product review.
- **Verification method:** UI responsiveness profiling under documented representative workloads plus cancellation tests.

## Accessibility

### REQ-ACCESS-001 — Support keyboard operation

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1–P2
- **Provider-term-dependent:** No.
- **Rationale:** Core workflows must not require pointer-only interaction.
- **Dependencies:** None.
- **Acceptance criteria:** All UAW navigation, dialogs, forms, menus, approval prompts, and handoff actions are keyboard reachable; focus order is logical and visible; Escape and standard activation keys behave consistently.
- **Verification method:** Keyboard-only walkthrough and automated accessibility checks on each core flow.

### REQ-ACCESS-002 — Expose accessible semantics and feedback

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1–P2
- **Provider-term-dependent:** No; UAW-owned interface only.
- **Rationale:** Screen-reader and assistive-technology users need names, roles, state, and actionable feedback.
- **Dependencies:** None.
- **Acceptance criteria:** Interactive controls expose labels/roles/states; status, error, and approval changes are announced; color is not the sole means of communicating meaning.
- **Verification method:** Semantic accessibility audit and screen-reader walkthrough of project creation, import, and approval.

### REQ-ACCESS-003 — Respect text scaling and reduced motion

- **Priority:** Should
- **Status:** Baseline
- **Phase:** P1–P2
- **Provider-term-dependent:** No.
- **Rationale:** Users need readable content and control over motion/visual density.
- **Dependencies:** None.
- **Acceptance criteria:** UAW-owned UI supports text enlargement without clipped primary actions and honors reduced-motion preferences; focus and state remain clear without animation.
- **Verification method:** UI checks at enlarged text settings and reduced-motion mode across core screens.

## Reliability

### REQ-REL-001 — Explain loading, empty, and error states

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1–P2
- **Provider-term-dependent:** No.
- **Rationale:** Local errors, disconnected services, and empty projects should have understandable, recoverable outcomes.
- **Dependencies:** REQ-ACCESS-002.
- **Acceptance criteria:** Each core workflow defines initial/loading, empty, success, recoverable error, and unavailable states; messages state what happened and a safe next action without exposing secrets.
- **Verification method:** State-by-state UI tests and content review for each core workflow.

### REQ-REL-002 — Recover safely from interrupted local work

- **Priority:** Should
- **Status:** Baseline
- **Phase:** P1–P2
- **Provider-term-dependent:** No.
- **Rationale:** A desktop app may close or fail during imports, edits, or tool execution.
- **Dependencies:** REQ-SEC-003, REQ-MCP-003.
- **Acceptance criteria:** Persistence and transaction boundaries are explicit; interrupted operations do not silently duplicate or partially apply user-visible changes; the user can identify and retry or discard recoverable work.
- **Verification method:** Fault-injection tests for process interruption during supported write operations and import/tool workflows.

### REQ-REL-003 — Revalidate provider permission evidence

- **Priority:** Must
- **Status:** Gated
- **Phase:** P3
- **Provider-term-dependent:** **Yes — current provider terms, scope, and capability.**
- **Rationale:** Terms and provider UI behavior can change after an initial review.
- **Dependencies:** REQ-PROV-004, REQ-PROV-005.
- **Acceptance criteria:** Each automated capability has a review date and re-review trigger; stale, changed, or unresolved evidence returns the capability to disabled pending human review.
- **Verification method:** Simulate expired/changed records and verify fail-closed behavior and audit history.

## Compatibility

### REQ-COMPAT-001 — Establish Windows 11 x64 as the measured baseline

- **Priority:** Must
- **Status:** Baseline
- **Phase:** P1
- **Provider-term-dependent:** No.
- **Rationale:** The initial platform is explicit, while its runtime/packaging compatibility remains to be demonstrated.
- **Dependencies:** None.
- **Acceptance criteria:** Product documentation identifies Windows 11 x64 as the planned primary target, not a currently supported platform; implementation decisions record tested OS build, architecture, Electron and bundled Node versions, and packaging result.
- **Verification method:** Review the compatibility matrix and repeatable packaging/launch checks on a recorded Windows 11 x64 environment.

### REQ-COMPAT-002 — Treat other platforms as unverified targets

- **Priority:** Could
- **Status:** Deferred
- **Phase:** P4
- **Provider-term-dependent:** No.
- **Rationale:** Portability is desirable but cannot be claimed before testing platform-specific security and packaging behavior.
- **Dependencies:** REQ-COMPAT-001.
- **Acceptance criteria:** macOS, Linux, and non-x64 support are described as unverified compatibility targets until dedicated build, security, accessibility, and regression evidence exists.
- **Verification method:** Documentation review and platform-specific CI/test evidence before any support claim.

### REQ-COMPAT-003 — Version local data and integration contracts

- **Priority:** Should
- **Status:** Baseline
- **Phase:** P1–P2
- **Provider-term-dependent:** No.
- **Rationale:** Local schemas and MCP/provider capability boundaries may evolve independently and need explicit compatibility behavior.
- **Dependencies:** REQ-WORK-001, REQ-MCP-001.
- **Acceptance criteria:** Persisted schema and cross-process contracts carry versions; migrations validate source/target versions and fail safely with recovery guidance for unsupported data.
- **Verification method:** Migration tests for supported upgrades, malformed versions, and recovery from unsupported versions.

## Traceability note

Product docs cite these stable IDs. Architecture, roadmap, security, test, and implementation documents should add references as they are created. A reference is not proof of implementation; only evidence-backed status changes may mark a requirement implemented or verified.
