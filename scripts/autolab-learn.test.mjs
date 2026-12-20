import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { buildVehicle } from '../app/autolab/vehicle.js'
import { buildEngine } from '../app/autolab/engine.js'
import { lessons, enroll, startPractice, assess, observed } from '../app/autolab/curriculum.mjs'
import { fresh, start, advance } from '../app/autolab/sim.mjs'
import { project, serialize } from '../app/autolab/project.mjs'

test('Every practical assessment points to selectable geometry', () => {
  const ids = new Set()
  function add(id) {
    ids.add(id)
    return new Group()
  }
  buildEngine(add)
  buildVehicle(add)
  assert.equal(new Set(lessons.map((l) => l.question)).size, lessons.length)
  assert.equal(new Set(lessons.map((l) => l.title)).size, lessons.length)
  assert.equal(new Set(lessons.map((l) => l.topic)).size, 22)
  for (const l of lessons) {
    assert.notEqual(l.answer, l.wrong)
    assert.ok(l.ids.length)
    for (const id of l.ids) assert.ok(ids.has(id), id)
  }
})

test('All practice paths accept correct sequences, enforce observations and survive reload', () => {
  const workspace = project()
  const p = enroll()
  for (const [i, l] of lessons.entries()) {
    p.index = i
    const s = (workspace.s = { ...fresh(), learning: p })
    startPractice(p, 10)
    for (const id of l.ids.slice(0, -1)) assess(s, 'identify', id)
    if (l.condition) {
      if (l.condition === 'off') start(s)
      if (l.condition === 'spark') s.angle = 30
      assert.ok(!observed(l.condition, s), l.title)
      assess(s, 'identify', l.ids.at(-1))
      assert.equal(p.active.step, l.ids.length - 1)
      if (l.condition === 'off') Object.assign(s, fresh())
      else if (['charging', 'pressure'].includes(l.condition)) {
        start(s)
        advance(s, 3)
      } else for (s.angle = 0; s.angle < 720 && !observed(l.condition, s); s.angle++) {}
      assert.ok(observed(l.condition, s), l.title)
    }
    assess(s, 'identify', l.ids.at(-1))
    assess(s, 'answer', l.answer, 50)
    assert.equal(p.results[l.title].pass, true, l.title)
    assert.equal(p.results[l.title].elapsed, 40)
  }
  assert.deepEqual(project(serialize(workspace)).s.learning, p)
})
test('Knowledge checks cannot bypass practice and mistakes feed review', () => {
  const s = fresh(),
    p = (s.learning = enroll())
  const l = lessons[0]
  startPractice(p, 0)
  assess(s, 'answer', l.answer, 1)
  assert.equal(p.history.length, 0)
  assess(s, 'identify', 'starter')
  assert.equal(p.active.step, 0)
  assess(s, 'hint')
  for (const id of l.ids) assess(s, 'identify', id)
  assess(s, 'answer', l.wrong, 100)
  assert.deepEqual(p.history[0], { title: l.title, misses: 1, hints: 1, pass: false, elapsed: 100 })
})
