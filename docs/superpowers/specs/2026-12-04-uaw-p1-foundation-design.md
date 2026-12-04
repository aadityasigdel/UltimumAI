# UAW P1 Foundation Design

**Status:** Draft for review
**Date:** 2026-12-04
**Approved parent spec:** [Phase 0 Foundation Design](2026-12-03-uaw-phase-0-foundation-design.md)

## Intent

Build the smallest testable P1 foundation: an Electron desktop shell, isolated provider web surfaces, explicit project boundaries, local persistence, narrow IPC, and a default-deny local authorization service.

P1 proves the architecture. It does not implement provider automation, MCP execution, memory retrieval, plugins, or side-effect tools.

## Approaches

### A: Electron shell first

Create provider views and window composition before projects and persistence.

Rejected for P1 because isolation, project context, and authorization cannot be demonstrated without stable project-scoped boundaries.

### B: Data-first project shell

Create projects and SQLite first, then provider views.

Rejected as a standalone P1 path because it would defer the provider trust boundary and Electron lifecycle prototype that P1 is intended to prove.

### C: Unified P1 foundation

Build a minimal modular Electron application with provider views, project persistence, narrow IPC, and local authorization together. Add a SQLite compatibility spike and provider/session lifecycle tests as prerequisites for later phases.

Selected for the approved P1 scope.

## Goals

- Run on Windows 11 x64.
- Use one local renderer and one Electron main-process trust zone.
- Compose the app and remote provider surfaces without granting remote content Node or privileged IPC access.
- Create, open, rename, and archive project records.
- Store project metadata and migrations in SQLite or an explicitly evaluated fallback.
- Isolate provider sessions by persistent partition.
- Enforce narrow, validated IPC sender and payload rules.
- Keep project identifiers bound to every project-owned operation.
- Keep provider automation disabled.
- Keep MCP, plugin, memory, context, and developer-workspace features out of P1.

## Non-goals

- Provider API integration or autonomous provider automation.
- MCP server launch or tool execution.
- File editing, terminal execution, external network tools, or plugins.
- Cross-platform packaging or release signing.
- Production backup UI or cloud synchronization.
- A polished provider-specific adapter.

## Application shape

- Electron main process owns windows, provider views, provider partitions, persistence, IPC registration, and authorization decisions.
- A sandboxed local renderer owns workspace UI only.
- A narrow preload surface exposes only typed, user-visible operations.
- Provider `webContents` receive no Node integration, privileged preload, generic IPC, or local filesystem bridge.
- Provider navigation and popup behavior are restricted; every view has explicit lifecycle cleanup.
- Remote provider pages remain outside the local authorization trust zone.

The candidate view composition is Electron `BaseWindow` plus `WebContentsView`. `BrowserView` is not used.

## Projects and persistence

- A project has an ID, name, status, timestamps, and optional description.
- Project state is project-scoped and carries the project ID into IPC and persistence operations.
- Switching projects clears transient project selection.
- Archive is a status change, not data deletion.
- SQLite is the proposed metadata store. The implementation must first verify the selected Electron runtime's bundled Node, FTS5 requirement, synchronous workload suitability, migrations, Windows packaging, backup/recovery, and native rebuild path.
- `node:sqlite` is preferred only if the selected Electron runtime provides tested support. A native driver may be used only after Electron ABI, packaging, FTS5, and recovery evidence.
- Database work must not block the renderer or UI thread or the Electron main-process event loop.
- Database failure denies project-owned and privileged operations; it must not weaken authorization or disable otherwise independent, user-mediated provider browsing.

## Security and IPC

- Context isolation and renderer sandboxing are enabled.
- The preload bridge is narrow and typed.
- Every IPC handler validates sender frame/window, action, project scope, and payload.
- The local authorization service defaults to deny.
- Models and provider pages cannot authorize local operations.
- Provider credentials/cookies remain outside project exports.
- Unknown, malformed, stale, or mismatched project requests are denied.
- The main process owns provider partition naming and teardown.

## Provider sessions

- Each provider receives a distinct persistent partition.
- Provider pages are untrusted remote content.
- Navigation, external protocol, permission, popup, and logout behavior are restricted and tested.
- Closing a window explicitly closes attached provider `webContents` and its resources.

## Testing

P1 requires focused tests for:

- project creation, rename, open, archive, and invalid input;
- project switching and cross-project data denial;
- migration creation and upgrade behavior;
- narrow IPC sender/payload/project validation;
- provider partition separation;
- provider navigation/popup/permission restrictions;
- provider view teardown;
- database failure and denial behavior;
- loading, error, empty, and interrupted-work states;
- keyboard operation and accessibility semantics for P1-owned UI;
- contract or migration version mismatch behavior;
- Windows 11 x64 startup, lifecycle, and measured baseline evidence;
- Windows x64 startup, main/renderer lifecycle, and crash recovery.

No test may claim provider isolation or IPC security until the implementation run demonstrates it.

## Review focus

1. A provider page must not gain Node or privileged IPC.
2. Project switching must deny stale or mismatched project operations.
3. Database failure must deny operations instead of weakening checks.
4. Provider partition reuse or teardown failure must not leak session state.
5. SQLite selection must be proven in the actual Electron runtime rather than inferred from Node documentation.

## Decisions left to implementation

- Exact Electron, Node/Electron, React, Vite, test runner, package manager, and SQLite versions.
- Whether `node:sqlite` or a rebuilt native driver is compatible.
- Exact provider partition names.
- Exact project archive naming and UI copy.
- Exact package boundaries within the modular monolith.

These decisions are implementation choices unless they change the security or product constraints above.
