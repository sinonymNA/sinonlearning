// Exercise the rendered guide. Use the same labels available to a learner.
// Reads saved state for assertions, never assigns a completion or fixture state.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { guide, orders } from '../app/autolab/service.mjs'
import { axleJobs } from '../app/autolab/fixtures.mjs'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1170, height: 900 }, deviceScaleFactor: 0.4 })
page.setDefaultTimeout(90000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')))
const click = async (name) => {
  const button = page.getByRole('button', { name, exact: true })
  await button.waitFor()
  await button.evaluate((el) => el.click())
}
const actions = {
  lock: 'Secure vehicle',
  unlock: 'Release lockout',
  verify: 'Verify repair',
  inspect: 'Inspect in tray',
  install: 'Refit original',
  replace: 'Fit new part',
  remove: 'Remove',
  seat: 'Seat pads',
  support: 'Support knuckle',
  geometry: 'Loaded geometry check',
  catch: 'Position pan',
  fill: 'Fill oil',
  prime: 'Prime oil circuit',
  recover: 'Recover coolant',
  refill: 'Vacuum fill',
  pressure: 'Pressure test',
  depressurize: 'Recover fuel pressure',
  leakTest: 'Check fuel seals',
  warm: 'Stationary warm test',
  compression: 'Measure cylinder',
  balanced: 'Within 10% spread',
  swap: 'Exchange wheels on this side',
}
try {
  const response = await page.goto(process.argv[2] || 'http://127.0.0.1:3000/autolab')
  assert.equal(response.status(), 200)
  await page.locator('canvas[data-loaded]').waitFor()
  await click('Repair')
  const jobs =
    process.env.ORDERS === 'all'
      ? Object.keys(orders)
      : (process.env.ORDERS || 'rotation,injector,thermostat').split(',')
  for (const job of jobs) {
    await page.getByLabel('Work order', { exact: true }).selectOption(job)
    await click('Start repair')
    let i = 0
    for (; i < 75; i++) {
      const lab = await state(),
        s = lab.s
      assert.equal(s.service.job, job)
      assert.equal(
        s.service.mistakes,
        0,
        job + ' ' + (await page.locator('.al-right [role=status]').textContent()),
      )
      if (s.service.done) break
      const step = guide(s, lab)
      if (!step.action) {
        if (step.label.startsWith('Raise')) await click('Raise')
        else if (lab.lift) await click('Lower')
        else await click('Open hood')
        continue
      }
      if (step.id) await click('Select part and tool')
      if (step.action === 'pressureHold') {
        await page.getByTitle('Dynamometer').click()
        await page.getByRole('slider', { name: 'Brake' }).fill('0.5')
        await page.getByTitle('Dynamometer').click()
        continue
      }
      if (
        ['warm', 'verify'].includes(step.action) &&
        !axleJobs[job] &&
        !['wheel', 'rotation'].includes(job) &&
        s.status !== 'running'
      ) {
        await click('Start')
        await page.locator('.al-state.running').waitFor()
        await page.waitForFunction(
          () => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s.runTime >= 1,
        )
      }
      assert(actions[step.action], step.action)
      await click(actions[step.action])
    }
    const result = (await state()).s
    assert.equal(result.service.done, true)
    assert.equal(result.service.history.at(-1).score, 100)
    console.log(job, 'verified through', i, 'guide actions')
    if (result.status === 'running') await click('Stop')
  }
  assert.deepEqual(errors, [])
} finally {
  console.log(errors)
  await browser.close()
}
