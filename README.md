# UltimumAI — Universal AI Workspace

UltimumAI (UAW) is a proposed local-first desktop workspace for organizing AI-provider conversations, reusable context, project memory, skills, and locally authorized tools around the provider websites people already use.

> **Project status:** documentation foundation only. This repository does not yet contain an application, installable package, build pipeline, test suite, or runnable development commands. Capabilities below describe the product baseline and roadmap, not shipped behavior.

## Product direction

UAW is intended to give people one organized workspace across their projects and AI-provider websites without making a provider API the product's core. The provider's actual website remains the reasoning interface. UAW should make context preparation, project organization, manual conversation import, and user-reviewed handoff useful even when website automation is unavailable.

The initial product hypotheses, intended users, goals, non-goals, and proposed success measures are in [Product Vision](docs/product/PRODUCT_VISION.md). They are hypotheses, not validated user research.

## Capabilities in scope

The planned capability catalog covers:

- Provider setup and user-operated website sessions for ChatGPT, Gemini, Claude, DeepSeek, Grok, Qwen, and Kimi.
- Projects, local memory, context preparation, and user-mediated context/result handoff.
- User-initiated conversation import, reusable data-only skills, and local MCP setup and approval.
- Permission review, developer-workspace integrations, accessibility, and privacy controls.

This list is a planning baseline, not a claim that these capabilities exist today. See the [Feature Catalog](docs/product/FEATURE_CATALOG.md), [User Flows](docs/product/USER_FLOWS.md), [UX Requirements](docs/product/UX_REQUIREMENTS.md), and [traceable requirements](REQUIREMENTS.md).

### Provider websites, not provider APIs

The product direction is to keep each provider's website as the reasoning interface. Provider APIs must not become the core chat integration. User-mediated provider operation is the useful default for every provider: users navigate, submit prompts, import or copy conversation material, and return reviewed results themselves. UAW may prepare context and prompts, but it does not treat the manual path as temporary, inferior, or a failure.

Automated website submission, extraction, and result insertion are optional and disabled by default. A provider-specific capability may only be considered for enablement after **both** applicable permission evidence and technical feasibility have been independently verified for that provider, account/service scope, jurisdiction, and use case. Unknown, incomplete, stale, or ambiguous permission evidence means disabled. The research register is not authorization or legal advice: [Technical Research](docs/architecture/TECHNICAL_RESEARCH.md).

Local MCP hosting and locally authorized tools are separate from provider website automation. The approved first MCP implementation slice is read-only and project-scoped; local authorization belongs to a permission engine and never to model output.

## Screenshots

Screenshots: **pending** — there is no application UI to capture yet.

## Proposed technology and platforms

The proposed starting stack is Electron, TypeScript, React, and Vite, with SQLite/FTS5 and the official MCP TypeScript SDK evaluated behind explicit compatibility and security checks. pnpm workspaces, validation/state libraries, test tools, packaging, logging, editor, and terminal technologies remain proposals or phase-dependent choices; exact versions and dependencies have not been selected or installed. See the [approved foundation design](docs/superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md) and [technical research register](docs/architecture/TECHNICAL_RESEARCH.md).

- **Primary target:** Windows 11 x64 (planned, not yet supported by a built application).
- **Other operating systems/architectures:** compatibility targets to evaluate later; none are currently supported or tested.

## Prerequisites and development status

There are no project-specific prerequisites or environment setup steps yet because no application or dependency manifest exists.

| Activity | Current status |
|---|---|
| Install | **Not available** — no package manifest or installable application. |
| Develop/run | **Not available** — no app source or development script. |
| Build/package | **Not available** — no build configuration or packaging pipeline. |
| Test/lint | **Not available** — no test suite, linter, or test command. |
| Configuration | **Not available** — no runtime configuration schema or settings file. |

Do not infer or run `npm`, `pnpm`, build, test, or lint commands for this repository until the corresponding application files and scripts are intentionally added.

## Local data and privacy baseline

The proposed application is local-first. Project data should be scoped, shared only explicitly, and kept separate from provider website sessions. Provider credentials and cookies must never be included in workspace exports. Remote provider pages, MCP servers, skills, plugins, and imported content are untrusted inputs; local permissions must be narrow, explicit, and enforced outside model output. These are design requirements, not implemented safeguards. See [Security](docs/product/UX_REQUIREMENTS.md#privacy-and-security-cues), [Requirements](REQUIREMENTS.md), and the [foundation design](docs/superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md).

## Security reporting

No application security contact, response SLA, or private disclosure process is configured in this documentation-only repository. If reporting a suspected vulnerability, use the repository's private vulnerability-reporting option at [GitHub Security Advisories](https://github.com/aadityasigdel/UltimumAI/security/advisories/new) if it is enabled. Otherwise contact the repository maintainers privately; do not post exploit details publicly before coordinating disclosure.

## Documentation

- [Product vision and goals](docs/product/PRODUCT_VISION.md)
- [User personas (hypotheses)](docs/product/USER_PERSONAS.md)
- [Feature catalog and maturity](docs/product/FEATURE_CATALOG.md)
- [User flows](docs/product/USER_FLOWS.md)
- [UX requirements](docs/product/UX_REQUIREMENTS.md)
- [Requirement IDs and acceptance criteria](REQUIREMENTS.md)
- [Repository audit](docs/implementation/REPOSITORY_AUDIT.md)
- [Technical research and source register](docs/architecture/TECHNICAL_RESEARCH.md)
- [Approved Phase 0 foundation design](docs/superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md)

## Current status

Task 1's repository audit and technical research are committed. Task 2 establishes the product baseline and requirement IDs. The broader Phase 0 documentation foundation is still in progress; no application implementation has started. The project must stop for foundation review before substantial application work begins.
