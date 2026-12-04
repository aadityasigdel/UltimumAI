# UAW P3 Permission Gates Design

**Status:** Approved
**Scope:** P3-001 permission evidence and capability-state workflow  
**Parent baseline:** [Approved Phase 0 foundation](2026-12-03-uaw-phase-0-foundation-design.md)  
**Roadmap:** [UAW roadmap](../../../ROADMAP.md)

## Intent

Build the local control plane that records provider permission evidence separately from technical capability evidence and evaluates whether a specific provider behavior may be offered. This gives maintainers a traceable way to keep unsupported, unverified, or out-of-scope behaviors disabled while preserving user-mediated provider workflows as the normal product path.

The user selected a gate-first P3 approach. This design covers P3-001. P3-002 approval integration is deferred until a concrete eligible action and its prerequisites can be verified; P2 MCP remains blocked, and no generic approval framework will be built without a real consumer.

## Goals

- Record permission evidence per provider, behavior/use case, account/service scope, and jurisdiction.
- Record technical capability evidence independently, tied to the exact behavior, application/adapter version, and tested environment.
- Fail closed unless the records are complete, current, compatible in scope, and explicitly reviewed by a human maintainer.
- Make the current state and reason visible; retain manual operation and handoff regardless of automation eligibility.
- Keep evidence ownership human-controlled. The application, model, provider page, adapter, or imported content cannot set permission to `permitted`.

## Non-goals

- Enabling, implementing, or testing provider submission, automated extraction, or result insertion.
- Treating technical feasibility, provider API terms, silence in terms, or a successful probe as permission.
- Deciding a user's legal rights or applicability of provider terms.
- Enabling MCP launch, executable plugins, or other sensitive side effects.
- Establishing a universal permission-evidence expiry interval; the existing provider-adapter baseline defines no such interval.

## Constraints

- [REQ-PROV-004](../../../REQUIREMENTS.md) requires independent permission and technical gates for each capability.
- [REQ-PROV-005](../../../REQUIREMENTS.md) defines the evidence and human-review fields.
- [REQ-PROV-001](../../../REQUIREMENTS.md) and [REQ-PROV-002](../../../REQUIREMENTS.md) keep actual provider websites central and manual operation first-class.
- [REQ-SEC-002](../../../REQUIREMENTS.md) requires trusted local authorization and default denial.
- Provider permission and technical feasibility remain distinct. Any missing, stale, ambiguous, conflicting, revoked, incomplete, or mismatched evidence disables the behavior.
- Existing P2 MCP transport and Windows isolation blockers remain unchanged.

## Approaches

1. **Gate-first evidence registry (selected):** Add separate, human-maintained permission and technical-capability records with a fail-closed evaluator and status UI. Keep every automation capability disabled until exact evidence passes. This directly supports P3-001 without asserting permission or introducing unused action plumbing.
2. **General approval framework first:** Add generic approval, cancellation, and expiry machinery before an eligible operation exists. This could support later tool actions but would be difficult to validate now and risks turning an abstract approval record into implied authority. Deferred.
3. **Enable assisted provider actions immediately:** Rejected because no provider-specific permission and capability evidence is verified for a user's exact account, region, or use case. It would violate the independent gates.

## Evidence records and evaluation

### Permission evidence

Each record is scoped to one provider and behavior and stores the status (`unknown`, `permitted`, `not_permitted`, `ambiguous`, `stale`, or `revoked`), jurisdiction, account/service/feature scope, source title and URL or internal authorization reference, version/effective date where available, review date, named human reviewer, restrictions, and any defined next-review state.

No provider starts as `permitted`. An absent record is treated as `unknown`. A reviewer may record a status and evidence, but the record is a traceable human assertion, not a legal determination or application-certified authorization. Models and background services have no write path to permission status.

### Initial inventory and storage

The initial inventory contains the seven provider IDs already supported by the app (`chatgpt`, `gemini`, `claude`, `deepseek`, `grok`, `qwen`, and `kimi`) and three independent behaviors: provider submission, automated extraction, and result insertion. Every provider/behavior pair starts `unknown` and disabled; no permission or capability evidence is pre-populated.

Evidence is application-global because it describes provider terms and tested capability, not project data. It is not included in project exports and cannot contain provider cookies, session data, credentials, or tokens. Evidence source content is entered or linked by the maintainer; the app does not fetch arbitrary source URLs.

### Technical capability

Each record is scoped to one provider behavior, application/adapter version, and tested environment. It stores a capability level (`unsupported`, `manual`, `assisted`, or `best_effort`), region/account assumptions tested, evidence reference and observation date, limitations, and last technical verification.

`manual` and `assisted` describe user-operated workflows and never authorize automated provider interaction. `best_effort` indicates only that a technical automated path was demonstrated; it is not permission.

### Fail-closed decision

For an automated provider capability, the evaluator enables an offer only when:

1. Permission is explicitly `permitted` and complete for the exact provider, behavior, account/service scope, and jurisdiction.
2. Technical evidence is complete, supports the same scope, and records `best_effort` for the current application/adapter and tested environment.
3. No restriction, conflict, staleness, revocation, or missing field prevents enforcement.

All other cases return a disabled state with a reason and preserve the manual workflow. Restrictions remain inert text; any restriction that cannot be represented and enforced for the exact capability keeps it disabled. The evaluator does not initiate the behavior and does not grant authorization; it reports whether the two evidence gates are satisfied. Any later operation still requires its own trusted local authorization and explicit user action.

Because no universal freshness interval is established, this design does not invent one. Known changes to terms, account/region, adapter behavior, app/runtime, or authorization mark the affected record stale until a human re-reviews it.

## User experience

The maintainer can inspect and edit evidence records and see separate permission and technical states for each provider behavior. The interface shows missing or mismatched scope, reviewer/source/date, restrictions, and the reason a capability is disabled. `unknown` is the initial state for all providers and behaviors.

The existing provider website and manual copy/import workflow remain available when an automated capability is disabled. The UI must not describe manual use as a fallback or suggest that recording evidence enables automation by itself.

## Failure and trust boundaries

- Invalid or incomplete evidence is rejected or retained as non-enabling; it never becomes a success-shaped default.
- Database or evaluator errors disable the capability and surface an error state.
- Imported evidence text and URLs are inert data and cannot change status or trigger network access.
- Editing permission status requires a direct human UI action. No provider page, MCP response, skill, plugin, model output, or technical probe can update it.
- Evidence changes are auditable through append-only review events without recording secrets or unnecessary provider session data.

## Acceptance evidence

- Tests prove that missing, incomplete, stale, revoked, ambiguous, not-permitted, conflicting, mismatched-scope, and non-`best_effort` records remain disabled.
- Tests prove that only a complete matching pair of independently stored records produces an eligible state, and that changing either record's scope invalidates it.
- Tests prove that a model/adapter/import cannot set or broaden permission status.
- UI tests show the reason for denial and the manual workflow remains available.
- Documentation and phase status distinguish verified evidence, recorded human assertions, unverified hypotheses, and blocked decisions.

## Deferred decisions

- No current provider/account/jurisdiction permission record is supplied by this design; population requires a human maintainer's source review.
- The identity/role model for multiple local maintainers is not defined. The initial workflow records an explicitly named reviewer but does not claim cryptographic identity verification.
- Fixed evidence-expiry intervals are not defined.
- P3-002 approval integration remains deferred until a concrete eligible action and its authorization boundary are specified.
- Provider-specific automation remains disabled unless the exact permission and technical gates are later verified and separately approved.
