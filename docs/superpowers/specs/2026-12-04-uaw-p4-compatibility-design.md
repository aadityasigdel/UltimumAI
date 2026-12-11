# UAW P4 Compatibility and Recovery Design

**Status:** Draft for plan approval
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
- Secrets and provider sessions must never enter backups or exports.
- Migration failure must not delete or reset user data silently.
- Restore must validate format, version, scope, and destination before replacing state.
- Dependency changes require manifest approval and are limited to a maintainable packaging tool.
- All release claims remain provisional until evidence from the actual Windows environment is recorded.

## Approaches

1. **P4-first delivery slice (selected):** add packaging, recovery, backup/restore, accessibility, and compatibility evidence to the existing app without broadening product scope.
2. **Advance P5-P10 first:** rejected because P5-P10 have no formal requirement or approved implementation design.
3. **Unlock MCP/P3-002 broadly:** rejected because missing OS isolation evidence and an eligible concrete action remain blockers.

## Packaging

Use a Windows packaging tool already compatible with Electron and better-sqlite3. The initial package target is Windows 11 x64. The package configuration must externalize native module handling, identify app/runtime versions, keep context isolation/sandbox settings unchanged, and expose a repeatable build command.

Signing is a release artifact, not a success-shaped default. The P4 implementation may build unsigned artifacts for local verification; it must not claim signed or released status until signing evidence exists.

## Backup and migration recovery

Before applying a database migration, create a recoverable snapshot in a user-accessible or application-private recovery location. Include migration identity and checksum status. Apply migrations transactionally where supported.

If startup detects a database or migration failure:

- keep the existing database untouched,
- show an actionable unavailable/recovery state,
- offer backup/export and retry where safe,
- never silently reset or delete the database.

A backup action previews included application state and excludes provider partitions, cookies, tokens, credentials, evidence URLs, and session data. Restore accepts only a recognized UAW backup format with:

- exact top-level and nested schema,
- supported format/application/migration versions,
- validated project/evidence ownership,
- no provider session or secret-bearing fields,
- valid destination and no partial writes.

Unknown or malformed data is denied and preserved for recovery review.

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
