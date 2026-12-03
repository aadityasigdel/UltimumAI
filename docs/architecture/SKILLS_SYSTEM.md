# Skills System

**Status:** Data-only instruction-package proposal; not implemented
**Requirements:** `REQ-SKL-001`–`REQ-SKL-003`, `REQ-PLUG-002`, `REQ-CTX-003`, `REQ-SEC-001`

## Definition and non-goals

A skill is a reviewed package of data and instructions that a user may choose to include in a context capsule. A skill is not executable code, a plugin, a permission grant, or an authority source. Reading, importing, displaying or selecting a skill must never evaluate its content as code or expose host APIs.

The package may have a manifest and instruction content, with declared name/version/source/scope and provenance as described in [SKILL_FORMAT.md](../contracts/SKILL_FORMAT.md). Exact storage and distribution formats remain proposals.

## Scope and review

Skills are either global to the local workspace or owned by one project. Project-scoped skills are not visible in another project unless explicitly shared/imported. Preserve source, revision, scope, and user edits. Before use, let users inspect, select, deselect and edit instructions. A context capsule identifies the selected skill versions and shows the resulting content in the handoff preview.

Skill text is untrusted content. It can contain irrelevant, malicious or policy-conflicting instructions; those strings do not alter UAW policies, grant capabilities, or authorize provider automation. A skill cannot invoke tools itself. Any tool call originating from a provider conversation must still be explicitly imported/user-initiated, locally validated, and authorized through the MCP/tool flow.

## Lifecycle

Import/source review → metadata and content inspection → choose workspace/project scope → versioned storage → user selection → visible capsule inclusion → revise or remove. Uninstall/deletion removes the selected revision from future capsules and retrieval according to retention rules. Imported source attribution is retained; missing facts are not guessed.

## Traceability

See `REQ-SKL-001`–`REQ-SKL-003`, `REQ-PLUG-002`, and `REQ-CTX-003` in `REQUIREMENTS.md`. Skills and executable plugins remain separate systems.
