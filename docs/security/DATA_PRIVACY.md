# Data Privacy and Handling

**Status:** Phase 0 handling policy; retention, encryption, key management and deletion behavior remain implementation decisions.
**Requirements:** `REQ-SEC-003`, `REQ-MEM-001`–`REQ-MEM-003`, `REQ-CTX-001`–`REQ-CTX-003`, `REQ-PROV-003`, `REQ-WORK-001`–`REQ-WORK-003`, `REQ-REL-002`.

## Data categories and handling

| Category | Examples / owner | Required handling |
|---|---|---|
| Safe metadata | Project names, provider catalog identifiers, capability/evidence status | Minimize; expose only defined fields over IPC; audit safely |
| Project content | User notes, conversations stored in UAW, selected files, memory, capsules, imported responses | Explicit project ownership; service-side scope checks; user-selected/reviewed transfer; no implicit cross-project retrieval |
| Untrusted external content | Provider pages, model output, imports, MCP descriptors/results, skill text | Preserve provenance; treat as data; sanitize/bound before display; never treat as authorization or executable code |
| Authentication/session state | Provider cookies, local storage, session databases, access tokens | Provider-specific session boundary; never store in project records or ordinary logs/IPC; exclude from exports/backups |
| Secrets and credentials | MCP credentials, encryption keys, sensitive local values | Protected-secret abstraction; ordinary persistence stores references/metadata, not plaintext; exact OS mechanism unresolved |
| Audit/security metadata | Decision, actor, target, scope, result and correlation reference | Minimal and redacted; no unnecessary prompts, complete tool outputs, credentials or provider session content |
| Backups and exports | User-requested project or workspace archives | Explicit preview and destination; state included scope; exclude provider auth/session state and secrets; validate restore ownership and paths |

## Collection, use, sharing

Provider websites remain external reasoning interfaces. UAW stores provider content only when the user explicitly imports or records it. UAW does not silently mirror provider conversations. The user reviews complete context before copying to a provider and decides whether to import a result. Automated submission, extraction and result insertion are disabled unless the exact provider/capability has both current human-reviewed permission evidence and a demonstrated technical capability. No legal approval is claimed.

Projects own their content by default. Retrieval, caches, indexes, attachments and exports follow the verified project scope. Cross-project use requires explicit sharing with provenance. User approval is not provider permission.

## Retention, deletion, and recovery

Retention periods, secure deletion guarantees, encryption at rest, key protection, export format, backup cadence and restore UX are unresolved. Before implementation, define them in an evidence-backed decision and test the behavior. Deletion must address derived indexes, caches, references and attachment blobs under the selected policy. Backups must not silently expand scope or restore authentication state.

## Traceability

Authoritative requirements: `REQ-SEC-003`, `REQ-MEM-001`–`REQ-MEM-003`, `REQ-CTX-001`–`REQ-CTX-003`, `REQ-PROV-003`–`REQ-PROV-005`, `REQ-WORK-001`–`REQ-WORK-003`, and `REQ-REL-002`. See [DATA_MODEL.md](../architecture/DATA_MODEL.md), [DATABASE_DESIGN.md](../architecture/DATABASE_DESIGN.md), and [TECHNICAL_RESEARCH.md](../architecture/TECHNICAL_RESEARCH.md).
