# Plugin Security

**Status:** Executable plugins are **Blocked**; no plugin sandbox or runtime is implemented.
**Requirements:** `REQ-PLUG-001`–`REQ-PLUG-003`, `REQ-SKL-001`, `REQ-SKL-003`, `REQ-SEC-001`, `REQ-SEC-002`.

## Boundary

An extension manifest is a declaration, not authority. A future host may inspect identity, source, version, requested capabilities, and project/workspace scope, but installation, selection, or approval does not grant undeclared capabilities. No plugin or MCP server receives unrestricted Electron/main-process access, generic privileged IPC, arbitrary filesystem access, ambient credentials, or authority to update local policy.

## Execution gate

Executable plugins remain unavailable until all required evidence has been demonstrated and reviewed:

1. OS-enforced isolation appropriate to the target platform and threat model.
2. Least-privilege capability broker, verified scope restrictions, and prevention of direct host/main-process access.
3. Controlled process lifecycle, updates, publisher/source identity, revocation and cleanup.
4. Hostile-plugin tests covering filesystem, child-process, network, IPC, secret, project-boundary and escape attempts.
5. Explicit security review and release-gate approval.

A separate process, manifest, allowlist, UI approval, or host-side API checks alone do not prove OS isolation. Until the gate passes, do not launch executable plugin code.

## Skills are data, not code

Skills are reviewed instruction/data packages. Their text can be hostile or policy-conflicting, but is never evaluated as code, cannot access APIs/tools, and cannot grant permission. The skill loader must remain distinct from any future plugin runtime. Do not conflate an imported skill with an executable extension.

## Traceability and references

See [PLUGIN_CONTRACT.md](../contracts/PLUGIN_CONTRACT.md), [SKILL_FORMAT.md](../contracts/SKILL_FORMAT.md), [PLUGIN_SYSTEM.md](../architecture/PLUGIN_SYSTEM.md), and `REQUIREMENTS.md`. This document records a blocked gate, not sandbox evidence.
