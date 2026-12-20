import test from 'node:test'
import assert from 'node:assert/strict'
import { enroll } from '../app/autolab/curriculum.mjs'
import { begin } from '../app/autolab/service.mjs'
import { project, serialize } from '../app/autolab/project.mjs'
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
