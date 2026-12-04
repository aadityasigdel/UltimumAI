# UAW Project Memory

**Status:** Verified Phase 0 facts only.

## Repository

- Repository: `aadityasigdel/UltimumAI`
- Branch: `main`
- Baseline commit: `40d7fd451189c30ee7f018d7432292a35c38eb50`
- Initial state: only `README.md` was tracked; no app source, manifest, dependencies, tests, or root `.gitignore` was present.
- Documentation commits currently exist locally; no push or publication has occurred.

## Confirmed product decisions

- Actual provider websites are reasoning interfaces.
- Provider APIs are not the core integration.
- Manual/context preparation, copy/paste, import, response capture, and tool-result handoff are useful default workflows.
- Automated provider submission/extraction/result insertion stays disabled until provider-specific permission evidence and technical feasibility are verified for the exact behavior.
- A human maintainer records permission evidence; the application or model cannot self-certify permission.
- UAW is the MCP host. The first tool slice is read-only and project-scoped.
- Local STDIO server launch requires demonstrated OS isolation and must remain disabled otherwise.
- Executable plugins remain blocked until OS isolation and hostile-plugin evidence exist.
- Windows 11 x64 is the initial measured baseline.

## Current maturity

No application, build, test suite, dependencies, runtime, provider adapter, MCP server, plugin, or database implementation is claimed. Planned behavior is documented, not delivered.

## Open decisions

- Exact Electron release and BaseWindow lifecycle behavior.
- SQLite driver and Electron/Windows compatibility.
- MCP SDK/API and transport implementation versions.
- Executable-plugin sandbox.
- Provider account, jurisdiction, account type, and exact capability permission evidence.
- Packaging, signing, update channel, backup format, and benchmark machine.
