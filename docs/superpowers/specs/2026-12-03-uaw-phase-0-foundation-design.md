# UAW Phase 0 Foundation Design

**Status:** Proposed for review  
**Date:** 2026-12-03

## Intent

Prepare the existing UltimumAI repository for the Universal AI Workspace (UAW), a local-first desktop workspace that surrounds the user's existing AI-provider websites with shared projects, memory, skills, context preparation, local MCP tools, and developer workflows.

The first deliverable is an evidence-based engineering foundation: repository audit, technology research, refined architecture, requirements with measurable acceptance criteria, security and privacy documentation, and a dependency-aware roadmap. No substantial application implementation, dependency installation, or publishing is in scope until the foundation is reviewed and approved.

## Why

The product depends on a difficult distinction: provider websites remain the reasoning interface, while UAW provides local infrastructure. Its long-term browser-mediated automation is not uniformly permitted by provider consumer terms. The product therefore needs to be useful without automation and must not make unverified automation a dependency.

## Goals

- Preserve the explicit product rule: use actual provider websites, not provider APIs as the core integration.
- Make user-mediated interaction the default for every provider.
- Keep any automated provider capability optional, provider-specific, and disabled until permission and technical support are verified.
- Separate local MCP hosting and authorized tool execution from provider website integration.
- Define secure process, data, permission, and project-isolation boundaries before implementation.
- Create the useful, internally consistent documentation package required by the master development prompt.
- Track technical decisions as accepted, provisional, or blocked pending a prototype or evidence.

## Non-goals

- Building the desktop shell or any other substantial application feature.
- Installing packages or choosing exact dependency versions.
- Automating provider websites, scraping responses, or bypassing provider controls.
- Replacing website use with provider APIs.
- Enabling third-party executable plugins before an isolation design is demonstrated.
- Claiming legal approval or guaranteed compatibility with any provider.

## Anti-goals

- Do not let a provider adapter's technical ability imply permission to automate that provider.
- Do not let a model, MCP server, skill, or plugin authorize its own access.
- Do not create large sets of empty packages or generic boilerplate documents.
- Do not describe planned capabilities as implemented, tested, or accepted.

## Constraints and confirmed decisions

1. **Provider interaction:** Actual provider websites are the intended reasoning interfaces; provider APIs are not the core integration.
2. **Default operation:** Users open and operate provider websites themselves. UAW may prepare context and prompts, but copying, importing, response capture, and tool-result handoff are user-mediated by default.
3. **Automation gate:** Automated submission, extraction, and result insertion remain disabled unless provider-specific terms/permission and technical feasibility have both been verified. Store evidence, date, scope, restrictions, and verification state; re-check when terms or adapters change.
4. **Independent local tools:** UAW may host MCP clients and execute locally authorized tools independently of website automation. The local permission engine, not model output, decides authorization.
5. **Privacy:** Provider sessions are isolated. Provider credentials and cookies are never included in workspace exports. Project data is scoped and shared explicitly.
6. **Security:** Remote provider pages are untrusted content and receive no privileged Electron capabilities. Plugins and MCP servers are also untrusted inputs.
7. **Initial platform:** Windows 11 is the primary target; portability is desirable but not at the expense of the initial security and maintainability goals.
8. **Implementation gate:** Stop after the foundation package and report. Do not start substantial application implementation before the user's review and approval.
9. **Provider research scope:** Phase 0 reviews the public consumer products named in the brief: ChatGPT, Gemini, Claude, DeepSeek, Grok, Qwen, and Kimi. It records jurisdiction/account-type variance as a launch-time review requirement rather than assuming one global interpretation.
10. **Permission verification:** A human maintainer records provider permission evidence, scope, source/version, date, and reviewer. Only clear permission in applicable official terms or explicit written provider authorization is sufficient; ambiguity means disabled. The application or an AI agent cannot self-certify permission.
11. **Initial MCP scope:** Research and document both STDIO and Streamable HTTP as required transports. The first implementation slice is limited to read-only, project-scoped tools; file modification, terminal execution, and external side effects require separate user approval and later security gates.
12. **Performance baseline:** Windows 11 x64 is the initial measured target. Performance numbers remain provisional until the benchmark machine/runner is recorded; other architectures and operating systems are compatibility targets, not Phase 0 acceptance baselines.

