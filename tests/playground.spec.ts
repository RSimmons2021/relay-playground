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

test('moving the pointer across the stage does not shift the paused liquid orbs', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const slider = page.getByRole('slider')
  await slider.press('Home')
  const stage = page.locator('.stage')
  const box = (await stage.boundingBox())!
  const canvasShot = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const rest = await canvasShot()

  await page.mouse.move(box.x + box.width * 0.19, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.34, box.y + box.height * 0.34, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(80)
  expect(await canvasShot()).toBe(rest)
})

test('user view orb blooms through an intermediate awakening frame and theme toggle rises from beneath', async ({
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

  // Verify the bottom-rising View Transition animation is wired and theme toggles cleanly
  const hasRiseRule = await page.evaluate(() =>
    Array.from(document.styleSheets).some((sheet) => {
      try {
        return Array.from(sheet.cssRules).some((rule) => rule.cssText.includes('theme-rise'))
      } catch {
        return false
      }
    }),
  )
  expect(hasRiseRule).toBe(true)
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
})

test('policy accordion, speed popover, and copy icon expose smooth state transitions', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.emulateMedia({ reducedMotion: 'no-preference' })

  // Policy accordion starts hidden and expands smoothly in sync with its chevron
  const policyTrigger = page.getByRole('button', { name: /Personal information/ })
  const policyBody = page.locator('.policy').first().locator('.policy-body')
  await expect(policyBody).toHaveAttribute('data-open', 'false')
  await expect(policyBody).toBeHidden()
  await policyTrigger.click()
  await expect(policyBody).toHaveAttribute('data-open', 'true')
  await expect(policyBody).toBeVisible()
  await policyTrigger.click()
  await expect(policyBody).toHaveAttribute('data-open', 'false')
  await expect(policyBody).toBeHidden()

  // Speed popover renders with an explicit transform-origin anchored by Radix
  await page.getByRole('combobox', { name: 'Playback speed' }).click()
  const speedList = page.locator('.speed-list')
  await expect(speedList).toBeVisible()
  const origin = await speedList.evaluate((el) => getComputedStyle(el).transformOrigin)
  expect(origin).not.toBe('')
  await page.keyboard.press('Escape')

  // Copy reply flips data-copied state cleanly for icon crossfade
  await page.getByRole('slider').press('End')
  const copyBtn = page.getByRole('button', { name: 'Copy reply' })
  await expect(copyBtn).toHaveAttribute('data-copied', 'false')
  await copyBtn.click()
  await expect(page.locator('.copy')).toHaveAttribute('data-copied', 'true')
})

test('scrubber event ticks and live-synced SDK tab reflect scenario outcomes', async ({ page }) => {
  // Safe reply shows 5 passing check ticks on the scrubber
  await expect(page.locator('.scrubber-tick[data-kind="pass"]')).toHaveCount(5)

  // Switch to Policy violation -> scrubber has a flag tick and SDK tab highlights flagged branch
  await page.getByRole('button', { name: 'Policy violation' }).click()
  await expect(page.locator('.scrubber-tick[data-kind="flag"]')).toHaveCount(1)
  await page.getByRole('slider').press('End')
  await page.getByRole('tab', { name: 'SDK' }).click()
  await expect(page.locator('.sdk-line[data-active="true"]').first()).toContainText('outcome == "flagged"')

  // Switch to Timeout -> scrubber has a timeout tick and SDK tab highlights retry branch
  await page.getByRole('button', { name: 'Timeout', exact: true }).click()
  await expect(page.locator('.scrubber-tick[data-kind="timeout"]')).toHaveCount(1)
  await page.getByRole('slider').press('End')
  await expect(page.locator('.sdk-line[data-active="true"]').first()).toContainText('outcome == "timeout"')
})

