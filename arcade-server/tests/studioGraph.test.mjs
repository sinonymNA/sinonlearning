// The graph editor's sums, against answers worked out by hand from the
// equations, not taken from the program.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { make } from '../../src/studio/econ/edit.ts'
import { areaOf, crossing, heightAt, pointOf, reachAt, solve, stretchAt, stretchWords, ticksFor } from '../../src/studio/econ/graph.ts'
import { booksOf } from '../../src/studio/econ/model.ts'
import { heldBy, percentile, spread, topShare } from '../../src/studio/econ/spread.ts'

const close = (a, b, what = '', by = 1e-6) => assert.ok(a !== null && Math.abs(a - b) <= by * Math.max(1, Math.abs(b)), `${what}: ${a}, expected ${b}`)
const econ = { code: 'USD', sources: [], datasets: [], variables: [['d0', 200], ['price', 40, 'money']].map(([id, value, unit = 'count']) => ({ id, name: id, unit, per: '', value, evidence: 'illustrative', note: '' })), scenarios: [{ id: 'hype', name: 'Hype', set: { d0: 230 }, note: '' }] }
const books = booksOf(econ)
const market = (more = {}) => make({ id: 'g', kind: 'graph', across: { hi: 200 }, up: { hi: 100, unit: 'money' }, demand: 'd', supply: 's', curves: [{ id: 'd', formula: 'd0 - 2*P' }, { id: 's', formula: '20 + P' }], ...more })
const two = (a, b, more = {}) => { const g = make({ id: 'g', kind: 'graph', curves: [{ id: 'a', of: 'x', ...a }, { id: 'b', of: 'x', ...b }], ...more }), s = solve(g, books, 'base'); return crossing(s.runs.get('a'), s.runs.get('b'), g) }
const area = (g, kind) => { const s = solve(g, books, 'base'); return areaOf({ id: 'x', kind, name: '', a: '', b: '' }, g, s.runs, s.market, books, 'base') }

test('the sneaker market: $60 and 80, then $70 and 90 when demand shifts', () => {
  const g = market(), m = solve(g, books, 'base').market, after = solve(g, books, 'hype').market
  close(m.price, 60); close(m.traded, 80); close(after.price, 70); close(after.traded, 90)
  close(reachAt(solve(g, books, 'hype').runs.get('d'), 60), 110, 'demand at the old price after the shift')
})

test('at $40, 120 are wanted, 60 are offered, 60 are sold and 60 are missing', () => {
  const m = solve(market({ rule: 'price', price: 'price' }), books, 'base').market
  assert.equal(m.binding, true)
  close(m.demanded, 120); close(m.supplied, 60); close(m.traded, 60); close(m.gap, 60)
  // A ceiling there bites; one above the market price does nothing, and says so.
  assert.equal(solve(market({ rule: 'ceiling', price: 40 }), books, 'base').market.gap, 60)
  const loose = solve(market({ rule: 'ceiling', price: 70 }), books, 'base').market
  assert.equal(loose.binding, false); close(loose.traded, 80); assert.match(loose.notes[0], /changes nothing/)
  const floor = solve(market({ rule: 'floor', price: 75 }), books, 'base').market
  close(floor.demanded, 50); close(floor.supplied, 95); close(floor.traded, 50); close(floor.gap, -45)
  assert.equal(solve(market({ rule: 'floor', price: 50 }), books, 'base').market.binding, false)
})

test('surplus, tax, subsidy and what is lost', () => {
  close(area(market(), 'consumer').size, 1600, 'consumer surplus', 1e-3); close(area(market(), 'producer').size, 3000, 'producer surplus', 1e-3)
  assert.equal(area(market(), 'loss').ok, false)
  const taxed = market({ tax: 15 }), m = solve(taxed, books, 'base').market
  close(m.traded, 70); close(m.pays, 65); close(m.gets, 50); close(area(taxed, 'tax').size, 1050); close(area(taxed, 'loss').size, 75, 'loss', 1e-3)
  const paid = market({ tax: -15 }), n = solve(paid, books, 'base').market
  close(n.traded, 90); close(n.pays, 55); close(n.gets, 70); close(area(paid, 'loss').size, 75, 'loss', 1e-3)
  assert.match(solve(market({ tax: 500 }), books, 'base').market.notes[0], /nothing is traded/)
})

