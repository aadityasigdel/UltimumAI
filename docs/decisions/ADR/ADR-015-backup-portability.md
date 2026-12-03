# ADR-015 — Backup and Portability

- **Status:** Needs prototype
- **Date:** 2026-12-03
- **Decision owner:** Data/security owner
- **Requirements:** `REQ-SEC-003`, `REQ-MEM-003`, `REQ-WORK-003`, `REQ-REL-002`, `REQ-COMPAT-003`

## Context

Users need explicit project-scoped export and recovery, but database driver, backup format, encryption/key management, attachment storage, retention and restore validation are unresolved. Provider authentication state must never enter workspace exports.

## Decision / proposal

Require explicit export/backup with a preview of included content, scope validation, and exclusion of provider cookies, tokens, session databases and protected secrets. Validate paths, ownership and schema on restore. Do not select format, encryption mechanism, schedule or portability guarantees until a prototype and threat review.

## Alternatives considered

- **Silent/automatic full-profile backup:** rejected because it may capture authentication state or exceed user intent.
- **Unencrypted opaque archive:** not accepted without risk analysis.
- **Explicit scoped backup with validated restore:** proposed.

## Advantages and disadvantages

- **Advantages:** user-visible scope, reduced credential leakage, recoverable project data.
- **Disadvantages:** implementation complexity; encryption, portability and secure deletion remain unknown.

## Security implications

Backups are sensitive. Protect destination and keys, exclude session partitions and secret values, reject path traversal and scope expansion, and test restore against malicious or incompatible input. No encryption or security guarantee is claimed.

## Consequences

Prototype backup/restore on the chosen persistence/runtime, with seeded secrets, corruption/interruption, migration and cross-project tests. Specify retention and recovery before release.

## Evidence and references

`docs/architecture/DATABASE_DESIGN.md`; `docs/architecture/DATA_MODEL.md`; `docs/security/DATA_PRIVACY.md`; `REQUIREMENTS.md`.

## Revisit triggers

SQLite driver selection, storage/encryption prototype, recovery testing, platform changes or new retention requirements.
