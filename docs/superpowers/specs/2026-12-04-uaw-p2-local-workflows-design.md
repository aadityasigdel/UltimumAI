# UAW P2 Local Workflows Design

**Status:** Draft for review
**Date:** 2026-12-04
**Approved parent spec:** [Phase 0 Foundation Design](2026-12-03-uaw-phase-0-foundation-design.md)
**P1 foundation:** [P1 Foundation Design](2026-12-04-uaw-p1-foundation-design.md)

## Intent

Build P2 as one project-scoped local workflow foundation:

- reviewable context capsules;
- imported conversation/messages and explicit source attribution;
- project memory with immutable revisions;
- data-only Markdown skills;
- manual copy/export handoff; and
- a gated read-only MCP test host that cannot write, execute commands, or cause external side effects.

P2 makes actual provider websites useful without automatic submission or extraction.

## Approaches

### A. Provider-mediated P2

Add provider scraping, response capture, and automatic handoff alongside context features.

Rejected because provider automation remains independently permission-gated and P2 must prove local workflows without provider permission evidence.

### B. Memory-first P2

Implement memory and retrieval before context, skills, imports, and MCP.

Rejected as the complete P2 slice because context capsules and explicit handoff are the user-visible integration contract and need to be built with memory and skill provenance together.

### C. Unified local workflow P2

Implement project-scoped context, memory, imported conversations, data-only skills, manual handoff, and the MCP host as one verified local foundation.

Selected for P2. MCP execution remains separately gated and may remain disabled while context, memory, skills, and manual handoff work.

## Goals

- Create immutable context capsule revisions from explicit project sources.
- Import provider conversations and other text only through explicit user input.
- Preserve source/provider, project, time, actor, and available metadata.
- Label missing or inferred metadata as unknown or inferred.
- Store memory items with project scope and immutable edit revisions.
- Exclude deleted memory items and their derived index entries from future retrieval and capsules.
- Import, inspect, select, edit, and deselect data-only skills.
- Pin exact skill revisions and text snapshots in context capsules.
- Render a complete handoff preview with provenance and sensitive-content warnings.
- Copy or export only after an explicit user action.
- Let the user manually transfer content to an actual provider website.
- Add a local MCP host with STDIO and conceptual Streamable HTTP support.
- Keep the first executable tools read-only and project-scoped.
- Keep remote MCP endpoints disabled until a separate outbound data-disclosure approval is implemented and verified.
- Treat MCP/server/skill/model/imported content as untrusted data.

## Non-goals

- Provider website submission, form filling, response extraction, or result insertion.
- Provider APIs as the core integration.
- Autonomous provider capture or automatic background imports.
- Executable plugins.
- Terminal execution, file modification, credential access, external network tools, or external side effects.
- Remote MCP server activation in P2.
- Advanced ranking or semantic memory retrieval.
- Cross-project memory visibility except explicit export/share.

## Context capsules

Each capsule revision belongs to one project and captures:

- owned project ID;
- ordered source references and immutable source revisions;
- selected memory revision IDs;
- selected skill version IDs and exact instruction snapshots;
- assembled handoff text;
- user edits;
- review state;
- source/provider attribution;
- creation time;
- export/copy outcome as a separate audit event, never provider submission.

Later edits create a new revision. Copy/export uses the exact reviewed snapshot. Deleting or changing a source does not silently rewrite an existing capsule.

When a source is deleted, P2 redacts the deleted source content from every existing capsule revision that contains it. The capsule revision remains as an audit and provenance record: source identity, revision reference, deletion state, and remaining non-deleted content stay visible. Copy/export may not include redacted deleted content.

The user may include project messages, memory items, imported conversation content, attachments, and selected skills. Inclusion remains explicit. Cross-project data requires a user-visible export/import or share operation.

Before copying, the UI shows the complete text, sources, selected skills, omitted/truncated data, and known sensitive fields. Only an explicit copy/export action completes the handoff step.

## Imported conversations

The first import format is plain text or pasted conversation content with optional provider name and source metadata. No DOM scraping or automatic provider capture is part of P2.

Each imported message records:

- project ownership;
- origin or provider label;
- available timestamp;
- actor/speaker;
- user-provided attribution;
- import provenance;
- raw content or bounded content snapshot;
- missing/inferred metadata labels.

Imported provider content is never claimed as directly captured unless the implementation implements an explicitly gated, proven capability later.

Imported text and Markdown are inert display data. P2 escapes or renders them as plain/sanitized content, enforces input and rendered-size bounds, and never injects HTML, scripts, links, host instructions, or executable markup.

## Memory

Memory items have one project owner or an explicitly declared global scope. P2 begins with project memory; global memory remains outside P2.

An item includes:

- project ID;
- origin/source;
- available attribution and time;
- immutable version history;
- current text;
- user edit actor and time;
- deletion lifecycle state.

Retrieval is project-scoped at the service boundary, not only in the renderer. Deleted items are excluded from future retrieval and capsule assembly. Derived FTS entries follow deletion.

Memory export is explicit and previewed. It must exclude provider cookies, tokens, session databases, and MCP credentials.

## Data-only skills

