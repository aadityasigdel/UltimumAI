import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DatabaseClient } from '../src/main/database/DatabaseClient'

describe('Electron and Windows SQLite compatibility', () => {
  it('loads better-sqlite3, applies migrations, and proves FTS5 in Node', () => {
    const client = new DatabaseClient(':memory:')
    client.open()

    expect(client.fts5Available()).toBe(true)
    expect(client.migrationVersions()).toEqual([1])

    client.close()
  })

  it('loads better-sqlite3 in the actual Electron runtime on Windows', () => {
    if (process.platform !== 'win32') {
      expect(process.platform).not.toBe('win32')
      return
    }

    const spikePath = join(process.cwd(), 'tests', '.sqlite-electron-spike.cjs')
    writeFileSync(
      spikePath,
      `const Database = require('better-sqlite3');\n` +
        `const fs = require('node:fs');\n` +
        `const path = require('node:path');\n` +
        `const db = new Database(':memory:');\n` +
        `db.exec(\"CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)\");\n` +
        `const migration = fs.readFileSync(path.join(process.cwd(), 'src/main/database/migrations/001_initial.sql'), 'utf8');\n` +
        `db.exec(migration);\n` +
        `db.prepare('INSERT INTO schema_migrations(version,name,applied_at) VALUES (?,?,?)').run(1,'001_initial.sql',new Date().toISOString());\n` +
        `db.prepare('INSERT INTO projects(id,name,status,created_at,updated_at) VALUES (?,?,?,?,?)').run('00000000-0000-4000-8000-000000000001','Electron','active',new Date().toISOString(),new Date().toISOString());\n` +
        `const fts = db.prepare(\"SELECT sqlite_compileoption_used('ENABLE_FTS5') AS enabled\").get().enabled;\n` +
        `const row = db.prepare(\"SELECT name FROM projects_fts WHERE projects_fts MATCH 'electron'\").get();\n` +
        `const migrationCount = db.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get().count;\n` +
        `process.stdout.write(JSON.stringify({electron:process.versions.electron,node:process.version,fts,migrationCount,match:row?.name}));\n` +
        `db.close();\n` +
        `process.exit(0);\n`
    )

    try {
      const electronPath = join(process.cwd(), 'node_modules', 'electron', 'dist', 'electron.exe')
      const result = spawnSync(electronPath, ['--no-sandbox', spikePath], {
        cwd: process.cwd(),
        encoding: 'utf8',
        timeout: 30_000
      })

      expect(result.status, result.stderr || result.stdout).toBe(0)
      const evidence = JSON.parse(result.stdout.trim()) as {
        electron: string
        node: string
        fts: number
        migrationCount: number
        match: string
      }
      expect(evidence.electron).toMatch(/^\d+\./)
      expect(evidence.fts).toBe(1)
      expect(evidence.migrationCount).toBe(1)
      expect(evidence.match).toBe('Electron')
    } finally {
      if (existsSync(spikePath)) unlinkSync(spikePath)
    }
  })

  it('runs the Electron/Vite production build', () => {
    const electronVite = join(process.cwd(), 'node_modules', 'electron-vite', 'bin', 'electron-vite.js')
    execFileSync(process.execPath, [electronVite, 'build'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: 120_000
    })
  })
})
