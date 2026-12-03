# Feature catalog

This catalog describes product scope and maturity, not shipped functionality. **Nothing below is implemented in this documentation-only repository.** Maturity labels distinguish a documented baseline from an unverified proposal or a capability held behind a gate.

## Maturity vocabulary

- **Baseline defined:** documented in the approved design; implementation has not started.
- **Proposed:** product detail remains subject to review or user research.
- **Gated:** disabled until provider-specific permission and technical evidence pass.
- **Blocked:** implementation is not eligible until a prerequisite is proven.
- **Deferred:** intentionally assigned to a later phase.

## Features

| Feature | User value | Primary interactions | Dependencies | Maturity |
|---|---|---|---|---|
| Provider setup and website access | Lets users select familiar reasoning sites while keeping their own account and website workflow. | Choose a provider; open its website; authenticate and operate it directly; clear or sign out of a provider session. | Secure remote-content boundary, isolated sessions, initial platform compatibility. | Baseline defined; no app or provider-specific setup tested. |
| Provider-specific capability and permission review | Makes maturity and restrictions understandable without implying permission. | Review source/scope/date/status; compare technical capability separately; retain disabled state when uncertain. | Human-maintained evidence register; fail-closed capability policy. | Baseline defined; provider-specific automation is gated, not enabled. |
| Project creation and organization | Gives conversations, memory, skills, and tools a user-controlled boundary. | Create/name/open/archive a project; select active project; inspect scope. | Local persistence, project ownership, security boundaries. | Baseline defined; unimplemented. |
| Manual context preparation and handoff | Reduces repeated context assembly while user remains in control of what reaches a provider. | Select project material; inspect sources; edit preview; copy prompt/context; manually paste into provider website. | Projects, provenance, privacy review, clipboard UX. | Baseline defined; the first-class default. |
| User-initiated conversation import | Lets users retain useful conversations they choose to bring into a project. | Select/paste/import a user-provided export or text; review parsing and metadata; confirm project and save. | Import validation, provenance, duplicate/error handling, privacy review. | Baseline defined; no automated capture implied. |
| Project memory | Reuses user-selected knowledge while retaining source and project scope. | Inspect, edit, search, correct, delete, or include memory items in context. | Persistence, source tracking, project isolation, search. | Baseline defined; data model and implementation unverified. |
| Data-only skills | Reuses instructions and templates without executable privileges. | Browse, inspect, select/deselect, edit, and include skill text in context preview. | Skill provenance, context assembly, no-code execution boundary. | Baseline defined; skills are not executable plugins. |
| MCP setup and approval | Connects local tools under UAW-controlled policy, separately from provider automation. | Configure server; inspect requested tools; approve/deny scoped use; review sanitized results and audit record. | MCP host, local permission engine, project scoping, output sanitation, cancellation. | Baseline defined; first slice is read-only/project-scoped. Write/command/external side effects are deferred. |
| Developer workspace | Organizes project code and potential developer tool workflows. | Select project root; inspect repository context; later consider Git/filesystem integrations. | Path containment, explicit authorization, platform checks, safe tool boundary. | Proposed/deferred; no filesystem or terminal feature exists. |
| Export and privacy review | Lets users move selected project material without silently including sessions or secrets. | Preview included files/data; exclude secrets/session stores; confirm destination. | Export schema, secret redaction, scoped project data. | Baseline defined; no export implementation. |
| Accessibility and interaction feedback | Makes UAW-owned flows understandable and usable across input and assistive technologies. | Keyboard navigation; screen-reader announcements; text scaling; reduced-motion behavior; visible status feedback. | UI implementation and accessibility testing. | Baseline defined; no UI exists to test. |

## Provider scope

The Phase 0 research scope names ChatGPT, Gemini, Claude, DeepSeek, Grok, Qwen, and Kimi. It does not assert that every provider account, geography, or feature has the same terms or is technically compatible. User-mediated website operation is the default across the provider set. Each automated behavior is a separate capability decision requiring current provider-specific permission evidence **and** technical feasibility; uncertainty keeps it disabled.

## Feature relationships

1. Create a project before storing project memory, skills, imports, or tool configuration.
2. Build context from user-selected material and preview it before the user copies it to a provider website.
3. Import conversations only after user initiation and show what metadata/content will be stored.
4. Connect an MCP server through the local host and policy; it does not grant the server access to provider sessions.
5. Review the content and result locally, then let the user choose whether to manually return anything to a provider.
6. A provider permission record is not a technical capability proof; technical compatibility is not a permission record.

Traceable baselines: [provider](../../REQUIREMENTS.md#provider-use), [context and memory](../../REQUIREMENTS.md#memory), [skills](../../REQUIREMENTS.md#skills), [MCP](../../REQUIREMENTS.md#mcp-and-local-tools), [workspace](../../REQUIREMENTS.md#developer-workspace), and [security](../../REQUIREMENTS.md#security-and-privacy).
