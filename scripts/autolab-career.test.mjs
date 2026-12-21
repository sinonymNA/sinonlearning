import assert from 'node:assert/strict'
import test from 'node:test'
import { career, launch, chapters } from '../app/autolab/career.mjs'
import { orders, cases, begin, work, guide } from '../app/autolab/service.mjs'
import { lessons } from '../app/autolab/curriculum.mjs'
import { pathLessons } from '../app/autolab/path.mjs'
import { fresh } from '../app/autolab/sim.mjs'
test('Each lesson and repair appears once. Only safe, verified work earns XP', () => {
  const s = fresh()
  // Old lessons appear once unless a learning-path lesson replaces them.
  const topics = chapters.flatMap((c) => c.topics)
  const replaced = pathLessons.flatMap((l) => l.replaces || [])
  assert.deepEqual(
    [...topics.filter(Number.isInteger), ...replaced].sort((a, b) => a - b),
    lessons.map((_, i) => i),
  )
  assert.deepEqual(topics.filter((t) => typeof t === 'string'), pathLessons.map((l) => l.id))
  assert.deepEqual(chapters.flatMap((c) => c.jobs).sort(), Object.keys(orders).sort())
  assert.equal(launch(s).mode, 'Learn')
  s.learning.credits = lessons.map((l) => l.title)
  s.learning.studied = pathLessons.map((l) => l.id)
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
  assert.equal(career(s).earned, 2850)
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
  assert.equal(career(s).earned, 10300)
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

test('Old saves keep their progress when Chapter 1 becomes the learning path', () => {
  const s = fresh()
  assert.equal(launch(s).mode, 'Learn')
  assert.equal(s.learning.study.id, 'car-jobs')
  s.learning.credits = [0, 1].map((i) => lessons[i].title)
  const bay = career(s).stages[0].tasks.find((t) => t.id === 'bay-rules')
  assert(bay.done, 'passing the old safety lessons credits Rules of the bay')
  const r = { safety: 0, unnecessary: 0, score: 100 }
  s.service = { history: [{ ...r, job: 'air' }, { ...r, job: 'cabin' }] }
  assert.equal(career(s).level, 1, 'finished Chapter 1 repairs keep the learner in Chapter 2')
})
