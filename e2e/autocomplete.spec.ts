import { test, expect, type Page } from '@playwright/test'
import { setProgram, watchForErrors } from './helpers'

/**
 * Autocomplete: Jedi in its own worker (utils/completion.ts) answering
 * Monaco's suggest and parameter-hint widgets. Word-based suggestions can only
 * offer words already in the file, so `append` and `sqrt` appearing for a
 * program that never spells them out is Jedi answering.
 */

const suggestWidget = (page: Page) => page.locator('.monaco-editor .suggest-widget')

/** Ask for suggestions until Jedi's have arrived (it loads in the background after the page). */
async function expectSuggestion(page: Page, label: string) {
  await expect(async () => {
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+Space')
    await expect(suggestWidget(page)).toContainText(label, { timeout: 3_000 })
  }).toPass({ timeout: 120_000 })
}

test('a list offers its methods, a module its functions, a call its parameters', async ({ page }) => {
  test.setTimeout(180_000)
  const problems = watchForErrors(page)
  await page.goto('/')
  await setProgram(page, 'z = []\nz.app')
  await expectSuggestion(page, 'append')

  // Choosing it completes the word, not appends to it.
  await page.keyboard.press('Enter')
  await expect(page.locator('.monaco-editor .view-lines').first()).toContainText('z.append')
  await expect(page.locator('.monaco-editor .view-lines').first()).not.toContainText('z.appappend')

  await setProgram(page, 'import math\nmath.sq')
  await expectSuggestion(page, 'sqrt')
  await page.keyboard.press('Escape')

  await setProgram(page, 'def area(width, height):\n    return width * height\nprint(area(3, ')
  await page.keyboard.press('Control+Shift+Space')
  await expect(page.locator('.monaco-editor .parameter-hints-widget')).toContainText('height', { timeout: 10_000 })
  expect(problems).toEqual([])
})

test('switched off in Settings, Jedi is never started and offers nothing', async ({ page }) => {
  const problems = watchForErrors(page)
  await page.addInitScript(() => {
    localStorage.setItem('coder_app_settings', JSON.stringify({ autocomplete: false }))
    // Every worker the page starts, by address (a blob copy names it inside).
    const started: string[] = []
    ;(window as unknown as { __workersStarted: string[] }).__workersStarted = started
    const Original = window.Worker
    window.Worker = class extends Original {
      constructor(url: string | URL, options?: WorkerOptions) {
        started.push(String(url))
        super(url, options)
      }
    }
  })
  await page.goto('/')
  await setProgram(page, 'z = []\nz.app')
  await page.waitForTimeout(3_000)
  await page.keyboard.press('Control+Space')
  await page.waitForTimeout(1_000)
  await expect(suggestWidget(page)).not.toContainText('append')
  const started = await page.evaluate(() => (window as unknown as { __workersStarted: string[] }).__workersStarted)
  expect(started.length).toBeGreaterThan(0) // the trace worker's warm-up, at least
  expect(started.filter(url => url.includes('completion'))).toEqual([])
  expect(problems).toEqual([])
})
