import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ deviceScaleFactor: 0.5, viewport: { width: 1440, height: 930 } })
  const errors = []
  page.setDefaultTimeout(95000)
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const ready = () => page.locator('[data-id]').first().waitFor()
  await page.goto(process.argv[2] || 'http://127.0.0.1:3000/autolab')
  await ready()
  await click('Learn')
  await click('Start practice')
  for (const id of ['battery', 'starter']) {
    await page.getByLabel('Search components').fill(id)
    await page.locator('[data-id="' + id + '"]').click()
    await click(/^Check ·/)
  }
  await click('An electric fan')
  await page.getByText('Mastered', { exact: true }).waitFor()
  await page.reload()
  await ready()
  await click('Progress')
  await page.getByText('1 / 50 lessons').waitFor()
  await click('Learn')
  await click('Next lesson')
  assert.equal(await page.getByLabel('Lesson', { exact: true }).inputValue(), '1')
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  assert.deepEqual(errors, [])
  console.log('AutoLab learning flow and local mastery saved.')
} finally {
  await browser.close()
}
