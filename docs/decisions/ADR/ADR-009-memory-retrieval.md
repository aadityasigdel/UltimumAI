# ADR-009 — Memory Retrieval

- **Status:** Proposed
- **Date:** 2026-12-03
- **Decision owner:** Product/data owner
- **Requirements:** `REQ-MEM-001`–`REQ-MEM-003`, `REQ-CTX-001`–`REQ-CTX-003`, `REQ-WORK-001`, `REQ-SEC-002`, `REQ-SEC-003`

## Context

Memory should be user-inspectable local information, not an autonomous authority or provider-chat mirror. Project isolation and provenance are baseline requirements; exact retrieval/ranking implementation is not evidenced.

## Decision / proposal

Scope memory to an explicit project by default, preserve source/version/user-edit provenance, and require explicit selection for cross-project sharing. Retrieve only after service-side active-project authorization. Global memory is an explicit, separate scope. Treat all memory text as untrusted data.

## Alternatives considered

- **Global implicit retrieval:** rejected due cross-project exposure.
- **Automatic provider-chat mirroring:** rejected by product direction and permission uncertainty.
- **Project-scoped, user-inspectable records:** proposed.

## Advantages and disadvantages

- **Advantages:** limits cross-project leakage and allows provenance/inspection.
- **Disadvantages:** explicit sharing adds user steps; ranking, deletion propagation, index design and retention are unsettled.

## Security implications

The active project supplied by a renderer/model is not proof of authorization. Enforce scope in services and indexes/caches; deletion must affect derived retrieval. Memory instructions cannot override policy.

## Consequences

Specify and prototype retrieval/indexing, ranking, explicit global scope, deletion and two-project isolation tests before implementation claims.

## Evidence and references

`docs/architecture/MEMORY_SYSTEM.md`; `docs/architecture/DATA_MODEL.md`; `docs/contracts/MEMORY_CONTRACT.md`; `REQUIREMENTS.md`.

## Revisit triggers

Prototype results, retention/deletion decisions, retrieval quality evidence or changed project-sharing requirements.
