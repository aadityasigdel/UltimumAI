# Agent and contributor instructions

## Product constraints

- Treat the approved foundation design and `REQUIREMENTS.md` as the product baseline. If requirements conflict, stop and report the conflict rather than silently weakening a constraint.
- Keep actual provider websites as the reasoning interfaces. Provider APIs are not the core integration.
- Make user-mediated operation useful and first-class for every provider. Never portray manual operation as a temporary fallback or a failed mode.
- Keep provider automation optional and disabled unless both provider-specific permission evidence and technical feasibility are verified for the exact capability and scope. Technical capability is not permission; ambiguous, missing, or stale permission evidence means disabled.
- Do not describe hypotheses as validated user research or planned capabilities as implemented, tested, or supported.
- Do not begin substantial app implementation, add dependencies, or publish until the foundation review and approval gate is satisfied.

## Security and privacy

- Treat provider websites, their content, imported conversations, MCP servers, skills, and plugins as untrusted.
- Never let model output, a skill, plugin, adapter, or MCP server authorize its own access. Enforce local permissions in trusted application code.
- Do not place credentials or provider cookies in project/workspace exports. Keep project data and provider sessions isolated.
- Use least privilege, validated inputs, safe output handling, explicit user approval for sensitive actions, and auditable permission decisions.
- Do not enable provider submission, extraction, or result insertion without the two independent gates stated above. Do not bypass provider controls or infer consent from technical access.
- Report security risks and unresolved trust boundaries; do not claim a control is effective without implementation and verification evidence.

## Engineering expectations

- Follow the accepted architecture and choose the smallest maintainable implementation that satisfies the documented interfaces.
- Validate external data at trust boundaries. Keep privileged operations behind narrow typed interfaces and enforce authorization in the trusted process.
- Add focused tests for new behavior and regressions. Use the repository's established test/build/lint commands once they exist; do not invent commands or claim coverage without running them.
- For documentation, check links and requirement references, preserve one canonical definition per requirement ID, and distinguish verified evidence from proposals, assumptions, and blocked decisions.
- Update directly related documentation when behavior, boundaries, or decisions change. Keep source URLs and access dates with research claims.
- Do not add a dependency, manifest, generated artifact, or broad boilerplate without a clear approved need. Review dependency provenance, lifecycle, licensing, and platform constraints before adoption.

## Git and dependency rules

- Work only within the explicitly approved scope. Inspect `git status` before editing, staging, or committing.
- Stage explicit paths only; never use `git add .` or `git add -A` where unrelated, ignored, or prior work may exist.
- Preserve unrelated changes and ignored task-support artifacts. Do not rewrite history, push, publish, or create a release unless explicitly requested.
- Do not install dependencies before an approved manifest change or a concrete missing-dependency validation failure.
- Commit only when the task requests it, using the requested subject and required trailers exactly.

## Definition of done

A task is done only when:

1. The requested scope is complete and no unrelated files are changed.
2. Requirements and constraints are traceable, internally consistent, and accurately labeled by status/maturity.
3. Focused validation has been run and its actual outcome recorded; unavailable checks are explicitly reported rather than implied to pass.
4. `git diff` and staged paths have been reviewed, with secrets and unrelated artifacts excluded.
5. Any requested commit is verified by its resulting commit ID and subject; no unrequested push or publication occurred.
6. The completion report states files, requirement count/domains when applicable, checks and outcomes, commit, self-review, and remaining concerns.

## Reporting protocol

Report concise facts: status, commit short SHA and subject if committed, one-line validation summary, concerns, and requested report path. Distinguish implemented facts from planned requirements and disclose unavailable test/build infrastructure. Stop at the task's stated boundary.