A skill is a Markdown/instruction package with metadata:

- stable skill ID;
- display name;
- revision;
- source/publisher;
- declared project scope;
- import/update attribution;
- instruction content.

Skill content is never interpreted or executed. It cannot request permissions, invoke tools, alter policy, or expose APIs. It can only be inspected, selected, edited for inclusion, deselected, imported, updated, or deleted.

P2 includes project-scoped skills only. Workspace-global skills are deferred until a later scope explicitly adds them.

Selection pins the exact skill revision and a rendered instruction snapshot in the capsule. Project-scoped skills are invisible in another project unless explicitly shared or imported.

## MCP host

P2 uses UAW as the MCP host. The main/process boundary owns:

- server configuration;
- STDIO or Streamable HTTP transport selection;
- lifecycle and cancellation;
- initialization and descriptor discovery;
- schema validation;
- project scope validation;
- local policy and approval;
- duplicate protection;
- timeout and indeterminate result handling;
- output validation, size bounds, secret redaction, provenance, and audit.

The provider is not an MCP client.

### Initial transport and server scope

P2 implements protocol integration against a local test server. STDIO remains disabled until a Windows-tested OS-enforced isolation prototype proves:

- read-only access to explicitly selected project data;
- no unrelated filesystem access;
- no child-process creation;
- no network access.

Until that evidence exists, MCP server launch is disabled and P2 reports the MCP test slice as blocked.

The rest of P2 may proceed independently, but P2 is not complete while `REQ-MCP-001` and `REQ-MCP-002` remain blocked. The MCP slice exits only after its protocol integration, read-only inventory, project scope, and OS isolation gate are verified.

Streamable HTTP is specified but remote server activation remains disabled. Remote endpoints create an outbound disclosure decision. The UI must name destination, data category, and selected project data and require explicit approval before any payload leaves the workstation.

### Initial tool contract

The first tools are read-only and project-scoped. The UI and host expose only tools proven to read selected project data or resources. File writes, shell execution, terminal access, credentials, external side effects, and provider interaction are denied.

Every call requires explicit user initiation or an explicit user-imported/requested action. A model, server, skill, plugin, or provider page cannot authorize itself. A changed payload or scope requires a new approval.

Tool results are untrusted. The host validates structure, bounds size/depth, redacts secrets, preserves server/project provenance, and presents a reviewable result. Automatic provider transfer is disabled.

## Storage

P2 uses SQLite and the existing project database worker only as established P1 interfaces. The P2 implementation must adapt to the P1-selected database engine and worker contract; it must not assume an unverified native module or bypass the worker boundary.

- messages/conversations;
- memory items and versions;
- context capsules and source references;
- skills and skill versions;
- MCP server configuration and execution metadata;
- audit events.

No provider credentials or cookies enter P2 project records or exports. MCP credential values use protected OS/user secret storage; only references are persisted.

Database operations remain off the renderer and outside the Electron main event loop through the existing worker boundary.

Migrations are additive and transactional. Unsupported schema versions fail closed. Schema/export compatibility is part of P2 verification.

## IPC and UI

P2 adds narrow typed IPC for project-scoped:

- conversation import and message listing;
- memory CRUD/search/edit/delete;
- skill import/list/select/update/delete;
- context capsule create/revise/copy/export;
- MCP status/server configuration/discovery/approval/execution/cancellation.

Every IPC handler validates the trusted sender, exact payload, active project, project ownership, and local policy.

The UI uses loading, empty, error, denied, and indeterminate states. Sensitive actions require explicit review and approval. Provider handoff remains a manual copy/export flow.

## Testing

P2 exit evidence includes:

- two-project memory isolation and deletion/retrieval tests;
- memory edit revision and provenance tests;
- complete/partial/absent import metadata tests;
- skill content non-execution and cross-project scope tests;
- capsule provenance, review, edit, copy/export, and no-auto-submit tests;
- export secret-redaction tests;
- migration replay, mismatch, and rollback tests;
- MCP descriptor/schema validation tests;
- read-only negative tests for write/command/side-effect tools;
- malicious server output, oversized output, duplicate, timeout, cancellation, and indeterminate-result tests;
- Windows OS isolation spike results before any STDIO launch;
- remote MCP disclosure and fail-closed tests.

Provider live authentication and live provider automation are explicitly outside P2.

## Review focus

1. A memory or skill in Project A must never appear in Project B without explicit share/import.
2. Deleting a memory item must remove future retrieval and derived index entries.
3. Skill text must never execute or alter local policy.
4. Copy/export must contain exactly the reviewed capsule snapshot and exclude secrets.
5. An MCP server, model, skill, or provider page must never authorize a call by itself.
6. STDIO or remote HTTP activation must remain disabled when isolation/disclosure evidence is missing.

## Builder decisions left open

- Exact MCP SDK package/API version after compatibility validation.
- Exact schema field names and migration numbering.
- Whether context export is text/Markdown/JSON and exact archive naming.
- Exact memory search implementation and index retention.
- OS-enforced STDIO isolation mechanism available on the Windows 11 test machine.
- Streamable HTTP implementation remains proposed, not P2 enabled.