test('who gets scarce goods is never assumed without saying so', () => {
  const low = { rule: 'ceiling', price: 40 }
  assert.match(area(market(low), 'consumer').why, /who gets the goods/)
  assert.equal(area(market(low), 'loss').ok, false)
  close(area(market(low), 'producer').size, 60 * 40 - 800, 'sellers who take $40', 1e-3)
  close(area(market({ ...low, best: true }), 'consumer').size, 2700, 'consumer', 1e-3); close(area(market({ ...low, best: true }), 'loss').size, 300, 'loss', 1e-3)
  assert.match(area(market({ rule: 'floor', price: 75 }), 'producer').why, /which sellers/)
})

test('one crossing, none, many, the same line, and one outside the picture', () => {
  const bent = two({ formula: '100/x' }, { formula: 'x' })
  assert.equal(bent.kind, 'one'); close(bent.at[0], 10); close(bent.at[1], 10)
  assert.equal(two({ formula: 'x' }, { formula: 'x + 5' }).kind, 'none')
  assert.equal(two({ formula: 'x' }, { formula: '2*x/2' }).kind, 'same')
  const many = two({ formula: '(x-50)^2/25' }, { formula: '40' })
  assert.equal(many.kind, 'many'); assert.equal(many.all.length, 2); close(many.all[0][0], 50 - Math.sqrt(1000)); close(many.all[1][0], 50 + Math.sqrt(1000))
  const off = two({ formula: 'x' }, { formula: '150' })
  assert.equal(off.kind, 'off'); close(off.at[0], 150)
  // An upright supply line, and a curve typed as a table.
  const table = two({ of: 'y', points: [[10, 90], [30, 50], [70, 10]] }, { of: 'y', formula: '50' })
  assert.equal(table.kind, 'one'); close(table.at[0], 50); close(table.at[1], 30)
})

test('elasticity at a point, and heights along a line', () => {
  const s = solve(market(), books, 'base'), e = stretchAt(s.runs.get('d'), [80, 60])
  close(e, -1.5); assert.equal(stretchWords(e), 'elastic'); assert.equal(stretchWords(-0.5), 'inelastic'); assert.equal(stretchWords(-1), 'unit elastic')
  close(heightAt(s.runs.get('d'), 80), 60)
  const g = market({ marks: [{ id: 'm', kind: 'on', a: 'd', py: 40 }] }), p = pointOf(g.marks[0], g, solve(g, books, 'base'), books, 'base')
  close(p.p[0], 120)
})

test('a curve that cannot be drawn says why', () => {
  const why = (formula) => solve(make({ id: 'g', kind: 'graph', curves: [{ id: 'a', formula }] }), books, 'base').runs.get('a').why
  assert.match(why('200 - 2*Z'), /neither/); assert.match(why('200 -'), /too soon/); assert.match(why(''), /no equation/); assert.match(why('alert(1)'), /no function/)
  assert.match(why('payment(1,2,3)'), /cannot use/)
})

test('round numbers on an axis', () => {
  assert.deepEqual(ticksFor(0, 100), [0, 20, 40, 60, 80, 100]); assert.deepEqual(ticksFor(0, 100, 5, 25), [0, 25, 50, 75, 100])
  assert.deepEqual(ticksFor(-1, 1, 4), [-1, -0.5, 0, 0.5, 1])
})

test('five incomes: mean 40, median 30, the top fifth holds half', () => {
  const s = spread([100, 20, 40, 10, 30].map((v) => ({ v })))
  assert.deepEqual([s.mean, s.median, s.total], [40, 30, 200])
  close(topShare(s, 0.2), 0.5); close(heldBy(s, 0.8), 0.5); close(heldBy(s, 0.2), 0.05); close(s.gini, 0.4)
  assert.equal(spread([1, 2, 3, 4].map((v) => ({ v }))).median, 2.5)
  close(percentile([10, 20, 30, 40, 100].map((v) => ({ v })), 0.9), 100)
})

test('survey weights, missing and negative incomes are counted, not hidden', () => {
  // One person standing for three is the same as three people.
  const a = spread([{ v: 10, w: 3 }, { v: 50, w: 1 }]), b = spread([10, 10, 10, 50].map((v) => ({ v })))
  assert.deepEqual([a.mean, a.median, a.people], [b.mean, b.median, b.people]); close(a.gini, b.gini)
  const odd = spread([{ v: null }, { v: -10 }, { v: 40 }])
  assert.deepEqual([odd.missing, odd.below], [1, 1]); assert.match(odd.why, /below zero/); assert.ok(odd.curve[1][1] < 0)
  assert.match(spread([{ v: -5 }, { v: 5 }]).why, /nothing or less/); assert.match(spread([]).why, /nobody/)
})
