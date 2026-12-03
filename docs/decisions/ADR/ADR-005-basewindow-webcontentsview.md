# ADR-005 — BaseWindow and WebContentsView Composition

- **Status:** Needs prototype
- **Date:** 2026-12-03
- **Decision owner:** Electron owner
- **Requirements:** `REQ-PROV-001`, `REQ-PROV-003`, `REQ-SEC-001`, `REQ-COMPAT-001`

## Context

The desktop shell must compose local UI and remote provider views. Current Electron documentation describes `BaseWindow` composition with `WebContentsView`, deprecates `BrowserView`, and warns that closing a `BaseWindow` does not automatically destroy attached webContents.

## Decision / proposal

Prototype `BaseWindow` plus `WebContentsView` as the candidate composition. Do not treat it as selected implementation until the target Electron release passes layout, lifecycle, session, navigation and security tests. Explicitly own and close every view's webContents.

## Alternatives considered

- **Deprecated BrowserView:** rejected as a new baseline.
- **Separate application window for each provider:** not selected; UX/lifecycle implications untested.
- **BaseWindow + WebContentsView:** candidate, requires prototype.

## Advantages and disadvantages

- **Advantages:** current documented composition primitives allow multiple web contents under a main-process owner.
- **Disadvantages:** layout coordination and explicit lifecycle cleanup; no project prototype or compatibility evidence yet.

## Security implications

Remote views are untrusted and must receive no Node integration or privileged preload. Restrict navigation, popups, permissions and external protocols; validate IPC senders; validate teardown under failure.

## Consequences

Build a minimal prototype on the chosen Electron/Windows target and test window closing, view cleanup, navigation, popup/download/permission denial, session separation and renderer/main boundaries.

## Evidence and references

`docs/architecture/TECHNICAL_RESEARCH.md` (BaseWindow, WebContentsView, BrowserView, Security); `docs/architecture/PROCESS_ARCHITECTURE.md`.

## Revisit triggers

Prototype results, upstream deprecation/security changes, provider layout requirements or lifecycle defects.
