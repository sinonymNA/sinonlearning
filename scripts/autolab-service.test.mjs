import assert from 'node:assert/strict'
import it from 'node:test'
import { advance, fresh, start, stop, clearCodes } from '../app/autolab/sim.mjs'
import {
  begin,
  cases,
  diagnose,
  guide,
  liftError,
  orders,
  parts,
  test,
  work,
} from '../app/autolab/service.mjs'

function complete(s) {
  const access = { hood: true, lift: false }
  for (let i = 0; i < 360 && !s.service.done; i++) {
    const step = guide(s, access)
    if (!step.action) {
      const nextLift = step.label.startsWith('Raise')
      if (nextLift !== access.lift)
        assert.equal(liftError(s, access.lift), '', s.service.job + ' ' + step.label + ' ' + s.removed)
      access.lift = nextLift
      continue
    }
    if (step.action === 'pressureHold') {
      s.brake = 0.5
      advance(s, 0.2)
      continue
    }
    if (
      ['verify', 'warm'].includes(step.action) &&
      !['wheel', 'rotation', 'pads', 'rotor', 'abs'].includes(s.service.job)
    ) {
      assert.equal(start(s), '')
      advance(s, 2)
    }
    const r = work(s, { ...step, ...access })
    assert.ok(r.ok, JSON.stringify([s.service.job, step, r.message]))
    s = JSON.parse(JSON.stringify(s))
  }
  assert.equal(s.service.done, true)
  assert.equal(s.service.history.at(-1).score, 100)
  assert.deepEqual(s.removed, [])
  assert.equal(s.fault, '')
  assert.equal(s.oil, 4)
}
for (const id of Object.keys(orders)) {
  it('Repair, reassembly and verification · ' + id, () => {
    const s = fresh()
    begin(s, id)
    assert.equal(work(s, { action: 'verify' }).ok, false)
    begin(s, id)
    complete(s)
  })
}
for (const [id, c] of Object.entries(cases)) {
  it('Customer, equipment and finding · ' + id, () => {
    const s = fresh()
    begin(s, '', id)
    clearCodes(s)
    assert.equal(s.fault, id)
    if (['alternator', 'fuelPump', 'oilPump', 'maf'].includes(id)) {
      start(s)
      advance(s, 1)
    }
    const r = test(s, id, c[3], c[4])
    assert.ok(r.ok, r.message)
    assert.ok(r.message.includes(c[5]))
    assert.equal(diagnose(s, id).ok, true)
    stop(s)
    if (c[6]) complete(s)
    else assert.equal(s.service.done, true)
  })
}
it('Invalid sequence, engine lockout, torque, unrelated part and hot oil', () => {
  const s = fresh()
  begin(s, 'coil')
  const apply = (action, id, tool) =>
    work(s, { action, id, tool: tool || parts[id]?.remove, hood: true })
  assert.ok(!apply('remove', 'connector3').ok)
  assert.ok(apply('lock').ok)
  assert.ok(start(s))
  assert.ok(!apply('remove', 'coil3').ok)
  assert.ok(apply('remove', 'connector1').ok)
  assert.ok(!apply('remove', 'coilBolt1', 'By hand').ok)
  assert.ok(apply('remove', 'coilBolt1').ok)
  assert.ok(!apply('install', 'connector1').ok)
  assert.ok(!apply('install', 'coilBolt1').ok)
  assert.ok(apply('install', 'coilBolt1', 'Torque wrench').ok)
  assert.ok(apply('replace', 'connector1').ok)
  assert.equal(s.service.unnecessary, 1)
  assert.equal(s.fault, 'coil3')
  s.oilTemp = 90
  assert.ok(!apply('remove', 'oilCap').ok)
  assert.ok(s.service.safety >= 2)
})
it('Evidence required and wrong conclusions tracked', () => {
  const s = fresh()
  begin(s, '', 'plug3')
  assert.ok(!diagnose(s, 'plug3').ok)
  assert.ok(test(s, 'coil3', 'Flashlight', 'coil3').ok)
  assert.ok(!diagnose(s, 'coil3').ok)
  assert.equal(s.service.incorrect, 1)
})

