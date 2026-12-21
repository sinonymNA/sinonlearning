import { test } from 'node:test'
import assert from 'node:assert/strict'
import { capture, respond, reference } from '../app/autolab/electrical.mjs'
import { project, serialize } from '../app/autolab/project.mjs'
import { begin } from '../app/autolab/service.mjs'
import { requiredPractice, earn, fixture } from '../app/autolab/toolkit.mjs'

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
