# Security

**Status:** Phase 0 security policy and implementation gates; no controls are claimed implemented or verified.

UAW is a local-first workspace around provider websites. Provider pages, imported files, model output, MCP servers, skills, and future plugins are untrusted. The local permission engine is authoritative for local operations; neither a model nor an external component may grant itself authority.

## Non-negotiable boundaries

- Provider websites are reasoning interfaces; user-mediated operation and transfer are the default. Provider APIs are not the core integration.
- Provider permission and technical capability are separate records. Only a human maintainer may record permission evidence. Unknown, stale, ambiguous, conflicting, incomplete, unreviewed, or out-of-scope evidence disables the affected automation. No legal approval is claimed.
- Remote provider web contents must receive no Node integration, privileged preload, or local tool authority. Provider sessions must be isolated and excluded from project exports.
- MCP servers are untrusted. Do not launch a local STDIO server until OS-enforced isolation is demonstrated to confine it to explicitly selected project data with read-only access and block unrelated filesystem, child-process, and network side effects. This is a required pre-implementation gate, not a delivered feature.
- Executable plugins remain blocked pending demonstrated OS-enforced isolation and review. No plugin or MCP server may receive unrestricted Electron/main-process access. Skills must remain data only and must never be executed as code.
- Unknown operations and unrestricted access must be denied by default. User approval for a local operation does not imply provider permission for website automation.

## Security records

- [Threat model](docs/security/THREAT_MODEL.md) — threats, trust boundaries, owners, controls, and planned verification evidence.
- [Security controls](docs/security/SECURITY_CONTROLS.md) — fail-closed control register and release gates.
- [Permission model](docs/security/PERMISSION_MODEL.md) — local permission tiers and decision authority.
- [Data privacy](docs/security/DATA_PRIVACY.md) — data categories, handling, exports, and unresolved retention decisions.
- [Plugin security](docs/security/PLUGIN_SECURITY.md) — blocked executable-extension boundary.
- [Provider isolation](docs/security/PROVIDER_ISOLATION.md) — provider evidence matrix, session boundary, and MCP/STDIO gate.
- [Architecture decisions](docs/decisions/ADR/ADR_TEMPLATE.md) — template and the 15 Task 4 records in this directory.

## Traceability

This policy documents, but does not mark implemented, `REQ-SEC-001`–`REQ-SEC-004`, `REQ-PROV-001`–`REQ-PROV-005`, `REQ-MCP-001`–`REQ-MCP-004`, `REQ-PLUG-001`–`REQ-PLUG-003`, `REQ-SKL-001`–`REQ-SKL-003`, `REQ-WORK-001`–`REQ-WORK-003`, `REQ-MEM-003`, `REQ-REL-003`, and `REQ-COMPAT-001`. `REQUIREMENTS.md` remains authoritative.

No application implementation, sandbox, permission engine, legal review, provider approval, or security certification is delivered by these documents. Reassess after prototypes, security tests, provider evidence review, and before release.
