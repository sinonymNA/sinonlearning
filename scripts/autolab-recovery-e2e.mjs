import { workshopUrl } from './autolab-workshop-url.mjs'
// Separate empty profile. Validate recovery behavior without touching a real project.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-webgl'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
page.setDefaultTimeout(120000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const key = 'sinon.autolab.1.guest'
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const ready = () => page.locator('.al-diagram').waitFor()
try {
  await page.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3000/autolab?diagram=1'))
  await ready()
  await click('Repair')
  await page.getByLabel('Work order', { exact: true }).selectOption('air')
  await click('Start repair')
  await page.getByLabel('Support level').selectOption('Expert')
  assert.equal(await page.getByRole('button', { name: 'Select part and tool' }).count(), 0)
  await click('Secure vehicle')
  await click('Open hood')
  await page.getByLabel('Service part').selectOption('airFilter')
  await click('Remove')
  assert.equal(
    await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).s.service.mistakes, key),
    1,
  )
  await page.getByLabel('Support level').selectOption('Assisted')
  await click('Request hint')
  await click('Select part and tool')
  await click('Remove')
  await page.reload()
  await ready()
  await click('Repair')
  const restored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).s, key)
  assert.deepEqual(restored.removed, ['airClips'])
  assert.equal(restored.service.hints, 1)
  assert.equal(restored.service.mistakes, 1)
  console.log('Assisted hints, expert removal interlock and tray continuity passed')
  // Prevent a legitimate pagehide save from replacing the corrupt record before the next load.
  const bad = await page.evaluate((k) => {
    const data = JSON.parse(localStorage.getItem(k))
    data.s.service.history = null
    return JSON.stringify(data)
  }, key)
  await page.addInitScript(({ key, bad }) => localStorage.setItem(key, bad), { key, bad })
  await page.reload()
  await ready()
  assert.equal(await page.evaluate((k) => localStorage.getItem(k + '.recovery'), key), bad)
  await click('Save project')
  const clean = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  assert.equal(clean.s.status, 'off')
  assert.deepEqual(clean.s.removed, [])
  assert(!clean.s.service)
  assert.deepEqual(errors, [])
  console.log('Damaged save backed up before writing clean project')
} finally {
  console.log(errors)
  await browser.close()
}
