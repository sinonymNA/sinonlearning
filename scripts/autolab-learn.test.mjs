import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { buildVehicle } from '../app/autolab/vehicle.js'
import { buildEngine } from '../app/autolab/engine.js'
import { lessons, enroll, startPractice, assess, observed } from '../app/autolab/curriculum.mjs'
import { fresh, start, advance } from '../app/autolab/sim.mjs'
import { project, serialize } from '../app/autolab/project.mjs'
import {
  recommendations,
  startRound,
  playRound,
  score,
  reviewTargets,
  currentRound,
  reviews,
} from '../app/autolab/review.mjs'
import catalog from '../app/autolab/diagramParts.json' with { type: 'json' }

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

test('Post-mastery recommendations revisit the least recent lessons and prioritize misses', () => {
  const p = enroll()
  assert.deepEqual(recommendations(p), lessons.slice(0, 2))
  assert.equal(startRound(p, catalog, false, 0), false)
  for (const { title } of lessons) {
    const result = { title, pass: true, hints: 0, misses: 0 }
    p.results[title] = result
    p.history.unshift(result)
  }
  p.history.unshift(p.results[lessons[0].title])
  assert.deepEqual(recommendations(p), lessons.slice(1, 3))
  const weak = lessons.find((l) => l.ids.includes('oilFilter'))
  p.results[weak.title].misses = 1
  assert.deepEqual(recommendations(p), [weak])
  assert.equal(reviewTargets(p)[0], 'oilFilter')
})

test('A timed review restores intact, never grants late credit and cannot replace lesson progress', () => {
  const lab = project(),
    p = (lab.s.learning = enroll())
  p.results[lessons[0].title] = { pass: true }
  startPractice(p, 100)
  assert(startRound(p, catalog, true, 1000))
  const { items, until } = p.round
  assert.equal(items.length, 2)
  assert.equal(until, 61000)
  assert.equal(startRound(p, catalog, false, 2000), false)
  assert.equal(playRound(p, catalog, 'function', items[0].id, 3000), false)
  assert(playRound(p, catalog, 'locate', items[0].id, 5100))
  assert.equal(playRound(p, catalog, 'locate', items[0].id, 5200), false)
  const after = project(serialize(lab)).s.learning
  assert.deepEqual(currentRound(after, catalog), p.round)
  assert(playRound(after, catalog, 'function', items[0].id, until))
  assert(!currentRound(after, catalog))
  assert.equal(score(after.reviews[0].items), 1)
  assert.equal(after.reviews[0].elapsed, 60000)
  assert(after.reviews[0].expired)
  assert.deepEqual(after.results, p.results)
  assert.deepEqual(after.active, p.active)
  assert.deepEqual(after.history, [])
  assert.equal(playRound(after, catalog, 'finish', null, until + 1), false)
})

test('Untimed component review rotates successful targets and retains missed functions for practice', () => {
  const lab = project(),
    p = (lab.s.learning = enroll())
  for (const { title } of lessons) p.results[title] = { pass: true }
  assert(startRound(p, catalog, false, 1))
  const ids = reviewTargets(p)
  assert.equal(ids.length, 3)
  assert.equal(p.round.until, null)
  for (const [i, item] of p.round.items.entries()) {
    const options = item.choices.map((id) => catalog.find((x) => x.id === id).description)
    assert.equal(new Set(options).size, 3)
    assert(playRound(p, catalog, 'locate', item.id, 1e7))
    const value = i === 2 ? item.choices.find((id) => id !== item.id) : item.id
    assert(playRound(p, catalog, 'function', value, 1e7))
  }
  assert.equal(score(p.reviews[0].items), 5)
  assert(!p.reviews[0].expired)
  assert.equal(reviewTargets(p)[0], ids[2])
  assert(
    reviewTargets(p)
      .slice(1)
      .every((id) => !ids.includes(id)),
  )
  assert.deepEqual(reviews(project(serialize(lab)).s.learning, catalog), p.reviews)
  p.round = { items: [null], start: 0, until: null }
  assert.equal(currentRound(p, catalog), null)
  for (let i = 0; i < 24; i++) {
    assert(startRound(p, catalog, false, 1))
    assert(playRound(p, catalog, 'finish', null, 2))
  }
  assert.equal(p.reviews.length, 20)
})
