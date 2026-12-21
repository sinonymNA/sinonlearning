import { workshopUrl } from './autolab-workshop-url.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-webgl'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
page.setDefaultTimeout(60000)
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
try {
  await page.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3000/autolab'))
  const pistons = page.locator('.al-diagram g[style*="cursor"]')
  await pistons.first().waitFor()
  assert.equal(await pistons.count(), 4)
  const crank = page.getByLabel('Crank', { exact: true })
  await crank.fill('0')
  const upper = await pistons.first().getAttribute('transform')
  await crank.fill('180')
  assert.notEqual(await pistons.first().getAttribute('transform'), upper)
  await pistons.nth(2).click()
  await page
    .locator('.al-diagram p')
    .filter({ hasText: /piston 3/i })
    .waitFor()
  await page.screenshot({ path: '/tmp/autolab-diagram.png' })
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.al-state.running').waitFor()
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s.runTime >= 1,
  )
  await page.getByTitle('Pause', { exact: true }).click()
  const stopped = await crank.inputValue()
  await page.reload()
  await pistons.first().waitFor()
  assert.equal(await crank.inputValue(), stopped)
  assert.deepEqual(errors, [])
  console.log('WebGL disabled, four pistons, stroke travel, picking, run, pause and reload passed')
} finally {
  console.log(errors)
  await browser.close()
}
