import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { project, serialize } from '../app/autolab/project.mjs'
import { chapters } from '../app/autolab/career.mjs'
import { enroll, lessons } from '../app/autolab/curriculum.mjs'
import { fixture, stationaryOrders, standOrders, equipment } from '../app/autolab/toolkit.mjs'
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
  const ratchet = async (size = 10, attached = false) => {
    if (!attached && size !== 16 && size !== 22) await click('Socket ratchet')
    await click(size === 10 ? '8 mm socket' : size - 3 + ' mm socket')
    const slider = page.getByRole('slider', { name: 'Ratchet handle' })
    assert.equal(await slider.getAttribute('aria-disabled'), 'true')
    await click(size + ' mm socket')
    await click('Counterclockwise')
    await shot('ratchet')
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight'])
      await slider.press(key)
  }
  const misses = new Set()
  // Chapter 10 stand fixtures. Each family tries one wrong choice the first
  // time it appears and checks that the fixture refuses it.
  async function stand(f, fitted) {
    const fill = (label, n) => page.getByLabel(label, { exact: true }).fill(String(n))
    const once = (k) => !misses.has(k) && misses.add(k)
    const decide = async (wrong, right) => {
      if (once(wrong)) {
        await click(wrong)
        assert(await button(right).isVisible())
      }
      await click(right)
    }
    const st = f.step
    if (!fitted) await click(equipment[f.id].name)
    if (f.id === 'stand') {
      await click('Isolate supplies')
      await click('Recover fluids')
      assert(await page.getByLabel('Stand load transfer', { exact: true }).isDisabled())
      await click('Left latch')
      await click('Right latch')
      await fill('Stand load transfer', 100)
      await shot('stand')
      await click('Lock stand')
    } else if (f.id === 'hoist') {
      await click('Left sling')
      await click('Right sling')
      await fill('Hoist balance', 20)
      assert(await page.getByLabel('Hoist travel', { exact: true }).isDisabled())
      await fill('Hoist balance', 50)
      await fill('Hoist travel', 100)
      await click('Secure load')
    } else if (f.id === 'fill') {
      await click('Lock mounts')
      await fill('Oil volume', 4.5)
      await fill('Coolant volume', 6)
      assert(await button('Fill circuits').isDisabled())
      await fill('Oil volume', 4)
      await click('Fill circuits')
      await click('Pressure test')
      await click('Vent station')
    } else if (f.id === 'turnBar') {
      if (!(await page.getByLabel('Crank travel').count())) await click('Fit turning bar')
      await fill('Crank travel', 100)
      await click('Check marks')
    } else if (f.id === 'pins') {
      for (const n of ['Crank', 'Intake', 'Exhaust']) await click(n + ' pin')
      await click('Check pins')
    } else if (f.id === 'tensionPin') {
      if (st.action === 'remove') {
        await fill('Plunger travel', 60)
        assert(await button('Insert pin').isDisabled())
        await fill('Plunger travel', 80)
        await click('Insert pin')
      } else {
        await click('Seat tensioner')
        await click('Withdraw pin')
        await fill('Plunger travel', 0)
        await click('Check tension')
      }
    } else if (f.id === 'timingGauge' && st.action.endsWith('Mark')) {
      const right = st.action === 'retardMark' ? 'Retard 1 tooth' : 'Advance 1 tooth'
      if (once('trial')) {
        await click(right === 'Retard 1 tooth' ? 'Advance 1 tooth' : 'Retard 1 tooth')
        assert(await button('Apply offset').isDisabled())
      }
      await click(right)
      await click('Apply offset')
    } else if (f.id === 'timingGauge') {
      assert(await button('Intake link').isDisabled())
      for (const n of ['Crank', 'Intake', 'Exhaust']) await click(n + ' link')
      await shot('chain')
      await click('Seat chain')
    } else if (f.id === 'chainGauge') {
      await click('Tension span')
      await fill('Chain span', 100)
      await decide('Reuse chain', 'Replace chain')
    } else if (f.id === 'straightedge') {
      await click('Lay straightedge')
      await fill('Blade thickness', 3)
      await click('Test blade')
      await decide('Over 0.05 mm', 'Within 0.05 mm')
    } else if (f.id === 'leakDown') {
      await click(st.action === 'localize' ? 'Lock cylinder 3' : 'Clamp seal sample')
      await fill('Test air', 100)
      await decide('Intake port', 'Coolant jacket')
      await fill('Test air', 0)
      await click('Disconnect tester')
    } else if (f.id === 'boreGauge') {
      await click('Zero at 82 mm')
      await fill('Bore depth', 100)
      await decide('Above 0.03 mm', 'Within 0.03 mm')
    } else if (f.id === 'micrometer') {
      await click('Check zero')
      await fill('Micrometer spindle', 100)
      await click('Move to end B')
      await fill('Micrometer spindle', 100)
      await decide('Above 0.01 mm', 'Within 0.01 mm')
    } else if (f.id === 'feeler') {
      // The fixture reads the same per-cylinder gap as the overhaul record.
      const n = Number(st.id.slice(-1))
      const gap = Math.round(Number((0.68 + n * 0.025).toFixed(2)) * 100)
      await click('Square ring')
      await fill('Leaf size', gap + 2)
      await click('Test leaf')
      await page.getByText('The leaf will not enter. Try a thinner size.').waitFor()
      await fill('Leaf size', gap)
      await click('Test leaf')
      await decide('Reuse rings', 'Renew pack')
    } else if (f.id === 'springCompressor') {
      await fill('Spring travel', 100)
      await click(st.action === 'remove' ? 'Collect keepers' : 'Fit keepers')
      await fill('Spring travel', 0)
    } else if (f.id === 'ringExpander') {
      await fill('Ring opening', 70)
      assert(await button(st.action === 'remove' ? 'Lift ring' : 'Seat ring').isDisabled())
      await fill('Ring opening', 50)
      await click(st.action === 'remove' ? 'Lift ring' : 'Seat ring')
      await fill('Ring opening', 0)
    } else if (f.id === 'rodGuide' || f.id === 'ringCompressor') {
      await click(f.id === 'rodGuide' ? 'Fit guide' : 'Close band')
      await fill('Piston travel', 100)
    } else if (f.id === 'pinPuller') {
      await click('Support bosses')
      await fill('Pin travel', 100)
    } else if (f.id === 'pinPress') {
      await fill('Bore alignment', 50)
      await fill('Pin travel', 100)
    } else if (st.action === 'bolt') {
      if (once('bolt')) {
        await click('Head bolt ' + (st.bolt === 'A1' ? 'E2' : 'A1'))
        assert(await page.getByLabel('Bolt stroke').isDisabled())
      }
      await click('Head bolt ' + st.bolt)
      await fill('Bolt stroke', 100)
    } else if (f.id === 'deckSocket') {
      await fill('Bolt rack lift', 100)
    } else assert.fail('stand ' + f.id)
  }
  async function operate(f, fitted = false) {
    const fill = (label, n) => page.getByLabel(label, { exact: true }).fill(String(n))
    if (f.stand) return stand(f, fitted)
    if (['cradle', 'bell', 'diaphragm', 'arbor'].includes(f.id)) {
      await click(equipment[f.id].name)
      if (f.id === 'cradle') {
        await click('Lock engine beam')
        await fill('Jack position', 60)
        await fill('Jack height', 100)
        await click('Strap gearbox')
      }
      if (f.id === 'bell') {
        await ratchet(17, true)
        await fill('Transaxle travel', 100)
        await click('Park transaxle')
      }
      if (f.id === 'diaphragm') {
        await click('Capture cover')
        await shot('diaphragm')
        for (let i = 0; i < 2; i++) for (const n of [1, 4, 2, 5, 3, 6]) await click('Cover bolt ' + n)
        await fill('Spring release', 100)
        await click('Lift cover')
      }
      if (f.id === 'arbor') {
        await fill('Horizontal offset', 0)
        await fill('Vertical offset', 0)
        await fill('Arbor depth', 100)
        await click('Hold centered')
      }
      return
    }
    if (['support', 'strut', 'separator', 'hub', 'axle', 'geometry'].includes(f.id)) {
      await click(equipment[f.id].name)
      if (f.id === 'support') {
        await fill('Saddle position', 50)
        await fill('Saddle lift', 100)
        await shot('support')
        await click('Lock support')
      }
      if (f.id === 'strut') {
        await click('Secure cradle')
        await click('Outer mounts')
        await fill('Cradle travel', 100)
        await shot('strut')
        await click('Store assembly')
      }
      if (f.id === 'separator') {
        await click('Protect threads')
        await fill('Jaw position', 50)
        await fill('Forcing screw', 100)
        await click('Release tool')
      }
      if (f.id === 'hub') {
        await click('Bolt on bridge')
        await fill('Puller axis', 50)
        await fill('Hub travel', 100)
        await shot('hub')
        await click('Lift hub clear')
      }
      if (f.id === 'axle') {
        await click('Fit seal guard')
        await click('Release inner clip')
        await fill('Axle travel', 100)
        await shot('axle')
        await click('Place on rack')
      }
      if (f.id === 'geometry') {
        await click('Set ride height')
        await fill('Steering center', 0)
        await click('Measure play')
        await shot('geometry')
        await click('Within limit')
      }
      return
    }
    if (f.lugs || f.id === 'lug') {
      await click(equipment[f.id].name)
      if (f.install) await fill('Wheel torque', 110)
      else await click('19 mm')
      if (!journey) await shot('lugs')
      for (const n of [1, 3, 5, 2, 4]) {
        await click('Wheel bolt ' + n)
        await fill('Socket travel', f.install ? 110 : 100)
      }
      return
    }
    if (f.rim) {
      await click('Flashlight')
      await fill('Rim sweep', 360)
      await click('No visible damage')
      return
    }
    if (f.id === 'tread') {
      await click('Tread gauge')
      await click('Seat gauge')
      await fill('Tread probe', 10)
      await click('Record depth')
      return
    }
    if (f.id === 'dolly') {
      await click('Tire dolly')
      await click(f.part === 'wheel1' ? 'Rear left' : 'Rear right')
      await fill('Dolly travel', 100)
      return
    }
    if (['hook', 'carrier', 'padGauge', 'spreader', 'dial'].includes(f.id)) {
      await click(equipment[f.id].name)
      if (f.id === 'hook') {
        await click('Attach hook')
        await ratchet(14, true)
        await click('Hang caliper')
      }
      if (f.id === 'carrier') {
        await click('Support disc')
        await ratchet(17, true)
      }
      if (f.id === 'padGauge') {
        await fill('Gauge position', 75)
        await click('Lower probe')
        await shot('pads')
        await click((await saved()).padMm < 5 ? 'Below 5 mm' : 'At least 5 mm')
      }
      if (f.id === 'spreader') {
        await click('Check reservoir')
        await fill('Spreader travel', 100)
        await click('Seat pads')
      }
      if (f.id === 'dial') {
        await click('Zero dial')
        await fill('Disc rotation', 360)
        await shot('dial')
        await click(
          f.part === 'rotor1' && (await saved()).runoutMm > 0.08 ? 'Above 0.08 mm' : 'Within 0.08 mm',
        )
      }
      return
    }
    if (f.id === 'socket') return ratchet(f.size)
    if (f.id === 'torque') return torque(f.target)
    if (['coolant', 'vacuumFill', 'pressure'].includes(f.id)) {
      await click(equipment[f.id].name)
      await click('Couple station')
      const slider = page.getByLabel('Coolant control')
      if (f.id === 'pressure') {
        await slider.fill('105')
        assert(await button('Test for decay').isDisabled())
        await slider.fill('90')
        await click('Test for decay')
        await shot('pressure')
        await click('Vent fixture')
      } else {
        if (f.id === 'vacuumFill') {
          await slider.fill('65')
          await click('Isolate vacuum')
        }
        await slider.fill('50')
        const end = f.id === 'coolant' ? 'Seal waste tank' : 'Check level'
        assert(await button(end).isDisabled())
        await shot(f.id)
        await slider.fill('100')
        await click(end)
      }
      return
    }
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
          speed1: 'Compare wheel signals',
          bearing1: 'Dial indicator',
          strut1: 'Damper oil',
          strut2: 'The loaded spring',
          arm1: 'Rear bushing',
          axle1: 'Grease out, grit in',
          clutch: 'Lining near the rivets',
          hose: 'Loses coolant and pressure',
          thermostat: 'Radiator path opens',
          radiator: 'Increase heat transfer area',
          fan: 'Power isolated',
          waterPump: 'Circulates coolant',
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
    // One guided step per part on the stand. Counts come from autolab-toolkit.test.mjs.
    const limit = { timing: 75, headService: 120, headSeal: 120, rebuild: 290 }[id] || 50
    const standJob = standOrders.includes(id)
    const stepKey = (n) =>
      n?.action + '-' + n?.id + (n?.action === 'bolt' ? '-' + n.operation + n.pass : '')
    let lastKey = ''
    for (let i = 0; i < limit; i++) {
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
      } else if (step.action === 'seat') {
        const pedal = page.getByLabel('Pedal stroke')
        for (let j = 0; j < 3; j++) {
          await pedal.fill('100')
          await pedal.fill('0')
        }
      } else if (step.action === 'pressureHold') {
        await page.getByLabel('Brake pressure hold').fill('30')
      } else if (step.action === 'verify') {
        if (!stationaryOrders.includes(id) && lab.s.status !== 'running') await click('Start')
        if (id === 'clutch') {
          await click('Secure rollers')
          await click('Run drive cycle')
          await shot('rollers')
        }
        await click('Verify repair')
        await click('View career')
        assert((await saved()).service.done)
        assert.equal((await saved()).fault, '')
        return
      } else if (step.id) {
        // Coach.jsx keeps a repeated stand operation prepared and its tool fitted.
        const again = standJob && stepKey(step) === lastKey
        if (!again) await click('Inspect part')
        lastKey = stepKey(step)
        const f = fixture(step)
        const w = lab.s.service
        const fitted =
          again &&
          (step.action === 'bolt'
            ? w.deck[step.operation].length % 10 > 0
            : step.action === 'quarter' && w.sweep > 0)
        if (f) {
          await click(f.id === 'connector' ? 'Handle plug' : 'Choose tool')
          await operate(f, fitted)
        } else
          await click(
            { remove: 'Remove', replace: 'Fit new part', install: 'Refit original' }[step.action],
          )
      } else {
        lastKey = ''
        await click(step.action === 'lock' ? 'Secure vehicle' : 'Release lockout')
      }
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
      lab.s.learning.credits = []
      lab.s.learning.studied = chapters[0].topics.filter((t) => typeof t === 'string')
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
        const index = chapters.findIndex((c) => c.jobs.includes(first))
        assert(index >= 2)
        const jobs = chapters.slice(2, index + 1).flatMap((ch) => ch.jobs)
        lab.s.service.history.push(
          ...jobs
            .slice(0, jobs.indexOf(first))
            .map((job) => ({ job, score: 100, safety: 0, unnecessary: 0 })),
        )
        for (const [id, t] of Object.entries(equipment))
          if (t.chapter <= index) lab.s.toolSkills[id] = true
        lab.s.learning.credits.push(
          ...chapters.slice(3, index + 1).flatMap((c) => c.topics.map((i) => lessons[i].title)),
        )
        if (index === 2) Object.assign(lab.s.toolSkills, { pan: true, filter: true, funnel: true })
        if (first === 'gasket') lab.s.toolSkills.primer = true
        if (first === 'compressionTest') lab.s.toolSkills.plug = true
        if (first === 'vacuum') lab.s.toolSkills.torx = true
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
    if (process.env.GROUP) {
      const index = Number(process.env.GROUP) - 1
      assert.equal(process.env.ENGINE, chapters[index].jobs[0])
      for (const id of chapters[index].jobs) await job(id)
      await page.getByRole('heading', { name: chapters[index + 1].name }).waitFor()
      await page.reload()
      const s = await saved()
      for (const [id, t] of Object.entries(equipment))
        if (t.chapter === index + 1) assert(s.toolSkills[id], id)
      assert(s.service.done && s.removed.length === 0)
      console.log('Passed chapter', index + 1)
    } else if (process.env.ENGINE === 'maf' && process.env.INTAKE) {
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