## Approaches considered

### A. Automation-first provider adapters — rejected

Make scripted prompt submission, response extraction, and tool-result insertion the default, with manual fallbacks. This would most closely match the original automation ambition, but it conflicts with published restrictions for some consumer services and would make the product depend on capabilities that are neither permitted nor stable across providers.

### B. User-mediated baseline with permission-gated automation — selected

Use normal provider web sessions and make context preparation, user-triggered copying, manual imports, and reviewed tool-result handoff first-class workflows. Keep adapter capabilities and provider permission evidence as separate records. Enable an automated capability only when both permission and technical compatibility are verified for that provider and use case.

This preserves the no-provider-API requirement, enables useful development now, and leaves a reversible route to explicitly permitted automation later.

### C. Provider-API-first integration — excluded

Use provider APIs for chat and tool orchestration. This could offer more stable programmatic contracts, but it directly violates the product's explicit requirement to use the actual provider websites rather than making APIs the core.

## Proposed architecture

### Application shape

Use a modular monolith, not microservices. Start with one Electron desktop application and only create packages where a stable boundary is useful for independent testing, ownership, or reuse. The master prompt's long package tree is a reference, not a requirement to create empty packages.

Proposed boundaries:

- **Electron main:** window and provider-view lifecycle, provider sessions, IPC authorization, application services, and operating-system capability brokers.
- **Local renderer:** React/Vite user interface. Access privileged features only through narrow, typed, validated preload APIs.
- **Provider web contents:** isolated remote origins with no Node integration or application preload bridge; treated as untrusted.
- **Local runtime services:** database, MCP client/runtime, project-scoped filesystem and Git services, and background work, each behind typed interfaces and explicit permissions.
- **Shared contracts:** versioned schemas for IPC, provider capabilities, tool requests/results, memory, and context capsules.

### Provider views and capability policy

Evaluate Electron `BaseWindow` + `WebContentsView` as the initial view composition because the app combines its own interface with remote provider views. `BrowserView` is deprecated in current Electron documentation. Provider sessions use distinct persistent session partitions; the main process owns their creation and lifecycle. Explicitly close each view's `webContents` when no longer needed, because closing a `BaseWindow` does not destroy them automatically.

Maintain two separate provider records:

- **Technical capability:** what an adapter can demonstrate (for example, navigation, manual prompt preparation, import support, or compatibility status).
- **Permission status:** whether the applicable provider terms and any required written permission allow the particular automated behavior.

Unknown, stale, or unverified permission evidence means automation is disabled. User-driven browsing and manual transfer are the supported baseline. The provider UI must communicate capability maturity and offer a manual path when an adapter is unavailable.

### Local MCP and tool execution

UAW is the MCP host. MCP connections, tool discovery, schema validation, permission checks, approvals, execution, cancellation, output sanitization, and audit records are local responsibilities. Support the official SDK/specification transports only after their security and lifecycle requirements are documented. Do not represent provider websites as native MCP clients.

The first tool interaction workflow is: prepare context/tool instructions locally, let the user copy or transfer them to the website, accept an explicitly user-provided/imported tool request, validate it, apply local policy and approval, execute only if authorized, and present a sanitized result for user-mediated return to the website. Automatic detection and result insertion stay gated per provider.

### Data and persistence

SQLite is the proposed canonical metadata store, with migrations, transactions, FTS5 evaluation, and repository boundaries. Keep provider session storage separate from application data. Separate projects, conversations, memory provenance/versions, skills, MCP configuration/executions, permissions, attachments, and audit events. Do not select a SQLite driver until a Windows/Electron compatibility spike checks the bundled Node version, FTS5 availability, migration behavior, packaging, and backup/recovery. Run potentially blocking database work outside the renderer/UI thread.

### Skills and plugins

Skills are data/instruction packages, never executable code by virtue of their Markdown content. Render them into user-reviewed context for the target provider.

