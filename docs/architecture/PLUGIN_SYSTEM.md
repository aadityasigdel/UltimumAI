# Plugin System

**Status:** Capability and lifecycle proposal; executable plugins are blocked
**Requirements:** `REQ-PLUG-001`–`REQ-PLUG-003`, `REQ-SEC-001`, `REQ-SEC-002`

## Scope and safety posture

Plugins are optional extensions distinct from skills. A plugin manifest may declare identity, version, origin, requested capabilities, and lifecycle metadata. A manifest is a declaration for review, not a grant. Local authorization decides whether any capability can be used. UAW must not expose Electron main-process internals, generic IPC, arbitrary filesystem access, or broad ambient authority to a plugin.

**Executable plugins remain unavailable** until an OS-enforced isolation design, capability restrictions, lifecycle/update controls, and hostile-plugin tests are demonstrated and reviewed. A separate process alone is not evidence of a safe sandbox. This document does not select a sandbox, runtime, signing system, distribution format, package structure, or exact manifest schema.

## Conceptual manifest and permissions

The versioned [PLUGIN_CONTRACT.md](../contracts/PLUGIN_CONTRACT.md) defines conceptual fields: stable plugin identity, human-readable name, version, publisher/source, declared capabilities, scope requested (workspace/project), compatibility metadata and entrypoint kind. Undeclared capability use is denied. Unknown manifest versions, invalid signatures/metadata where signatures are later required, or unsupported capabilities fail closed.

Requested permission is separate from granted permission. Any later allowed extension receives only a reviewed, revocable, project- or workspace-scoped grant. The host checks each operation at the point of use; the plugin cannot grant itself access or ask an LLM to approve it.

## Lifecycle proposal

1. Discover/install only through an explicitly chosen source and validate metadata.
2. Show identity, publisher/source, requested capabilities, scope, and risk before enabling.
3. Keep disabled until the security gate for its execution model passes.
4. On enablement, apply least privilege and record the human decision.
5. Provide disable, revoke, update review and removal paths; preserve only minimal audit metadata.

Data-only assets with no executable behavior may be handled through a separate reviewed import path, but must not be conflated with executable plugins or gain host capabilities. Skills have their own strictly data-only contract.

## Open decisions and traceability

Blocked pending evidence: OS-level sandbox technology, threat model, transport to host, package/update/signature boundaries, lifecycle ownership, hostile-plugin tests and exact package boundaries. No package is mandated by this proposal.

See `REQ-PLUG-001`–`REQ-PLUG-003`, `REQ-SEC-001`, and `REQ-SEC-002` in `REQUIREMENTS.md`.
