import { workshopUrl } from './autolab-workshop-url.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ deviceScaleFactor: 0.25, viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.locator('section').getByRole('button', { name, exact: true })
  const range = (name, value) => page.getByRole('slider', { name, exact: true }).fill(String(value))
  const rollers = page.locator('.al-pop small').filter({ hasText: 'km/h' })
  const waitSpeed = async (above) =>
    page.waitForFunction((v) => {
      const text = document.querySelector('.al-pop')?.textContent || ''
      const speed = Number(text.match(/([\d.]+) km\/h/)?.[1])
      return v > 0 ? speed >= v : speed === 0
    }, above)
  await page.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3000/autolab'))
  await page.locator('[data-id]').first().waitFor()
  await page.locator('[data-id]').first().click()
  await page.getByRole('button', { name: 'Isolate', exact: true }).click()
  await page.getByTitle('Dynamometer').click()
  await button('Start').click()
  await page.locator('.al-state.running').waitFor()
  console.log('Engine running')
  await button('1').click()
  assert.equal(await button('N').getAttribute('aria-pressed'), 'true')
  await range('Clutch engagement', 0)
  await button('1').click()
  assert.equal(await button('1').getAttribute('aria-pressed'), 'true')
  await range('Throttle', 0.5)
  await range('Clutch engagement', 0.55)
  await waitSpeed(10)
  await range('Clutch engagement', 1)
  await waitSpeed(20)
  console.log(await rollers.innerText())
  await range('Clutch engagement', 0)
  await range('Throttle', 0)
  await range('Brake', 1)
  await waitSpeed(0)
  assert.match(await rollers.innerText(), /8000 kPa/)
  await button('N').click()
  assert.equal(await button('N').getAttribute('aria-pressed'), 'true')
  await button('Stop').click()
  await page.locator('.al-state.off').waitFor()
  assert.deepEqual(errors, [])
  console.log('Shift interlock, launch, brake, neutral and shutdown passed')
} finally {
  await browser.close()
}
