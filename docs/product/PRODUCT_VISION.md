# Product vision

## Product

**Universal AI Workspace (UAW)** is a proposed local-first desktop workspace that organizes work across the AI-provider websites people already use. It combines project context, user-controlled memory, reusable skills, local MCP tools, and developer workflows around those websites; it does not replace them with a provider-API chat layer.

## Vision

People should be able to keep project context and useful workflows coherent while choosing the AI provider and operating its actual website themselves. UAW should reduce repetitive context assembly and improve local organization without requiring the user to surrender control of provider sessions, project data, or sensitive tool permissions.

This is a product hypothesis, not a validated market or user-research conclusion. See [personas](USER_PERSONAS.md).

## The baseline interaction model

Provider websites remain the reasoning interfaces. The useful default for every provider is user-mediated: UAW prepares, organizes, previews, and lets the user copy context/prompts; the user operates the provider website; the user chooses what to import and reviews results before bringing them back into the project. This is a complete product path, not a temporary mode or a failure state.

Automated submission, extraction, and result insertion are optional, provider-specific, and disabled unless both current provider-specific permission evidence and technical feasibility have been verified for the exact use case. Permission must be established by a human maintainer from applicable official terms or explicit written authorization; technical capability does not imply permission. Unknown, stale, incomplete, conflicting, or ambiguous evidence means the capability stays disabled. Provider research is a risk screen, not legal advice or authorization ([source register](../architecture/TECHNICAL_RESEARCH.md), [REQ-PROV-004](../../REQUIREMENTS.md#req-prov-004--gate-provider-automation-per-capability), [REQ-PROV-005](../../REQUIREMENTS.md#req-prov-005--record-provider-permission-evidence)).

MCP is a distinct local-tools path. UAW may host MCP connections and local policy, but provider websites are not thereby MCP clients. The first implementation slice is read-only, project-scoped tools; permission to modify files, execute commands, or cause external side effects is deferred to separately reviewed milestones.

## Target users and workflow hypotheses

The initial audience hypotheses include people who:

- Work across multiple provider websites and want consistent project context.
- Need to keep research or project memory organized and inspectable.
- Use local development tools and want explicit control over what an assistant can request.
- Prefer local data ownership and a manual, inspectable provider interaction over opaque automation.

These are hypotheses to test. No interviews, market sizing, or usability validation are represented as completed.

## Goals

1. Organize provider work around user-owned projects.
2. Make context preparation, manual handoff, and import useful without automation.
3. Keep provider sessions, project data, secrets, and tool permissions clearly separated.
4. Offer user-reviewed memory and data-only skills with visible provenance.
5. Provide an independent, permission-controlled route to local MCP tools.
6. Make accessibility, error handling, privacy, and project boundaries part of the baseline.
7. Keep decisions and capability maturity traceable through stable requirement IDs.

See the [requirements baseline](../../REQUIREMENTS.md), particularly provider use, context, memory, MCP, security, and accessibility requirements.

## Non-goals

- Replace actual provider websites with API-first chat.
- Depend on automated provider interactions for core product usefulness.
- Claim legal approval or blanket provider permission.
- Allow a model, skill, plugin, or MCP server to authorize its own access.
- Enable executable plugins before OS-enforced isolation and hostile-input testing are demonstrated.
- Claim a runnable application, supported release, performance result, or validated research finding that does not exist.
- Begin substantial application implementation before the foundation package is reviewed and approved.

## Differentiators to test

- **Website-centered:** works with the user's provider websites rather than making provider APIs the center of the product.
- **Manual path by design:** context preparation, review, and user-operated handoff provide value even when automation is unavailable.
- **Local scope and provenance:** project data can be inspected and is not silently shared across projects.
- **Independent local tools:** local MCP authorization is governed separately from provider interaction.
- **Permission-aware maturity:** capability and permission evidence are distinct, visible, and fail closed.

These are intended product distinctions, not evidence of competitive advantage.

## Success measures (hypotheses)

Measures should be validated with users and instrumentation plans before being treated as targets:

- Time and steps needed to prepare and review a project context handoff.
- Share of workflows completed successfully with automation unavailable.
- User ability to identify source, scope, and destination of imported/exported content.
- Frequency of accidental cross-project exposure or blocked permission escalation (target: none).
- Accessibility task completion for keyboard and assistive-technology users.
- Recovery success after import, local service, or tool interruption.
- Retention and repeat use of project workflows, measured only with an approved privacy-conscious analytics design.

No numeric targets, benchmark results, or research outcomes are validated yet.

## Platform and maturity

The initial planned measured target is Windows 11 x64; it is not supported or tested by an application yet. macOS, Linux, and other architectures are unverified compatibility targets. Electron + TypeScript + React + Vite and SQLite/MCP components are proposed directions, not installed or locked dependencies. See [Technical Research](../architecture/TECHNICAL_RESEARCH.md) and [REQ-COMPAT-001](../../REQUIREMENTS.md#req-compat-001--establish-windows-11-x64-as-the-measured-baseline).

## Decisions and evidence

- Product baseline and user-mediated design: [approved Phase 0 foundation design](../superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md).
- Repository capability baseline: [repository audit](../implementation/REPOSITORY_AUDIT.md).
- Provider-term and technology evidence/limitations: [technical research register](../architecture/TECHNICAL_RESEARCH.md).
- Stable requirement definitions: [REQUIREMENTS.md](../../REQUIREMENTS.md).

No research entry is a permission claim; no proposal is an implementation claim.
