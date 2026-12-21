import { test } from 'node:test'
import assert from 'node:assert/strict'
import { capture, respond, reference } from '../app/autolab/electrical.mjs'
import { project, serialize } from '../app/autolab/project.mjs'
import { begin, guide, work } from '../app/autolab/service.mjs'
import { requiredPractice, earn, fixture, equipment, benchOrders } from '../app/autolab/toolkit.mjs'

test('A high resistance ground drops voltage between battery and starter, not inside the battery', () => {
  const loose = capture('terminal'),
    weak = capture('battery')
  assert.equal(loose.rest, reference.rest)
  assert(loose.crank > reference.crank && loose.starter < 8 && loose.running === null)
  assert(weak.crank < 8 && weak.crank === weak.starter)
  assert(capture('alternator').running < 13 && reference.running > 13.5)
})
test('An incorrect electrical conclusion costs a retry and survives resume', () => {
  const lab = project()
  lab.s.circuits = respond(null, 'Replace the battery')
  const after = project(serialize(lab))
  assert.deepEqual(after.s.circuits, { stage: 0, misses: 1, retry: true })
  assert.equal(respond(after.s.circuits, 'Inspect the cable connections').stage, 1)
})
test('Training records persist across new orders, duplicate practice and reload', () => {
  const lab = project(),
    s = lab.s
  assert.equal(requiredPractice(s, 'Learn'), 'light')
  assert(!earn(s, 'unrecognized'))
  earn(s, 'light')
  assert(!earn(s, 'light'))
  begin(s, 'terminal')
  for (const id of ['meter', 'socket', 'torque']) {
    assert.equal(requiredPractice(s, 'Repair'), id)
    earn(s, id)
  }
  assert.equal(requiredPractice(project(serialize(lab)).s, 'Repair'), undefined)
  assert.equal(fixture({ id: 'batteryClamp', tool: '13 mm ratchet' }).size, 13)
  assert.equal(fixture({ id: 'terminalNeg', tool: 'Torque wrench' }).target, 6)
})

test('Tool practice advances by job and survives changing systems', () => {
  const { s } = project()
  for (const [job, skills] of [
    ['air', ['light']],
    ['terminal', ['meter', 'socket', 'torque']],
    ['battery', []],
    ['fuse', ['puller']],
    ['belt', ['bar']],
    ['alternator', []],
    ['oil', ['pan', 'filter', 'funnel']],
  ]) {
    s.service = { job }
    for (const id of skills) {
      assert.equal(requiredPractice(s, 'Repair'), id)
      assert(earn(s, id))
    }
    assert.equal(requiredPractice(s, 'Repair'), undefined)
  }
  assert.equal(fixture({ id: 'drain', tool: 'Torque wrench' }).target, 25)
  assert.equal(fixture({ id: 'belt', tool: 'Tensioner bar', action: 'remove' }).install, false)
  assert.equal(fixture({ id: 'fuse', tool: 'Fuse puller', action: 'replace' }).install, true)
})

test('Every guided job can be reassembled using only earned fixtures or hand operations', () => {
  const lab = project(),
    s = lab.s
  const seen = new Set()
  for (const job of benchOrders) {
    const vehicle = project().s
    vehicle.toolSkills = s.toolSkills
    assert(begin(vehicle, job).ok)
    let next
    while ((next = requiredPractice(vehicle, 'Repair'))) {
      assert(earn(vehicle, next))
      seen.add(next)
    }
    s.toolSkills = vehicle.toolSkills
    let hood = false,
      lift = false
    for (let i = 0; i <= 55; i++) {
      assert(i < 55, job + ' stalled')
      const step = guide(vehicle, { hood, lift })
      if (!step.action) {
        lift = step.label === 'Raise the lift'
        if (!lift) hood = true
        continue
      }
      if (['verify', 'warm'].includes(step.action)) break
      if (step.action === 'pressureHold') {
        vehicle.brakePressure = 1500
        continue
      }
      const f = fixture(step)
      if (step.id && step.tool !== 'By hand') {
        assert(f && (vehicle.toolSkills[f.id] || equipment[f.id].onJob), job + ' missing ' + step.tool)
      }
      const result = work(vehicle, { hood, lift, ...step })
      assert(result.ok, job + ' ' + result.message)
      if (f && equipment[f.id]?.onJob) {
        earn(vehicle, f.id)
        seen.add(f.id)
      }
    }
    assert.deepEqual(vehicle.removed, [])
    assert.equal(vehicle.service.locked, false)
  }
  assert.deepEqual([...seen].sort(), Object.keys(equipment).sort())
})

test('Normalized meter output and positive trim separate biased metering from unmetered air', async () => {
  const { inletTrace } = await import('../app/autolab/intake.mjs')
  const normal = inletTrace(),
    maf = inletTrace('maf'),
    leak = inletTrace('vacuum')
  assert(maf.every((sample, i) => sample.mgPerRev < normal[i].mgPerRev * 0.5))
  assert(leak.every((sample, i) => sample.mgPerRev === normal[i].mgPerRev))
  assert(leak[0].trim > leak[1].trim && leak[1].trim > normal[1].trim)
})

test('Compare inlet evidence, record a misdiagnosis and retain the corrected result', async () => {
  const { assessInlet, inletCases } = await import('../app/autolab/intake.mjs')
  const p = project()
  begin(p.s, 'vacuum')
  const w = p.s.service
  assert(!assessInlet(w, inletCases.vacuum.wrong))
  assert.equal(w.mistakes, 1)
  assert(assessInlet(w, inletCases.vacuum.answer))
  assert(project(serialize(p)).s.service.inletCheck)
})
