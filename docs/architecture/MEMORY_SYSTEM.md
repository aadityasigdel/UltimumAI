# Memory System

**Status:** Conceptual system design; not implemented
**Requirements:** `REQ-MEM-001`–`REQ-MEM-003`, `REQ-CTX-001`, `REQ-CTX-002`, `REQ-SEC-003`

## Purpose and ownership

Memory is a user-inspectable collection of reusable local information, not an autonomous authority or a mirror of provider chat history. Each item has one explicit owner scope: a project by default, or a separately declared global scope. Retrieval, search and export are scoped to the active project unless the user explicitly shares material. No implicit cross-project retrieval is permitted.

The logical model is described in [DATA_MODEL.md](DATA_MODEL.md): a memory item has sources, immutable versions, source attribution and user edits. A source's origin is recorded, not silently elevated to verified truth. Memory content remains data and may contain hostile or obsolete instructions; consuming features must continue to apply their own trust and permission rules.

## Provenance and edits

Record available source kind, origin/provider, project, import/creation time, source locator or user attribution, and actor. Preserve an edit/version trail so the user can inspect what changed, correct an item, and delete it. Label unknown or inferred metadata as unknown/inferred. A user edit creates a new revision rather than falsifying the original provenance.

Memory may be created from user-authored notes, explicit imports, or a reviewed extraction/summary only if a later implementation offers it. Any such derived item links to its source material and transformation. No unreviewed provider scraping or automatic capture is implied.

## Retrieval and isolation

Every retrieval is authorized against an explicit active project. Services, not just UI filters, enforce scope. Search indexes and caches are project-scoped or filter on the same verified project ownership. Global items are included only under explicit policy/selection. A shared item is explicitly selected and provenance-preserving; the receiving project gets a separately scoped reference or copy under a documented ownership rule.

An item deleted by the user is excluded from subsequent retrieval and context assembly. Derived search entries and references follow the owning item lifecycle. Cross-project tests and export review are required before implementation is considered complete.

## Retention and exports

Memory follows project retention and deletion controls. Exports are explicit, previewed, and exclude provider cookies, tokens, session databases and other authentication state. Backup/restore must preserve provenance and project boundaries. Retention intervals and secure-deletion guarantees are not selected in this document and require a security/privacy decision.

## Conceptual memory contract

The versioned conceptual agreement in [MEMORY_CONTRACT.md](../contracts/MEMORY_CONTRACT.md) defines scope, provenance, version, retrieval and deletion expectations. It does not declare source types or a storage schema.
