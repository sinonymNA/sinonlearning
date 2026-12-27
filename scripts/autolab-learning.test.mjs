import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  pathLessons,
  terms,
  taught,
  openStudy,
  advance,
  played,
  answer,
  locate,
  beats,
  validStudy,
  milestones,
} from '../app/autolab/path.mjs'
import { project, serialize } from '../app/autolab/project.mjs'
import catalog from '../app/autolab/diagramParts.json' with { type: 'json' }

const stop = new Set(
  'the a an of to and or is are in on at by for with its it this that than be as from into each one two all'.split(
    ' ',
  ),
)
// The same measure that found 38 of 50 old lessons quizzing untaught content:
// most content words of the answer must appear in the lines it cites.
function supported(answerText, lines) {
  const text = lines.join(' ').toLowerCase()
  const words = answerText
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stop.has(w))
  const hits = words.filter((w) => text.includes(w.slice(0, 5)))
  return hits.length >= Math.ceil(words.length / 2) && hits.length > 0
}

test('Every answer is taught on screen before the question, by the lines it cites', () => {
  for (const l of pathLessons) {
    const shown = taught(l)
    assert.equal(l.check.length, 3, l.id)
    for (const item of l.check) {
      assert(item.choices.length >= 3, l.id)
      assert(item.retry && item.retry !== item.prompt, l.id + ' needs a reworded retry')
      assert(item.evidence.length, l.id)
      for (const e of item.evidence) assert(shown[e], l.id + ' cites missing line ' + e)
      const correct = item.choices[item.answer].text
      assert(
        supported(
          correct,
          item.evidence.map((e) => shown[e]),
        ),
        l.id + ': "' + correct + '" is not taught by ' + item.evidence,
      )
      item.choices.forEach((c, i) => {
        if (i !== item.answer) assert(c.feedback.length > 20, l.id + ' wrong choice needs feedback')
      })
    }
    // Answers are not always the first choice.
  }
  const positions = pathLessons.flatMap((l) => l.check.map((c) => c.answer))
  assert(new Set(positions).size === 3)
})

test('No lesson uses a term before it is introduced, and each introduces at most five', () => {
  const known = new Set()
  for (const l of pathLessons) {
    assert(l.terms.length <= 5, l.id)
    for (const t of l.terms) {
      assert(terms[t], l.id + ' term without a definition: ' + t)
      assert(!known.has(t), l.id + ' re-introduces ' + t)
      known.add(t)
    }
    const text = [
      l.hook,
      ...l.see.map((x) => x[1]),
      l.play.prompt,
      ...l.play.notes.map((x) => x[1]),
      ...l.check.flatMap((c) => [c.prompt, c.retry, ...c.choices.flatMap((x) => [x.text, x.feedback])]),
      ...l.find.flatMap((f) => [f.name, f.where, ...f.others.map((o) => o[1])]),
    ].join(' ')
    for (const t of Object.keys(terms)) {
      if (new RegExp('\\b' + t + '(s|es)?\\b', 'i').test(text))
        assert(known.has(t), l.id + ' uses "' + t + '" before it is taught')
    }
  }
  assert.deepEqual([...known].sort(), Object.keys(terms).sort())
})

test('Find steps point at real model parts, and every milestone has lessons', () => {
  const ids = new Set(catalog.map((p) => p.id))
  for (const l of pathLessons) {
    assert(milestones.some((m) => m.id === l.milestone))
    for (const f of l.find) {
      assert(ids.has(f.id), l.id + ' ' + f.id)
      for (const [id] of f.others) assert(ids.has(id) && id !== f.id, l.id + ' ' + id)
    }
  }
})

test('A lesson walks hook → see → play → check → find, explains wrong answers and survives reload', () => {
  const lab = project(),
    p = lab.s.learning ?? (lab.s.learning = { index: 0, level: 'beginner', results: {}, history: [], identified: [] })
  const l = pathLessons[0]
  openStudy(p, l.id)
  advance(p)
  assert.equal(beats[p.study.beat], 'see')
  for (let i = 0; i < l.see.length; i++) advance(p)
  assert.equal(beats[p.study.beat], 'play')
  advance(p)
  assert.equal(beats[p.study.beat], 'play', 'play only ends when the scene reports its goal')
  played(p)
  const wrong = l.check[0].answer === 0 ? 1 : 0
  const r = answer(p, wrong)
  assert(!r.ok && r.feedback === l.check[0].choices[wrong].feedback)
  assert(p.study.retry && p.study.q === 0)
  const back = project(serialize(lab)).s.learning
  assert.deepEqual(back.study, p.study)
  for (const item of l.check) assert(answer(back, item.answer).ok)
  assert.equal(beats[back.study.beat], 'find')
  const miss = locate(back, l.find[0].others[0][0])
  assert(!miss.ok && miss.feedback.startsWith('That is the ') && miss.feedback.includes(l.find[0].where.replace(/^It /, 'The ' + l.find[0].name.toLowerCase() + ' ')))
  for (const f of l.find) assert(locate(back, f.id).ok)
  assert.equal(beats[back.study.beat], 'done')
  assert.deepEqual(back.studied, [l.id])
  assert(validStudy(back))
  assert(!validStudy({ study: { id: 'nope', beat: 0, line: 0, q: 0, f: 0, misses: 0 } }))
})
