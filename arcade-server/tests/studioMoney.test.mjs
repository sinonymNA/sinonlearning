// Personal finance, against answers worked out apart from the program: by
// hand, or with a separate decimal calculation written from the definitions.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cashOf } from '../../src/studio/econ/cash.ts'
import { layoutOf, loanOf, nextBest, termsOf } from '../../src/studio/econ/diagram.ts'
import { addObject, changeOne, make } from '../../src/studio/econ/edit.ts'
import { add, num, of, sub } from '../../src/studio/econ/exact.ts'
import { blankEcon as blank, films } from '../../src/studio/econ/films.ts'
import { growOf, saved } from '../../src/studio/econ/grow.ts'
import { booksOf } from '../../src/studio/econ/model.ts'
import { aprOf, cardSchedule, schedule, waitingLoan } from '../../src/studio/econ/loan.ts'
import { planOf } from '../../src/studio/econ/plan.ts'
import { loanViews } from '../../src/studio/econ/schema.ts'
import { storyboardSchema } from '../../src/studio/schema.ts'
import { xrayOf } from '../../src/studio/econ/xray.ts'

const is = (q, n, what = '') => assert.equal(num(q).toFixed(2), n.toFixed(2), what)
const loan = (amount, rate, months, more = {}) => schedule({ amount: of(amount), rate: of(rate), months, ...more })
const econ = { code: 'USD', sources: [], datasets: [], variables: [], scenarios: [] }, books = booksOf(econ)
const film = (id) => films.find((f) => f.id === id).make()
const wide = (t, s) => t.length * s * 0.55, box = { W: 1600, H: 900, u: 1, tall: false, wide }

test('the same month: short by $800 on day 3, and $400 at the end either way', () => {
  const sb = film('payday'), b = booksOf(sb.econ), o = sb.scenes.flatMap((s) => s.objects).find((x) => x.kind === 'cash'), moved = sb.econ.scenarios[0].id
  const was = cashOf(o, b, 'base'), now = cashOf(o, b, moved)
  is(was.start, 100); is(was.days[2].closing, -800); assert.equal(was.short.day, 3); is(was.days[4].closing, 200); is(was.days[18].closing, 1200); is(was.end, 400)
  assert.equal(now.short, null); is(now.low.closing, 100); is(now.days[4].closing, 1100); is(now.days[5].closing, 200); is(now.end, 400)
  // The last scene reads the same calendar, so its amounts move with the dates.
  const ends = sb.scenes.at(-1).objects[0], text = (e, sc) => layoutOf({ ...ends, start: e }, b, sc, box).labels.map((l) => l.text)
  for (const t of ['\u2212$800', '$100', '$400']) assert.ok(text(100, moved).includes(t), t)
  assert.ok(text(1000, moved).includes('$1,300') && !text(1000, moved).includes('\u2212$800'))
  assert.match(termsOf({ ...o, termsText: '' }, b, 'base'), /clears.*nothing is charged/, 'what is assumed is on the screen')
})

test('cash: repeats, savings that are not spending, and days that do not exist', () => {
  const o = make({ id: 'c', kind: 'cash', start: 0, days: 30, events: [{ id: 'p', name: 'Pay', way: 'in', amount: 100, day: 1, every: 14 }, { id: 's', name: 'Savings', way: 'aside', amount: 30, day: 2 }, { id: 'x', name: 'Late', way: 'out', amount: 5, day: 31 }, { id: 'y', name: 'Below', way: 'out', amount: -5, day: 3 }] }), m = cashOf(o, books)
  is(m.end, 270); is(m.aside, 30)
  assert.equal(m.notes.length, 2); assert.match(m.notes[0], /after the 30 days/); assert.match(m.notes[1], /comes in or goes out/)
})

test('two car loans, to the cent', () => {
  const a = loan(30000, 0.06, 48), b = loan(30000, 0.06, 72)
  is(a.payment, 704.55); is(a.interest, 3818.47); is(a.last, 704.62); assert.equal(a.rows.length, 48)
  is(b.payment, 497.19); is(b.interest, 5797.35); is(b.last, 496.86); assert.equal(b.rows.length, 72)
  is(sub(b.interest, a.interest), 1978.88)
  for (const s of [a, b]) {
    is(s.rows.at(-1).closing, 0)
    is(s.paid, 30000 + num(s.interest))
    is(s.rows.reduce((t, r) => add(t, r.principal), of(0)), 30000, 'every dollar borrowed is paid back once')
    for (const r of s.rows) assert.equal(num(sub(add(r.principal, r.interest), r.paid)), 0)
  }
})

