# User flows

These are proposed, user-mediated flows. They describe intended behavior, not an available application. Provider automation is not required for any baseline flow.

## 1. Set up and use a provider website

1. User opens provider setup and selects one of the in-scope providers: ChatGPT, Gemini, Claude, DeepSeek, Grok, Qwen, or Kimi.
2. UAW explains that the provider website is the reasoning interface and the user will operate it directly.
3. UAW opens the provider website in an isolated session. The user authenticates and uses the website.
4. User returns to UAW when ready; no prompt is silently submitted and no response is automatically captured.
5. User may choose to copy a prepared context capsule into the website and later manually import selected content.

**If unavailable:** Explain that the website or session could not be opened and offer a retry or the provider's ordinary browser route. Do not imply that automation will take over.

**Trace:** [REQ-PROV-001](../../REQUIREMENTS.md#req-prov-001--keep-provider-websites-as-reasoning-interfaces), [REQ-PROV-002](../../REQUIREMENTS.md#req-prov-002--support-user-mediated-provider-workflows), [REQ-PROV-003](../../REQUIREMENTS.md#req-prov-003--isolate-provider-sessions).

## 2. Prepare and hand off project context

1. User selects or creates a project.
2. User selects relevant memory, notes, or skill text for the current task.
3. UAW assembles a preview with source, project scope, and any missing/uncertain provenance visible.
4. User reviews and edits the full text; deselected material is excluded.
5. User chooses copy/export, then manually pastes and submits it on the provider website.
6. UAW does not submit, insert, or infer provider responses automatically.

**If empty:** Explain that no material is selected and offer to add notes or continue with an empty context.

**If oversized:** Explain the issue and let the user edit or remove material before copying; do not silently truncate.

**Trace:** [REQ-CTX-001](../../REQUIREMENTS.md#req-ctx-001--prepare-reviewable-context-capsules), [REQ-CTX-003](../../REQUIREMENTS.md#req-ctx-003--require-user-review-before-provider-handoff), [REQ-SKL-002](../../REQUIREMENTS.md#req-skl-002--make-skill-use-user-controlled).

## 3. Import a conversation

1. User explicitly chooses import and supplies/selects content from a source they control.
2. UAW validates supported input and previews the parsed conversation, source, metadata, destination project, and any warnings.
3. User edits metadata or removes content they do not want stored.
4. User confirms; UAW stores only the reviewed import in the chosen project.
5. UAW presents completion and lets the user inspect, correct, or remove the imported record.

**If invalid or partial:** Preserve the original input where safe, identify what could not be parsed, and offer retry, partial review, or cancel. Do not describe this user-initiated import as automated extraction.

**Trace:** [REQ-CTX-002](../../REQUIREMENTS.md#req-ctx-002--preserve-source-attribution-in-imported-context), [REQ-MEM-002](../../REQUIREMENTS.md#req-mem-002--preserve-memory-provenance-and-edits), [REQ-WORK-001](../../REQUIREMENTS.md#req-work-001--create-explicitly-scoped-projects).

## 4. Set up and approve an MCP server

1. User selects MCP setup and enters/imports a server configuration.
2. UAW validates the configuration and presents server identity, transport, requested tools, and requested scope.
3. User can reject the server or approve a limited configuration; invalid/unknown scope is denied.
4. The first supported tool slice is read-only and scoped to the selected project.
5. For each request, UAW validates the request and applies local policy; any required approval names the exact action and scope.
6. User can deny or cancel. Results are sanitized, labeled with source, and shown for review.
7. User decides whether to copy any result to a provider website.

**If server/configuration fails:** Show a recoverable error, preserve no unapproved permissions, and offer retry or removal.

**Trace:** [REQ-MCP-001](../../REQUIREMENTS.md#req-mcp-001--implement-uaw-as-the-mcp-host), [REQ-MCP-002](../../REQUIREMENTS.md#req-mcp-002--limit-the-first-mcp-slice-to-read-only-project-scoped-tools), [REQ-MCP-003](../../REQUIREMENTS.md#req-mcp-003--require-approval-for-sensitive-local-actions), [REQ-MCP-004](../../REQUIREMENTS.md#req-mcp-004--sanitize-and-audit-tool-results).

## 5. Use a skill

1. User browses available skills and inspects the full instruction text and source.
2. User selects the skill and confirms its intended project/provider context.
3. UAW includes the selected data-only text in the context preview.
4. User may edit or deselect it before manual handoff.

Skills do not execute code or grant permissions.

**Trace:** [REQ-SKL-001](../../REQUIREMENTS.md#req-skl-001--treat-skills-as-reviewed-data), [REQ-SKL-002](../../REQUIREMENTS.md#req-skl-002--make-skill-use-user-controlled), [REQ-SKL-003](../../REQUIREMENTS.md#req-skl-003--track-skill-source-and-scope).

## 6. Create and switch projects

1. User creates a project with a name and optional description.
2. UAW confirms the project identity and opens its initially empty state.
3. User adds or imports content and sees its scope.
4. When switching projects, UAW shows the active project; project-specific memory, skills, and MCP scopes follow that project.
5. User explicitly selects material to share or export.

**If project creation fails:** Do not imply the project exists; preserve user-entered values for retry where safe.

**Trace:** [REQ-WORK-001](../../REQUIREMENTS.md#req-work-001--create-explicitly-scoped-projects), [REQ-MEM-001](../../REQUIREMENTS.md#req-mem-001--scope-memory-to-its-owning-project), [REQ-WORK-003](../../REQUIREMENTS.md#req-work-003--make-export-and-sharing-explicit).

## 7. Review provider permission status

1. Maintainer chooses a provider and exact proposed automated capability (submission, extraction, or result insertion).
2. Reviewer records applicable official terms or explicit written authorization, source/version/date, jurisdiction, account/service scope, restrictions, and reviewer identity.
3. Reviewer separately records technical feasibility evidence for the same provider and capability.
4. Capability remains disabled unless both records are current and pass review.
5. Missing, changed, stale, contradictory, or ambiguous evidence returns or keeps the capability disabled; the user-mediated path remains available.

This is a product governance workflow, not legal advice. Silence or a technical demonstration is not permission.

**Trace:** [REQ-PROV-004](../../REQUIREMENTS.md#req-prov-004--gate-provider-automation-per-capability), [REQ-PROV-005](../../REQUIREMENTS.md#req-prov-005--record-provider-permission-evidence), [REQ-REL-003](../../REQUIREMENTS.md#req-rel-003--revalidate-provider-permission-evidence).

## Shared interaction states

Every flow should define loading/progress, empty, success, recoverable error, unavailable, cancellation, and permission-denied outcomes. Messages identify the next safe action and avoid leaking secrets. Keyboard focus, screen-reader announcement, and cancellation behavior are preserved across state changes. See [UX Requirements](UX_REQUIREMENTS.md) and [REQ-REL-001](../../REQUIREMENTS.md#req-rel-001--explain-loading-empty-and-error-states).
