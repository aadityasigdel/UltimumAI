# ADR-006 — Browser-Mediated Tool Execution

- **Status:** Accepted (user-mediated interaction boundary); implementation and automated behaviors remain gated
- **Date:** 2026-12-03
- **Decision owner:** Product/security owner
- **Requirements:** `REQ-PROV-002`, `REQ-PROV-004`, `REQ-CTX-003`, `REQ-MCP-001`–`REQ-MCP-004`, `REQ-SEC-002`

## Context

UAW combines provider websites with a separately hosted local MCP/tool path. Provider pages are not MCP clients, and text or requests from a browser/model/server cannot authorize local tools. Automatic parsing, submission, and result insertion introduce distinct provider permission and technical risks.

## Decision / proposal

User-mediated by default: UAW prepares a reviewed context/request, the user operates the website, explicitly imports a request if needed, and locally authorized tools return sanitized results for user review and manual transfer. Do not scrape provider pages, auto-submit, execute a model-authored request without user initiation, or auto-insert results. Any future provider automation uses independent capability/permission gates.

## Alternatives considered

- **Automatic page-to-tool bridge:** rejected; crosses untrusted browser content into local authority.
- **Provider website as MCP client:** rejected; not supported by the architecture.
- **User-submitted/imported request through host validation:** selected baseline.

## Advantages and disadvantages

- **Advantages:** explicit user intent, independent local authorization, useful manual path, reduced confused-deputy risk.
- **Disadvantages:** manual transfer adds friction; no automatic browser orchestration.

## Security implications

The local permission engine is authoritative. Validate project, server/tool identity, descriptor revision, schema and exact scope; sanitize results. User approval to run a local tool does not confer provider permission to automate a website.

## Consequences

The initial MCP scope is read-only and project-scoped, but local STDIO execution is separately blocked until OS-enforced isolation passes. Do not describe this ADR as an implemented browser/tool bridge.

## Evidence and references

`docs/contracts/TOOL_PROTOCOL.md`; `docs/architecture/TOOL_BRIDGE.md`; `docs/architecture/SYSTEM_DESIGN.md`; `docs/architecture/TECHNICAL_RESEARCH.md`.

## Revisit triggers

Any proposal for automatic page reading/submission/insertion, new provider evidence, a new MCP scope, or a change to the user-review boundary.
