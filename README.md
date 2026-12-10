# UltimumAI — Universal AI Workspace

UltimumAI (UAW) is a proposed local-first desktop workspace for organizing AI-provider conversations, reusable context, project memory, skills, and locally authorized tools around the provider websites people already use.

> **Project status:** P1 is implemented and smoke-verified on Windows x64. P2 local workflows are partially implemented and tested, with MCP launch/status blocked until compatibility and OS-isolation evidence exists. P3-001 evidence-gate workflows are implemented and unit/E2E tested, while P3-002 approval integration remains deferred. The verified slice covers the Electron shell, project create/open/archive, manual open/close controls for isolated provider views, local conversation import, memory CRUD, project-skill selection, reviewed capsule copy/export, database failure reporting, and a local evidence registry. Provider views use fixed allowlisted entry URLs and sit beside the local workspace. The UI does not submit prompts, scrape, extract conversations, insert results, run executable skills/plugins, or automate providers. Remote MCP is disabled. This is not a packaged or released application, and it does not imply support for capabilities outside that slice.

## Product direction

UAW is intended to give people one organized workspace across their projects and AI-provider websites without making a provider API the product's core. The provider's actual website remains the reasoning interface. UAW should make context preparation, project organization, manual conversation import, and user-reviewed handoff useful even when website automation is unavailable.

The initial product hypotheses, intended users, goals, non-goals, and proposed success measures are in [Product Vision](docs/product/PRODUCT_VISION.md). They are hypotheses, not validated user research.

## Capabilities in scope

The planned capability catalog covers:

- Provider setup and user-operated website sessions for ChatGPT, Gemini, Claude, DeepSeek, Grok, Qwen, and Kimi.
- Projects, local memory, context preparation, and user-mediated context/result handoff.
- User-initiated conversation import, reusable data-only skills, and local MCP setup and approval.
- Permission review, developer-workspace integrations, accessibility, and privacy controls.

This catalog remains a planning baseline except for the narrow P1 behaviors and partial P2 local-workflow slice listed above. P1 provides controls to open and close provider views at fixed entry URLs; live provider access and authentication are not covered by the smoke tests. P2 provides local-only import, searchable/editable/deletable project memory, selectable data-only project skills, and reviewed capsule copy/export with typed IPC and project isolation. MCP launch and remote MCP remain disabled. Plugins, executable skills, provider submission, scraping, extraction, and result insertion are not implemented. See the [Feature Catalog](docs/product/FEATURE_CATALOG.md), [User Flows](docs/product/USER_FLOWS.md), [UX Requirements](docs/product/UX_REQUIREMENTS.md), and [traceable requirements](REQUIREMENTS.md).

### Provider websites, not provider APIs

The product direction is to keep each provider's website as the reasoning interface. Provider APIs must not become the core chat integration. User-mediated provider operation is the useful default for every provider: users navigate, submit prompts, import or copy conversation material, and return reviewed results themselves. UAW may prepare context and prompts, but it does not treat the manual path as temporary, inferior, or a failure.

Automated website submission, extraction, and result insertion are optional and disabled by default. A provider-specific capability may only be considered for enablement after **both** applicable permission evidence and technical feasibility have been independently verified for that provider, account/service scope, jurisdiction, and use case. Unknown, incomplete, stale, or ambiguous permission evidence means disabled. The research register is not authorization or legal advice: [Technical Research](docs/architecture/TECHNICAL_RESEARCH.md).

Local MCP hosting and locally authorized tools are separate from provider website automation. The approved first MCP implementation slice is read-only and project-scoped; local authorization belongs to a permission engine and never to model output.

## Screenshots

Screenshots: **pending** — the P1/P2 UI is covered by automated Electron smoke tests, but no screenshot artifact has been captured.

## Proposed technology and platforms