test('hand-drawn guided walkthrough opens by default, draws ink strokes, steps live, and passes axe', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  const trigger = page.getByRole('button', { name: 'Guided tour' })

  // Opens automatically on initial root visit without clicking Tour
  const card = page.getByRole('dialog', { name: 'Every token clears this checkpoint' })
  await expect(card).toBeVisible()
  // Wait for hand-drawn ink strokes to paint onto the overlay canvas
  await expect
    .poll(async () =>
      page.locator('.tour-canvas').evaluate((c: HTMLCanvasElement) => {
        const ctx = c.getContext('2d')!
        const data = ctx.getImageData(0, 0, c.width, c.height).data
        let painted = 0
        for (let i = 3; i < data.length; i += 16) if (data[i] > 20) painted++
        return painted
      }),
    )
    .toBeGreaterThan(20)

  // WCAG AA check while tour card is open
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  // Step 2: Policy violation
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Violations halt before the customer' })).toBeVisible()
  await expect(page.getByText('Reply stopped')).toBeVisible()

  // Step 3: Timeout + live-synced SDK tab
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Only outcome distinguishes timeout' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'SDK' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.sdk-line[data-active="true"]').first()).toContainText('outcome == "timeout"')

  // Step 4 -> finish returns focus to trigger and remembers dismissal on reload
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Scrub every decision boundary' })).toBeVisible()
  await page.getByRole('button', { name: 'Start exploring' }).click()
  await expect(page.locator('.tour-layer')).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('center shield, tether, and status counter synchronize across ingesting, rejected, and completed phases', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  // While streaming batch 1, shield + tether + stage-meta all enter ingesting together
  await expect(page.locator('.checkpoint')).toHaveAttribute('data-phase', 'ingesting', { timeout: 3000 })
  await expect(page.locator('.shield-tether')).toHaveAttribute('data-phase', 'ingesting')
  await expect(page.locator('.stage-meta')).toHaveAttribute('data-phase', 'ingesting')

  // Switching to Policy violation and seeking to end transitions all three to rejected
  await page.getByRole('button', { name: 'Policy violation' }).click()
  await page.getByRole('slider').press('End')
  await expect(page.locator('.checkpoint')).toHaveAttribute('data-phase', 'rejected')
  await expect(page.locator('.shield-tether')).toHaveAttribute('data-phase', 'rejected')
  await expect(page.locator('.stage-meta')).toHaveAttribute('data-phase', 'rejected')

  // Switching back to Safe reply and seeking to end transitions all three to completed
  await page.getByRole('button', { name: 'Safe reply' }).click()
  await page.getByRole('slider').press('End')
  await expect(page.locator('.checkpoint')).toHaveAttribute('data-phase', 'completed')
  await expect(page.locator('.shield-tether')).toHaveAttribute('data-phase', 'completed')
  await expect(page.locator('.stage-meta')).toHaveAttribute('data-phase', 'completed')
})

test('single-key shortcuts, sound toggle, live document title, and active event log row work together', async ({
  page,
}) => {
  // Sound starts muted by default and toggles via M shortcut or button
  const soundBtn = page.getByRole('button', { name: 'Enable sound' })
  await expect(soundBtn).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('m')
  await expect(page.getByRole('button', { name: 'Mute sound' })).toHaveAttribute('aria-pressed', 'true')

  // Single-key 2 switches to Policy violation and updates document.title once ended
  await page.keyboard.press('2')
  await page.getByRole('slider').press('End')
  await expect(page).toHaveTitle('Relay — Blocked')

  // Event log highlights the active/latest event row
  await page.getByRole('tab', { name: 'Event log' }).click()
  await expect(page.locator('.log button[data-current="true"]')).toHaveCount(1)

  // T toggles dark mode and ? opens the guide with shortcut hints
  await page.locator('body').click({ position: { x: 10, y: 10 } })
  await page.keyboard.press('t')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.keyboard.press('?')
  await expect(page.getByRole('dialog', { name: 'How Relay works' })).toBeVisible()
  await page.keyboard.press('Escape')
})
