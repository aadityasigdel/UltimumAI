import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()

describe('Windows package configuration', () => {
  it('defines an unsigned x64 NSIS package without provider data or signing secrets', () => {
    const config = readFileSync(join(root, 'electron-builder.yml'), 'utf8')
    const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      name: string
      version: string
      scripts: Record<string, string>
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }

    expect(config).toMatch(/^appId:\s*ai\.ultimumai\.desktop\s*$/m)
    expect(config).toMatch(/^productName:\s*UltimumAI\s*$/m)
    expect(config).toMatch(/^\s*-\s*target:\s*nsis\s*$/m)
    expect(config).toMatch(/^\s*-\s*x64\s*$/m)
    expect(config).toMatch(/^\s*signExecutable:\s*false\s*$/m)
    expect(config).toMatch(/^\s*forceCodeSigning:\s*false\s*$/m)
    expect(config).toContain('artifactName: ${productName}-${version}-Windows-x64.${ext}')
    expect(config).toMatch(/^asar:\s*true\s*$/m)
    expect(config).toContain('out/**/*')
    expect(config).toContain('!**/.env*')
    expect(config).toContain('!**/*.{pem,key,p12,pfx}')
    expect(config).toContain('!**/*.{sqlite,sqlite-wal,sqlite-shm,db}')
    expect(config).toContain('!**/*cookie*')
    expect(config).toContain('!**/*token*')
    expect(config).toContain('!**/*credential*')
    expect(config).toContain('!**/*secret*')
    expect(config).toContain('!**/provider-data/**')
    expect(config).toContain('!**/session-data/**')
    expect(config).toContain('!**/mcp-data/**')
    expect(config).not.toMatch(/^\s*extraResources:\s*$/m)
    expect(config).not.toMatch(/^\s*extraFiles:\s*$/m)
    expect(config).toContain('better-sqlite3')
    expect(config).not.toMatch(/CSC_(?:LINK|KEY_PASSWORD)|WIN_CSC(?:_LINK|_KEY_PASSWORD)?/)
    expect(config).not.toMatch(/^\s*(?:publish|publishAutoUpdate):\s*(?!never\b)/m)

    expect(packageJson.scripts['package:win']).toContain(
      'electron-builder --config electron-builder.yml --win nsis --x64 --publish never'
    )
    expect(packageJson.scripts['verify:win-package']).toBe('node scripts/verify-windows-package.cjs')
    expect(packageJson.dependencies).not.toHaveProperty('electron')
    expect(packageJson.devDependencies.electron).toBe('45.6.1')
    expect(packageJson.devDependencies['@electron/asar']).toBe('3.4.1')
    expect(existsSync(join(root, 'out', 'main', 'DatabaseWorker.mjs'))).toBe(true)
  })
})
