import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Stream playground' })).toBeVisible()
})

test('keyboard transport and dialog return focus', async ({ page }) => {
  await page.getByRole('button', { name: 'Replay' }).click()
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByRole('button', { name: 'Back to start' }).click()
  const timeline = page.getByRole('slider')
  await timeline.press('ArrowRight')
  await expect(timeline).toHaveValue('500')
  const speed = page.getByRole('combobox')
  await speed.press('Enter')
  await page.getByRole('option', { name: '2×' }).click()
  await expect(speed).toHaveText('2×')
  const guide = page.getByRole('button', { name: 'How it works' })
  await guide.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(guide).toBeFocused()
})

for (const width of [320, 390, 820, 1440]) {
  test('fits the viewport at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await page.evaluate(() => document.fonts.ready)
    for (const name of ['Safe reply', 'Policy violation', 'Timeout']) {
      await page.getByRole('button', { name, exact: true }).click()
      await page.getByRole('slider').press('End')
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
  })
}
test('axe WCAG A and AA in both themes', async ({ page }) => {
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Use dark theme' }).click()
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect.soft(violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])).toEqual([])
  }
})

test('shared links open the selected case and support browser history', async ({ page }) => {
  await page.goto('/#timeout')
  await expect(page.getByText('Reply interrupted')).toBeVisible()
  await page.getByRole('button', { name: 'Policy violation' }).click()
  await expect(page).toHaveURL(/#flagged$/)
  await page.goBack()
  await expect(page.getByText('Reply interrupted')).toBeVisible()
})

test('automatic playback reaches a complete reply without scrubbing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  await expect(page.getByRole('log')).toContainText('eligible for a refund.', { timeout: 5500 })
  await expect(page.getByText('Completed', { exact: true })).toBeVisible({ timeout: 13500 })
  await expect(page.getByRole('log')).toContainText('business days.')
})

test('expanded playback keeps the selected event and restores the inspector', async ({ page }) => {
  await page.getByRole('tab', { name: 'Event log' }).click()
  await page.getByRole('button', { name: /Released through chunk 7$/ }).click()
  await page.getByRole('button', { name: 'Expand stream' }).click()
  await expect(page.getByRole('tab', { name: 'Event log' })).toBeHidden()
  await expect(page.getByRole('slider')).toHaveValue('1450')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tab', { name: 'Event log' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('button', { name: 'Expand stream' })).toBeFocused()
  await expect(page.getByRole('log')).toHaveText('Your order is eligible for a refund.')
})

test('the liquid scene follows a seek and freezes at the same frame on return', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const slider = page.getByRole('slider')
  await slider.press('Home')
  const image = () => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
  const initial = await image()
  await slider.press('ArrowRight')
  await expect.poll(async () => (await image()) !== initial).toBe(true)
  await slider.press('ArrowLeft')
  await expect.poll(async () => (await image()) === initial).toBe(true)
})

test('the monitor surface follows the theme and the stream stays unobstructed', async ({ page }) => {
  const monitor = page.locator('.inspector')
  await expect(page.locator('.flutes')).toHaveCount(0)
  const surface = () => monitor.evaluate((el) => getComputedStyle(el).backgroundImage)
  const light = await surface()
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await expect.poll(surface, { timeout: 1500 }).not.toBe(light)
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await expect.poll(surface).toBe(light)
})

test('orbs react to pointer hover and drag, and glass specular tracks the pointer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const slider = page.getByRole('slider')
  await slider.press('Home')
  const stage = page.locator('.stage')
  const box = (await stage.boundingBox())!
  const canvasShot = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const rest = await canvasShot()

  // Move pointer near the model orb and drag gently
  const startX = box.x + box.width * 0.19
  const startY = box.y + box.height * 0.5
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.34, box.y + box.height * 0.34, { steps: 6 })
  await expect.poll(async () => (await canvasShot()) !== rest).toBe(true)
  const gx = await page.locator('.checkpoint').evaluate((el) => el.style.getPropertyValue('--gx'))
  expect(gx).not.toBe('')
  await page.mouse.up()
})

test('user view orb blooms through an intermediate awakening frame and theme toggle anchors the ripple', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const slider = page.getByRole('slider')
  const canvasShot = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())

  await slider.fill('1400')
  const dormant = await canvasShot()
  await slider.fill('2250')
  await expect.poll(async () => (await canvasShot()) !== dormant).toBe(true)
  const waking = await canvasShot()
  await slider.fill('3500')
  await expect.poll(async () => (await canvasShot()) !== waking).toBe(true)

  // Theme toggle sets ripple origin coordinates and toggles dark state
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  const tx = await page.evaluate(() => document.documentElement.style.getPropertyValue('--tx'))
  expect(tx).toMatch(/^\d+px$/)
  await expect(page.locator('html')).toHaveClass(/dark/)
})