test('loans at the edges: no interest, one month, extra, and what cannot be', () => {
  const free = loan(1200, 0, 12); is(free.payment, 100); is(free.interest, 0)
  const odd = loan(100, 0, 3); is(odd.payment, 33.33); is(odd.last, 33.34)
  const one = loan(1000, 0.12, 1); is(one.payment, 1010); is(one.interest, 10)
  const early = loan(24000, 0.07, 60, { extra: of(75) }); assert.equal(early.months, 51); is(early.interest, 3776.67); is(early.last, 265.17)
  is(loan(24000, 0.07, 60).interest, 4513.73)
  for (const [bad, why] of [[loan(-1, 0.05, 12), /less than nothing/], [loan(100, -0.05, 12), /less than nothing/], [loan(100, 0.05, 0), /1 to 600/], [loan(100, 0.05, 1.5), /whole months/], [loan(10000, 0.24, 12, { payment: of(150) }), /keep growing/]]) assert.match(bad.why, why)
})

test('a card at the minimum, a card with a fixed payment, and one that never ends', () => {
  const card = { amount: of(3000), rate: of(0.24), part: of(0.01), least: of(25) }, least = cardSchedule(card), fixed = cardSchedule({ ...card, payment: of(150) })
  is(least.rows[0].interest, 60); is(least.rows[0].paid, 90); is(least.interest, 4886.87); assert.equal(least.months, 183)
  assert.equal(fixed.months, 26); is(fixed.interest, 869.64); is(fixed.last, 119.64)
  assert.match(cardSchedule({ ...card, payment: of(60) }).why, /keep growing/)
})

test('a student loan that waits: the interest joins the debt once, unless somebody else pays it', () => {
  const t = { amount: of(12000), rate: of(0.055), months: 120, wait: 48 }, own = waitingLoan({ ...t, covered: false }), kept = waitingLoan({ ...t, covered: true })
  is(own.rows[47].closing, 14640); is(own.payment, 158.88)
  is(kept.rows[47].closing, 12000); is(kept.payment, 130.23)
  assert.equal(own.rows.length, 168)
})

test('a fee makes the real yearly rate higher than the rate on the note', () => {
  const s = loan(10000, 0.08, 24)
  assert.ok(Math.abs(aprOf(of(9700), s.rows) - 0.110392) < 1e-5)
  assert.ok(Math.abs(aprOf(of(10000), s.rows) - 0.08) < 1e-4)
  const o = make({ id: 'l', kind: 'loan', sides: [{ id: 'a', name: 'A', amount: 10000, rate: 0.08, months: 24, fee: 300 }] })
  assert.match(termsOf(o, books, 'base'), /fee/i)
  is(loanOf(o.sides[0], books, 'base').s.payment, 452.27)
})

test('saving: no return, one percent, the start or the end of the month', () => {
  const run = (t) => { const s = saved({ start: of(0), monthly: of(0), rate: of(0), steps: 12, ...t }); return s.at(-1) }
  is(run({ monthly: of(100) }).balance, 1200); is(run({ monthly: of(100) }).made, 0)
  is(run({ start: of(1000), rate: of(0.01) }).balance, 1126.83)
  is(run({ monthly: of(100), rate: of(0.01) }).balance, 1268.25)
  is(run({ monthly: of(100), rate: of(0.01), begins: true }).balance, 1280.93)
  is(run({ start: of(1000), rate: of(0.1), fee: of(0.01), tax: of(0.2), steps: 2 }).balance, 1144.9)
  // Up and down: 1000 → 500 → 750. A loss is a loss, and is not taxed.
  const bumpy = run({ start: of(1000), steps: 2, path: [of(-0.5), of(0.5)], tax: of(0.1) }); is(bumpy.balance, 725); is(bumpy.made, -250)
  assert.equal(num(run({ start: of(100), rate: of(-1), steps: 1 }).balance), 0)
  assert.match(saved({ start: of(100), monthly: of(0), rate: of(-1.5), steps: 1 }).why, /more than all/)
  // What is taken out can never be more than is there.
  const out = run({ start: of(100), draw: of(40), steps: 5 }); is(out.balance, 0); is(out.drawn, 100)
})

test('what is saved always adds up: put in, made, fees, taxes, taken out', () => {
  for (const begins of [true, false]) for (const s of saved({ start: of(500), monthly: of(75), rate: of(0.007), steps: 200, last: 120, begins, fee: of(0.001), tax: of(0.15), draw: of(90), drawFrom: 130 })) {
    assert.equal(num(sub(s.balance, sub(sub(sub(add(s.put, s.made), s.fees), s.taxes), s.drawn))), 0, `step ${s.step}`)
  }
})

