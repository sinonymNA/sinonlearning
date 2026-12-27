import test from 'node:test'
import assert from 'node:assert/strict'
import { enroll } from '../app/autolab/curriculum.mjs'
import { begin } from '../app/autolab/service.mjs'
import { createLab, cutaway, project, serialize } from '../app/autolab/project.mjs'
test('save restores disassembly, inspection, progress and pauses simulation', () => {
  const lab = project()
  lab.s.removed.push('plug3')
  lab.s.learning = enroll(12)
  lab.s.status = 'running'
  lab.explode = 0.4
  const loaded = project(serialize(lab))
  assert.deepEqual(loaded, { ...lab, version: 1, paused: true })
})
test('broken or unknown save falls back to safe defaults', () => {
  for (const data of ['null', '{', '{}', '{"version":4}', '{"version":1,"s":{}}'])
    assert.deepEqual(project(data), project())
})

test('Damaged nested state is preserved for recovery instead of crashing a panel', () => {
  const lab = project()
  begin(lab.s, 'headService')
  lab.s.learning = enroll(2)
  assert.equal(project(serialize(lab)).s.service.job, 'headService')
  for (const damage of [
    (p) => (p.s.learning.index = 1000),
    (p) => (p.s.service.job = 'unknown'),
    (p) => (p.s.service.history = null),
    (p) => (p.s.service.deck = { release: ['A1'], tighten: [] }),
    (p) => (p.speed = 1e8),
    (p) => (p.s.compression = [1, 2, 3, null]),
    (p) => (p.captured = { layout: {} }),
    (p) => (p.bookmark = [[1], null]),
  ]) {
    const damaged = structuredClone(lab)
    damage(damaged)
    const raw = serialize(damaged)
    let recovery
    assert.deepEqual(
      project(raw, (value) => (recovery = value)),
      project(),
    )
    assert.equal(recovery, raw)
  }
})

test('Cutaway hides unsupported hardware and pipes while retaining independent selection', () => {
  for (const id of [
    'headBolts',
    'coverBolts',
    'camSeal',
    'coilBolt3',
    'vacuumHose',
    'fuelRail',
    'injector4',
  ]) {
    const store = createLab(),
      lab = store.getModel()
    assert(lab.hidden.includes(id))
    store.choose({ id, car: false })
    assert.equal(lab.selected, id)
    assert(!lab.hidden.includes(id))
    assert(lab.hidden.includes('head'))
    if (id === 'injector4') assert(!lab.hidden.includes('fuelRail'))
    if (id === 'fuelRail') assert(!lab.hidden.includes('injector4'))
    assert.deepEqual(lab.s.removed, [])
  }
  for (const id of ['headRear', 'coverRear', 'crankcase', 'piston1', 'crank'])
    assert(!cutaway.includes(id))
})
test('Vehicle search restores the cutaway preset without overwriting manual visibility or tray contents', () => {
  const store = createLab(),
    lab = store.getModel()
  lab.s.removed = ['coverBolts']
  store.choose({ id: 'battery', car: true })
  assert(lab.car)
  assert.deepEqual(lab.hidden, [])
  assert.deepEqual(lab.s.removed, ['coverBolts'])
  lab.car = false
  lab.hidden = ['crank']
  store.choose({ id: 'wheel1', car: true })
  assert.deepEqual(lab.hidden, ['crank'])
})
