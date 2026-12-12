# UAW P4 Compatibility and Recovery Design

**Status:** Approved for implementation
**Scope:** P4 Windows packaging, migration recovery, backup/restore, accessibility, and compatibility documentation
**Parent baseline:** [Approved Phase 0 foundation](2026-12-03-uaw-phase-0-foundation-design.md)
**Roadmap:** [UAW roadmap](../../../ROADMAP.md)

## Intent

Complete P4 only: make the existing Windows 11 x64 application distributable, recoverable, accessible, and accurately documented as a compatibility baseline. P5-P10 remain roadmap-level work; P2 MCP and P3-002 remain blocked or deferred.

## Goals

- Produce a repeatable unsigned/local Windows x64 package for the tested environment.
- Preserve recoverable state across application and database startup/migration failures.
- Add explicit, previewable backup and restore workflows that exclude provider sessions and secrets.
- Complete keyboard, semantics, text-scaling, and reduced-motion checks for UAW-owned surfaces.
- Record exact OS, Electron, Node, architecture, package, and verification evidence.

## Non-goals

- Claim macOS or Linux support.
- Enable MCP, plugins, side-effect tools, provider submission, scraping, or result insertion.
- Implement P3-002 automatic approval integration.
- Implement P5-P10 features.

## Constraints

- Actual provider websites remain manual interfaces.
- Existing provider, project, evidence, IPC, and MCP trust boundaries remain unchanged.
- Portable backups include only `projects`, `conversations`, `messages`, `memory_items`, `memory_versions`, `context_capsules`, `context_capsule_revisions`, `context_capsule_sources`, `context_capsule_revision_details`, `context_capsule_source_snapshots`, `capsule_handoff_records`, `skills`, `skill_versions`, `skill_metadata`, `skill_selections`, and `audit_events`. They exclude derived FTS tables, provider permission/capability evidence, MCP configuration/execution state, provider sessions, and structured credential fields. They preserve user-authored project data; the preview must warn that arbitrary text is not automatically scrubbed for secrets and require explicit confirmation.
- Migration failure must not delete or reset user data silently.
- Restore must validate format, version, scope, and destination before importing project data.
- Dependency changes require manifest approval and are limited to a maintainable packaging tool.
- All release claims remain provisional until evidence from the actual Windows environment is recorded.

## Approaches

1. **P4-first delivery slice (selected):** add packaging, recovery, backup/restore, accessibility, and compatibility evidence to the existing app without broadening product scope.
2. **Advance P5-P10 first:** rejected because P5-P10 have no formal requirement or approved implementation design.
3. **Unlock MCP/P3-002 broadly:** rejected because missing OS isolation evidence and an eligible concrete action remain blockers.

## Packaging

Follow ADR-014: prototype a packaging candidate before selecting it. The initial package target is Windows 11 x64. The prototype must verify install/launch, native module and worker inclusion, runtime versions, and security configuration; record update/rollback evidence or keep those claims explicitly unresolved. Keep context isolation/sandbox settings unchanged and expose a repeatable build command only after the candidate is verified.

Signing is a release artifact, not a success-shaped default. The P4 implementation may build unsigned artifacts for local verification; it must not claim signed or released status until signing evidence exists.

## Backup and migration recovery

Before applying a database migration, create a private staging snapshot with parameterized SQLite `VACUUM INTO ?`, which captures committed WAL state without copying the live database file. Apply migrations and integrity/foreign-key checks to the staging database, close it, and atomically promote it only after they succeed. On failure, leave the original database unchanged and surface recovery guidance. This internal snapshot is distinct from a user-portable backup.

If startup detects a database or migration failure:

- keep the existing database untouched,
- show an actionable unavailable/recovery state,
- offer backup/export and retry where safe,
- never silently reset or delete the database.

A portable backup action previews included application data and excludes provider partitions, cookies, tokens, structured credentials, provider permission/capability evidence (including evidence URLs), MCP configuration/execution state, and session data. It preserves user-authored project content; the preview warns that arbitrary text is not heuristically scrubbed and requires explicit user confirmation. Main-process native dialogs choose backup/restore paths; renderer IPC never accepts arbitrary filesystem paths. Restore accepts only a recognized UAW backup format with:

- exact top-level and nested schema,
- supported format/application/migration versions,
- validated project ownership and record relationships,
- no provider/session/MCP/credential fields,
- valid destination and no partial writes.

Restore imports projects into the current local profile without overwriting existing projects. Reject the entire archive before writing if project ownership/relationships are invalid or any imported identifier conflicts with existing data. Insert all accepted records transactionally. Unknown or malformed data is denied and preserved for recovery review.

Restore selection, validation, count-only preview, and explicit confirmation run in the trusted main process. The main process opens the selected file once, prepares and validates an in-memory archive, presents only aggregate counts plus the portable content warning, and imports that exact prepared archive only after a positive native confirmation; it does not reread or reparse the file after confirmation. File paths and archive contents never cross the renderer bridge. Open/save/confirmation cancellation is a distinct `P4_CANCELLED` result, not an error.

Task 2 rejects portable archives larger than `50 * 1024 * 1024` bytes before reading/parsing them and rejects payloads with more than `100000` aggregate rows before relationship validation or import. Relationship checks use one-time project/record indexes rather than repeated full-array scans. The payload digest is SHA-256 integrity checking only, not a signature or proof of authenticity. Preview returns counts only; a separately exported warning string must state that user-authored text is not heuristically scrubbed for secrets. The private migration snapshot is not the portable archive and is never offered as a user backup.

## Accessibility

The existing P1-P3 UAW-owned screens must remain keyboard reachable with logical focus order and visible focus. Status/error changes must use accessible semantics and avoid color-only meaning. Text scaling must not clip primary actions. Reduced-motion preference must disable authored motion.

Automated accessibility checks supplement, but do not replace, a bounded keyboard and semantic review of project, handoff, evidence, backup, and recovery states.

## Compatibility

Document a compatibility matrix that records OS edition/build, architecture, Electron version, Node runtime, native module/build identity, and package result. macOS, Linux, ARM64, and unsupported Windows configurations remain explicit unverified targets. No claim of support will be made without dedicated evidence.

## Acceptance evidence

- Unit tests prove backup/restore validation and secret exclusion.
- Tests prove migration failure preserves the prior database and surfaces recovery.
- IPC tests prove payload shape, trusted-main-frame authorization, and denial on malformed restore data.
- UI/E2E tests prove keyboard reachability and recovery states.
- Build tests prove the Windows package and worker/native-module layout launch.
- Documentation shows exact environment and verification evidence, or explicitly marks unavailable evidence.

## Deferred decisions

- P2 MCP remains blocked pending compatibility and OS-isolation evidence.
- P3-002 remains deferred until a concrete eligible action and approval boundary exist.
- P5-P10 remain roadmap-level without separate approved requirements/designs.
- Code signing and publishing require separate credential, certificate, and release approval.
