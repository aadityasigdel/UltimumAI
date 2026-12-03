# ADR-003 — Provider Websites as Reasoning Interfaces

- **Status:** Accepted (user-mediated baseline; automation remains gated)
- **Date:** 2026-12-03
- **Decision owner:** Product owner
- **Requirements:** `REQ-PROV-001`–`REQ-PROV-005`, `REQ-CTX-001`–`REQ-CTX-003`, `REQ-REL-003`

## Context

The product direction centers the providers' actual consumer websites, not provider APIs. Public consumer terms and relevant scope differ across ChatGPT, Gemini, Claude, DeepSeek, Grok, Qwen and Kimi; the Task 1 research is incomplete for regional, account and service variants and is not legal approval.

## Decision / proposal

Keep actual provider websites as reasoning interfaces and make manual user operation, reviewed context copy, and explicit response import the complete default workflow. Provider APIs are not the core. Automated submission, extraction and result insertion are independently disabled until both exact technical capability and current human-maintainer permission evidence pass.

## Alternatives considered

- **Automation-first adapters:** rejected because permissions and UI compatibility are not uniform or established.
- **Provider-API-first:** excluded by product requirements.
- **Manual baseline with optional gated capabilities:** selected.

## Advantages and disadvantages

- **Advantages:** useful without automation; user controls transfer; capability and permission are separate and reversible.
- **Disadvantages:** additional manual steps; provider-specific automation may remain unavailable indefinitely.

## Security implications

Provider pages are untrusted remote content and receive no privileged bridge. No model, agent or capability probe may record permission. Unknown, stale, ambiguous, conflicting, incomplete, unreviewed or out-of-scope evidence disables automation. No legal approval is claimed.

## Consequences

Maintain a per-provider/per-capability evidence record and a human re-review flow. The seven current evidence snapshots and limitations are in [PROVIDER_ISOLATION.md](../../security/PROVIDER_ISOLATION.md).

## Evidence and references

`docs/architecture/TECHNICAL_RESEARCH.md`; `docs/architecture/PROVIDER_ADAPTERS.md`; `REQUIREMENTS.md`; approved foundation design (`Provider interaction`, `Automation gate`, `Permission verification`).

## Revisit triggers

Provider terms/directives, jurisdiction/account/service scope, provider UI or behavior, adapter/runtime changes, authorization withdrawal, conflict/incident, or pre-release re-review.
