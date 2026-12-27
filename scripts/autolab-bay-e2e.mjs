import { workshopUrl } from './autolab-workshop-url.mjs'
// Exercise the rendered guide. Use the same labels available to a learner.
// Reads saved state for assertions, never assigns completion. The optional
// RESUME_PUMP regression starts from the old incomplete job in a fresh profile.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { project, serialize } from '../app/autolab/project.mjs'
import { begin, guide, orders, cases } from '../app/autolab/service.mjs'
import { enroll, lessons } from '../app/autolab/curriculum.mjs'
import { career } from '../app/autolab/career.mjs'
import { axleJobs } from '../app/autolab/fixtures.mjs'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1170, height: 900 }, deviceScaleFactor: 0.4 })
page.setDefaultTimeout(120000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')))
const click = async (name, draw) => {
  await page.evaluate(
    ([label, draw]) => {
      const choices = Array.from(document.querySelectorAll('button')).filter(
        (el) =>
          (el.getAttribute('aria-label') || el.textContent.trim()) === label &&
          el.getClientRects().length &&
          !el.disabled,
      )
      if (choices.length !== 1)
        throw Error(
          label +
            ' found ' +
            choices.length +
            ' ' +
            document.querySelector('.al-right [role=status]')?.textContent,
        )
      // Scope a deterministic customer draw to the click. All vehicle mutations
      // are performed by the same user-facing commands as in interactive play.
      const random = Math.random
      try {
        if (typeof draw === 'number') Math.random = () => draw
        choices[0].click()
      } finally {
        Math.random = random
      }
    },
    [name, draw],
  )
}
const actions = {
  quarter: 'Turn crank 90°',
  advanceMark: 'Advance 1 tooth',
  retardMark: 'Retard 1 tooth',
  mount: 'Mount unit',
  localize: 'Leak-down',
  tdc: 'Find TDC',
  pin: 'Lock timing',
  unpin: 'Release timing',
  rotate: 'Turn 720°',
  commission: 'Reconnect and fill',
  center: 'Center disc',
  cradle: 'Support powertrain',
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
  const exam = process.env.EXAM === '1'
  if (exam) {
    assert(process.env.CASES)
    const lab = project()
    begin(lab.s, 'air')
    lab.s.service.done = true
    lab.s.service.history = Object.keys(orders).map((job) => ({
      job,
      safety: 0,
      score: 100,
      unnecessary: 0,
    }))
    lab.s.learning = enroll()
    lab.s.learning.credits = lessons.map((l) => l.title)
    await page.addInitScript((save) => {
      if (!localStorage.getItem('sinon.autolab.1.guest'))
        localStorage.setItem('sinon.autolab.1.guest', save)
    }, serialize(lab))
  }
  const equip = async (step) => {
    if (exam) {
      await page.getByLabel('Service part', { exact: true }).selectOption(step.id)
      await page.getByLabel('Tool', { exact: true }).selectOption(step.tool)
    } else await click('Select part and tool')
  }
  const resume = process.env.RESUME_PUMP === '1'
  if (resume) {
    assert(!process.env.CASES && !process.env.ORDERS)
    const lab = project()
    begin(lab.s, 'oilPump')
    lab.lift = lab.hood = true
    lab.s.removed = ['drain', 'sump', 'pickup']
    Object.assign(lab.s.service, { locked: true, pan: true, waste: 4, removedOnce: [...lab.s.removed] })
    lab.s.oil = 0
    await page.addInitScript(
      (save) => localStorage.setItem('sinon.autolab.1.guest', save),
      serialize(lab),
    )
  }
  const response = await page.goto(workshopUrl(process.argv[2] || 'http://127.0.0.1:3000/autolab'))
  assert.equal(response.status(), 200)
  await page.locator('canvas[data-loaded],.al-diagram').waitFor()
  const diagnostic = Boolean(process.env.CASES)
  if (!exam) await click(diagnostic ? 'Diagnose' : 'Repair')
  const selection = resume ? 'oilPump' : diagnostic ? process.env.CASES : process.env.ORDERS
  const jobs =
    selection === 'all'
      ? Object.keys(diagnostic ? cases : orders)
      : (selection || 'rotation,injector,thermostat').split(',')
  const start = async () => {
    await click('Start')
    await page.locator('.al-state.running').waitFor()
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('sinon.autolab.1.guest')).s.runTime >= 1,
    )
  }
  for (const id of jobs) {
    let job = id
    if (resume) {
      const lab = await state()
      assert.deepEqual(lab.s.removed, ['drain', 'sump', 'pickup'])
      await click('Lower')
      assert.equal((await state()).lift, true)
    } else if (diagnostic) {
      const previous = (await state())?.s.service?.caseId
      const pool = exam
        ? career((await state()).s).remaining
        : Object.keys(cases).filter((key) => key !== previous)
      assert(pool.includes(id))
      await click(exam ? 'Meet customer' : 'Random customer', (pool.indexOf(id) + 0.5) / pool.length)
      const [, complaint, , tool, point, observation, order] = cases[id]
      assert.equal((await state()).s.service.caseId, id)
      assert((await page.locator('.al-right').textContent()).includes(complaint))
      await click('Scan OBD-II')
      await click('Clear codes')
      assert.equal((await state()).s.fault, id)
      await page.getByLabel('Hypothesis', { exact: true }).selectOption(id)
      if (exam) {
        await page.getByLabel('Search components').fill(point)
        await page.locator('[data-id="' + point + '"]').click()
        await page.getByLabel('Search components').fill('')
      } else await click('Locate ' + point)
      await page.getByLabel('Tool', { exact: true }).selectOption(tool)
      const live = ['alternator', 'fuelPump', 'oilPump', 'maf'].includes(id)
      if (live) await start()
      await click('Measure at ' + point)
      assert((await page.locator('.al-right [role=status]').textContent()).includes(observation))
      if (live) await click('Stop')
      await click('Submit diagnosis')
      const finding = (await state()).s.service
      assert.equal(finding.job, order)
      assert.equal(finding.tests, 2)
      assert.equal(finding.mistakes, 0)
      if (exam) {
        assert(await page.getByLabel('Support level').isDisabled())
        assert.equal(await page.getByText('Select part and tool').count(), 0)
      }
      console.log(id, 'diagnosed')
      job = order
    } else {
      await page.getByLabel('Work order', { exact: true }).selectOption(job)
      await click('Start repair')
    }
    let i = 0,
      previousBoltTool
    for (; i < 360; i++) {
      const lab = await state(),
        s = lab.s
      assert.equal(s.service.job, job)
      if (s.service.mistakes)
        assert.equal(
          s.service.mistakes,
          0,
          job + ' ' + (await page.locator('.al-right [role=status]').textContent()),
        )
      if (s.service.done) break
      if (i % 40 === 0) console.log(job, i)
      const step = guide(s, lab)
      if (!step.action) {
        if (step.label.startsWith('Raise')) await click('Raise')
        else if (lab.lift) await click('Lower')
        else await click('Open hood')
        const after = await state()
        assert(
          after.lift !== lab.lift || after.hood !== lab.hood,
          job + ' blocked at ' + step.label + ' · ' + s.removed.join(', '),
        )
        continue
      }
      if (step.id && (step.action !== 'bolt' || previousBoltTool !== step.tool)) await equip(step)
      previousBoltTool = step.action === 'bolt' ? step.tool : null
      if (step.action === 'bolt') {
        if (s.service.deck?.release.length === 4 && step.operation === 'release') {
          await page.screenshot({ path: '/tmp/autolab-deck.png' })
          await page.reload()
          await page.locator('canvas[data-loaded],.al-diagram').waitFor()
          await click(diagnostic ? 'Diagnose' : 'Repair')
          assert.deepEqual((await state()).s.service.deck, s.service.deck)
          await equip(step)
        }
        await click('Turn bolt ' + step.bolt)
        continue
      }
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
        await start()
      }
      assert(actions[step.action], step.action)
      await click(
        step.action === 'inspect' && step.id?.startsWith('liner')
          ? 'Measure bore'
          : step.action === 'prime' && ['rebuild', 'headService', 'headSeal', 'timing'].includes(job)
            ? 'Prime galleries'
            : actions[step.action],
      )
    }
    const result = (await state()).s
    assert.equal(result.service.done, true)
    assert.equal(result.fault, '')
    assert.deepEqual(result.removed, [])
    assert.equal(result.service.history.at(-1).diagnosis, diagnostic)
    assert.equal(result.service.history.at(-1).score, 100)
    console.log(job, 'verified through', i, 'guide actions')
    if (result.status === 'running') await click('Stop')
    if (exam) {
      assert(!career(result).remaining.includes(id))
      await click('View career')
    }
  }
  assert.deepEqual(errors, [])
} catch (error) {
  const lab = await state().catch(() => null)
  if (lab?.s.service)
    console.error(lab.s.status, lab.paused, lab.s.runTime, lab.s.service?.job, guide(lab.s, lab))
  throw error
} finally {
  console.log(errors)
  await browser.close()
}
