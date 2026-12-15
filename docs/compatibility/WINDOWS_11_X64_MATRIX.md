# Windows 11 x64 Compatibility Matrix

**Status:** P4 evidence is partial. This matrix records a Windows 11 x64 prototype only; it does not establish support or release readiness.

## Recorded environment

| Item | Measured result | Evidence class |
|---|---|---|
| OS edition | Microsoft Windows 11 Pro | Measured |
| OS version/build | `10.0.26300` / build `26300` | Measured |
| Architecture | x64 / AMD64 | Measured |
| Host Node.js | `22.23.2` | Measured |
| Host npm | `11.6.2` | Measured |
| Electron | `45.6.1` | Implementer-run; package result |
| Packaged Node.js | `24.23.0` | Implementer-run; package result |
| Packaged Chromium | `156.0.8078.129` | Implementer-run; package result |
| better-sqlite3 | `13.2.0` | Measured package version |
| Native module/build | `better-sqlite3/prebuilds/win32-x64.node` | Controller-verified layout; implementer-run runtime load |
| Package target | unsigned NSIS x64 local prototype | Implementer-run install/launch; controller-verified package layout |
| Package path | `dist/UltimumAI-0.1.0-Windows-x64.exe` | Measured artifact |
| Package manifest | `dist/package-manifest.json` | Controller-verified |

The prototype reported SQLite schema initialization through the packaged `DatabaseWorker.mjs` and Windows x64 `better-sqlite3` native module. The install, launch, runtime, and uninstall outcomes above are implementer-run evidence; the controller independently reran `npm run verify:win-package` and verified the NSIS installer, worker, native module, and manifest.

The Task 5 package rebuild was attempted twice but stopped with `EBUSY` while electron-builder tried to replace `dist/win-unpacked/resources/app.asar`; a running local application held the file and was left running at the user's direction. A subsequent verification attempt found the partially rebuilt output missing the unpacked SQLite native module. Do not treat the current `dist` output as a valid package. The earlier Task 4 package evidence remains historical; rerun packaging and verification after the file lock is released.

## Accessibility evidence

The P4 unit/E2E checks cover application title, recovery labels and status semantics, keyboard activation, visible focus, 200% text enlargement layout, and reduced-motion mode. The unit check validates rendered semantics; the Electron E2E check activates the Preview backup control by keyboard, checks its computed focus outline, and verifies the primary control remains in the viewport without horizontal document overflow after text enlargement. This is bounded evidence, not a representative screen-reader certification.

## Compatibility status

| Target | Status | Notes |
|---|---|---|
| Windows 11 x64 | Partial evidence | Prototype install/launch/runtime and controller package verification exist; no update/rollback or clean-fresh-machine evidence |
| Other Windows editions/builds | Unverified | One recorded Windows 11 Pro build only |
| macOS | Unverified | No macOS evidence |
| Linux | Unverified | No Linux evidence |
| ARM64 | Unverified | Windows ARM64 and other ARM64 targets are unverified |
| Signing | Unverified/deferred | Authenticode returned `NotSigned`; no signing identity or secret |
| Publishing/release | Unverified/deferred | No release or publication claim |
| Updates | Unverified | Updater not configured; update behavior unimplemented |
| Rollback | Unverified | Rollback behavior unimplemented and untested |
| Clean dependency install/native rebuild | Unverified | A normal install encountered unavailable Visual Studio C++ build tools; the prototype tree used lifecycle scripts disabled |

## Development audit and package decision

The development dependency tree reports **12 audit findings: 11 moderate and 1 high**. `npm audit --omit=dev` reports none. The findings remain unresolved; non-forced remediation had no effect, and forced remediation proposed a breaking downgrade of `electron-builder` to 25.1.0.

electron-builder 26.18.0 remains a provisional package candidate, not a selection. ADR-014 remains `Needs prototype` because update/rollback evidence and the development-tree audit disposition remain unresolved. macOS, Linux, ARM64, signing, publishing, update, and rollback evidence are unverified.

No support or release claim is made. P4 remains in progress/partial while these exit gaps remain.
