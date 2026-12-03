# ADR-013 — Logging

- **Status:** Proposed
- **Date:** 2026-12-03
- **Decision owner:** Security/operations owner
- **Requirements:** `REQ-SEC-003`, `REQ-SEC-004`, `REQ-REL-001`, `REQ-MCP-004`

## Context

The system needs diagnosable local failures and auditability without leaking project content, credentials, provider sessions or MCP output. The approved design names Pino or a documented alternative only as a candidate.

## Decision / proposal

Require structured, minimal, redacted operational logs and separate policy/audit events from ordinary diagnostic logs. Use correlation references and safe error categories; never log secrets, provider cookies/tokens, or complete content by default. Do not select a logging library, schema, retention interval or redaction implementation yet.

## Alternatives considered

- **Unstructured verbose logging of payloads:** rejected due privacy and injection risks.
- **Structured redacted logging:** proposed.
- **Pino:** candidate only, not selected.

## Advantages and disadvantages

- **Advantages:** supports diagnosis and policy traceability while minimizing sensitive content.
- **Disadvantages:** exact schema, secret detection, retention, access and crash behavior are untested.

## Security implications

Logs are sensitive local data and untrusted values must be encoded safely. Audit content is minimized and does not become an authorization source. Test seeded secrets across error and tool failure paths.

## Consequences

Define log fields, retention, redaction, deletion and support export before implementation; run secret scans and malicious-line tests.

## Evidence and references

`docs/security/DATA_PRIVACY.md`; `docs/security/SECURITY_CONTROLS.md`; `docs/architecture/PROCESS_ARCHITECTURE.md`; approved design (`Proposed engineering stack`).

## Revisit triggers

Implementation prototype, privacy review, incident findings or support/diagnostic requirements.
