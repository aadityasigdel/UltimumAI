# Skill Format Contract

**Conceptual contract version:** 0.1.0
**Status:** Data/instruction package proposal; no parser or source type is claimed
**Requirements:** `REQ-SKL-001`–`REQ-SKL-003`, `REQ-PLUG-002`, `REQ-CTX-003`

## Conceptual package contents

A skill consists of human-readable instruction content plus provenance/metadata. Conceptual metadata identifies stable skill identity, display name, revision/version, description, declared scope (`workspace` or a specific `project`), source/publisher, and import/update attribution. Optional categorization may be added later. This does not prescribe a file extension, serialization, package layout, or parser.

## Data-only invariant

Instruction content is never evaluated, imported, or executed as code. It cannot access APIs, request permissions, invoke tools, modify policy, or impersonate trusted host instructions. Skill content is untrusted data even when selected by the user.

## Selection and use

Users can inspect, select, deselect and edit skill text before it is included. Each selected version is identified in the context capsule preview. A project skill is unavailable to other projects unless explicitly shared/imported. Omitted/deselected skills are not included. Selection is an instruction-content decision, not a capability grant or permission to automate a provider.

## Provenance and versions

Record source and scope, retain revisions or update lineage, and label missing/inferred metadata. An updated skill creates a new revision; existing capsules retain the exact selected revision/content snapshot according to retention policy. Removal prevents future selection/retrieval, subject to explicit retention and deletion rules.

See [SKILLS_SYSTEM.md](../architecture/SKILLS_SYSTEM.md) and [CONTEXT_ENGINE.md](../architecture/CONTEXT_ENGINE.md).
