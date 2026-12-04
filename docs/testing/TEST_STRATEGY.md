# Test Strategy

**Status:** Planned verification; no application test suite exists yet.

## Quality gates

Testing must prove behavior, not merely invoke mocks or claim coverage. Phase gates require:

1. Unit tests for pure logic, validation, and permission decisions.
2. Integration tests for Electron processes, IPC, SQLite, MCP, and provider session boundaries.
3. Security tests for untrusted content, confused-deputy requests, path escape, secrets, and cross-project access.
4. Provider compatibility tests that assert truthful capability status and a working manual fallback.
5. E2E tests for projects, context preparation, handoff/import, approvals, and accessibility.
6. Windows packaging/migration/backup/recovery tests.
7. Performance benchmarks on a recorded reference machine.

## Coverage rules

- A requirement's acceptance criteria identify the owning verification command or manual evidence.
- Security and authorization tests must include denied, malformed, stale, ambiguous, and revoked states.
- Provider automation tests cannot run unless both human permission evidence and technical feasibility exist.
- A passing unit test does not prove an OS sandbox or provider permission.
- Unknown provider evidence must fail closed.
