# Contributing

## Scope

This repository is in Phase 0. Do not add application implementation, dependencies, or provider automation until the foundation is reviewed and approved and the corresponding roadmap gate is reached.

## Windows prerequisites

The exact toolchain is not selected. Before implementation, record the chosen OS, Electron, Node, compiler, package-manager, Python, and native-module prerequisites. Do not publish a prerequisite list or setup command until it is verified.

## Git

- Work in the repository's current branch only when explicitly authorized.
- Preserve unrelated changes.
- Use `git status` and staged-path checks before every commit.
- Stage explicit paths; never use `git add .` or `git add -A`.
- Use Conventional Commit subjects.
- Never push or publish unless explicitly requested.
- Never commit credentials, provider cookies, secrets, or provider-session databases.

## Documentation

- Keep requirement IDs in `REQ-<DOMAIN>-<NNN>` format.
- Keep task IDs in `TASK-P<phase>-<NNN>` format and task headings as `### TASK-P<phase>-<NNN> — <title>`.
- Mark implemented facts, proposals, blocked decisions, and assumptions separately.
- Add official source URLs and access dates for research claims.
- Use relative links and rerun local-link and ID checks.

## Engineering

- Follow `AGENTS.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, and `SECURITY.md`.
- Add focused tests for behavior and regressions.
- Keep provider websites separate from provider APIs and MCP integration.
- Use least-privilege typed boundaries; never let a model, plugin, or MCP server authorize itself.
- Provider automation requires a human-reviewed permission record and a verified technical capability.
- Local STDIO execution requires demonstrated OS isolation; otherwise remain disabled.
- Plugin executable code remains blocked until isolation evidence exists.

## Review and dependency changes

Dependency changes require an approved manifest need, provenance/license/lifecycle review, and platform validation. Pull requests must show affected requirements, tests, security boundaries, documentation updates, and explicit remaining risks.
