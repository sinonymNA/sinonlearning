import { workshopUrl } from './autolab-workshop-url.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({
  deviceScaleFactor: Number(process.env.DPR || 0.6),
  viewport: { width: 1280, height: 800 },
})
p.setDefaultTimeout(90000)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
const title = (name) => p.getByTitle(name, { exact: true }).click()
const button = (name) => p.getByRole('button', { name, exact: true }).click()
const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')))
const canvas = p.locator('.al-host canvas')
const ready = () => p.locator('[data-id]').first().waitFor()
const snap = async (name) => {
  await p.waitForTimeout(700)
  await p.screenshot({ path: '/tmp/autolab-' + name + '.png' })
}
try {
  const time = Date.now()
  await p.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3000/autolab'))
  await ready()
  console.log('Ready ms', Date.now() - time)
  await snap('engine')
  const { x, y, width: w, height: h } = await canvas.boundingBox()
  const before = await p.screenshot({ clip: await canvas.boundingBox() })
  await p.mouse.move(x + w * 0.5, y + h * 0.5)
  await p.mouse.down()
  await p.mouse.move(x + w * 0.64, y + h * 0.54, { steps: 5 })
  await p.mouse.up()
  await p.mouse.wheel(0, 140)
  await p.waitForTimeout(600)
  assert(!before.equals(await p.screenshot({ clip: await canvas.boundingBox() })))
  await title('Reset camera')
  await p.getByLabel('Search components').fill('piston 3')
  await p.locator('[data-id=piston3]').click()
  assert.equal((await state()).selected, 'piston3')
  await title('Explode')
  assert((await state()).explode > 0)
  await title('Explode')
  await title('Restore assembly')
  assert.equal((await state()).explode, 0)
  await p.getByLabel('Search components').fill('Engine block')
  await title('Hide Engine block')
  assert((await state()).hidden.includes('block'))
  await title('Section')
  await title('Section')
  await p.getByRole('combobox', { name: 'Assembly', exact: true }).selectOption('Engine')
  await p.getByRole('combobox', { name: 'Assembly', exact: true }).selectOption('Cutaway')
  await button('Start')
  await p.locator('.al-state.running').waitFor()
  await p.getByLabel('Throttle').fill('0.4')
  await p.waitForFunction(() => parseInt(document.querySelector('.al-actions strong').innerText) > 1500)
  const perf = await p.evaluate(async () => {
    let frames = 0
    const begin = performance.now()
    while (performance.now() - begin < 3000) {
      await new Promise(requestAnimationFrame)
      frames++
    }
    return (frames * 1000) / (performance.now() - begin)
  })
  console.log('Running RAF/s', perf)
  await title('Pause')
  await p.getByLabel('Crank', { exact: true }).fill('120')
  await title('Step 5 degrees')
  assert.equal((await state()).s.angle, 125)
  const a = await p.screenshot({ clip: await canvas.boundingBox() })
  await p.getByLabel('Crank', { exact: true }).fill('305')
  await p.waitForTimeout(500)
  assert(!a.equals(await p.screenshot({ clip: await canvas.boundingBox() })))
  await button('Stop')
  await title('Save project')
  await p.reload()
  await ready()
  assert.equal(await p.getByLabel('Crank', { exact: true }).inputValue(), '305')
  await p.getByRole('combobox', { name: 'Assembly', exact: true }).selectOption('Vehicle')
  await snap('vehicle')
  await title('Access')
  await button('Open hood')
  await button('Raise')
  await snap('raised')
  await button('Lower')
  await title('Access')
  await p.getByRole('combobox', { name: 'Assembly', exact: true }).selectOption('Cutaway')
  await title('Close components')
  await title('Close inspector')
  for (const [width, height] of [
    [820, 1024],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await title('Reset camera')
    await snap(width)
    assert(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight,
      ),
    )
    await title('Inspector')
    await title('Close inspector')
  }
  assert.deepEqual(errors, [])
  console.log('AutoLab exploration passed')
} finally {
  console.log(errors)
  await browser.close()
}
