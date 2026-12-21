import { workshopUrl } from './autolab-workshop-url.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1240, height: 860 }, deviceScaleFactor: 0.6 })
const errors = []
page.setDefaultTimeout(120000)
page.on('pageerror', (e) => errors.push(e.message))
const click = (name) => page.getByRole('button', { name, exact: true }).click()
const title = (name) => page.getByTitle(name, { exact: true }).click()
const scene = page.locator('canvas[data-loaded]')
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')))
const assembly = (name) => page.getByLabel('Assembly', { exact: true }).selectOption(name)
async function checkAccess() {
  await title('Access')
  const dock = page.getByRole('group', { name: 'Vehicle access' })
  await dock.waitFor()
  const control = await dock.boundingBox()
  const view = await scene.boundingBox()
  assert(control.y >= view.y + view.height - 1)
  assert(await dock.evaluate((el) => el.scrollWidth <= el.clientWidth))
  await click('Close access')
}
try {
  await page.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3020/autolab'))
  await scene.waitFor()
  assert.equal(await scene.getAttribute('data-models'), 'engine')
  await title('Camera views')
  await click('Save view')
  await title('Camera views')
  await page.getByLabel('Search components').fill('battery')
  assert.equal(await scene.getAttribute('data-models'), 'engine')
  await page.locator('[data-id=battery]').click()
  await page.locator('canvas[data-models=vehicle]').waitFor()
  assert.equal((await state()).selected, 'battery')
  assert.equal((await state()).car, true)
  await title('Camera views')
  await click('Recall view')
  assert.equal((await state()).car, false)
  await assembly('Vehicle')
  await checkAccess()
  await assembly('Cutaway')
  await click('Repair')
  await click('Start repair')
  await click('Secure vehicle')
  await click('Open hood')
  await click('Select part and tool')
  assert((await state()).car)
  await click('Remove')
  assert.deepEqual((await state()).s.removed, ['airClips'])
  await title('Close components')
  await title('Close inspector')
  await page.setViewportSize({ width: 390, height: 844 })
  await checkAccess()
  await scene.evaluate((canvas) => {
    const ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
    if (!ext) throw Error('No context-loss extension')
    ext.loseContext()
  })
  await page.locator('.al-diagram').waitFor()
  assert.equal(await scene.count(), 0)
  const restored = await state()
  assert(restored.paused)
  assert.deepEqual(restored.s.removed, ['airClips'])
  assert.deepEqual(errors, [])
  console.log(
    'Deferred chassis, battery search, camera restore, dock bounds, guided selection and context loss passed',
  )
} finally {
  console.log(errors)
  await browser.close()
}
