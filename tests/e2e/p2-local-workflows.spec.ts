import { _electron as electron, expect, test } from 'playwright/test'
import { mkdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const projectRoot = process.cwd()
const e2eDataRoot = resolve(projectRoot, 'out', 'p2-e2e')

test('P2 workspace renders local workflow states without MCP or provider automation', async () => {
  const userDataPath = join(e2eDataRoot, 'workspace')
  await rm(userDataPath, { recursive: true, force: true })
  await mkdir(userDataPath, { recursive: true })
  const app = await electron.launch({
    args: [projectRoot, `--user-data-dir=${userDataPath}`]
  })

  try {
    const page = await app.firstWindow()
    await expect(page.getByRole('heading', { name: 'UltimumAI P4' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Conversation imports' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Project memory' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Project skills', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Context capsules' })).toBeVisible()
    await expect(page.getByText(/MCP launch is blocked/i)).toBeVisible()
    await expect(page.getByText(/Provider submission.*unavailable/i)).toBeVisible()

    await expect.poll(() => page.evaluate(() => typeof window.uaw?.p2)).toBe('object')
  } finally {
    await app.close()
    await rm(userDataPath, { recursive: true, force: true })
  }
})

test('project skills reload with selection and memory search, edit, and delete work locally', async () => {
  const userDataPath = join(e2eDataRoot, 'workspace-integration')
  await rm(userDataPath, { recursive: true, force: true })
  await mkdir(userDataPath, { recursive: true })
  const app = await electron.launch({
    args: [projectRoot, `--user-data-dir=${userDataPath}`]
  })

  try {
    const page = await app.firstWindow()
    await page.getByLabel('New project name').fill('P2 Alpha')
    await page.getByRole('button', { name: 'Create project', exact: true }).click()
    await expect(page.getByText('Active project is selected.')).toBeVisible()

    await page.getByLabel('Skill name').fill('Alpha guidance')
    await page.getByLabel('Data-only skill content').fill('Keep Alpha notes local.')
    await page.getByRole('button', { name: 'Create project skill' }).click()
    await expect(page.getByText('Alpha guidance')).toBeVisible()
    await page.getByRole('button', { name: 'Select skill' }).click()
    await expect(page.getByRole('heading', { name: 'Selected project skills' })).toBeVisible()
    await expect(page.getByText('Alpha guidance', { exact: true })).toHaveCount(2)
    await page.getByRole('button', { name: 'Deselect skill' }).click()
    await expect(page.getByText('No selected project skills.')).toBeVisible()

    await page.getByLabel('Memory text').fill('Alpha only memory')
    await page.getByRole('button', { name: 'Add memory' }).click()
    await expect(page.getByText('Alpha only memory')).toBeVisible()

    await page.getByLabel('New project name').fill('P2 Beta')
    await page.getByRole('button', { name: 'Create project', exact: true }).click()
    await expect(page.getByText('No project skills.')).toBeVisible()
    await expect(page.getByText('No selected project skills.')).toBeVisible()
    await expect(page.getByText('No matching project memories.')).toBeVisible()
    await page.getByLabel('Search memory').fill('Alpha only')
    await page.getByRole('button', { name: 'Search memory' }).click()
    await expect(page.getByText('No matching project memories.')).toBeVisible()

    await page.locator('li').filter({ hasText: 'P2 Alpha' }).getByRole('button', { name: 'Open' }).click()
    await expect(page.getByText('Alpha guidance')).toBeVisible()

    await page.getByLabel('Memory text').fill('Recall lighthouse phrase')
    await page.getByRole('button', { name: 'Add memory' }).click()
    await expect(page.getByText('Project memory created.')).toBeVisible()
    await page.getByLabel('Search memory').fill('lighthouse')
    await page.getByRole('button', { name: 'Search memory' }).click()
    await expect(page.getByText('Recall lighthouse phrase')).toBeVisible()
    await page.getByRole('button', { name: 'Edit memory' }).click()
    await page.getByLabel('Edit memory').fill('Updated lighthouse phrase')
    await page.getByRole('button', { name: 'Save memory' }).click()
    await expect(page.getByText('Updated lighthouse phrase')).toBeVisible()
    await page.getByRole('button', { name: 'Delete memory' }).click()
    await expect(page.getByText('No matching project memories.')).toBeVisible()

    await page.getByLabel('Import text').fill('Imported Alpha conversation')
    await page.getByLabel('Source label').fill('manual paste')
    await page.getByRole('button', { name: 'Import locally' }).click()
    await expect(page.getByText('Conversation imported locally.')).toBeVisible()

    await page.getByLabel('Capsule name').fill('Manual handoff')
    await page.getByLabel('Handoff text').fill('Review before sending to a provider.')
    await page.getByRole('button', { name: 'Create capsule' }).click()
    await expect(page.getByText('Review before sending to a provider.')).toBeVisible()
    await page.getByRole('button', { name: 'Review this exact snapshot' }).click()
    await expect(page.getByText('This exact snapshot is marked reviewed.')).toBeVisible()
    await page.getByRole('button', { name: 'Copy reviewed snapshot' }).click()
    await expect(page.getByText(/Reviewed snapshot copied/)).toBeVisible()
  } finally {
    await app.close()
    await rm(userDataPath, { recursive: true, force: true })
  }
})
