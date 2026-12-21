import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { project, serialize } from '../app/autolab/project.mjs'
import { chapters } from '../app/autolab/career.mjs'
import { enroll, lessons } from '../app/autolab/curriculum.mjs'
import { fixture } from '../app/autolab/toolkit.mjs'
import { begin, guide } from '../app/autolab/service.mjs'
const url = process.argv[2] || 'http://127.0.0.1:3045/autolab?diagram=1'
import { readFileSync } from 'node:fs'
const registry = new Map(
  readFileSync(new URL('../docs/autolab/INVENTORY.md', import.meta.url), 'utf8')
    .split('\n')
    .filter((row) => row.includes(' | '))
    .map((row) => row.split(' | ').slice(0, 2)),
)
if (import.meta.main) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true })
  try {
    await exerciseTools(page)
  } finally {
    await browser.close()
  }
}
export async function exerciseTools(page, journey = false) {
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.setDefaultTimeout(18000)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = async (name) => {
    console.log(name)
    await button(name).click()
  }
  const key = 'sinon.autolab.1.guest'
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).s, key)
  const shot = async (n) => {
    if (journey) return
    await page.waitForTimeout(250)
    await page.screenshot({ path: '/tmp/ag-' + n + '.png' })
  }
  const torque = async (value = 6) => {
    await click('Torque wrench')
    await page.getByLabel('Torque setting').fill(String(value))
    await shot('torque')
    await button('Pull wrench').focus()
    await page.keyboard.down('Space')
    await page.getByText('Click! Release now.', { exact: true }).waitFor()
    await page.keyboard.up('Space')
  }
  const ratchet = async (size = 10) => {
    if (size !== 16 && size !== 22) await click('Socket ratchet')
    await click(size === 10 ? '8 mm socket' : size - 3 + ' mm socket')
    const slider = page.getByRole('slider', { name: 'Ratchet handle' })
    assert.equal(await slider.getAttribute('aria-disabled'), 'true')
    await click(size + ' mm socket')
    await click('Counterclockwise')
    await shot('ratchet')
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight'])
      await slider.press(key)
  }
  async function operate(f) {
    if (f.id === 'socket') return ratchet(f.size)
    if (f.id === 'torque') return torque(f.target)
    if (f.id === 'recovery' || f.id === 'seal') {
      const test = f.id === 'seal'
      await click(test ? 'Seal tester' : 'Fuel recovery station')
      await click('Lock couplings')
      const valve = page.getByLabel('Station valve')
      await valve.fill('50')
      assert(await button(test ? 'Hold pressure' : 'Confirm zero').isDisabled())
      await valve.fill(test ? '87.5' : '100')
      await shot(f.id)
      if (test) {
        await click('Hold pressure')
        await click('Accept seal test')
      } else await click('Confirm zero')
      return
    }
    if (f.id === 'balance') {
      await click('Balance tester')
      await click('Pulse injectors')
      await click('#1')
      await shot('balance')
      await click('#3')
      return
    }
    if (f.id === 'coupling' || f.id === 'clip') {
      const clip = f.id === 'clip'
      await click(clip ? 'Clip pliers' : 'Line release tool')
      await click(clip ? 'Grip clip' : f.install ? 'Align fitting' : 'Seat sleeve')
      await page.getByLabel('Retainer travel').fill('100')
      await click(f.install ? 'Check retention' : 'Place in tray')
      return
    }
    if (f.id === 'ring') {
      await click('Lock ring fixture')
      await click('Tab 1')
      await click('Tab 3')
      const r = page.getByLabel('Ring rotation')
      assert(await r.isDisabled())
      await click('Tab 2')
      await shot('ring')
      await r.fill('45')
      return
    }
    if (f.id === 'sensor') {
      await click('Sensor socket')
      await click('Route lead')
      await ratchet(22)
      return
    }
    if (f.id === 'torx') {
      if (!f.install) {
        const query = page.getByLabel('Find a tool')
        await query.fill('bad match')
        await click('No tools found · Clear search')
        await query.fill('torx')
      }
      await click('Torx driver')
      const driver = page.getByLabel('Driver angle')
      await click('T15')
      assert(await driver.isDisabled())
      await click('T20')
      await driver.fill(f.install ? '-90' : '90')
      assert.equal(await driver.inputValue(), '0')
      await shot('driver')
      await driver.fill(f.install ? '90' : '-90')
      return
    }
    if (f.id === 'pliers') {
      await click('Clamp pliers')
      const grip = page.getByLabel('Jaw grip'),
        slide = page.getByLabel('Clamp position')
      assert(await slide.isDisabled())
      await grip.fill('90')
      await slide.fill('45')
      await grip.fill('0')
      assert(await slide.isEnabled())
      await slide.fill('100')
      await shot('pliers')
      await grip.fill('0')
      return
    }
    if (f.id === 'plug') {
      await click('Plug socket')
      assert(await page.getByLabel('Socket depth').isDisabled())
      await click('Align extension')
      await page.getByLabel('Socket depth').fill('100')
      await shot('plug')
      await click('Attach ratchet')
      await ratchet(16)
      return
    }
    if (f.id === 'compression') {
      await click('Compression tester')
      await click('Fit adapter')
      for (let i = 0; i < 5; i++) await click('Pulse drive')
      await shot('compression')
      await click('Record and vent')
      await click('Remove adapter')
      return
    }
    if (f.id === 'primer') {
      await click('Priming pump')
      await click('Connect primer')
      const pump = page.getByLabel('Primer stroke')
      await pump.fill('100')
      await pump.fill('35')
      await pump.fill('100')
      assert.equal(await button('Seal port').count(), 0)
      await shot('primer')
      for (let i = 0; i < 2; i++) {
        await pump.fill('0')
        await pump.fill('100')
      }
      await click('Seal port')
      return
    }
    if (f.id === 'connector') {
      const slider = page.getByLabel('Connector travel')
      if (!f.install) {
        await slider.fill('80')
        assert.equal(await slider.inputValue(), '0')
        await click('Press latch')
      }
      await slider.fill('100')
      if (f.install) {
        await shot('connection')
        await click('Check latch')
      }
      return
    }
    if (f.id === 'light') {
      await click('Flashlight')
      const b = await page.locator('.kit-aim').boundingBox()
      for (const x of [0.25, 0.5, 0.75]) await page.mouse.click(b.x + b.width * x, b.y + b.height / 2)
      await click(
        {
          oxygen: 'After warm-up',
          fuelPump: 'Check flow against pressure',
          maf: 'Look without touching',
          vacuumHose: 'Unmetered air',
          plug: 'Wire gap gauge',
          oilPump: 'Prime the circuit',
          camSeal: 'Oil',
          coil3: 'Spark leakage',
          oilFilter: 'Remove it before fitting',
          fuse: 'A break',
          belt: 'Missing rib sections',
          starter: 'No, run a bench test',
          alternator: 'Bench diode test',
        }[f.part] || 'Check fit and condition',
      )
    } else if (f.id === 'puller') {
      await click('Fuse puller')
      if (f.install) {
        await click('20 A')
        assert(await button('Grip fuse').isDisabled())
        await click('15 A')
      }
      await click('Grip fuse')
      await shot('puller')
      await page.getByLabel('Fuse travel').fill('100')
    } else if (f.id === 'bar') {
      await click('Tensioner bar')
      const r = page.getByLabel('Tensioner travel')
      const action = f.install ? 'Route belt' : 'Slip belt off'
      assert(await button(action).isDisabled())
      await r.fill('80')
      await shot('bar')
      await click(action)
      await r.fill('0')
    } else if (f.id === 'pan') {
      await shot('drawer')
      await click('Drain pan')
      assert(await button('Park pan').isDisabled())
      await page.getByLabel('Pan position').fill('148')
      await shot('pan')
      await click('Park pan')
    } else if (f.id === 'filter') {
      await click('Filter wrench')
      assert(await page.getByLabel('Filter rotation').isDisabled())
      await click('Seat band')
      await page.getByLabel('Filter rotation').fill('60')
      await shot('filter')
      await click('Spin off by hand')
    } else if (f.id === 'funnel') {
      await click('Funnel')
      const dose = page.getByLabel('Oil dose')
      await dose.fill('4.5')
      assert(await button('Pour through funnel').isDisabled())
      await dose.fill('4')
      await shot('funnel')
      await click('Pour through funnel')
    } else assert.fail(f.id)
  }
  async function job(id) {
    await click('Start job')
    if (['maf', 'vacuum'].includes(id)) {
      const maf = id === 'maf'
      await operate({ id: maf ? 'torx' : 'pliers' })
      await click('Continue')
      await shot('reading')
      await click(maf ? 'Replace the fuel pump' : 'Before the air filter')
      assert(!(await saved()).service.inletCheck)
      await click(maf ? 'Compare meter output' : 'Downstream of the meter')
    }
    if (['plug', 'compressionTest'].includes(id)) {
      await operate({ id: id === 'plug' ? 'plug' : 'compression' })
      await click('Continue')
    }
    if (id === 'oilPump') {
      await operate({ id: 'primer' })
      await click('Continue')
    }
    if (id === 'oil')
      for (const id of ['pan', 'filter', 'funnel']) {
        await operate({ id })
        await click('Continue')
      }
    if (id === 'fuse') {
      await operate({ id: 'puller', install: true })
      await click('Continue')
    }
    if (id === 'belt') {
      await operate({ id: 'bar', install: false })
      await click('Continue')
    }
    await button('Secure vehicle').waitFor()
    for (let i = 0; i < 50; i++) {
      const lab = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
      assert.equal(lab.s.service.job, id)
      const step = guide(lab.s, lab)
      console.log(id, step?.label)
      if (!step.action)
        await click(lab.lift ? 'Lower' : step.label.startsWith('Raise') ? 'Raise' : 'Open hood')
      else if (step.action === 'balanced') {
        await click('Outside 10%')
        assert(!(await saved()).service.surveyPass)
        await click('Within 10%')
      } else if (step.action === 'warm') {
        if (lab.s.status !== 'running') await click('Start')
        await click('Run warm test')
      } else if (step.action === 'verify') {
        if (lab.s.status !== 'running') await click('Start')
        await click('Verify repair')
        await click('View career')
        assert((await saved()).service.done)
        assert.equal((await saved()).fault, '')
        return
      } else if (step.id) {
        await click('Inspect part')
        const f = fixture(step)
        if (f) {
          await click(f.id === 'connector' ? 'Handle plug' : 'Choose tool')
          await operate(f)
        } else
          await click(
            { remove: 'Remove', replace: 'Fit new part', install: 'Refit original' }[step.action],
          )
      } else await click(step.action === 'lock' ? 'Secure vehicle' : 'Release lockout')
    }
    assert.fail(id)
  }
  async function lesson(i, entered = false) {
    const l = lessons[i]
    if (!entered) await click('Start lesson')
    await click('How does it work?')
    await click('Try it on the car')
    const angles = {
      bottom: 180,
      intake: 450,
      compression: 650,
      power: 80,
      exhaust: 250,
      overlap: 360,
      spark: 716,
    }
    const live = ['pressure', 'charging'].includes(l.condition)
    if (live) await click('Start')
    if (l.condition in angles)
      await page.getByLabel('Crank', { exact: true }).fill(String(angles[l.condition]))
    const panel = page.getByLabel('Guided lesson')
    for (const id of l.ids) {
      const name = registry.get(id)
      assert(name, id)
      await panel.getByRole('button', { name, exact: true }).click()
      await panel.getByRole('button', { name: 'Check · ' + name, exact: true }).click()
    }
    if (live) await click('Stop')
    await click(l.answer)
    await click('Continue career')
  }
  try {
    if (!journey) {
      const lab = project()
      begin(lab.s, 'cabin')
      lab.s.service.done = true
      lab.s.service.history = chapters[0].jobs.map((job) => ({
        job,
        score: 100,
        safety: 0,
        unnecessary: 0,
      }))
      lab.s.learning = enroll()
      lab.s.learning.credits = chapters[0].topics.map((i) => lessons[i].title)
      lab.s.toolSkills = { light: true }
      if (process.env.OIL || process.env.ENGINE) {
        lab.s.service.history.push(
          ...chapters[1].jobs.map((job) => ({ job, score: 100, safety: 0, unnecessary: 0 })),
        )
        lab.s.learning.credits.push(
          ...chapters.slice(1, 3).flatMap((c) => c.topics.map((i) => lessons[i].title)),
        )
        lab.s.toolSkills = {
          light: true,
          meter: true,
          torque: true,
          socket: true,
          puller: true,
          bar: true,
        }
      }
      if (process.env.ENGINE) {
        const first = process.env.ENGINE
        const jobs = chapters.slice(2, 5).flatMap((ch) => ch.jobs)
        assert(jobs.indexOf(first) > 0)
        lab.s.service.history.push(
          ...jobs
            .slice(0, jobs.indexOf(first))
            .map((job) => ({ job, score: 100, safety: 0, unnecessary: 0 })),
        )
        Object.assign(lab.s.toolSkills, { pan: true, filter: true, funnel: true })
        if (first !== 'oilPump') lab.s.toolSkills.primer = true
        if (chapters[4].jobs.includes(first)) {
          Object.assign(lab.s.toolSkills, { plug: true, compression: true })
          if (first !== 'maf') lab.s.toolSkills.torx = true
          if (!['maf', 'vacuum'].includes(first)) lab.s.toolSkills.pliers = true
          lab.s.learning.credits.push(
            ...chapters.slice(3, 5).flatMap((c) => c.topics.map((i) => lessons[i].title)),
          )
        }
        if (first === 'compressionTest') lab.s.toolSkills.plug = true
        if (['coil', 'plug', 'compressionTest'].includes(first))
          lab.s.learning.credits.push(...chapters[3].topics.map((i) => lessons[i].title))
      }
      await page.addInitScript(
        ([k, data]) => {
          if (!localStorage.getItem(k)) localStorage.setItem(k, data)
        },
        [key, serialize(lab)],
      )
      await page.goto(url)
    }
    await click('Career')
    if (process.env.ENGINE === 'maf' && process.env.INTAKE) {
      for (const id of chapters[4].jobs) await job(id)
      await page.getByRole('heading', { name: chapters[5].name }).waitFor()
      await page.reload()
      const s = await saved()
      assert.equal(Object.keys(s.toolSkills).length, 21)
      assert(s.service.done && s.removed.length === 0)
      console.log('Chapter 5 jobs and 21 tool credits passed')
    } else if (process.env.ENGINE) {
      await job(process.env.ENGINE)
      await page.reload()
      assert.equal((await saved()).removed.length, 0)
      console.log(process.env.ENGINE, 'passed')
    } else if (process.env.OIL) {
      await job('oil')
      await page.reload()
      const s = await saved()
      assert.equal(s.oil, 4)
      assert(s.service.waste > 0 && s.toolSkills.funnel)
      console.log('Oil service passed')
    } else {
      await click('Start lesson')
      await click('Multimeter')
      for (const answer of ['Battery alone', 'Charging voltage']) {
        await click('DC volts')
        await click('Black probe')
        await click('Negative terminal')
        await click('Red probe')
        await click('Positive terminal')
        await shot('meter')
        await click(answer)
      }
      await shot('evidence')
      await click('Replace the battery')
      await click('Try again')
      await click('Inspect the cable connections')
      await click('Next file')
      assert.equal((await saved()).circuits.misses, 1)
      await click('Test the charging circuit')
      await click('Next file')
      await click('Recharge and retest')
      await click('Collect multimeter')
      await click('Continue')
      assert((await saved()).toolSkills.meter)
      console.log('Meter passed')
      if (journey) {
        for (const i of chapters[1].topics) await lesson(i, i === chapters[1].topics[0])
      } else {
        await click('Main menu')
        // Seed only the intervening lessons. Keep the skills just earned.
        await page.evaluate(
          ([k, credits]) => {
            const p = JSON.parse(localStorage.getItem(k))
            p.s.learning.credits.push(...credits)
            localStorage.setItem(k, JSON.stringify(p))
          },
          [key, chapters[1].topics.map((i) => lessons[i].title)],
        )
        await page.reload()
        await click('Career')
      }
      await click('Start job')
      await ratchet()
      await click('Continue')
      await torque()
      await click('Continue')
      assert.deepEqual((await saved()).toolSkills, {
        light: true,
        meter: true,
        socket: true,
        torque: true,
      })
      await click('Secure vehicle')
      if (await button('Open hood').count()) await click('Open hood')
      await click('Inspect part')
      await click('Choose tool')
      await click('Flashlight')
      assert.equal((await saved()).removed.length, 0)
      await ratchet()
      assert.deepEqual((await saved()).removed, ['terminalNeg'])
      await click('Inspect part')
      await click('Choose tool')
      await click('Flashlight')
      const box = await page.locator('.kit-aim').boundingBox()
      for (const x of [0.25, 0.5, 0.75])
        await page.mouse.click(box.x + x * box.width, box.y + box.height / 2)
      await click('Check fit and condition')
      await click('Inspect part')
      await click('Choose tool')
      await torque()
      await click('Release lockout')
      await click('Start')
      await click('Verify repair')
      await click('View career')
      assert((await saved()).service.done)
      assert.equal((await saved()).fault, '')
      await page.reload()
      assert((await saved()).toolSkills.torque)
      if (process.env.EXTENDED || journey) {
        await click('Career')
        for (const id of chapters[1].jobs.slice(1)) await job(id)
        assert((await saved()).toolSkills.bar && (await saved()).toolSkills.puller)
      }
      if (journey) {
        for (const chapter of chapters.slice(2, 4)) {
          for (const i of chapter.topics) await lesson(i)
          for (const id of chapter.jobs) await job(id)
        }
        await page.getByRole('heading', { name: chapters[4].name }).waitFor()
        assert.equal(Object.keys((await saved()).toolSkills).length, 12)
        console.log('Four chapters passed without seeded credits')
      }
      console.log('Tools, unlock persistence, wrong tool and terminal service passed')
    }
    assert.deepEqual(errors, [])
  } catch (e) {
    await shot('failed')
    console.log((await page.locator('main').innerText()).slice(-600))
    throw e
  }
}
