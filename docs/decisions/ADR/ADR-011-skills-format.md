# ADR-011 — Skills Format

- **Status:** Proposed
- **Date:** 2026-12-03
- **Decision owner:** Product/data owner
- **Requirements:** `REQ-SKL-001`–`REQ-SKL-003`, `REQ-PLUG-002`, `REQ-CTX-003`, `REQ-SEC-001`

## Context

Skills are reusable instructions for user-reviewed context capsules. They must not acquire code privileges by being installed and must remain distinct from executable plugins.

## Decision / proposal

Define skills conceptually as versioned data/instruction content with source, provenance and workspace/project scope. Users inspect, select, deselect and edit content before inclusion. Treat content as untrusted; do not evaluate it as code or expose APIs/tools. Exact syntax, serialization and import format remain unselected.

## Alternatives considered

- **Executable skill bundles:** rejected because skills are not plugins and must not grant authority.
- **Opaque remote skill execution:** rejected; user inspection and local control are required.
- **Human-readable, data-only content:** proposed.

## Advantages and disadvantages

- **Advantages:** transparent user review and separation from plugin privileges.
- **Disadvantages:** format/parser and provenance/version lifecycle still need design and hostile-content tests.

## Security implications

Instruction text cannot alter local policy, authorize provider automation or invoke tools. Imports require safe parsing/display and project-scope controls.

## Consequences

Prototype a minimal format only after requirements review; test malicious instructions, version updates, project scope and exact capsule preview.

## Evidence and references

`docs/contracts/SKILL_FORMAT.md`; `docs/architecture/SKILLS_SYSTEM.md`; `REQUIREMENTS.md`.

## Revisit triggers

Import-format proposal, threat-model findings, distribution requirements or user-tested review workflow.
