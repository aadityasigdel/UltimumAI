# ADR-012 — Monorepo and Package Management

- **Status:** Proposed
- **Date:** 2026-12-03
- **Decision owner:** Architecture/build owner
- **Requirements:** `REQ-COMPAT-003`, `REQ-REL-001`, `REQ-SEC-001`, `REQ-SEC-002`

## Context

The approved design favors a modular monolith and says pnpm workspaces only where package boundaries justify them. The repository currently has no application source or package manifest; no dependency or package manager is installed/selected.

## Decision / proposal

Keep the source structure simple and create packages only for stable boundaries with clear ownership/testing/reuse. Treat pnpm workspaces as a candidate, not an accepted dependency or requirement. Decide package manager and workspace layout when implementation begins and can be verified.

## Alternatives considered

- **Create a large fixed package tree now:** rejected as empty boilerplate.
- **Use packages only when justified:** proposed.
- **Single monolithic directory:** viable initially; revisit with evidence.

## Advantages and disadvantages

- **Advantages:** avoids premature module boundaries and dependency overhead.
- **Disadvantages:** boundary extraction may require later refactor; exact tooling is undecided.

## Security implications

Package boundaries do not confer trust. Keep privileged main-process modules and untrusted renderer/extension interfaces separated through explicit validated contracts regardless of workspace layout.

## Consequences

No dependency installation in Task 4. Record package manager, lockfile, workspace, supply-chain and build evidence in a future implementation task.

## Evidence and references

Approved foundation design (`Application shape`, `Proposed engineering stack`); `docs/architecture/SYSTEM_DESIGN.md`; repository audit in `docs/implementation/REPOSITORY_AUDIT.md`.

## Revisit triggers

Implementation start, stable boundaries, build/test ownership or dependency governance evidence.