The P1 implementation uses Electron, TypeScript, React, Vite, SQLite/FTS5, and Playwright; dependency versions are recorded in `package.json` and `package-lock.json`. The official MCP TypeScript SDK, packaging, logging, editor, and terminal technologies remain proposals or phase-dependent choices. A successful build and smoke run on this Windows x64 environment do not certify other Windows versions or architectures. See the [approved foundation design](docs/superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md) and [technical research register](docs/architecture/TECHNICAL_RESEARCH.md).

- **Primary target:** Windows 11 x64. The Task 5 build and Electron smoke run were performed on Windows x64; the exact Windows release was not captured, so this is not Windows 11 support certification.
- **Other operating systems/architectures:** compatibility targets to evaluate later; none are currently supported or tested.

## Prerequisites and development status

The package scripts require Node.js/npm and the dependencies declared in the manifest and lockfile. A clean-checkout installation flow and packaging toolchain have not been verified.

| Activity | Current status |
|---|---|
| Install | **Not available** — no installer or packaged application. |
| Develop/run | `npm run dev` is configured; Task 5 verified startup of the built Electron app, not the development server. |
| Build/package | `npm run build` is verified on Windows x64. Packaging and release are not available. |
| Test | `npm test` and `npm run test:e2e` are verified on Windows x64 for the P1/P2 local-workflow scope; MCP implementation is not exercised or available. |
| Configuration | No user-facing runtime configuration schema or settings file is provided. |

The E2E suite verifies app startup, project create/open/archive, the manual-only provider panel, provider partition configuration, and project-operation denial during database failure. Unit tests cover provider IPC allowlisting, provider view sizing/teardown, and SQL execution failure classification. E2E does not navigate to live provider sites.

## Local data and privacy baseline

P1 implements a narrow typed project IPC surface with sender/project checks and a separate, user-mediated provider open/close surface. Provider views use distinct persistent partitions, fixed entry URLs, and appear beside the local renderer; remote provider pages receive no privileged preload or project access. Unit tests cover provider IPC allowlisting, partition isolation, URL restrictions, and teardown. E2E verifies only that the manual-only controls render; it does not open or automate a live provider website. Database SQL failures are reported separately from project-state denials. These checks cover only the tested P1 slice; they do not establish that all broader privacy and security requirements are implemented. Provider credentials and cookies must never be included in workspace exports. Remote provider pages, MCP servers, skills, plugins, and imported content remain untrusted inputs. See [Security](docs/product/UX_REQUIREMENTS.md#privacy-and-security-cues), [Requirements](REQUIREMENTS.md), and the [foundation design](docs/superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md).

## Security reporting

No application security contact, response SLA, or private disclosure process is configured for UAW. If reporting a suspected vulnerability, use the repository's private vulnerability-reporting option at [GitHub Security Advisories](https://github.com/aadityasigdel/UltimumAI/security/advisories/new) if it is enabled. Otherwise contact the repository maintainers privately; do not post exploit details publicly before coordinating disclosure.

## Documentation

- [Product vision and goals](docs/product/PRODUCT_VISION.md)
- [User personas (hypotheses)](docs/product/USER_PERSONAS.md)
- [Feature catalog and maturity](docs/product/FEATURE_CATALOG.md)
- [User flows](docs/product/USER_FLOWS.md)
- [UX requirements](docs/product/UX_REQUIREMENTS.md)
- [Requirement IDs and acceptance criteria](REQUIREMENTS.md)
- [Repository audit](docs/implementation/REPOSITORY_AUDIT.md)
- [Phase tracker](docs/implementation/PHASE_TRACKER.md)
- [Technical research and source register](docs/architecture/TECHNICAL_RESEARCH.md)
- [Approved Phase 0 foundation design](docs/superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md)

## Current status

The implementation verifies P1, the partial P2 local-workflow slice, and P3-001 provider evidence gates on Windows x64. P1 is not packaged or released, P2 is partial, MCP is blocked, P3-002 is deferred, P4 is not started, and P5-P10 remain roadmap-level work only. See the [phase tracker](docs/implementation/PHASE_TRACKER.md) for the recorded scope.
