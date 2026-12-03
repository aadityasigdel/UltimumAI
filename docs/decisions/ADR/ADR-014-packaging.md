# ADR-014 — Packaging and Distribution

- **Status:** Needs prototype
- **Date:** 2026-12-03
- **Decision owner:** Build/release/security owner
- **Requirements:** `REQ-COMPAT-001`, `REQ-COMPAT-002`, `REQ-SEC-001`, `REQ-SEC-003`, `REQ-REL-001`

## Context

Windows 11 x64 is the planned primary target, not a tested support claim. Electron packaging/update tooling, code signing, native dependencies, bundled Node version and update channel have not been selected or validated.

## Decision / proposal

Do not choose Electron Forge versus electron-builder or claim a supported package until a prototype proves packaged installation/launch, runtime versions, security configuration and update/rollback behavior on a recorded Windows 11 x64 environment.

## Alternatives considered

- **Select Forge now:** candidate from the approved design, no build evidence.
- **Select electron-builder now:** candidate, no build evidence.
- **Prototype comparable package flows:** proposed.

## Advantages and disadvantages

- **Advantages:** evidence-based packaging decision and compatibility claim.
- **Disadvantages:** delays distribution choice; signing, update infrastructure and recovery need separate work.

## Security implications

Verify artifact provenance, signing policy, update trust, permissions, embedded runtime and secret/session handling. A successful developer build does not prove secure distribution.

## Consequences

Produce a repeatable packaged prototype, record tool/runtime/OS versions and results, inspect update/signing flow, and define platform support language. Other platforms remain unverified.

## Evidence and references

`docs/architecture/TECHNICAL_RESEARCH.md`; `REQUIREMENTS.md` (`REQ-COMPAT-001`, `REQ-COMPAT-002`); approved foundation design (`Proposed engineering stack`).

## Revisit triggers

Prototype results, target platform changes, signing/update requirements, Electron/native dependency upgrades.
