# ADR-007 — MCP Runtime

- **Status:** Needs prototype
- **Date:** 2026-12-03
- **Decision owner:** MCP/security owner
- **Requirements:** `REQ-MCP-001`–`REQ-MCP-004`, `REQ-SEC-001`, `REQ-SEC-002`, `REQ-SEC-004`, `REQ-WORK-001`

## Context

UAW is intended to own MCP client connections, discovery, authorization, approval, execution, cancellation, output handling and audit. Research reviewed the 2026-07-28 protocol transport specification and SDK v2 documentation; compatibility and exact library APIs remain untested.

## Decision / proposal

Prototype a host-owned MCP runtime supporting STDIO and Streamable HTTP only after transport security/lifecycle requirements are met. The initial intended tools are read-only and scoped to explicitly selected project data. Do not launch any local STDIO server until OS-enforced isolation demonstrably confines it to that data read-only and blocks unrelated filesystem access, child-process creation and network access. If not demonstrated, do not launch; defer the local server slice.

## Alternatives considered

- **Provider APIs as tool host:** excluded by product direction.
- **Unrestricted local process launch:** rejected.
- **Host-owned MCP with validated policy and gated execution:** proposed.

## Advantages and disadvantages

- **Advantages:** local policy and audit remain centralized; tool execution is separate from provider website behavior.
- **Disadvantages:** server declarations do not constrain OS authority; transport, lifecycle, compatibility and isolation require proof.

## Security implications

Servers, descriptors, requests and results are untrusted. Validate and authorize each operation, bound/sanitize output, do not auto-replay indeterminate operations, and never permit the server/model to authorize itself. HTTP endpoint, redirects and credentials need separate validation. The STDIO sandbox is not delivered.

## Consequences

Run a protocol/compatibility prototype and a distinct OS-isolation prototype before enabling the local server. No library version or safe sandbox is selected here.

## Evidence and references

`docs/architecture/TECHNICAL_RESEARCH.md` (MCP); `docs/architecture/MCP_RUNTIME.md`; `docs/architecture/TOOL_BRIDGE.md`; `docs/contracts/TOOL_PROTOCOL.md`.

## Revisit triggers

Protocol/SDK changes, target OS changes, isolation evidence, new tool side effects or security findings.