test('the saving film: the same start, another first month', () => {
  const sb = film('saving'), b = booksOf(sb.econ), all = sb.scenes.flatMap((s) => s.objects.filter((o) => o.kind === 'grow').map((o) => [o, s.scenario])), [o, sc] = all.at(-1)
  const [now, later] = o.sides.map((x) => growOf(o, x, b, sc)), end = (r) => r.steps.at(-1)
  is(now.start, num(later.start))
  // 1000 at 1% for 60 months, and $100 a month for 60 or for the last 36.
  const g = 1.01 ** 60, f = (n) => (100 * (1.01 ** n - 1)) / 0.01
  is(end(now).balance, 1000 * g + f(60)); is(end(later).balance, 1000 * g + f(36)); is(end(now).put, 7000); is(end(later).put, 4600)
})

test('two versions of one household cover the same months and lose no money on the way', () => {
  // $1,000 in cash, $500 a month left over, a $2,400 thing bought on the first day with half down at 0%.
  const o = make({ id: 'p', kind: 'plan', months: 12, cash: 1000, pay: 2000, spend: 1500, price: 2400, down: 1200, rate: 0, term: 12, growth: -0.5, sides: [{ id: 'a', name: 'Buy', scenario: 'base' }] }), r = planOf(o, books, 'base'), end = r.rows.at(-1)
  is(r.rows[0].liquid, -200); is(r.rows[0].net, 1000, 'buying on its own makes nobody poorer or richer')
  is(end.liquid, -200 + 12 * 500 - 1200); is(end.owed, 0); is(end.owned, 1200); is(end.net, 5800)
  // Borrowing at a cost: the interest is the only thing that is gone.
  const dear = planOf({ ...o, rate: 0.12, growth: 0 }, books, 'base'), last = dear.rows.at(-1), s = loan(1200, 0.12, 12)
  is(dear.interest, num(s.interest)); is(last.net, 1000 + 6000 - num(s.interest))
  assert.match(planOf({ ...o, down: 5000 }, books, 'base').why, /More is paid/)
})

test('what it really cost agrees with the money that left, and nothing is counted twice', () => {
  const item = (role, value, id = role) => ({ id, name: id, role, value }), x = (items) => xrayOf(make({ id: 'x', kind: 'xray', items }), books, 'base')
  const mine = x([item('kept', 20000), item('cost', 6000), item('wear', 8000), item('forgone', 900)])
  is(mine.outlay, 26000); is(mine.kept, 12000); is(mine.economic, 14900); assert.deepEqual(mine.notes, [])
  const sold = x([item('kept', 20000), item('cost', 6000), item('back', 12000)])
  is(sold.outlay, 14000); is(sold.economic, 14000)
  assert.match(x([item('kept', 20000), item('back', 12000), item('wear', 8000)]).notes[0], /already the price less/)
})

test('the cost of a choice is the best thing given up, and only that', () => {
  const o = make({ id: 'o', kind: 'choice', chosen: 'a', options: [{ id: 'a', name: 'Work' }, { id: 'no', name: 'Fly', can: false }, { id: 'b', name: 'Study' }, { id: 'c', name: 'Game' }] })
  assert.equal(nextBest(o).id, 'b'); assert.equal(nextBest({ ...o, chosen: 'b' }).id, 'a'); assert.equal(nextBest({ ...o, chosen: '' }), null)
})

test('a view keeps its months: a mark is the same mark in the next view', () => {
  const o = make({ id: 'l', kind: 'loan', sides: [{ id: 'a', name: 'A', amount: 1000, rate: 0.1, months: 12 }] }), ids = (view) => new Set(layoutOf({ ...o, view }, books, 'base', box).marks.filter((m) => m.part).map((m) => m.id))
  const cal = ids('calendar'), pay = ids('payments'); assert.equal(cal.size, 24)
  for (const id of cal) assert.ok(pay.has(id), id)
  for (const view of loanViews) for (const m of layoutOf({ ...o, view, worth: 1200 }, books, 'base', box).marks) assert.ok([m.x, m.y, m.w, m.h].every(Number.isFinite) && m.w >= 0 && m.h >= 0, `${view} ${m.id}`)
})

test('a scenario that eases the month can cost more in the end, from one change', () => {
  let [sb, id] = addObject(blank(), 's1', 'loan', { preset: 'two' })
  const o = sb.scenes[0].objects[0], months = sb.econ.variables.find((v) => o.sides[0].months === v.id)
  const [next, scene] = changeOne(sb, 's1', months.id, months.value * 2, 'Twice as long'), b = booksOf(next.econ), s = next.scenes.find((x) => x.id === scene), side = s.objects[0].sides[0]
  const was = loanOf(side, b, 'base').s, now = loanOf(side, b, s.scenario).s
  assert.ok(num(now.payment) < num(was.payment) && num(now.interest) > num(was.interest)); assert.ok(id)
})

test('the finance films survive being saved and opened', () => {
  for (const id of ['payday', 'car', 'saving']) { const sb = storyboardSchema.parse(film(id)); assert.deepEqual(storyboardSchema.parse(JSON.parse(JSON.stringify(sb))), sb, id) }
})
