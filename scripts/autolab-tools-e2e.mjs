import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { project, serialize } from '../app/autolab/project.mjs'
import { chapters } from '../app/autolab/career.mjs'
import { enroll, lessons } from '../app/autolab/curriculum.mjs'
import { fixture } from '../app/autolab/toolkit.mjs'
import { begin, guide } from '../app/autolab/service.mjs'
const url = process.argv[2] || 'http://127.0.0.1:3045/autolab?diagram=1'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true })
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
  await click('Socket ratchet')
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
  if (f.id === 'light') {
    await click('Flashlight')
    const b = await page.locator('.kit-aim').boundingBox()
    for (const x of [0.25, 0.5, 0.75]) await page.mouse.click(b.x + b.width * x, b.y + b.height / 2)
    await click(
      {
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
  for (let i = 0; i < 32; i++) {
    const lab = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
    assert.equal(lab.s.service.job, id)
    const step = guide(lab.s, lab)
    console.log(id, step?.label)
    if (!step.action)
      await click(lab.lift ? 'Lower' : step.label.startsWith('Raise') ? 'Raise' : 'Open hood')
    else if (step.action === 'verify') {
      await click('Start')
      await click('Verify repair')
      await click('View career')
      assert((await saved()).service.done)
      assert.equal((await saved()).fault, '')
      return
    } else if (step.id) {
      await click('Inspect part')
      const f = fixture(step)
      if (f) {
        await click('Choose tool')
        await operate(f)
      } else
        await click(
          { remove: 'Remove', replace: 'Fit new part', install: 'Refit original' }[step.action],
        )
    } else await click(step.action === 'lock' ? 'Secure vehicle' : 'Release lockout')
  }
  assert.fail(id)
}
try {
  const lab = project()
  begin(lab.s, 'cabin')
  lab.s.service.done = true
  lab.s.service.history = chapters[0].jobs.map((job) => ({ job, score: 100, safety: 0, unnecessary: 0 }))
  lab.s.learning = enroll()
  lab.s.learning.credits = chapters[0].topics.map((i) => lessons[i].title)
  lab.s.toolSkills = { light: true }
  if (process.env.OIL) {
    lab.s.service.history.push(
      ...chapters[1].jobs.map((job) => ({ job, score: 100, safety: 0, unnecessary: 0 })),
    )
    lab.s.learning.credits.push(
      ...chapters.slice(1, 3).flatMap((c) => c.topics.map((i) => lessons[i].title)),
    )
    lab.s.toolSkills = { light: true, meter: true, torque: true, socket: true, puller: true, bar: true }
  }
  await page.addInitScript(
    ([k, data]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, data)
    },
    [key, serialize(lab)],
  )
  await page.goto(url)
  await click('Career')
  if (process.env.OIL) {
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
    await click('Open hood')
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
    if (process.env.EXTENDED) {
      await click('Career')
      for (const id of chapters[1].jobs.slice(1)) await job(id)
      assert((await saved()).toolSkills.bar && (await saved()).toolSkills.puller)
    }
    console.log('Tools, unlock persistence, wrong tool and terminal service passed')
  }
  assert.deepEqual(errors, [])
} catch (e) {
  await shot('failed')
  console.log((await page.locator('main').innerText()).slice(-600))
  throw e
} finally {
  await browser.close()
}
