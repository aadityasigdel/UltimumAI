# Provider Adapters and Permission Evidence

**Status:** User-mediated baseline; automation is gated and unimplemented
**Requirements:** `REQ-PROV-001`–`REQ-PROV-005`, `REQ-REL-003`, `REQ-SEC-001`, `REQ-SEC-003`

## Purpose and boundary

Provider adapters describe UAW's provider-specific website view, session, and optional capability metadata. The provider website itself remains the reasoning interface. Provider APIs are not the core. UAW does not treat provider sites as MCP clients.

Manual use is a complete first-class path: UAW may prepare context and prompts, the user reviews and copies them, the user operates the website, and any response import or tool-result return is initiated and reviewed by the user. Automatic parse, submit, response extraction, and result insertion are disabled by default.

## Separate records

### Technical capability

One record is scoped to one provider, behavior, adapter/build and supported environment. It documents what has been technically demonstrated, the evidence for that observation, limitations and its capability maturity:

| Level | Meaning |
|---|---|
| `unsupported` | No verified technical path for the behavior; do not offer automation |
| `manual` | User operates the website and transfers content; no automated provider interaction |
| `assisted` | UAW can prepare or stage material, while the user performs and reviews the provider interaction |
| `best_effort` | A technical automated path has been demonstrated but is fragile or incomplete; it remains disabled unless the separate permission gate passes |

Capability maturity never implies provider permission. `assisted` and `best_effort` do not authorize any automated submission, extraction, or insertion.

Conceptual capability fields: provider identity; exact behavior; level; adapter and application version; environment/region/account assumptions tested; evidence reference and observation date; known limitations; last technical verification; status. This is a conceptual field list, not a declared source type.

### Permission evidence

Permission is recorded separately for the exact provider, behavior/use case, account/service scope, and applicable jurisdiction. A human maintainer reviews and records it. Conceptual fields include:

- provider and capability/use-case identity;
- status: `unknown`, `permitted`, `not_permitted`, `ambiguous`, `stale`, or `revoked`;
- jurisdiction/region and account/service/feature scope;
- official terms/policy source or explicit written provider authorization;
- source title, URL or internal evidence reference, version/effective date when available, and review date;
- human reviewer identity and review record;
- permission limitations, exclusions, and conditions;
- next review trigger or review-by state, where defined.

Status is not inferred from absence of a prohibition, from technical success, provider API terms, model output, or an automated agent's interpretation. A source that is silent or incomplete does not establish permission.

## Fail-closed enablement rule

An automation behavior may be enabled only when all of the following hold:

1. The technical-capability record supports the exact behavior in the current adapter and target environment.
2. A distinct permission-evidence record covers the same provider, behavior, account/service scope and jurisdiction.
3. The permission status is `permitted`, supported by current applicable official text or explicit written authorization.
4. The source, reviewer, review date, scope and restrictions are complete and there is no unresolved conflict.
5. Any restrictions are enforceable and the user is told what the capability does.

If either record is absent, mismatched, stale, ambiguous, conflicting, incomplete, revoked, or outside its scope, deny/disable the automation. Keep manual use available. A current evidence record is not a legal opinion or blanket authorization beyond its stated scope.

Recheck when provider terms/policies or machine-readable directives change; a provider changes the relevant UI or feature; the adapter behavior, app/runtime, or capability changes; the user/account type or region changes; an explicit authorization expires or is withdrawn; a credible conflict or incident appears; and before release. There is no fixed universal freshness interval claimed here; periodic review policy remains to be set. Until rechecked, mark evidence stale and fail closed.

The maintainer is the accountable recorder. The app can store evidence and remind a reviewer, but it cannot decide or certify that provider permission exists. No AI/model may update a record to `permitted`.

## Session isolation and remote-content security

The main process owns provider view creation and a unique Electron session partition per provider. Distinct account/session contexts, if later supported, also require separately defined partition ownership; never reuse one provider's partition for another provider. Persistent partitions may preserve sign-in but increase local data-retention risk and require explicit clear-data/logout behavior. Provider cookies, local storage and session databases are never workspace/project exports or logs.

Provider web contents are untrusted remote content. They receive no Node integration, no privileged preload bridge, and no privileged Electron capabilities. Restrict navigation, popups, downloads, permissions and external protocols; validate IPC senders; do not accept page-originated tool requests as authorization. Explicitly close each provider `webContents` during teardown. A session partition is a separation boundary, not a claim that remote content is safe or that Electron security is proven.

## User-visible maturity

Display the capability level and its limits separately from permission status. Do not say “approved,” “permitted,” or “automated” based on a capability probe. If evidence becomes invalid or technical support regresses, turn off the affected behavior, explain why, and show the manual workflow. Never hide a denial behind a silent fallback that might still automate.

## Evidence basis and provider scope

The Phase 0 research covers ChatGPT, Gemini, Claude, DeepSeek, Grok, Qwen and Kimi consumer experiences. Its evidence is region/account/feature-limited and explicitly not a legal determination. Refer to [TECHNICAL_RESEARCH.md](TECHNICAL_RESEARCH.md) for cited official text and limitations. Research found differing terms and unresolved provider-specific scopes; no provider is granted a blanket automation permission by this architecture.

## Traceability

Authoritative requirement definitions: `REQ-PROV-001`–`REQ-PROV-005`, `REQ-REL-003`, `REQ-SEC-001`, and `REQ-SEC-003`.
