# ADR-010 — Executable Plugin Isolation

- **Status:** Blocked
- **Date:** 2026-12-03
- **Decision owner:** Security/plugin owner
- **Requirements:** `REQ-PLUG-001`–`REQ-PLUG-003`, `REQ-SEC-001`, `REQ-SEC-002`

## Context

Executable plugins are untrusted code. A separate process, manifest, allowlist or user approval does not establish OS-enforced isolation. No sandbox, capability broker or hostile-plugin evidence is available.

## Decision / proposal

Block executable plugins. Do not launch plugin code until OS-enforced isolation, least-privilege capability controls, lifecycle/update controls, and hostile-plugin tests are demonstrated and reviewed. No plugin or MCP server receives unrestricted Electron/main-process access. Data-only skills remain a separate non-executable system.

## Alternatives considered

- **Run plugins in the main process:** rejected.
- **Launch child process without OS isolation:** rejected; process separation alone is insufficient.
- **OS-enforced sandbox plus reviewed broker:** possible future proposal, not selected or implemented.

## Advantages and disadvantages

- **Advantages:** avoids granting unproven code local authority.
- **Disadvantages:** executable extension ecosystem unavailable until evidence is produced.

## Security implications

The blocked status is fail-closed. A user grant cannot override this gate. Required evidence includes escape attempts against filesystem, child processes, network, secrets, IPC and cross-project boundaries.

## Consequences

No executable plugin implementation or runtime may begin under this decision. Any future change requires a new ADR state with evidence references and explicit security review.

## Evidence and references

`docs/security/PLUGIN_SECURITY.md`; `docs/architecture/PLUGIN_SYSTEM.md`; `docs/contracts/PLUGIN_CONTRACT.md`; `REQUIREMENTS.md`.

## Revisit triggers

Only a demonstrated, reviewed OS-enforcement design, capability restrictions, lifecycle/update controls, and hostile-plugin test evidence.
