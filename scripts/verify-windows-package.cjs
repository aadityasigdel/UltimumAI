const fs = require('node:fs')
const path = require('node:path')
const { listPackage } = require('@electron/asar')

const root = path.resolve(__dirname, '..')
const outputDirectory = path.join(root, 'dist')
const unpackedDirectory = path.join(outputDirectory, 'win-unpacked')
const resourcesDirectory = path.join(unpackedDirectory, 'resources')
const archivePath = path.join(resourcesDirectory, 'app.asar')
const manifestPath = path.join(outputDirectory, 'package-manifest.json')
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const installerName = `${packageJson.productName || 'UltimumAI'}-${packageJson.version}-Windows-x64.exe`
const installerPath = path.join(outputDirectory, installerName)
const workerPath = 'out/main/DatabaseWorker.mjs'
const nativeModulePath = path.join(
  resourcesDirectory,
  'app.asar.unpacked',
  'node_modules',
  'better-sqlite3',
  'prebuilds',
  'win32-x64.node'
)

function fail(message) {
  console.error(`Windows package verification failed: ${message}`)
  process.exit(1)
}

if (fs.existsSync(manifestPath)) fs.unlinkSync(manifestPath)

if (process.platform !== 'win32' || process.arch !== 'x64') {
  fail('verification must run on Windows x64')
  process.exit()
}

if (!fs.existsSync(installerPath)) {
  fail(`NSIS installer not found: ${installerName}`)
  process.exit()
}

if (!fs.existsSync(archivePath)) {
  fail('packaged app.asar not found in dist/win-unpacked/resources')
  process.exit()
}

const archiveEntries = listPackage(archivePath).map((entry) =>
  entry.replace(/\\/g, '/').replace(/^\/+/, '')
)
if (!archiveEntries.includes(workerPath)) {
  fail(`packaged recovery worker is missing: ${workerPath}`)
}

if (!fs.existsSync(nativeModulePath)) {
  fail('unpacked Windows x64 better-sqlite3 native module is missing')
}

const unsafeEntry = archiveEntries.find((entry) =>
  /(^|\/)(?:provider-data|session-data|mcp-data|Partitions)(\/|$)|(^|\/)\.env[^/]*$|\.(?:sqlite(?:-wal|-shm)?|db|pem|key|p12|pfx)$/i.test(
    entry
  )
)
if (unsafeEntry) {
  fail(`unexpected local or sensitive data in app.asar: ${unsafeEntry}`)
}

const manifest = {
  application: 'UltimumAI',
  version: packageJson.version,
  platform: 'win32',
  architecture: 'x64',
  target: 'NSIS',
  appId: 'ai.ultimumai.desktop',
  artifact: installerName,
  runtimeFiles: {
    databaseWorker: workerPath,
    nativeModule: 'resources/app.asar.unpacked/node_modules/better-sqlite3/prebuilds/win32-x64.node'
  },
  signing: 'unsigned local prototype',
  updater: 'not configured'
}

fs.writeFileSync(
  manifestPath,
  `${JSON.stringify(manifest, null, 2)}\n`,
  { flag: 'w' }
)

console.log(`Verified ${installerName}`)
console.log(`Verified packaged worker ${workerPath}`)
console.log('Verified unpacked better-sqlite3 Windows x64 native module')
console.log('Wrote dist/package-manifest.json')
