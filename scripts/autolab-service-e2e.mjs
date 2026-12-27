import { workshopUrl } from './autolab-workshop-url.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { cases } from '../app/autolab/service.mjs'

const url = process.argv[2] || 'http://127.0.0.1:3000/autolab'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({
  deviceScaleFactor: Number(process.env.AUTOLAB_DPR || 0.35),
  viewport: { width: 1100, height: 830 },
})
page.setDefaultTimeout(90000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const choose = (name, value) => page.getByLabel(name, { exact: true }).selectOption(value)
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s)
const waitReady = () => page.locator('[data-id]').first().waitFor()
const apply = async (action) => {
  await click('Select part and tool')
  await click(action)
}
async function start() {
  await click('Start')
  await page.locator('.al-state.running').waitFor()
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s.runTime >= 1,
  )
}
try {
  await page.goto(workshopUrl(url))
  await waitReady()
  await click('Repair')
  await click('Start repair')
  await click('Secure vehicle')
  await click('Open hood')
  await choose('Service part', 'airFilter')
  await click('Remove')
  assert.equal((await state()).service.mistakes, 1)
  assert.deepEqual((await state()).removed, [])
  await apply('Remove')
  await apply('Remove')
  await apply('Remove')
  assert.deepEqual((await state()).removed, ['airClips', 'airBox', 'airFilter'])
  await page.screenshot({ path: '/tmp/autolab-repair.png' })
  await page.reload()
  await waitReady()
  await click('Repair')
  assert.deepEqual((await state()).removed, ['airClips', 'airBox', 'airFilter'])
  await apply('Inspect in tray')
  await apply('Fit new part')
  await apply('Refit original')
  await apply('Refit original')
  await click('Release lockout')
  await start()
  await click('Verify repair')
  assert.equal((await state()).service.history.at(-1).score, 95)
  await click('Stop')
  console.log('Verified air filter replacement, invalid access and mid-job persistence')
  await click('Diagnose')
  await click('Random customer')
  await click('Scan OBD-II')
  const id = (await state()).service.caseId
  const [, , , tool, point] = cases[id]
  await choose('Hypothesis', id)
  await click('Locate ' + point)
  await choose('Tool', tool)
  if (['alternator', 'fuelPump', 'oilPump', 'maf'].includes(id)) await start()
  await click('Measure at ' + point)
  await page.screenshot({ path: '/tmp/autolab-diagnose.png' })
  await click('Submit diagnosis')
  const { service } = await state()
  assert.ok(service.done || service.job)
  assert.equal(service.tests, 2)
  assert.equal(service.mistakes, 0)
  console.log('Verified customer diagnosis', id)
  assert.deepEqual(errors, [])
} catch (error) {
  console.error(
    errors,
    await page
      .locator('.al-right')
      .textContent({ timeout: 1000 })
      .catch(() => null),
  )
  await page.screenshot({ path: '/tmp/autolab-repair-fail.png' })
  throw error
} finally {
  await browser.close()
}
