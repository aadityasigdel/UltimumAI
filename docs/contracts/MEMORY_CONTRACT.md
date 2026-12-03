# Memory Contract

**Conceptual contract version:** 0.1.0
**Status:** Proposed logical agreement; no source types or storage schema exist
**Requirements:** `REQ-MEM-001`–`REQ-MEM-003`, `REQ-CTX-002`, `REQ-WORK-003`

## Scope

Each memory item has exactly one owning project or an explicitly declared global scope. Project retrieval, search, context assembly and export include only that project's authorized items unless the user deliberately shares them. UI filtering alone is not an enforcement mechanism.

## Provenance and versioning

A memory item has an origin/source record, available creation/import time, actor, project/scope and immutable revision history. Preserve user edits as new revisions. Mark missing or inferred metadata as such. Provenance identifies source; it does not certify truth or trustworthiness.

## Use and deletion

Memory is user-inspectable, correctable and deletable. After deletion, the item is excluded from future retrieval and context; derived indexes and caches follow the same ownership/deletion policy. Sharing is explicit and preserves lineage in the receiving scope. Export excludes provider credentials, cookies and session data.

Retention duration, physical representation, encryption and secure-deletion guarantees require separate implementation/security decisions.

See [MEMORY_SYSTEM.md](../architecture/MEMORY_SYSTEM.md) and [DATA_MODEL.md](../architecture/DATA_MODEL.md).
