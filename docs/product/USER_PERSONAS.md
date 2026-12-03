# User personas (hypotheses)

> These personas are product hypotheses for discovery and design. They are not interview participants, validated market segments, or research findings. Validate and revise them with consent-based user research before treating them as facts.

## 1. The multi-provider project worker

**Situation:** Works on several ongoing projects and switches among provider websites depending on task, preference, or availability.

**Goals**
- Start a provider conversation with the right project context.
- Keep useful outcomes discoverable without repeating long setup.
- Choose a provider and operate its website directly.

**Needs**
- Clearly scoped projects and source-attributed context.
- A concise preview/edit/copy flow and a manual way to import selected material.
- A useful workflow even if provider automation is disabled or unavailable.

**Possible friction to investigate:** Context may be stale, too large, or assembled from the wrong project. Test whether source visibility and edit controls solve this.

## 2. The privacy-conscious researcher

**Situation:** Uses AI for research or analysis and may handle unpublished, personal, or otherwise sensitive project material.

**Goals**
- Understand what local information will be shared and where it goes.
- Keep provider session data and project exports separate.
- Correct or delete stored context and memory.

**Needs**
- Local-first storage boundaries, visible provenance, explicit export review, and clear deletion/retention behavior.
- No hidden provider submission or automatic result capture.
- Plain-language permission and privacy explanations.

**Possible friction to investigate:** “Local-first” may be misread as “risk-free” or “never leaves this device.” Validate what explanations users need.

## 3. The developer using local tools

**Situation:** Wants an assistant to reason about a code project and potentially use local files, Git, or MCP-connected tools.

**Goals**
- Keep tool requests limited to the intended project.
- Understand and approve any sensitive action before it happens.
- Receive useful results without granting broad or persistent authority by default.

**Needs**
- A read-only, project-scoped initial tool path; explicit scope and approval for later sensitive actions.
- Safe previews, cancellation, sanitized outputs, and an audit trail.
- A clear separation between provider website automation and local tool authorization.

**Possible friction to investigate:** Approval prompts can be too frequent or too broad. Explore granular policy without letting a model, plugin, or server approve its own requests.

## 4. The keyboard and assistive-technology user

**Situation:** Uses keyboard navigation, screen-reader support, text enlargement, reduced motion, or a combination of access needs.

**Goals**
- Complete core project, context, import, and approval flows without pointer-only actions.
- Understand status, focus, errors, and permission scope.

**Needs**
- Predictable focus order, semantic labels/states, visible focus, announcements, and readable layouts.
- Alternatives to color and motion as the sole status cues.

**Possible friction to investigate:** Embedded provider websites may have accessibility behavior outside UAW's control. Keep UAW-owned controls accessible and clearly distinguish provider-site limitations.

## Cross-persona design guardrails

- Provider websites remain the reasoning interface; manual operation is the first-class baseline for all providers ([REQ-PROV-001](../../REQUIREMENTS.md#req-prov-001--keep-provider-websites-as-reasoning-interfaces), [REQ-PROV-002](../../REQUIREMENTS.md#req-prov-002--support-user-mediated-provider-workflows)).
- No persona implies consent to automated submission, extraction, or result insertion. Those capabilities remain separately gated ([REQ-PROV-004](../../REQUIREMENTS.md#req-prov-004--gate-provider-automation-per-capability)).
- Persona-specific goals and possible frictions must be tested rather than presented as observed user needs.
- Accessibility and local privacy needs apply across personas, not only to a designated “accessibility” or “privacy” persona.
