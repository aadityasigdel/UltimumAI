# ADR-014 — Packaging and Distribution

- **Status:** Needs prototype
- **Date:** 2026-12-03
- **Decision owner:** Build/release/security owner
- **Requirements:** `REQ-COMPAT-001`, `REQ-COMPAT-002`, `REQ-SEC-001`, `REQ-SEC-003`, `REQ-REL-001`

## Context

Windows 11 x64 is the planned primary target, not a tested support claim. Electron packaging/update tooling, code signing, native dependencies, bundled Node version and update channel have not been selected or validated.

## Decision / proposal

Do not choose Electron Forge versus electron-builder or claim a supported package until a prototype proves packaged installation/launch, runtime versions, security configuration and update/rollback behavior on a recorded Windows 11 x64 environment.

## Alternatives considered

- **Select Forge now:** candidate from the approved design, no build evidence.
- **Select electron-builder now:** candidate, no build evidence.
- **Prototype comparable package flows:** proposed.

## Advantages and disadvantages

- **Advantages:** evidence-based packaging decision and compatibility claim.
- **Disadvantages:** delays distribution choice; signing, update infrastructure and recovery need separate work.

## Security implications

Verify artifact provenance, signing policy, update trust, permissions, embedded runtime and secret/session handling. A successful developer build does not prove secure distribution.

## Consequences

Produce a repeatable packaged prototype, record tool/runtime/OS versions and results, inspect update/signing flow, and define platform support language. Other platforms remain unverified.

## Evidence and references

`docs/architecture/TECHNICAL_RESEARCH.md`; `REQUIREMENTS.md` (`REQ-COMPAT-001`, `REQ-COMPAT-002`); approved foundation design (`Proposed engineering stack`).

## Prototype evidence — 2026-12-15

**Disposition:** electron-builder remains a provisional candidate. This prototype does not satisfy the update/rollback evidence required for selection, and the ADR status remains **Needs prototype**.

- **Candidate and provenance:** `electron-builder` 26.18.0, MIT-licensed, Node.js `>=14.0.0`, from the `electron-userland/electron-builder` repository. It is recorded only as a development dependency. Metadata was checked on 2026-12-15: [npm package/version](https://www.npmjs.com/package/electron-builder/v/26.18.0), [upstream repository](https://github.com/electron-userland/electron-builder).
- **Build and target:** `npm run package:win` produced `dist/UltimumAI-0.1.0-Windows-x64.exe` as an NSIS x64 installer. The app ID `ai.ultimumai.desktop` and product name `UltimumAI` are derived from the existing product name; no publisher identity is asserted. `dist/package-manifest.json` records the prototype artifact and runtime file layout.
- **Environment:** Microsoft Windows 11 Pro x64, version `10.0.26300`, build `26300`; host Node.js `22.23.2`, npm `11.6.2`. The installed package reported Electron `45.6.1`, bundled Node.js `24.23.0`, Chrome `156.0.8078.129`, and x64 architecture.
- **Install and launch:** the unsigned installer completed a local per-user install and uninstall. The installed application remained running during the probe and initialized its SQLite schema in an isolated profile. No live provider website was opened.
- **Native module and worker:** the verifier found `out/main/DatabaseWorker.mjs` in `app.asar` and the Windows x64 `better-sqlite3` prebuild in `app.asar.unpacked`. The installed application created the expected project and migration tables, demonstrating worker startup and native SQLite loading in this package.
- **Security configuration:** ASAR is enabled; application files are limited to build output and the package manifest, with electron-builder resolving production dependencies from the manifest. Explicit exclusions cover environment/secret files, local databases, provider partitions, and provider/session/MCP data; no `extraResources` or `extraFiles` are configured. The unpacked `better-sqlite3` package contains prebuilds for multiple platforms; only the Windows x64 prebuild was exercised, and other platforms remain unsupported/unverified. Existing main-window settings remain `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. `signExecutable: false` is configured, and Windows Authenticode inspection returned `NotSigned`. No signing secret or updater configuration is present.
- **Dependency security:** `npm audit` reported 12 development-tree vulnerabilities (11 moderate, 1 high), including transitive `glob`, `minimatch`, and `tar` findings; `npm audit --omit=dev` reported none. A non-forced `npm audit fix` left the findings unchanged. Forced remediation would change the candidate to electron-builder 25.1.0, so that breaking change was not applied. See [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4), and [GHSA-mpg7-vg3p-wc3m](https://github.com/advisories/GHSA-mpg7-vg3p-wc3m) (accessed 2026-12-15).
- **Install toolchain limitation:** a normal dependency install attempted to rebuild `better-sqlite3` and failed because Visual Studio C++ build tools were unavailable. The prototype dependency tree was installed with lifecycle scripts disabled; packaging skipped native rebuild and the packaged Windows x64 prebuild was verified at runtime. A clean dependency install on a fresh machine is not established by this prototype.
- **Unavailable evidence:** update and rollback behavior have not been implemented or tested. Signing and release/publishing were intentionally not configured or tested. macOS, Linux, ARM64, and other Windows environments remain unverified. These gaps preclude a packaging-tool selection or support/release claim.

## Revisit triggers

Prototype results, target platform changes, signing/update requirements, Electron/native dependency upgrades.
