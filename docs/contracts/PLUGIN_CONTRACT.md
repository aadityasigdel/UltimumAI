# Plugin Contract

**Conceptual contract version:** 0.1.0
**Status:** Manifest/capability proposal; executable plugin use is blocked
**Requirements:** `REQ-PLUG-001`–`REQ-PLUG-003`, `REQ-SEC-001`, `REQ-SEC-002`

## Manifest agreement

A future plugin manifest conceptually identifies a stable plugin, display name, version, publisher/source, compatibility information, requested capability list, requested scope (workspace/project), and entrypoint kind. Exact syntax, package boundaries, signing, distribution and lifecycle are not selected.

Declared capabilities are requests, not grants. Unknown manifest versions, malformed declarations, undeclared runtime actions, unsupported capabilities and scope mismatches fail closed. A local permission grant is separate, human-reviewed, scoped, revocable, and checked by the host at each use.

## Execution restriction

Executable plugins remain unavailable until an OS-enforced isolation strategy, least-privilege capability controls, update/lifecycle model and hostile-plugin tests are demonstrated and approved. A child process alone is not a sufficient sandbox. Plugins do not receive main-process internals, generic IPC, arbitrary filesystem access or ambient credentials.

Data-only instruction packages are handled by the separate [skill format](SKILL_FORMAT.md) and cannot load code or gain plugin privileges.

See [PLUGIN_SYSTEM.md](../architecture/PLUGIN_SYSTEM.md).
