# Database Design Proposal

**Status:** Persistence direction proposed; driver and physical schema undecided
**Requirements:** `REQ-COMPAT-003`, `REQ-REL-002`, `REQ-WORK-001`, `REQ-MEM-001`–`REQ-MEM-003`, `REQ-SEC-003`

## Direction

SQLite is the proposed local canonical metadata store because the product is local-first and needs transactions, migrations, and potentially full-text search. This is not a final driver choice or a claim that a database has been implemented. Provider browser storage remains in separate Electron session partitions, not in this database.

The technical research records that Node's built-in `node:sqlite` is Release Candidate in the reviewed docs, synchronous, and tied to the Electron-bundled Node version. Native alternatives such as `better-sqlite3` have build/rebuild implications. No driver is selected until an Electron/Windows compatibility spike verifies runtime compatibility, FTS5 needs, packaged Windows behavior, migration, backup and recovery.

## Logical record groups

See [DATA_MODEL.md](DATA_MODEL.md) for ownership and relationships. At the conceptual level, persistent groups include:

- workspace and explicitly scoped projects;
- provider catalog, isolated provider-session metadata, technical-capability and human permission-evidence records;
- UAW-local conversations/messages and explicit user-import metadata;
- memory items, sources and immutable versions;
- context capsules, immutable capsule revisions and source references;
- skills and immutable skill versions;
- plugin manifests and separate permission grants;
- MCP server configuration, credential references, discovered tool/resource/prompt descriptors, execution records and sanitized results;
- workspace/project permission policies;
- attachments and content references;
- snapshots/exports and audit events;
- migration history.

These names are conceptual records only. Exact table names, columns, key format, normalization and package boundaries are open.

## Persistence invariants

- Project-owned records have a verified project relationship; service-level authorization enforces ownership.
- Provider cookies/session database files are outside project persistence and excluded from exports.
- MCP credentials are stored by a protected-secret abstraction; ordinary database fields contain references/metadata, not plaintext secrets. The OS mechanism is an implementation decision.
- Search indexes, derived summaries, attachments and caches respect the same project ownership and deletion rules as their sources.
- Permission status and technical capability are distinct, versioned/evidenced records. No schema shortcut may imply permission from capability.
- Audit events are minimal and redacted. Do not persist secrets or unnecessary complete prompts/tool outputs solely for audit.
- Schema changes are versioned and applied through migrations. A migration failure must not silently proceed with partially transformed data.

## Migration and recovery expectations

Before a migration, maintain a recoverable database state through an implementation-tested backup strategy. Apply migrations transactionally where the engine/operation supports it, record migration identity/checksum/status, and halt on unknown ordering or checksum mismatch. Startup failure must surface actionable recovery instead of deleting or silently resetting user data.

Snapshots/backups are user-controlled and scoped. Export previews declare included content and exclude provider cookies, tokens, credentials and session stores. Restore validates format/version, ownership, paths and content before importing; it cannot silently broaden project access.

## Search and performance

FTS5 is a research/prototype question, not an assumed capability. If introduced, index content only when the user has stored it in UAW, respect project filters at query time and rebuild/delete indexes consistently. Blocking database work must not freeze the renderer. Performance budgets remain provisional until measured on the recorded Windows 11 x64 target (`REQ-PERF-001`, `REQ-PERF-002`).

## Open decisions

Pending: driver, Electron and embedded Node versions, FTS5 availability, native module rebuild/package flow, encryption and key management, backup format, attachment storage, migration framework, retention policy, and Windows recovery test results. Resolve through evidence and recorded decision before claiming the persistence design is implementation-ready.
