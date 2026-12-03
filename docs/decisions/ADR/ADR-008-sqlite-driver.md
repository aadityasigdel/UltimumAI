# ADR-008 — SQLite Driver

- **Status:** Needs prototype
- **Date:** 2026-12-03
- **Decision owner:** Data/platform owner
- **Requirements:** `REQ-REL-002`, `REQ-MEM-001`–`REQ-MEM-003`, `REQ-SEC-003`, `REQ-COMPAT-001`, `REQ-COMPAT-003`

## Context

SQLite is the proposed local canonical metadata store, but no driver/runtime is selected. Research reports `node:sqlite` as Release Candidate (Stability 1.2), synchronous, and dependent on the Node version bundled with Electron. Native alternatives have build/rebuild and Windows packaging concerns.

## Decision / proposal

Retain SQLite as a persistence direction; select no driver until a packaged Electron/Windows 11 x64 prototype compares runtime compatibility, FTS5 needs, migration behavior, responsiveness, recovery and packaging.

## Alternatives considered

- **Select `node:sqlite` immediately:** rejected; current docs and Electron-bundled Node compatibility need validation.
- **Select native driver immediately:** rejected; ABI/build/FTS5/packaging evidence absent.
- **Prototype supported options before selection:** proposed.

## Advantages and disadvantages

- **Advantages:** local transactions and migration model fit the local-first direction.
- **Disadvantages:** synchronous APIs may block; native driver builds and runtime versions complicate packaging; backup/recovery remains open.

## Security implications

Enforce project ownership in services, keep provider sessions and secrets outside ordinary DB/export records, redact audit data, and fail safely on migration/recovery errors. Driver selection does not settle encryption/key management.

## Consequences

Record Electron/Node versions, Windows build, driver, FTS5, migration, crash-recovery, backup and responsiveness evidence in the prototype decision update.

## Evidence and references

`docs/architecture/TECHNICAL_RESEARCH.md` (Node SQLite and better-sqlite3); `docs/architecture/DATABASE_DESIGN.md`; `docs/architecture/DATA_MODEL.md`.

## Revisit triggers

Prototype results, Electron/Node upgrades, performance or recovery requirements, or new privacy/encryption constraints.
