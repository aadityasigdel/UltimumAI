# Security Controls

**Status:** Required controls and evidence plan; no control is represented as implemented.
**Requirements:** `REQ-SEC-001`–`REQ-SEC-004`, `REQ-PROV-003`–`REQ-PROV-005`, `REQ-MCP-001`–`REQ-MCP-004`, `REQ-PLUG-003`.

## Control register

| ID | Boundary / control | Enforcement owner | Required evidence before claiming verified |
|---|---|---|---|
| SC-01 | Remote provider web contents get no Node integration, privileged preload or tool authority; context isolation, renderer sandboxing and restrictive navigation/popup/permission policies are required. | Electron main-process owner | Electron security checklist and adversarial integration tests on the selected runtime |
| SC-02 | IPC is narrow, versioned and schema-validated; validate sender/frame/origin and bind project scope in trusted services. Unknown operations and versions fail closed. | Main-process/API owner | Sender, payload, version, project-scope and escalation tests |
| SC-03 | Local authorization engine is authoritative and deny-by-default; models, providers, servers, skills, plugins and user-interface values cannot grant or widen access. | Authorization-service owner | Allow/deny, scope mismatch, changed payload, replay and audit tests |
| SC-04 | Provider capability and permission evidence are distinct. Only a human maintainer records permission; incomplete, unreviewed, stale, ambiguous, conflicting, revoked or out-of-scope evidence disables automation. | Provider-evidence maintainer | Per-provider/per-capability record audit, human review evidence and negative-gate tests |
| SC-05 | Provider website work is user-mediated by default; automatic submission, extraction and result insertion require separate passed permission and technical gates. | Provider workflow owner | Manual workflow walkthrough for all seven providers; independent denial tests per behavior |
| SC-06 | Provider session partitions are independently owned; cookies, tokens and browser databases never enter project exports, ordinary IPC or logs. | Provider-session/data owner | Partition isolation, teardown, clear-data and seeded-secret export/IPC/log tests |
| SC-07 | MCP tool discovery and output are untrusted; validate identity/revision, schema, project scope and authorization; sanitize/bound/redact outputs; user reviews handoff. | MCP host owner | Malicious server/protocol tests, secret/output tests, cancellation and audit review |
| SC-08 | Do not launch local STDIO until OS-enforced isolation confines the server to explicitly selected project data read-only and blocks unrelated filesystem, child-process and network side effects. | MCP/runtime and platform-security owners | Demonstrated hostile-server prototype, OS enforcement evidence and security review. If unavailable, keep launch disabled and defer the slice. |
| SC-09 | Executable plugins are blocked until OS-enforced isolation, least privilege, lifecycle/update controls and hostile-plugin tests are demonstrated and reviewed. | Plugin/security owner | Reviewed sandbox and adversarial evidence plus explicit release gate |
| SC-10 | Skills remain data-only; imported text is never evaluated as code or granted tools/permissions. | Skills/data owner | Loader-path review and tests proving no evaluation or privilege path |
| SC-11 | Filesystem scope is project-owned; reject path traversal, symlink escape and cross-project access. Host-side path checks do not substitute for OS sandboxing. | Filesystem/data owner | Traversal, link, path normalization, case and two-project tests |
| SC-12 | Secrets are handled through a protected-secret abstraction; logs, errors, exports, backups and handoffs minimize/redact sensitive data. | Data/security owner | Seeded-secret scans and archive/restore/logging review |
| SC-13 | Audit records explain policy decisions and outcomes with minimal sensitive content; audit data is not authority. | Security/data owner | Audit completeness and redaction tests across allow, deny, failure and cancellation |

## Enforcement and release posture

These are architecture requirements, not delivered technical controls. No model-authored policy, allowlist, manifest, provider feature, MCP declaration, user approval, or successful capability probe can override a blocked gate. Build and security owners must attach actual reproducible verification artifacts before changing a control to implemented/verified.

## Requirement trace

`REQ-SEC-001`–`REQ-SEC-004`, `REQ-PROV-003`–`REQ-PROV-005`, `REQ-MCP-001`–`REQ-MCP-004`, `REQ-PLUG-002`–`REQ-PLUG-003`, `REQ-SKL-001`, `REQ-MEM-003`, `REQ-WORK-001`–`REQ-WORK-003`, and `REQ-REL-003`.

See [THREAT_MODEL.md](THREAT_MODEL.md), [PERMISSION_MODEL.md](PERMISSION_MODEL.md), [PROVIDER_ISOLATION.md](PROVIDER_ISOLATION.md), and [PLUGIN_SECURITY.md](PLUGIN_SECURITY.md).
