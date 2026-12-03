# ADR-001 — Modular Monolith

- **Status:** Accepted (conceptual architecture direction; no implementation claim)
- **Date:** 2026-12-03
- **Decision owner:** Product/architecture owner
- **Requirements:** `REQ-SEC-001`, `REQ-SEC-002`, `REQ-WORK-001`, `REQ-COMPAT-003`

## Context

The approved foundation design calls for an inspectable desktop application with a small number of explicit trust boundaries. Premature microservices or empty packages would add operational complexity without evidence of a stable independent deployment boundary.

## Decision / proposal

Use a modular monolith as the architectural direction. Keep main-process, renderer, provider-view, policy, project/data, MCP-host and extension responsibilities behind explicit contracts. Create packages only when independently testable ownership or reuse justifies them. This is not a source tree or implementation.

## Alternatives considered

- **Microservices:** rejected for a local desktop product with no demonstrated independent service need.
- **One undifferentiated application module:** rejected because privilege and ownership boundaries must remain inspectable.
- **Large fixed package tree:** rejected as empty boilerplate; exact package boundaries remain open.

## Advantages and disadvantages

- **Advantages:** simpler local lifecycle and deployment; explicit code boundaries; lower foundation overhead.
- **Disadvantages:** requires discipline to avoid boundary erosion; scale and package ownership have not been tested.

## Security implications

The modular monolith does not make all code trusted. Main-process privilege remains narrow; renderer, remote provider contents, imports, MCP servers and future plugins remain distinct trust zones. The local permission engine is authoritative; no module may treat model output as authorization.

## Consequences

Design modules and contracts first; measure before splitting. Revisit only when stable ownership, testing or runtime evidence justifies a package/process boundary.

## Evidence and references

Approved `docs/superpowers/specs/2026-12-03-uaw-phase-0-foundation-design.md` (Application shape); `docs/architecture/SYSTEM_DESIGN.md`; `docs/architecture/PROCESS_ARCHITECTURE.md`.

## Revisit triggers

Independent release, runtime, security or ownership needs demonstrated by implementation evidence.