Plugins must use explicit manifests and capability declarations. Do not expose the Electron main process or generic IPC to plugins. Treat any executable plugin as blocked until an OS-enforced isolation strategy, update/distribution model, and hostile-plugin tests are demonstrated. Start with trusted, data-only or otherwise constrained extensions.

### Security and privacy

Apply current Electron security guidance: no Node integration for remote pages; context isolation and renderer sandboxing; web security enabled; strict origin/navigation/popup/permission policies; sender validation; and narrow preload APIs. Threat-model prompt injection, confused-deputy behavior, symlink/path escape, command execution, malicious MCP servers, plugin compromise, secret exposure, project cross-contamination, and unsafe exports. Require explicit user policy for filesystem, terminal, and other sensitive operations.

### Proposed engineering stack

Treat the prompt's proposed baseline as the starting point, not yet as an installed or version-locked stack:

- Electron, TypeScript, React, Vite.
- pnpm workspaces only where package boundaries justify them.
- Zod for runtime validation and typed contracts; Zustand for renderer state if still appropriate after UI design.
- SQLite and FTS5, with driver selection gated on the compatibility spike.
- Official MCP TypeScript SDK and current specification.
- Vitest and Playwright for layered tests.
- Pino or a documented alternative for structured, redacted logs.
- Electron Forge or electron-builder selected after packaging/update requirements are researched.
- Monaco and node-pty only when their corresponding editor/terminal phases are approved.

## Technical research findings (initial; verify again during Phase 0)

- **Provider terms are a real architecture constraint.** OpenAI's consumer Terms of Use effective 2026-01-01 prohibit automatically or programmatically extracting data or Output. Anthropic's consumer terms prohibit crawling/scraping/harvesting outside permission and automated or non-human access to Claude.ai except via an Anthropic API key or explicit permission. Google's 2026-07-30 Terms prohibit automated access that violates machine-readable instructions; the applicable Gemini directives still require verification. DeepSeek and Qwen search results also surfaced restrictions on automated content capture/extraction. This is not legal advice; region, account type, service-specific terms, and later changes can matter.
- **Electron views:** Current Electron docs describe `BaseWindow` as a composition window for multiple web views. `WebContentsView` is controlled by the main process rather than being a DOM element, so layout coordination is required. `BrowserView` is deprecated. Persistent sessions can be isolated with distinct `persist:` partitions.
- **Electron security:** Official guidance treats arbitrary remote content as a severe risk and recommends disabling Node integration, enabling context isolation and sandboxing, limiting navigation and new windows, handling remote permissions, and validating IPC senders.
- **MCP:** The official specification defines a host with client connectors to servers that expose tools, resources, and prompts. The official TypeScript SDK v2 documents itself as the stable line implementing the 2026-07-28 specification. MCP consent and local authorization remain host responsibilities; a provider website does not gain native MCP support because UAW connects to a server.
- **SQLite:** Node's built-in `node:sqlite` is documented as no longer experimental in Node 24.2, but Electron embeds its own Node version. `better-sqlite3` is a native module and may need rebuilding for Electron; FTS5 and packaged Windows behavior must be verified in the target Electron build.
- **Still unverified:** Complete provider-by-provider terms and machine-readable policy matrix for all seven named providers; account- and jurisdiction-specific terms; specific provider UI/automation constraints; exact Electron/MCP/Node versions; SQLite driver; plugin OS sandbox; packaging and update channel; release signing; database backup format; and whether the proposed performance budgets are attainable on the recorded Windows 11 x64 benchmark machine.

## Phase 0 documentation scope

After this design is approved, create and review the complete, non-empty documentation set requested by the master prompt. It includes root agent/product/architecture/roadmap/security/contribution docs; product, architecture, security, contracts, testing, and implementation guides; requirement/task identifiers and acceptance criteria; an ADR template and decision records; and a consistency-reviewed phase tracker.

Documents must distinguish verified facts from proposals, blocked decisions, and untested assumptions. Consolidate overlapping content where that improves consistency, but retain the requested entry points and link them to authoritative detail. Do not create filler or state that unbuilt features are complete. Include source URLs and access dates for research.

