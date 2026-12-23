import { test, expect, type Page } from '@playwright/test'
import { consoleCopy, editorModelState, watchForErrors } from './helpers'

/**
 * A data file marked `readOnly` in book.json: it can be read but not changed,
 * by hand or by a program, and a copy changed earlier is put right.
 */

const BOOK_ORIGIN = 'https://books.example.test/readonly/'
const BOOK_ROUTE = /^https:\/\/books\.example\.test\/readonly\//
const RAIN = 'Sep,70.1\nOct,95.2\n'
const PROGRAM = `with open("rain.csv") as f:
    print("rain", f.read().count(","))
with open("rain.csv", "w") as f:
    f.write("spoilt")
with open("notes.txt", "w") as f:
    f.write("written by the program")
`

async function serveBook(page: Page, readOnly: () => boolean): Promise<void> {
  await page.route(BOOK_ROUTE, async route => {
    const files: Record<string, string> = {
      'book.json': JSON.stringify({
        name: 'Rain book', id: 'rain-book',
        children: [{
          id: 'rain-run', name: 'Rain', guide: 'guide.md', py: 'main.py',
          additionalFiles: [
            { filename: 'rain.csv', visible: true, ...(readOnly() ? { readOnly: true } : {}) },
            { filename: 'notes.txt', visible: true },
          ],
        }],
      }),
      'guide.md': '# Rain\n\nRun it.\n',
      'main.py': PROGRAM,
      'rain.csv': RAIN,
      'notes.txt': 'my notes',
    }
    const body = files[route.request().url().slice(BOOK_ORIGIN.length)]
    await route.fulfill(body === undefined ? { status: 404, body: 'Not Found' } : {
      status: 200, contentType: 'text/plain; charset=utf-8',
      headers: { 'Access-Control-Allow-Origin': '*' }, body,
    })
  })
}

const open = (page: Page) =>
  page.goto(`/?book=${encodeURIComponent(`${BOOK_ORIGIN}book.json`)}&challenge=rain-run&mode=run`)
const fileRow = (page: Page, name: string) => page.getByText(name, { exact: true }).first()
const view = (page: Page) => page.getByRole('region', { name: 'File rain.csv' })
const editorText = (page: Page) => editorModelState(page).then(s => s.value).catch(() => '')
const ignoreRequestsTo = [/books\.example\.test/, /\/api\/proxy/]

test('a read-only data file can be read but not changed, even by a program', async ({ page }) => {
  const problems = watchForErrors(page, { ignoreRequestsTo })
  await serveBook(page, () => true)
  await open(page)
  await expect(page.getByRole('img', { name: 'Read only' })).toHaveCount(1)

  await fileRow(page, 'rain.csv').click()
  await expect(view(page)).toContainText('Oct,95.2')
  await expect(view(page)).toContainText('read only — this activity needs the file as it is')
  // The program is still what the editor holds.
  await expect.poll(() => editorText(page)).toBe(PROGRAM)

  await fileRow(page, 'rain.csv').click({ button: 'right' })
  await expect(page.getByRole('button', { name: 'Rename', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Copy to…', exact: true })).toBeEnabled()
  await page.keyboard.press('Escape')
  await page.mouse.click(5, 5)

  // Its own row, or the button, goes back to the program.
  await fileRow(page, 'main.py').click()
  await expect(view(page)).toHaveCount(0)

  // Twice: the first run overwrites its copy of the file, and the second must
  // still find the original.
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('Control+F5')
    await expect.poll(() => consoleCopy(page).catch(() => ''), { timeout: 60_000 }).toContain('rain 2')
    await fileRow(page, 'rain.csv').click()
    await expect(view(page)).toContainText('Oct,95.2')
    await page.getByRole('button', { name: 'Back to your program' }).click()
    await expect(view(page)).toHaveCount(0)
  }

  // An ordinary file is as it always was: changed by the run, open to editing.
  await fileRow(page, 'notes.txt').click()
  await expect.poll(() => editorText(page)).toBe('written by the program')
  expect(problems).toEqual([])
})

test('a copy changed before the file was read-only is put right', async ({ page }) => {
  const problems = watchForErrors(page, { ignoreRequestsTo })
  let locked = false
  await serveBook(page, () => locked)
  await open(page)
  await expect.poll(() => editorText(page)).toBe(PROGRAM)
  await page.keyboard.press('Control+F5')
  await expect.poll(() => consoleCopy(page).catch(() => ''), { timeout: 60_000 }).toContain('rain 2')
  await fileRow(page, 'rain.csv').click()
  await expect.poll(() => editorText(page)).toBe('spoilt')

  locked = true
  await open(page)
  await expect(page.getByRole('img', { name: 'Read only' })).toHaveCount(1)
  await fileRow(page, 'rain.csv').click()
  await expect(view(page)).toContainText('Oct,95.2')
  expect(problems).toEqual([])
})

test('a teacher makes a file read-only with the padlock beside its eye', async ({ page }) => {
  const problems = watchForErrors(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Panels' }).click()
  await page.getByLabel('Teacher Tools').check()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /New learning book/ }).click()
  const prompt = page.getByRole('dialog', { name: 'New learning book' })
  await prompt.getByRole('textbox').fill('Lock Book')
  await prompt.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('dialog', { name: 'Where should "Lock Book" be built?' })
    .getByRole('button', { name: 'Build in this browser' }).click()
  await page.getByRole('button', { name: /^Example/ }).first().click()

  const expand = page.getByTitle('Expand sidebar')
  if (await expand.isVisible()) await expand.click()
  await page.locator('input[type="file"]:not([accept]):not([webkitdirectory])').first()
    .setInputFiles({ name: 'rain.csv', mimeType: 'text/csv', buffer: Buffer.from(RAIN) })
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByTitle('Students can change this file — click to make it read only').click()
  await expect(page.getByTitle('Students cannot change this file — click to let them')).toBeVisible()
  // The teacher still edits it.
  await fileRow(page, 'rain.csv').click()
  await expect.poll(() => editorText(page)).toBe(RAIN)

  await page.getByRole('button', { name: 'Close book' }).last().click()
  await page.getByRole('button', { name: 'Default', exact: true }).click()
  await page.getByRole('group', { name: 'Learning books you are writing' }).getByRole('button', { name: 'Lock Book' }).click()
  await page.getByRole('dialog', { name: 'Open "Lock Book"' }).getByRole('button', { name: 'Open as a student' }).click()
  await page.getByRole('button', { name: /^Example/ }).first().click()
  await expect(page.getByRole('img', { name: 'Read only' })).toHaveCount(1)
  await fileRow(page, 'rain.csv').click()
  await expect(view(page)).toContainText('Oct,95.2')
  expect(problems).toEqual([])
})
