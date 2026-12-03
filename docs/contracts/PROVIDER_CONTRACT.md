# Provider Adapter Contract

**Conceptual contract version:** 0.1.0
**Status:** Proposed agreement for future implementation; not a source-code type
**Requirements:** `REQ-PROV-001`–`REQ-PROV-005`, `REQ-REL-003`, `REQ-SEC-001`

## Purpose

Provider websites remain the user's reasoning interfaces. An adapter describes UAW's ability to present/manage a provider website and any optional provider-specific behavior. Provider APIs are not the core. The manual, user-mediated workflow must remain complete if an adapter is absent or disabled.

## Separate conceptual records

### TechnicalCapabilityRecord

Must identify a provider, exact behavior, capability level, adapter/app version, tested environment/scope, technical evidence, observation date, limitations and status.

Capability levels are exactly:

- `unsupported`: no verified technical path;
- `manual`: user operates and transfers content; no automated provider interaction;
- `assisted`: UAW prepares/stages content while the user performs and reviews the provider interaction;
- `best_effort`: a technically demonstrated but fragile or incomplete automated path.

### PermissionEvidenceRecord

Must independently identify provider, behavior/use case, applicable jurisdiction and account/service scope; permission status; official terms/policy source or explicit written authorization; source/version/effective date when available; review date; human reviewer; restrictions and recheck triggers.

Conceptual statuses: `unknown`, `permitted`, `not_permitted`, `ambiguous`, `stale`, `revoked`. Status is set by a human maintainer based on evidence, not inferred by technical tests or an AI/model. Silence or missing scope is not permission.

## Effective gate

An automated behavior is denied unless the exact technical capability is supported and its linked permission evidence is complete, current, unambiguous, in scope, and recorded as `permitted` by a human maintainer. An absent, mismatched, stale, conflicting, incomplete, revoked or ambiguous record is a deny. Capability maturity alone is never authorization.

Recheck on terms/directive change, region/account/service change, provider UI or feature change, adapter/runtime/behavior change, authorization expiry/withdrawal, credible conflict/incident, and before release. Until rechecked, treat the evidence as stale. Any periodic freshness interval is a later policy decision.

## Session and content isolation

Each provider owns a distinct session partition under main-process lifecycle control. No provider cookies, local storage, authentication tokens or session databases are exported with projects or passed through normal IPC. Remote web contents receive no privileged preload or Electron capabilities. Provider content cannot authorize local MCP calls.

## Manual handoff

User selects and reviews the entire context, copies it, operates the provider website, then may explicitly import a response or copy a sanitized tool result. Automatic parse, submit, extraction and result insertion are disabled by default. When capability/permission gates fail, offer this manual route and clearly communicate the unavailable behavior.

## Related documents

See [provider architecture](../architecture/PROVIDER_ADAPTERS.md), [tool bridge](../architecture/TOOL_BRIDGE.md), and authoritative requirement definitions in `REQUIREMENTS.md`.
