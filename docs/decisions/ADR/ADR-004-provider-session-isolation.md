# ADR-004 — Provider Session Isolation

- **Status:** Needs prototype
- **Date:** 2026-12-03
- **Decision owner:** Electron/security owner
- **Requirements:** `REQ-PROV-003`, `REQ-SEC-001`, `REQ-SEC-003`, `REQ-MEM-003`

## Context

Provider login state must not cross provider boundaries or enter project records and exports. Electron supports sessions/partitions, but research establishes API mechanics only, not a verified isolation implementation.

## Decision / proposal

Require distinct, main-process-owned session partitions per provider; never reuse one provider's partition for another. Keep cookies, local storage and session databases outside project data, logs and exports. Persistence, account multiplicity, clear-data/logout semantics and exact lifecycle remain subject to a prototype.

## Alternatives considered

- **Shared provider partition:** rejected because it permits cross-provider session leakage.
- **No persistent sessions:** possible stricter posture, but login continuity and lifecycle trade-offs are not prototyped.
- **Distinct owned partitions:** proposed baseline.

## Advantages and disadvantages

- **Advantages:** logical session separation and explicit ownership/lifecycle.
- **Disadvantages:** partition separation alone is not a complete security boundary; persistence expands local retention risk.

## Security implications

Remote content remains untrusted. No provider page gets preload/Node privileges. Teardown must explicitly close each webContents; parent window closure alone is insufficient. Test cross-provider storage and export exclusion.

## Consequences

Prototype partition naming, storage lifecycle, logout/clear, multiple account handling, redirects, crash/shutdown cleanup and packaged Windows behavior before claiming verification.

## Evidence and references

`docs/architecture/TECHNICAL_RESEARCH.md` (Electron Session); `docs/architecture/PROVIDER_ADAPTERS.md`; `docs/architecture/PROCESS_ARCHITECTURE.md`.

## Revisit triggers

Prototype failure, Electron behavior/security change, account model change or data-retention requirements.
