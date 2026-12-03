# UX requirements

This document defines interaction principles and expected states for a future UAW interface. There is no UI implementation to inspect or test yet. Provider website content is external; requirements here apply to the UAW-owned interface and its controls.

## Navigation and information architecture

- Provide a persistent, understandable path among projects, current project content, provider websites, context preparation, skills, MCP/tools, and settings/permission review.
- Keep active project and provider context visible where they affect the next action.
- Distinguish local project data, provider session state, and external/provider content visually and semantically.
- Use clear page titles, a predictable back path, and stable focus behavior when switching project/section.
- Do not make a provider automation status control the user's access to manual website operation.

**Trace:** [REQ-WORK-001](../../REQUIREMENTS.md#req-work-001--create-explicitly-scoped-projects), [REQ-PROV-002](../../REQUIREMENTS.md#req-prov-002--support-user-mediated-provider-workflows), [REQ-ACCESS-001](../../REQUIREMENTS.md#req-access-001--support-keyboard-operation).

## Interaction and control

- Show a reviewable preview before exporting, copying, importing, sharing, or requesting a sensitive local permission.
- Name the content, project, destination, operation, and scope before confirmation.
- Separate permission evidence from technical capability status; never render a technical “works” state as approval.
- Use user actions for manual provider handoff. No background submission, capture, or insertion is implied.
- Make destructive actions explicit, scoped, and recoverable where possible. Do not make cancellation equivalent to approval.
- Keep keyboard focus visible, predictable, and returned to the initiating control after dialogs close.

**Trace:** [REQ-CTX-003](../../REQUIREMENTS.md#req-ctx-003--require-user-review-before-provider-handoff), [REQ-MCP-003](../../REQUIREMENTS.md#req-mcp-003--require-approval-for-sensitive-local-actions), [REQ-WORK-003](../../REQUIREMENTS.md#req-work-003--make-export-and-sharing-explicit).

## Accessibility

- All UAW-owned navigation, dialogs, forms, menus, approvals, and handoff actions are reachable and operable by keyboard.
- Provide semantic names, roles, values, and states for controls; announce meaningful status, error, and approval changes to assistive technology.
- Use visible focus, sufficient contrast, and labels/icons/text so color is never the sole indicator.
- Support enlarged text without hiding primary actions; honor reduced-motion preferences and do not rely on animation for status.
- Test UAW-owned workflows with keyboard-only navigation, automated checks, and representative screen readers.
- Distinguish UAW accessibility behavior from any limitations of an embedded third-party website.

**Trace:** [REQ-ACCESS-001](../../REQUIREMENTS.md#req-access-001--support-keyboard-operation), [REQ-ACCESS-002](../../REQUIREMENTS.md#req-access-002--expose-accessible-semantics-and-feedback), [REQ-ACCESS-003](../../REQUIREMENTS.md#req-access-003--respect-text-scaling-and-reduced-motion).

## Loading and progress states

- Show which operation is in progress, its project/provider scope, and whether it can be canceled.
- Avoid indefinite spinners; expose progress when available and useful.
- For long-running work, keep the interface responsive and explain when cancellation cannot immediately stop an underlying operation.
- On completion, summarize what changed and where it was stored or displayed.

## Empty states

- Explain what is empty (new project, no selected context, no skills, no connected MCP server) and why that matters.
- Offer a safe next step without requiring an integration or provider automation.
- For a context preview with no selected content, allow the user to continue with an empty prompt rather than silently adding material.

## Error, unavailable, and denied states

- State what failed, what scope was affected, and the safe options to retry, edit, cancel, or remove the integration.
- Preserve recoverable user-entered information where safe, but do not claim it was saved if persistence failed.
- Explain permission denial without treating it as an error to bypass. A disabled automated provider capability should clearly offer the user-mediated path.
- Never expose credentials, cookies, tokens, internal stack traces, or unredacted sensitive tool output in user-facing messages.

**Trace:** [REQ-REL-001](../../REQUIREMENTS.md#req-rel-001--explain-loading-empty-and-error-states), [REQ-REL-002](../../REQUIREMENTS.md#req-rel-002--recover-safely-from-interrupted-local-work), [REQ-SEC-003](../../REQUIREMENTS.md#req-sec-003--protect-secrets-and-sensitive-local-data).

## Keyboard behavior

- Define logical tab order and visible focus for every UAW-owned screen.
- Support standard activation (Enter/Space) for focused controls and Escape to dismiss a non-destructive dialog or menu where appropriate.
- Do not trap focus outside a modal dialog; on close, return focus to the control that opened it.
- Provide keyboard access to preview, edit, copy, import confirmation, MCP approve/deny, and cancellation.
- Do not intercept ordinary text-entry shortcuts in provider web contents.

## Privacy and security cues

- Before a context handoff, show selected content, source, project, and that the user will manually transfer it to a provider website.
- Before import or export, show the selected source/destination and the data categories included; identify excluded provider session data.
- For MCP approval, show server identity, tool/action, project scope, and any external side effect before the user decides.
- Label untrusted imported/tool content and preserve source attribution; do not render its instructions as trusted application policy.
- Show provider permission status as `Not reviewed`, `Blocked/unknown`, `Permission evidence recorded`, or `Gated pending feasibility` only when supported by real evidence. Never collapse permission and technical feasibility into one green indicator.

**Trace:** [REQ-PROV-004](../../REQUIREMENTS.md#req-prov-004--gate-provider-automation-per-capability), [REQ-PROV-005](../../REQUIREMENTS.md#req-prov-005--record-provider-permission-evidence), [REQ-MCP-004](../../REQUIREMENTS.md#req-mcp-004--sanitize-and-audit-tool-results), [REQ-SEC-002](../../REQUIREMENTS.md#req-sec-002--enforce-local-least-privilege-authorization).

## Content and language

- Distinguish established product constraints, proposals, provider-specific research, and unresolved questions.
- Avoid implying that manual provider operation is temporary, second-class, or a workaround.
- Do not claim validated user needs, implementation, accessibility conformance, performance, or supported platforms without evidence.
- Explain technical or terms uncertainty in plain language and avoid legal conclusions.
