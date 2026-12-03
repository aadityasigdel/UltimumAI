# Context Engine

**Status:** Conceptual workflow; not implemented
**Requirements:** `REQ-CTX-001`–`REQ-CTX-003`, `REQ-MEM-001`, `REQ-MEM-002`, `REQ-SKL-002`, `REQ-PROV-002`

## Purpose

The context engine assembles a reviewable, versioned handoff capsule from user-selected project sources. It makes the manual workflow useful without provider automation: the user can inspect provenance, edit the final content, and copy/export it for an actual provider website. A capsule is a draft artifact, not a command to submit.

## Capsule lifecycle

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Reviewed: user inspects sources and edits
  Reviewed --> Revised: selection or content changes
  Revised --> Reviewed: user reviews new revision
  Reviewed --> Copied: explicit user copy/export
  Copied --> ImportedResponse: user explicitly imports response
  Draft --> Discarded
  Reviewed --> Discarded
```

Each capsule revision captures the owning project, authoring time, selected source references and versions, selected skill versions, transformations/edits, provenance labels, user review state and destination intent if supplied. It preserves the exact content the user approved to copy. If any included source changes, the capsule revision remains a snapshot; it does not silently update after review.

## Inclusion and provenance

The user explicitly selects project conversations/notes, memory, attachments, and skills. The service verifies that each source is available in the active project or explicitly shared. It labels source/provider, author, timestamps and transformations where known; missing or inferred facts remain visibly marked as such. Skill text is identified as skill content, not host policy.

Imported provider content is user-provided material with source and import attribution. UAW must not claim it was directly captured from the provider unless that is an explicitly permitted, implemented capability with evidence.

## Review and handoff

Before any handoff, show the complete assembled text, the sources and versions included, selected skills, scope/destination, known sensitive material warnings, and any omissions/truncations. The user can edit, remove sources, or cancel. Only an explicit user action copies or exports the capsule. Automatic submission, provider form filling, response extraction, and result insertion remain disabled by default and are independently permission-gated.

The renderer is not the final authorization boundary: the main/application services verify project scope and allowed operation. No model-authored context payload can authorize an operation or bypass local policy.

## Versioning, retention and sharing

Capsules are immutable revisions for auditability and reproducibility. A later selection/edit creates a new revision. Store source references and a content snapshot as needed to reproduce what was reviewed, with project ownership and retention policy applied. Deleting a source must mark affected capsules as source-deleted or honor the selected deletion policy without silently retaining deleted sensitive content. Exact retention behavior is an implementation/privacy decision.

Cross-project sharing/export requires a deliberate user action and a preview. The destination project receives a separately scoped, attributed copy or explicit reference; it does not create ambient access to the source project.

## Contract

See [SKILL_FORMAT.md](../contracts/SKILL_FORMAT.md) for how skill text is selected, and the conceptual data agreement in [MEMORY_CONTRACT.md](../contracts/MEMORY_CONTRACT.md). Context capsule structure is conceptual and versioned as described here; no runtime schema is asserted.