## Acceptance criteria for the Phase 0 foundation

1. Audit record reports the repository tree, branch, HEAD, status, remote, tracked/untracked/ignored files, existing documentation/code/dependencies/tests, and risks.
2. Every product requirement has a unique ID, priority, rationale, dependencies, acceptance criteria, verification method, and phase; provider-term-dependent requirements are explicitly gated.
3. Architecture documents the processes, trust zones, provider capability/permission split, local MCP flow, data ownership, project isolation, IPC, plugin boundary, and failure handling.
4. Security documents identify threats, controls, permission tiers, and validation evidence; unresolved legal/security assumptions are not presented as solved.
5. ADRs record the proposed decision, alternatives, consequences, security implications, sources, and whether a prototype or approval remains necessary.
6. Roadmap tasks have IDs, dependencies, test evidence expectations, and phase exit criteria; nothing is marked implemented or completed without evidence.
7. Root instructions, contracts, requirements, ADRs, security docs, and roadmap agree on user-mediated default and permission-gated automation.
8. The documentation package receives an independent consistency review and the user reviews and approves the foundation before substantial application implementation begins.
9. Git changes remain local; no push or publish occurs. The initial repository state is preserved.

## Risks and open decisions

- **Provider terms and account variation:** Automated website behavior can be restricted or vary by jurisdiction, consumer/business account, and provider. Gate each capability independently and re-check official terms before release.
- **Provider UI drift:** Website selectors and flows are not stable APIs. Manual interaction must remain useful when adapters break.
- **Product scope:** The complete vision spans many large subsystems. Prioritize a dependency-aware roadmap and prove each foundation before expanding.
- **Plugin trust:** A separate process alone is not evidence of a safe sandbox. The supported plugin threat model and OS isolation require further research/prototype.
- **Native dependencies:** Electron/Node upgrades may break SQLite and terminal modules; prove Windows build, packaging, and recovery before choosing.
- **Data sensitivity:** Local-first storage still needs access controls, secure secret handling, export redaction, backup protection, and clear retention/deletion behavior.
- **Legal review:** Public terms research is a product-risk screen, not legal advice or permission. Automated capabilities require provider-specific verification and, where required, explicit written authorization.
- **Verification ownership:** A human maintainer must sign off each provider/capability permission record against the applicable official terms or written authorization. Unclear terms, missing regional coverage, or stale evidence keep automation disabled; legal review should be obtained for unresolved interpretation before release.
- **Initial tool scope:** The first MCP implementation slice should use a local test server and read-only, project-scoped tools. Permission to modify files, run commands, or cause external side effects is deliberately deferred to separately reviewed milestones.

## Builder handoff

The builder may refine package boundaries, exact versions, and implementation details within the constraints above. Do not weaken the user-mediated default, make provider APIs the core, enable an unverified automated capability, or grant models/plugins authority over local permissions. Any change to those constraints requires explicit user review.

## Sources

Accessed 2026-12-03:

- OpenAI Terms of Use: https://openai.com/policies/row-terms-of-use/
- Anthropic Consumer Terms: https://www.anthropic.com/legal/consumer-terms
- Google Terms of Service: https://policies.google.com/terms
- DeepSeek Terms of Use: https://cdn.deepseek.com/policies/en-US/deepseek-terms-of-use.html?locale=en_US
- Qwen Terms of Service: https://chat.qwen.ai/legal-agreement/terms-of-service
- Electron BaseWindow: https://www.electronjs.org/docs/latest/api/base-window
- Electron Session: https://www.electronjs.org/docs/latest/api/session
- Electron WebContentsView: https://www.electronjs.org/docs/latest/api/web-contents-view
- Electron Security: https://www.electronjs.org/docs/latest/tutorial/security
- MCP Specification: https://modelcontextprotocol.io/specification/latest
- MCP TypeScript SDK v2: https://ts.sdk.modelcontextprotocol.io/v2/index.md
- Node.js SQLite API: https://nodejs.org/api/sqlite.html
- better-sqlite3 compilation notes: https://github.com/WiseLibs/better-sqlite3/blob/master/docs/compilation.md