it('All service and diagnostic targets resolve to actual mesh groups, with no dependency cycles', async () => {
  const { Group } = await import('three')
  const { buildVehicle } = await import('../app/autolab/vehicle.js')
  const { buildEngine } = await import('../app/autolab/engine.js')
  const ids = new Set()
  for (const build of [buildEngine, buildVehicle])
    build((id) => {
      assert.ok(!ids.has(id), 'Duplicate ' + id)
      ids.add(id)
      return new Group()
    })
  for (const id of [...Object.keys(parts), ...Object.values(cases).map((c) => c[4])])
    assert.ok(ids.has(id), id)
  function check(id, path = []) {
    assert.ok(!path.includes(id), id)
    parts[id].requires.forEach((child) => check(child, [...path, id]))
  }
  for (const id of Object.keys(parts)) check(id)
})

it('Cold coolant isolation and pump drive lockout', () => {
  const s = fresh()
  begin(s, 'thermostat')
  const act = (action, id, tool) => work(s, { action, id, tool, hood: true })
  act('lock')
  s.temp = 88
  assert.equal(act('recover', 'reservoir', 'Coolant recovery unit').ok, false)
  assert.equal(s.coolant, 6)
  s.temp = 20
  assert.equal(act('remove', 'hose', 'Clamp pliers').ok, false)
  assert.ok(act('recover', 'reservoir', 'Coolant recovery unit').ok)
  assert.ok(act('remove', 'hose', 'Clamp pliers').ok)
  assert.equal(act('refill', 'reservoir', 'Vacuum filler').ok, false)
  assert.equal(act('unlock').ok, false)
  assert.equal(act('remove', 'belt', 'Tensioner bar').ok, false)
  assert.equal(s.coolant, 0)
})

it('A single corner cannot resolve an axle complaint or pass a pressure test', () => {
  const s = fresh()
  begin(s, 'pads')
  const lift = { hood: false, lift: true }
  for (let i = 0; i < 12 && !s.service.replaced.includes('pad1'); i++) {
    const step = guide(s, lift)
    assert(work(s, { ...step, ...lift }).ok, step.label)
  }
  assert.deepEqual(s.service.replaced, ['pad1'])
  assert.equal(s.fault, 'pads')
  assert.equal(work(s, { action: 'seat' }).ok, false)
  assert.equal(work(s, { action: 'verify' }).ok, false)
})

it('Residual pressure and disconnected feed prevent fuel service and restart', () => {
  const s = fresh()
  begin(s, 'injector')
  const go = (action, id, tool) => work(s, { action, id, tool, hood: true })
  go('lock')
  assert(!go('depressurize', 'fuelLine', 'Fuel recovery station').ok)
  assert(go('remove', 'terminalNeg', '10 mm ratchet').ok)
  assert(!go('remove', 'fuelLine', 'Line release tool').ok)
  assert(go('depressurize', 'fuelLine', 'Fuel recovery station').ok)
  assert.equal(s.fuelPressure, 0)
  assert(go('remove', 'fuelLine', 'Line release tool').ok)
  assert(!go('leakTest', 'fuelLine', 'Seal tester').ok)
  assert(!go('unlock').ok)
  assert(start(s))
})
it('Rotation keeps the left and right sets on their original sides', () => {
  const s = fresh()
  begin(s, 'rotation')
  const access = { hood: true, lift: false }
  for (let i = 0; i < 40 && !s.service.done; i++) {
    const step = guide(s, access)
    if (!step.action) {
      const nextLift = step.label.startsWith('Raise')
      if (nextLift !== access.lift)
        assert.equal(liftError(s, access.lift), '', s.service.job + ' ' + step.label + ' ' + s.removed)
      access.lift = nextLift
      continue
    }
    assert(work(s, { ...access, ...step }).ok)
  }
  assert(s.service.done)
  assert.deepEqual(
    s.tires.map((t) => t.source),
    [3, 4, 1, 2],
  )
})

it('Recovers an oil pump project saved under the previous bottom-first guide', () => {
  const s = fresh()
  begin(s, 'oilPump')
  s.service.locked = true
  s.service.pan = true
  s.service.waste = s.oil
  s.oil = 0
  s.removed = ['drain', 'sump', 'pickup']
  assert.match(liftError(s, true), /drain/)
  assert.equal(guide(s, { hood: true, lift: true }).id, 'pickup')
  complete(s)
})
