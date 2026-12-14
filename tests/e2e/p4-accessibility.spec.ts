import { _electron as electron, expect, test } from 'playwright/test'
import { mkdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const projectRoot = process.cwd()
const e2eDataRoot = resolve(projectRoot, 'out', 'p4-e2e')

test.describe('P4 accessibility', () => {
  test('provides keyboard names, visible focus, text scaling, and reduced motion', async () => {
    const userDataPath = join(e2eDataRoot, 'accessibility')
    await rm(userDataPath, { recursive: true, force: true })
    await mkdir(userDataPath, { recursive: true })
    const app = await electron.launch({
      args: [projectRoot, `--user-data-dir=${userDataPath}`]
    })

    try {
      const page = await app.firstWindow()
      await expect(page).toHaveTitle('UltimumAI P4')
      await expect(page.getByRole('heading', { name: 'UltimumAI P4' })).toBeVisible()

      const preview = page.getByRole('button', { name: 'Preview backup' })
      for (let index = 0; index < 12; index += 1) {
        await page.keyboard.press('Tab')
        if (await preview.evaluate((element) => element === document.activeElement)) break
      }
      await expect(preview).toBeFocused()
      const focus = await preview.evaluate((element) => {
        const style = getComputedStyle(element)
        return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth }
      })
      expect(focus.outlineStyle).not.toBe('none')
      expect(parseFloat(focus.outlineWidth)).toBeGreaterThanOrEqual(2)
      await page.keyboard.press('Enter')
      await expect(page.getByRole('status').filter({ hasText: 'Backup preview is ready.' })).toBeVisible()

      await page.setViewportSize({ width: 640, height: 720 })
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%'
      })
      await expect(preview).toBeVisible()
      const textScaleLayout = await preview.evaluate((element) => {
        const rect = element.getBoundingClientRect()
        return {
          left: rect.left,
          right: rect.right,
          viewportWidth: document.documentElement.clientWidth,
          documentWidth: document.documentElement.scrollWidth
        }
      })
      expect(textScaleLayout.left).toBeGreaterThanOrEqual(0)
      expect(textScaleLayout.right).toBeLessThanOrEqual(textScaleLayout.viewportWidth)
      expect(textScaleLayout.documentWidth).toBeLessThanOrEqual(textScaleLayout.viewportWidth)

      const normalMotion = await page.evaluate(() => {
        const keyframes = document.createElement('style')
        keyframes.textContent =
          '@keyframes p4-motion-fixture { from { opacity: 0.5; } to { opacity: 1; } }'
        document.head.append(keyframes)

        const fixture = document.createElement('div')
        fixture.id = 'p4-motion-fixture'
        fixture.setAttribute('aria-hidden', 'true')
        fixture.style.position = 'fixed'
        fixture.style.animationName = 'p4-motion-fixture'
        fixture.style.animationDuration = '2s'
        fixture.style.animationIterationCount = 'infinite'
        document.body.append(fixture)

        const style = getComputedStyle(fixture)
        return {
          duration: style.animationDuration,
          iterations: style.animationIterationCount,
          animationCount: fixture.getAnimations().length
        }
      })
      expect(normalMotion.duration).toBe('2s')
      expect(normalMotion.iterations).toBe('infinite')
      expect(normalMotion.animationCount).toBeGreaterThan(0)

      await page.emulateMedia({ reducedMotion: 'reduce' })
      const reducedMotion = await page.locator('#p4-motion-fixture').evaluate((element) => {
        const style = getComputedStyle(element)
        const duration = style.animationDuration
        return {
          durationMs: parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000),
          iterations: style.animationIterationCount
        }
      })
      expect(reducedMotion.durationMs).toBeCloseTo(0.01, 8)
      expect(reducedMotion.iterations).toBe('1')
    } finally {
      await app.close()
      await rm(userDataPath, { recursive: true, force: true })
    }
  })
})
