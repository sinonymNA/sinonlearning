// The films of the second milestone, and what the editor does to their scenes.
// Every expected number was worked out by hand from the film's own statement.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arriving, withPartAt, withPartsMoved } from '../../src/studio/econ/parts.ts'
import { linesOf, rangeOf, readingAt, yearOf } from '../../src/studio/econ/chart.ts'
import { econNotes } from '../../src/studio/econ/check.ts'
import { addObject, hold, make, moveAlong, shiftCurve } from '../../src/studio/econ/edit.ts'
import { blankEcon, films } from '../../src/studio/econ/films.ts'
import { solve } from '../../src/studio/econ/graph.ts'
import { booksOf } from '../../src/studio/econ/model.ts'
import { presetsFor } from '../../src/studio/econ/presets.ts'
import { momentsOf } from '../../src/studio/moments.ts'
import { parseStoryboard } from '../../src/studio/schema.ts'

const film = (id) => films.find((f) => f.id === id).make()
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a}, expected ${b}`)

test('every example runs as long as it says, has no open questions, and survives being saved', () => {
  for (const f of films) {
    const sb = f.make()
    near(sb.scenes.reduce((s, x) => s + x.durationInSeconds, 0), f.seconds)
    assert.deepEqual(sb.scenes.filter((s) => s.type === "econ").flatMap((s) => econNotes(sb, s).map((n) => `${f.id} ${s.id}: ${n.text}`)), [])
    const back = parseStoryboard(JSON.parse(JSON.stringify(sb)))
    assert.ok(back.ok); assert.deepEqual(JSON.stringify(back.storyboard), JSON.stringify(sb))
  }
})
test('the sneaker: $60 and 80 pairs, 120 wanted and 60 offered at $40, then $70 and 90', () => {
  const sb = film('sneaker'), b = booksOf(sb.econ)
  assert.deepEqual([b.say('price'), b.say('pairs'), b.say('price', 'hype'), b.say('pairs', 'hype')], ['$60', '80', '$70', '90'])
  const g = sb.scenes[2].objects.find((o) => o.id === 'market'), m = solve(g, b, 'base').market
  near(m.demanded, 120); near(m.supplied, 60); near(m.gap, 60)
})
test('the basket: $10 to $12, 20%, one item 33.33%, and 40 to 48 minutes of work', () => {
  const b = booksOf(film('basket').econ)
  assert.deepEqual([b.say('basket'), b.say('basket', 'later')], ['$10', '$12'])
  near(b.n('basket_up', 'later'), 0.2); near(b.n('loaf_up', 'later'), 0.3333, 1e-4); assert.deepEqual([b.say('minutes'), b.say('minutes', 'later')], ['40 min', '48 min'])
})
test('a price change leaves the curves alone, and a shift leaves the first scene alone', () => {
  let [sb, id] = addObject(blankEcon(), 's1', 'graph', { preset: 'market' })
  const [low, two] = moveAlong(sb, 's1', id, 40), g = low.scenes[1].objects[0]
  assert.equal(low.scenes[1].id, two)
  assert.deepEqual(g.curves, low.scenes[0].objects[0].curves)
  near(solve(g, booksOf(low.econ), low.scenes[1].scenario).market.gap, 60)
  // Thirty more at every price: 230 - 2P meets 20 + P at 70 and 90.
  const [up] = shiftCurve(sb, 's1', id, 'demand', 30, 'It is on TV'), s = up.scenes[1], b = booksOf(up.econ)
  assert.equal(up.econ.scenarios[0].name, 'It is on TV')
  near(solve(s.objects[0], b, s.scenario).market.price, 70); near(solve(up.scenes[0].objects[0], b, 'base').market.price, 60)
  assert.equal(s.objects[0].ghost, 'base')
  // Shifting it once more uses the same number again.
  const [again] = shiftCurve(up, s.id, id, 'demand', 30, 'And again')
  assert.equal(again.econ.variables.length, up.econ.variables.length)
  near(solve(again.scenes[2].objects[0], booksOf(again.econ), again.scenes[2].scenario).market.price, 80)
})
test('every ready-made graph, group, diagram and chart works at once, on numbers that can be changed', () => {
  for (const [kind, list] of Object.entries(presetsFor)) for (const p of list) {
    const [sb] = addObject(blankEcon(), 's1', kind, { preset: p.id }), o = sb.scenes[0].objects[0]
    assert.deepEqual(econNotes(sb, sb.scenes[0]).map((n) => n.text), [], `${kind} ${p.id}`)
    if (kind === 'graph') { const s = solve(o, booksOf(sb.econ), 'base'); for (const r of s.runs.values()) assert.equal(r.why, undefined, `${p.id} ${r.id}`) }
  }
  // Added twice, it takes up the numbers that are there.
  const [a] = addObject(blankEcon(), 's1', 'graph', { preset: 'market' }), [b] = addObject(a, 's1', 'graph', { preset: 'market' })
  assert.equal(a.econ.variables.length, b.econ.variables.length)
})
test('parts arrive in an order that makes sense, once, and can be timed one by one', () => {
  const sb = film('sneaker'), g = sb.scenes[1].objects[0]
  assert.deepEqual(arriving(g, undefined).map((x) => x.id), ['demand', 'supply', 'settles'])
  assert.deepEqual(arriving(sb.scenes[2].objects[0], g), [], 'what was there does not come again')
  assert.equal(withPartAt(g, 'supply', 3.3).curves[1].at, 3.3)
  assert.deepEqual(withPartsMoved(g, (v) => v + 1).curves.map((c) => c.at), [2.2, 3.5])
  const c = make({ id: 'c', kind: 'causes', nodes: ['a', 'b', 'c'].map((id) => ({ id, name: id })), links: [{ id: 'bc', from: 'b', to: 'c' }, { id: 'ab', from: 'a', to: 'b' }] })
  assert.deepEqual(arriving(c, null).map((x) => x.id), ['a', 'ab', 'b', 'bc', 'c'])
  assert.ok(momentsOf(sb.scenes[1], sb.scenes[0]).some((m) => m.key === 'part:market:supply'), 'narration can cue it')
  // Two more seconds at 2 s: the first curve stays, the second waits.
  assert.deepEqual(hold(sb.scenes[1], 2, 2, null).objects[0].curves.map((x) => x.at), [1.2, 4.5])
})
test('a chart keeps its gaps, reads only what was measured, and says where it starts', () => {
  const c = make({ id: 'c', kind: 'chart', zero: false, series: [{ id: 'a', rows: [['2001-07', 5], [2003, null], [2002, 7], ['2004', 9]] }] }), { lines, names } = linesOf(c, blankEcon().econ)
  assert.equal(names, null)
  assert.deepEqual(lines[0].pts.map((p) => p.y), [5, 7, null, 9])
  near(yearOf('2001-07'), 2001.5)
  assert.equal(yearOf('2001-13'), null)
  assert.equal(readingAt(lines[0].pts, 2003.9).y, 7, 'the last reading, not one made up in between')
  assert.equal(rangeOf(c, lines, names).cut, true)
  assert.deepEqual(rangeOf({ ...c, form: 'bars' }, lines, names).y[0], 0, 'bars start at zero')
  const w = linesOf(make({ id: 'w', kind: 'chart', form: 'bars', series: [{ id: 'a', rows: [['Food', 4], ['Rent', 9]] }] }), blankEcon().econ)
  assert.deepEqual(w.names, ['Food', 'Rent'])
})
