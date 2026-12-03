# ADR-002 — Electron Desktop Application

- **Status:** Accepted (product direction); runtime/platform compatibility remains unverified
- **Date:** 2026-12-03
- **Decision owner:** Product/architecture owner
- **Requirements:** `REQ-COMPAT-001`, `REQ-COMPAT-002`, `REQ-SEC-001`, `REQ-PROV-001`

## Context

UAW needs a local-first desktop workspace that composes trusted local UI with actual provider websites. The planned primary target is Windows 11 x64; it is not yet a supported or tested platform claim.

## Decision / proposal

Use Electron as the desktop application direction. Keep the provider pages in isolated remote web contents without Node integration or privileged preload. Exact Electron release, renderer stack, security configuration and packaging are not selected or verified.

## Alternatives considered

- **Web-only application:** rejected as it does not meet the local desktop/process and provider-view goals.
- **Native platform-specific application:** deferred; target portability and implementation trade-offs are unproven.
- **Provider API integration as core:** excluded by product direction.

## Advantages and disadvantages

- **Advantages:** one desktop runtime can host local UI, managed web contents and local services.
- **Disadvantages:** remote content and main-process security require stringent boundaries; runtime, session, platform and packaging behavior needs testing.

## Security implications

Follow Electron security guidance: context isolation, renderer sandboxing, narrow validated IPC, sender checks, restricted navigation/popups/permissions, and explicit webContents lifecycle. Electron's availability does not prove a secure configuration.

## Consequences

Prototype the selected Electron release on recorded Windows 11 x64 before compatibility claims or release. See ADR-005 for view composition and ADR-014 for packaging.

## Evidence and references

`docs/architecture/TECHNICAL_RESEARCH.md` (Electron composition/security); `docs/architecture/PROCESS_ARCHITECTURE.md`; approved foundation design (`Initial platform`, `Security`).

## Revisit triggers

Prototype results, security advisories, changed platform requirements or incompatible provider-view behavior.
