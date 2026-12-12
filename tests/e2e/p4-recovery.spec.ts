import { _electron as electron, expect, test } from 'playwright/test'
import { mkdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const projectRoot = process.cwd()
const e2eDataRoot = resolve(projectRoot, 'out', 'p4-e2e')

async function clearTestData(name: string): Promise<string> {
  const userDataPath = join(e2eDataRoot, name)
  await rm(userDataPath, { recursive: true, force: true })
  await mkdir(userDataPath, { recursive: true })
  return userDataPath
}

test.describe('P4 recovery', () => {
  test('shows recovery workspace and exposes only count-only P4 APIs', async () => {
    const userDataPath = await clearTestData('recovery')
    const app = await electron.launch({
      args: [projectRoot, `--user-data-dir=${userDataPath}`]
    })

    try {
      const page = await app.firstWindow()
      await expect(page.getByRole('heading', { name: 'Backup and recovery' })).toBeVisible()
      await expect(page.getByText(/User-authored text is not heuristically scrubbed/)).toBeVisible()
      await expect(page.getByRole('button', { name: 'Preview backup' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Create backup' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Restore backup' })).toBeVisible()

      await page.getByRole('button', { name: 'Preview backup' }).click()
      await expect(page.getByLabel('Portable backup preview')).toBeVisible()
      await expect(page.getByText('No backup preview loaded.')).toHaveCount(0)

      const apiShape = await page.evaluate(() => {
        const p4 = window.uaw.p4
        return {
          methods: Object.keys(p4).sort(),
          previewKeys: null as string[] | null
        }
      })
      expect(apiShape.methods).toEqual([
        'createBackup',
        'health',
        'previewBackup',
        'restoreBackup'
      ])

      const preview = await page.evaluate(async () => window.uaw.p4.previewBackup())
      expect(preview.ok).toBe(true)
      if (preview.ok) {
        expect(Object.keys(preview.value).sort()).toEqual([
          'capsuleCount',
          'conversationCount',
          'memoryItemCount',
          'messageCount',
          'projectCount',
          'skillCount'
        ])
        expect(JSON.stringify(preview.value)).not.toMatch(/provider|credential|session|filePath|archiveData/i)
      }
    } finally {
      await app.close()
      await rm(userDataPath, { recursive: true, force: true })
    }
  })
})
