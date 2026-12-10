import { _electron as electron, expect, test } from 'playwright/test'
import { mkdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const projectRoot = process.cwd()
const e2eDataRoot = resolve(projectRoot, 'out', 'p1-e2e')

async function clearTestData(name: string): Promise<string> {
  const userDataPath = join(e2eDataRoot, name)
  await rm(userDataPath, { recursive: true, force: true })
  await mkdir(userDataPath, { recursive: true })
  return userDataPath
}

test.describe('P1 foundation', () => {
  test('starts the app and supports project create, open, and archive', async () => {
    const userDataPath = await clearTestData('projects')
    const app = await electron.launch({
      args: [projectRoot, `--user-data-dir=${userDataPath}`]
    })

    try {
      const page = await app.firstWindow()
      await expect(page.getByRole('heading', { name: 'UltimumAI P3' })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Provider websites' })).toBeVisible()
      await expect.poll(() => page.evaluate(() => typeof window.uaw)).toBe('object')
      await expect(page.getByText('Provider pages do not receive project access.')).toBeVisible()
      await expect(page.getByText('Manual browsing only')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Open ChatGPT' })).toBeVisible()
      await expect
        .poll(() => app.evaluate(({ app: electronApp }) => electronApp.getPath('userData')))
        .toBe(userDataPath)

      const nameInput = page.getByLabel('New project name')
      await nameInput.fill('P1 Foundation Smoke')
      await page.getByRole('button', { name: 'Create project', exact: true }).click()
      const firstProject = page.locator('li').filter({ hasText: 'P1 Foundation Smoke' })
      await expect(firstProject).toContainText('(active)')

      await nameInput.fill('P1 Second Project')
      await page.getByRole('button', { name: 'Create project', exact: true }).click()
      await expect(page.locator('li').filter({ hasText: 'P1 Second Project' })).toContainText(
        '(active)'
      )

      await firstProject.getByRole('button', { name: 'Open' }).click()
      await expect(firstProject).toContainText('(active)')
      await firstProject.getByRole('button', { name: 'Archive' }).click()
      await expect(firstProject).toHaveCount(0)
      await expect(page.locator('li').filter({ hasText: 'P1 Second Project' })).toBeVisible()
    } finally {
      await app.close()
      await rm(userDataPath, { recursive: true, force: true })
    }
  })

  test('keeps provider partition assignment explicit and separate', async () => {
    const { providerPartitionRecords } = await import(
      '../../src/main/providers/ProviderPartition.ts'
    )

    expect(
      providerPartitionRecords.map(
        (record: { provider: string; partition: string }) => [record.provider, record.partition]
      )
    ).toEqual([
      ['chatgpt', 'persist:chatgpt'],
      ['gemini', 'persist:gemini'],
      ['claude', 'persist:claude'],
      ['deepseek', 'persist:deepseek'],
      ['grok', 'persist:grok'],
      ['qwen', 'persist:qwen'],
      ['kimi', 'persist:kimi']
    ])
  })

  test('denies project mutation and reports database failure when storage is unavailable', async () => {
    const userDataPath = await clearTestData('database-failure')
    await mkdir(join(userDataPath, 'uaw.sqlite'))
    const app = await electron.launch({
      args: [projectRoot, `--user-data-dir=${userDataPath}`]
    })

    try {
      const page = await app.firstWindow()
      await expect(page.getByRole('heading', { name: 'UltimumAI P3' })).toBeVisible()
      await expect(page.getByRole('alert').filter({ hasText: 'Local database unavailable.' })).toBeVisible()

      const result = await page.evaluate(() =>
        window.uaw.projects.create('Denied by database failure')
      )
      expect(result).toEqual({
        ok: false,
        error: { code: 'DATABASE_UNAVAILABLE' }
      })
      await expect(page.getByRole('button', { name: 'Create project', exact: true })).toHaveCount(0)
    } finally {
      await app.close()
      await rm(userDataPath, { recursive: true, force: true })
    }
  })
})
