import { _electron as electron, expect, test } from 'playwright/test'
import { mkdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const projectRoot = process.cwd()
const e2eDataRoot = resolve(projectRoot, 'out', 'p3-e2e')

test('P3 permission evidence starts unknown and keeps manual provider workflows available', async () => {
  const userDataPath = join(e2eDataRoot, 'workspace')
  await rm(userDataPath, { recursive: true, force: true })
  await mkdir(userDataPath, { recursive: true })
  const app = await electron.launch({
    args: [projectRoot, `--user-data-dir=${userDataPath}`]
  })

  try {
    const page = await app.firstWindow()
    await expect(page.getByRole('heading', { name: 'UltimumAI P3' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Provider permission evidence' })).toBeVisible()
    await expect(page.locator('[data-testid="provider-evidence-state"]')).toHaveCount(21)
    await expect(page.getByText(/Gate eligibility is not an implemented automation feature/i)).toBeVisible()
    await expect(page.getByText(/Unknown/i).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Provider websites' })).toBeVisible()
  } finally {
    await app.close()
    await rm(userDataPath, { recursive: true, force: true })
  }
})

test('P3 permission evidence records are human-controlled and deny missing technical evidence', async () => {
  const userDataPath = join(e2eDataRoot, 'permission-review')
  await rm(userDataPath, { recursive: true, force: true })
  await mkdir(userDataPath, { recursive: true })
  const app = await electron.launch({
    args: [projectRoot, `--user-data-dir=${userDataPath}`]
  })

  try {
    const page = await app.firstWindow()
    await page.getByLabel('Jurisdiction').fill('US')
    await page.getByLabel('Account scope').fill('consumer')
    await page.getByLabel('Service scope').fill('chatgpt')
    await page.getByLabel('Feature scope').fill('text')
    await page.getByLabel('Permission status').selectOption('permitted')
    await page.getByLabel('Permission reviewer').fill('Maintainer')
    await page.getByLabel('Permission source title').fill('Provider policy')
    await page.getByLabel('Permission source reference').fill('internal:provider-policy')
    await page.getByLabel('Permission reviewed at').fill('2026-12-04')
    await page.getByRole('button', { name: 'Record permission review' }).click()
    await expect(page.getByText(/Permission evidence recorded/i)).toBeVisible()
    await expect(page.getByText(/Missing capability evidence/i).first()).toBeVisible()

    await page.getByLabel('Permission status').selectOption('stale')
    await page.getByLabel('Permission reviewer').fill('Maintainer')
    await page.getByLabel('Permission source title').fill('Provider policy')
    await page.getByLabel('Permission source reference').fill('internal:provider-policy')
    await page.getByLabel('Permission reviewed at').fill('2026-12-05')
    await page.getByRole('button', { name: 'Record permission review' }).click()
    await expect(page.getByText(/Permission review is stale/i).first()).toBeVisible()
  } finally {
    await app.close()
    await rm(userDataPath, { recursive: true, force: true })
  }
})
