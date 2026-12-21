import assert from 'node:assert/strict'
import test from 'node:test'
import { career, launch, chapters } from '../app/autolab/career.mjs'
import { orders, cases, begin, work, guide } from '../app/autolab/service.mjs'
import { lessons } from '../app/autolab/curriculum.mjs'
import { fresh } from '../app/autolab/sim.mjs'
test('Each lesson and repair appears once. Only safe, verified work earns XP', () => {
  const s = fresh()
  assert.deepEqual(
    chapters.flatMap((c) => c.topics).sort((a, b) => a - b),
    lessons.map((_, i) => i),
  )
  assert.deepEqual(chapters.flatMap((c) => c.jobs).sort(), Object.keys(orders).sort())
  assert.equal(launch(s).mode, 'Learn')
  s.learning.credits = lessons.map((l) => l.title)
  assert.equal(launch(s).mode, 'Repair')
  assert.equal(s.service.job, 'air')
  const r = { job: 'air', safety: 0, unnecessary: 0, score: 100 }
  s.service.history.push(
    { ...r, safety: 1 },
    { ...r, abandoned: true },
    { ...r, score: 84 },
    { ...r, unnecessary: 1 },
  )
  assert.equal(career(s).level, 0)
  s.service.history.push(r, r)
  assert.equal(career(s).earned, 2600)
  s.service.history = Object.keys(orders).map((job) => ({ ...r, job }))
  s.service.done = true
  assert.equal(career(s).level, 10)
  assert.equal(launch(s, () => 0).mode, 'Diagnose')
  assert(s.service.exam)
  const exam = { ...r, diagnosis: true, incorrect: 0, exam: true }
  s.service.history.push({ ...exam, caseId: s.service.caseId, incorrect: 1 })
  assert.equal(career(s).remaining.length, 25)
  for (const caseId of Object.keys(cases)) s.service.history.push({ ...exam, caseId })
  assert(career(s).graduated)
  assert.equal(career(s).earned, 10050)
})
test('Misaligned trial blocks installation. Eight quarter turns are mandatory', () => {
  const s = fresh(),
    access = { hood: true, lift: false }
  begin(s, 'timing')
  let turns = 0,
    adjustments = 0
  for (let i = 0; i < 120 && !s.service.timingPass; i++) {
    const step = guide(s, access)
    if (step.action.endsWith('Mark')) {
      adjustments++
      assert(!work(s, { ...access, id: 'chain', action: 'replace', tool: 'Timing gauge' }).ok)
    }
    assert(work(s, { ...access, ...step }).ok, step.label)
    if (step.action === 'quarter') {
      turns++
      assert.equal(s.angle, (turns * 90) % 720)
      assert.equal(!!s.service.timingPass, turns === 8)
    }
  }
  assert.equal(adjustments, 3)
  assert.equal(turns, 8)
})

test('Exam evidence survives saving and a wrong conclusion costs credit', async () => {
  const { project, serialize } = await import('../app/autolab/project.mjs')
  const { test: measure, diagnose } = await import('../app/autolab/service.mjs')
  const lab = project()
  const s = lab.s
  begin(s, '', 'airFilter')
  s.service.exam = true
  assert(!diagnose(s, 'airFilter').ok)
  for (const id of ['battery', 'airFilter']) {
    const [, , , tool, point] = cases[id]
    assert(measure(s, id, tool, point).ok)
    assert.equal(diagnose(s, id).ok, id === 'airFilter')
  }
  const restored = project(serialize(lab)).s.service
  assert.equal(restored.incorrect, 1)
  assert.equal(restored.evidence.length, 2)
  assert.equal(restored.evidence[0].message, cases.airFilter[5])
  assert(restored.exam)
  for (let i = 0; i < 35; i++) measure(s, 'airFilter', 'OBD-II scanner', '')
  assert.equal(s.service.evidence.length, 30)
  assert.equal(s.service.tests, 37)
  s.service.evidence[0].message = {}
  assert.equal(project(serialize(lab)).s.service, undefined)
})
