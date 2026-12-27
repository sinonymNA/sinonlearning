import { workshopUrl } from './autolab-workshop-url.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import catalog from '../app/autolab/diagramParts.json' with { type: 'json' }
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-webgl'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
page.setDefaultTimeout(120000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const saved = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s.learning)
const click = (name) => page.getByRole('button', { name, exact: true }).click()
async function locate(id) {
  await page.getByLabel('Search components').fill(id)
  await page.locator('[data-id="' + id + '"]').click()
}
async function progress() {
  await page.locator('.al-diagram').waitFor()
  await click('Progress')
}
try {
  await page.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3020/autolab?diagram=1'))
  await page.locator('.al-diagram').waitFor()
  await click('Learn')
  await click('Start practice')
  for (const id of ['battery', 'starter']) {
    await locate(id)
    await click(/^Check ·/)
  }
  await click('An electric fan')
  await progress()
  const original = (await saved()).history
  await click('Untimed review')
  const items = (await saved()).round.items
  assert.equal(items.length, 2)
  for (const { id } of items) {
    await locate(id)
    await click(/^Submit ·/)
    if (id === items[0].id) {
      await page.reload()
      await progress()
    }
    await click(catalog.find((p) => p.id === id).description)
  }
  await page.getByText(/Last round · 4 \/ 4 points/).waitFor()
  await page.screenshot({ path: '/tmp/autolab-round.png' })
  // Move the browser clock without changing the project contents.
  await page.clock.install()
  await click('Timed · 60 s')
  await page.getByRole('timer').waitFor()
  await page.clock.fastForward(61000)
  await page.getByText(/Time expired · 0 \/ 4/).waitFor()
  const result = await saved()
  assert(result.reviews[0].expired)
  assert.deepEqual(result.history, original)
  assert.equal(result.reviews.length, 2)
  assert.deepEqual(errors, [])
  console.log('Untimed review, saved question, timeout and original mastery passed')
} finally {
  console.log(errors)
  await browser.close()
}
