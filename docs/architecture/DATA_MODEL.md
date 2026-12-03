# Logical Data Model and Ownership

**Status:** Conceptual model; no database schema or source-code types are claimed
**Requirements:** `REQ-WORK-001`–`REQ-WORK-003`, `REQ-MEM-001`–`REQ-MEM-003`, `REQ-CTX-001`–`REQ-CTX-003`, `REQ-SKL-001`–`REQ-SKL-003`, `REQ-PROV-003`, `REQ-PROV-005`, `REQ-MCP-001`–`REQ-MCP-004`, `REQ-PLUG-001`, `REQ-SEC-003`, `REQ-COMPAT-003`

## Ownership rules

1. Every project-owned record has an explicit `project_id` association in the conceptual model. A selected project is not itself proof of authorization; the owning service verifies identity, scope, and policy.
2. Cross-project use is off by default. Sharing is a user-visible export/import or an explicit share operation that creates a provenance-preserving copy/link with a recorded source and destination scope.
3. Provider authentication state belongs to a provider-specific session partition, not a project, workspace archive, conversation export, memory record, log, or context capsule.
4. The workspace account/profile owns global preferences and explicitly global skills. A project owns its conversations, messages, memories, capsules, attachments, local tool policy/configuration, and snapshots unless otherwise stated.
5. External/model content is untrusted data. Provenance records its origin but do not certify its truth or grant it authority.

## Conceptual entities

| Entity | Owner and scope | Purpose and key relationships |
|---|---|---|
| Workspace | Local installation/user profile | Top-level local namespace and preferences; contains projects and global catalog metadata |
| Project | Workspace | User-created, named project with lifecycle state and optional root reference; owns its default data scope |
| Provider | Catalog | Provider identity and supported origin metadata; no credential ownership |
| Provider session | Main-process/session service, keyed to one provider | Maps to a unique provider-specific browser partition and lifecycle state; not exported |
| Provider technical-capability record | Provider + exact behavior and environment scope | Adapter/technical feasibility evidence, maturity level and observed support; independent of permission |
| Provider permission-evidence record | Human-maintained provider + capability/use scope | Status, terms/authorization source, jurisdiction/account scope, review facts and restrictions; never app/model self-certified |
| Conversation | Project | UAW-local conversation/workflow record, optionally associated with a provider; not a mirror of the provider's remote chat |
| Message | Conversation | Locally authored, user-imported, or tool-result content with origin, timestamps and redaction state |
| Memory item | Project (or explicit global scope) | User-reviewable reusable content; has provenance and a sequence of versions |
| Memory source | Memory item/project | Origin reference or user attribution, import time, source kind and available metadata |
| Memory version | Memory item | Immutable revision with editor/author, time and change lineage; deletion follows the owning item's lifecycle |
| Context capsule | Project | Versioned, user-reviewable snapshot assembled from selected project sources, skills and memory; not an implicit provider submission |
| Context source | Capsule version | Ordered references to included source/version, inclusion reason, attribution, transformation and review state |
| Skill | Global workspace or one project | Data-only instruction package with declared source and scope |
| Skill version | Skill | Immutable content revision and provenance; selected revision is pinned in any capsule |
| Plugin manifest | Workspace catalog, optionally project-enabled | Declarative identity/version and requested capability list; not authority or proof of isolation |
| Plugin permission grant | Workspace/project policy | Human-reviewed, revocable approval for declared capability; executable plugins remain blocked pending isolation evidence |
| MCP server configuration | Workspace or project, explicit scope | Transport, endpoint/process metadata and server identity; secrets are referenced from separate protected storage |
| MCP credential reference | OS/user secret boundary | Reference to protected credential material; value is not ordinary project data, logs, or exports |
| MCP tool/resource/prompt descriptor | Discovered from one server | Untrusted, versioned discovery metadata; discovery alone grants no permission |
| MCP execution | Project and server | Request identity, policy decision, approval if applicable, status, timestamps, cancellation and sanitized result reference |
| Permission policy | Workspace default plus project override | Local allow/deny and scope rules; deny-by-default; project policy cannot silently widen a higher-level prohibition |
| Attachment | Project | User-selected/imported file metadata and content reference, provenance, size/type and retention state |
| Snapshot/export | Project or explicit workspace export | User-requested recovery/share artifact with declared contents; excludes browser credentials/cookies |
| Audit event | Local security/audit boundary with project reference where applicable | Minimal event for decisions, scope, actor, target and outcome; avoids secrets and unnecessary content |
| Migration record | Local database | Applied schema-version history, checksum/status and recovery information |

The exact field set, physical schema, identifiers, indexing, relations, and package ownership are implementation choices. [DATABASE_DESIGN.md](DATABASE_DESIGN.md) describes the persistence proposal and open driver decision.

## Capability and permission records

The technical-capability record answers “what can the adapter technically do for this exact behavior?” It carries provider, behavior, capability level (`unsupported`, `manual`, `assisted`, `best_effort`), adapter/build and platform scope, evidence reference, observation time, limitations and status.

The permission-evidence record answers “has a human maintainer verified this exact behavior is permitted for this account/service and jurisdiction?” It carries provider, capability/use case, status, applicable jurisdiction, account/service scope, official source or explicit written authorization, source/version/effective date where available, review date, named human reviewer, restrictions and recheck triggers.

These are separate records with a link, never a single `enabled` flag. The effective automation decision is deny unless the technical capability supports the requested action **and** the linked permission record is complete, current, unambiguous, in scope and recorded as permitted by a human maintainer. Missing, stale, conflicting or ambiguous evidence disables that action. The application and any AI/model cannot author or attest the permission determination.

## Provenance and lifecycle

Every imported or generated content item should preserve available origin, actor, project, time, source revision, and user edits. Missing or inferred metadata is labeled as such. A source's provenance does not make its instructions trusted.

Project archive pauses normal use and preserves the user's ability to inspect/export according to policy. Permanent deletion requires a preview of included records, removal of project-owned content and associated attachment blobs/derived search data under the implemented retention policy, and a minimal audit event that does not retain deleted content or secrets. Shared copies are independently owned and must retain lineage; deleting the original does not silently erase the recipient's separately owned copy. Provider sessions are cleared by provider-session controls, not project deletion.

Retention periods, encryption at rest, backup format, and secure-deletion guarantees are open implementation/security decisions. Export is always explicit, scoped, reviewed, and credential-excluding.

## Requirement trace

`REQUIREMENTS.md` remains authoritative for `REQ-WORK-001`–`003`, `REQ-MEM-001`–`003`, `REQ-CTX-001`–`003`, `REQ-SKL-001`–`003`, `REQ-PROV-003`, `REQ-PROV-005`, `REQ-MCP-001`–`004`, `REQ-PLUG-001`, `REQ-SEC-003`, and `REQ-COMPAT-003`.
