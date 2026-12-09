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
    await expect(page.getByRole('heading', { name: 'UltimumAI P2' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Conversation imports' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Project memory' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Project skills' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Context capsules' })).toBeVisible()
    await expect(page.getByText(/MCP launch is blocked/i)).toBeVisible()
    await expect(page.getByText(/Provider submission.*unavailable/i)).toBeVisible()

    await expect.poll(() => page.evaluate(() => typeof window.uaw?.p2)).toBe('object')
  } finally {
    await app.close()
    await rm(userDataPath, { recursive: true, force: true })
  }
})
