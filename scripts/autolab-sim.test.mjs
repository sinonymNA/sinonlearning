import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  cycle,
  firingOrder,
  start,
  fresh,
  stop,
  advance,
  injectFault,
  clearCodes,
  shift,
  gearRatios,
} from '../app/autolab/sim.mjs'

function engine(id = '', seconds = 3) {
  const s = fresh()
  injectFault(s, id)
  assert.equal(start(s), '')
  advance(s, seconds)
  return s
}

test('720° crank cycle, 143 mm rods, 86 mm stroke and one cam turn', () => {
  for (const n of firingOrder) {
    const tdc = firingOrder.indexOf(n) * 180
    for (let a = 0; a < 720; a++) {
      const c = cycle(a + tdc, n)
      assert.equal(c.phase, a)
      assert.equal(c.camAngle, ((a + tdc) % 720) / 2)
      assert.equal(c.stroke, ['power', 'exhaust', 'intake', 'compression'][Math.floor(a / 180)])
      assert.ok(Math.abs(Math.hypot(c.pinY - c.crankY, c.pinZ) - 143) < 1e-9)
      assert.ok(Math.abs(Math.hypot(c.crankY, c.pinZ) - 43) < 1e-9)
      assert.ok(c.pinY >= 100 && c.pinY <= 186)
      assert.equal(c.spark, a >= 710 || a < 2)
      assert.equal(c.injection, a >= 350 && a < 435)
      assert.equal(c.intake > 0, a > 350 && a < 580)
      assert.equal(c.exhaust > 0, a > 140 && a < 370)
    }
    assert.equal(cycle(tdc, n).pinY - cycle(tdc + 180, n).pinY, 86)
  }
  assert.equal(cycle(465, 1).intake, 9)
  assert.equal(cycle(255, 1).exhaust, 9)
  assert.throws(() => cycle(0, 0), RangeError)
})

test('cranking, speed control, load and stop', () => {
  const s = engine('', 0.25)
  assert.equal(s.status, 'cranking')
  assert.equal(s.rpm, 220)
  advance(s, 4)
  assert.equal(s.status, 'running')
  const idle = s.rpm
  s.throttle = 1
  advance(s, 5)
  assert.ok(s.rpm > 6100)
  s.load = 1
  advance(s, 3)
  assert.ok(s.rpm > idle && s.rpm < 3000)
  stop(s)
  assert.equal(s.status, 'off')
  assert.equal(s.rpm, 0)
  assert.equal(s.oilPressure, 0)
})

test('JSON resume, fixed step at 24 and 144 FPS, deterministic firing counts', () => {
  const a = engine('coil3'),
    b = JSON.parse(JSON.stringify(a))
  a.throttle = b.throttle = 1
  for (let i = 0; i < 240; i++) advance(a, 1 / 24)
  for (let i = 0; i < 1440; i++) advance(b, 1 / 144)
  assert.equal(a.angle, b.angle)
  assert.deepEqual(a.misses, b.misses)
  assert.ok(a.misfires > 300)
  assert.equal(a.misses[2], a.misfires)
  assert.equal(a.ticks, b.ticks)
  assert.equal(a.charge, b.charge)
})

test('lockout, missing parts, dry sump, hot coolant and starter failures', () => {
  const s = fresh()
  for (const id of [
    'wheel1',
    'belt',
    'plug1',
    'terminalNeg',
    'drain',
    'oilFilter',
    'airFilter',
    'airBox',
    'oilCap',
  ]) {
    s.removed = [id]
    assert.ok(start(s))
    assert.equal(s.status, 'off')
  }
  for (const state of [{ oil: 0 }, { temp: 119 }, { service: { locked: true } }, { coolant: 0 }])
    assert.ok(start({ ...fresh(), ...state }))
  for (const id of ['starter', 'terminal', 'battery', 'fuse']) assert.equal(engine(id).status, 'stalled')
  assert.ok(engine('fuse').codes.includes('P0087'))
})

test('misfire from coil circuit, plug, compression or fuel, code clearing does not repair it', () => {
  for (const id of ['coil3', 'plug3', 'compression', 'injector3']) {
    const s = engine(id)
    assert.ok(s.codes.includes('P0303'))
    clearCodes(s)
    assert.equal(s.freeze, null)
    advance(s, 1)
    assert.equal(s.freeze.code, 'P0303')
    injectFault(s, '')
    clearCodes(s)
    advance(s, 1)
    assert.deepEqual(s.codes, [])
  }
  const s = engine()
  s.removed = ['connector2']
  advance(s, 1)
  assert.ok(s.codes.includes('P0302'))
})

test('cooling, leakage, accessory drive and charging consequences', () => {
  const baseline = engine('', 180)
  assert.ok(engine('thermostatOpen', 180).temp < baseline.temp - 4)
  for (const id of ['thermostat', 'fan']) assert.ok(engine(id, 600).codes.includes('P0217'))
  assert.ok(engine('coolantLeak', 180).coolant < baseline.coolant)
  assert.ok(engine('oilLeak', 180).oil < baseline.oil)
  assert.ok(engine('oilPump').oilPressure < 65)
  assert.equal(engine('oilPump', 12).status, 'stalled')
  assert.ok(engine('alternator', 180).charge < baseline.charge)
  baseline.removed.push('belt')
  advance(baseline, 1)
  assert.equal(baseline.chargingVoltage, 0)
  assert.equal(baseline.circulation, 0)
})

test('air and fuel restrictions under load', () => {
  const normal = engine(),
    blocked = engine('airFilter'),
    weak = engine('fuelPump')
  for (const s of [normal, blocked, weak]) {
    assert.equal(s.status, 'running')
    s.throttle = 0.9
    advance(s, 2)
  }
  assert.ok(blocked.airflow < normal.airflow && blocked.rpm < normal.rpm)
  assert.equal(weak.status, 'stalled')
})

test('manual training rollers require clutch control and respond to brake pressure', () => {
  const s = engine()
  assert.ok(shift(s, 1))
  s.clutch = 0
  assert.equal(shift(s, 1), '')
  s.throttle = 0.3
  advance(s, 1)
  for (let i = 1; i <= 10; i++) {
    s.clutch = i / 10
    advance(s, 0.1)
  }
  advance(s, 4)
  assert.ok(s.speed > 17)
  assert.ok(Math.abs(((s.speed / 3.6 / 0.305) * gearRatios[1] * 4.08 * 30) / Math.PI - s.rpm) < 3)
  s.brake = 1
  s.clutch = 0
  advance(s, 1)
  assert.equal(s.speed, 0)
  assert.equal(s.status, 'running')
  s.throttle = 0
  advance(s, 2)
  s.clutch = 1
  advance(s, 1)
  assert.equal(s.status, 'stalled')
})
