// Connected worlds: files brought in, one reading asked for, dates, accounts,
// the town, the map, and the two films made of them. Every expected number
// here was worked out by hand or counted in the file by other means.
import test from 'node:test'
import assert from 'node:assert/strict'
import { BadFile, build, compare, dateIn, guess, numberIn } from '../../src/studio/econ/data.ts'
import { inside, lastDate, nowAt, sayDate, splitDates } from '../../src/studio/econ/dates.ts'
import * as edit from '../../src/studio/econ/edit.ts'
import { historyFilm, productFilm } from '../../src/studio/econ/films.ts'
import { jobsFile } from '../../src/studio/econ/jobs.ts'
import { follow, ledgerOf, linksOf } from '../../src/studio/econ/ledger.ts'
import { booksOf, speaksOfNow } from '../../src/studio/econ/model.ts'
import { econCredits, notesOf, sourceGaps } from '../../src/studio/econ/report.ts'
import { econNotes } from '../../src/studio/econ/check.ts'
import { econSchema, objectSchema } from '../../src/studio/econ/schema.ts'
import { planOf, walk } from '../../src/studio/econ/town.ts'
import { frameFor } from '../../src/studio/econ/trade.ts'
import { num } from '../../src/studio/econ/exact.ts'
import { splitScene } from '../../src/studio/actions.ts'
import { momentsOf, retime } from '../../src/studio/moments.ts'
import { readStoryboard } from '../../src/studio/schema.ts'

const read = (text, more = {}, about = {}) => { const { grid, plan } = guess(text, 'x.csv'); return build(text, grid, { ...plan, ...more }, { id: 'd', name: 'D', ...about }) }
const econ = (datasets, vars = []) => econSchema.parse({ datasets, variables: vars.map(([id, formula, more]) => ({ id, name: id, ...(typeof formula === 'string' ? { formula } : { value: formula, unit: 'money' }), ...more })) })

test('a file is read as a person would read it, and what is missing stays missing', () => {
  const r = read('Year,Price,Note\n2001,"1,234.50",ok\n2002,,late\n2003,(12),\n2003,N/A,again\n')
  assert.deepEqual(r.dataset.columns.map((c) => c.kind), ['date', 'number', 'text'])
  assert.deepEqual(r.dataset.rows.map((x) => x[1]), [1234.5, null, -12, null])
  assert.equal(r.twice, 1)
  assert.equal(r.dataset.rows.length, 4, 'a repeated year is pointed out, not dropped by itself')
  assert.equal(read('Year,Price\n2003,1\n2003,2\n', { twice: 'last' }).dataset.rows[0][1], 2)
  assert.ok(r.dataset.original.startsWith('Year,Price'), 'the file is kept as it came')
})
test('numbers that could be years are only years where years are kept', () => {
  const r = read('Month,Jobs,Year opened\n2006-01,7601,1990\n2006-02,1950,1991\n')
  assert.deepEqual(r.dataset.columns.map((c) => c.kind), ['date', 'number', 'date'])
  assert.deepEqual(read('Shop,Sold\nA,2001\nB,1999\n').dataset.columns.map((c) => c.kind), ['text', 'number'])
})
test('decimal commas, day-first dates and thousands are told apart', () => {
  const r = read('Datum;Preis\n31.12.2020;1.234,5\n01.02.2021;12,5\n')
  assert.deepEqual(r.dataset.rows, [['2020-12-31', 1234.5], ['2021-02-01', 12.5]])
  assert.equal(numberIn('1,23,4', '.'), null)
  assert.equal(numberIn('12,34', '.'), null)
  assert.equal(dateIn('2020-02-30', 'ymd'), null)
  assert.equal(dateIn('2020-Q3', 'ymd'), '2020-07')
})
test('a file that cannot be used says why', () => {
  for (const bad of ['', '   \n', '{"a": ', 'a,b\n']) assert.throws(() => read(bad), BadFile)
  assert.throws(() => read(`n\n${'1\n'.repeat(5001)}`), /5000/)
})
test('a newer file shows what it would change before it does', () => {
  const was = read('Year,Jobs\n2001,10\n2002,20\n2003,30\n').dataset, now = read('Year,Jobs\n2002,21\n2003,30\n2004,40\n').dataset, d = compare(was, now)
  assert.deepEqual([d.added, d.gone, d.changed.map((c) => [c.key, c.was, c.now])], [['2004'], ['2001'], [['2002', 20, 21]]])
})

const n = { unit: 'number' }
test('one reading is taken from the data, and never made up between two', () => {
  const d = read('Year,Jobs\n2001,10\n2003,30\n', {}, { evidence: 'observed' }).dataset, e = econ([d], [['a', 'look(d, jobs, 2003)', n], ['b', 'look(d, jobs, 2002)', n], ['c', 'look(d, jobs, now)', n], ['s', 'a - look(d, jobs, 2001)', n]]), b = booksOf(e)
  assert.equal(b.get('a').n, 30)
  assert.equal(b.get('b').ok, false)
  assert.equal(b.get('s').n, 20)
  assert.equal(b.get('a').evidence, 'observed')
  assert.equal(booksOf(e, 2002.5).get('c').n, 10, 'the latest reading by then')
  assert.equal(booksOf(e, 2000).get('c').ok, false)
  assert.ok(speaksOfNow({ value: 'look(d, jobs, now)' }))
})
test('a tax is worked out band by band', () => {
  // Made-up bands: 10% of the first 10,000, 20% up to 40,000, 30% above.
  const d = read('From,Rate\n0,10%\n10000,20%\n40000,30%\n').dataset, e = econ([d], [['pay', 50000], ['due', 'tax(pay, d)']])
  assert.equal(booksOf(e).get('due').n, 1000 + 6000 + 3000)
})

test('time crosses years while the film runs, and stands still when it is told to', () => {
  const s = { dates: [{ id: 'a', to: '1920', name: '', at: 0, over: 0 }, { id: 'b', to: '1930', name: 'Then', at: 2, over: 2 }] }
  assert.equal(nowAt(s, null, 1.9).v, 1920)
  assert.equal(nowAt(s, null, 3).v, 1925)
  assert.deepEqual([nowAt(s, null, 4).v, nowAt(s, null, 40).v, nowAt(s, null, 40).name], [1930, 1930, 'Then'])
  assert.equal(nowAt({ dates: [{ id: 'c', to: '1940', name: '', at: 1, over: 2 }] }, s, 2).v, 1935, 'the next scene goes on from there')
  assert.equal(sayDate(nowAt({ dates: [{ id: 'x', to: '2008-09-15', name: '', at: 0, over: 0 }] }, null, 1).v, 'day'), 'September 15, 2008')
  assert.equal(lastDate(s.dates), 1930)
  assert.deepEqual([inside({ since: '1933' }, 1930), inside({ since: '1920', till: '1930' }, 1930), inside({}, 1930)], ['later', 'past', 'now'])
  const [one, two] = splitDates(s.dates, 3)
  assert.equal(Math.round(nowAt({ dates: one }, null, 2.999).v), 1925)
  assert.ok(Math.abs(nowAt({ dates: two }, { dates: one }, 0.5).v - 1927.5) < 0.02)
})

const town = (moves, places = [['work', 9000], ['home', 500], ['bank', 20000], ['shop', 0]]) => objectSchema.parse({ id: 'f', kind: 'flow', places: places.map(([id, cash, more]) => ({ id, name: id, cash, ...more })), moves: moves.map(([id, from, to, what, amount, more]) => ({ id, name: id, from, to, what, amount, ...more })) })
const books = booksOf(econSchema.parse({}))
test('a loan is not income, and paying it back is not spending', () => {
  const l = ledgerOf(town([['wages', 'work', 'home', 'wage', 3000], ['loan', 'bank', 'home', 'loan', 2000, { day: 2 }], ['back', 'home', 'bank', 'repay', 400, { day: 9 }], ['cost', 'home', 'bank', 'interest', 25, { day: 9 }], ['food', 'home', 'shop', 'pay', 100, { day: 3, every: 7 }]]), books, 'base'), h = l.accounts.get('home'), n = (k) => num(h[k])
  assert.deepEqual([n('earned'), n('borrowed'), n('repaid'), n('interest'), n('spent'), n('owes')], [3000, 2000, 400, 25, 400, 1600])
  assert.equal(n('end'), 500 + 3000 + 2000 - 400 - 25 - 400)
  assert.equal([...l.accounts.values()].reduce((s, a) => s + num(a.end), 0), 29500, 'money only changes hands')
  assert.deepEqual(l.wrong, [])
  const link = linksOf(l).find((x) => x.a === 'bank')
  assert.deepEqual([num(link.there), num(link.back), num(link.net)], [2000, 425, 1575])
})
test('what does not add up is said', () => {
  const own = ledgerOf(town([['pay', 'a', 'b', 'pay', 10]], [['a', 100, { owner: 'Kim' }], ['b', 0, { owner: 'kim' }]]), books, 'base')
  assert.match(own.wrong.join(' '), /same owner/)
  const split = ledgerOf(town([['wages', 'work', 'home', 'wage', 100], ['rent', 'home', 'shop', 'pay', 80, { of: 'wages' }], ['food', 'home', 'shop', 'pay', 30, { of: 'wages' }]]), books, 'base')
  assert.match(split.wrong.join(' '), /\$110 is paid out of wages of \$100/)
  assert.match(ledgerOf(town([['x', 'home', 'shop', 'pay', 501]]), books, 'base').wrong.join(' '), /runs out/)
  assert.match(ledgerOf(town([['x', 'home', 'nowhere', 'pay', 1]]), books, 'base').wrong.join(' '), /needs a place/)
})
test('a payment is followed only as far as its author says', () => {
  const o = town([['wages', 'work', 'home', 'wage', 100], ['rent', 'home', 'shop', 'pay', 40, { of: 'wages' }], ['stock', 'shop', 'work', 'pay', 20, { of: 'rent' }], ['other', 'home', 'bank', 'pay', 5]])
  assert.deepEqual(new Set(follow(o.moves, 'wages')), new Set(['wages', 'rent', 'stock', 'work', 'home', 'shop']))
})
test('every place has a lot of its own, and every road keeps to the streets', () => {
  const places = Array.from({ length: 16 }, (_, i) => ({ id: `p${i}`, px: 0.5, py: 0.5 })), plan = planOf(places, false)
  assert.equal(new Set(plan.lots.map((l) => `${l.x},${l.y}`)).size, 16)
  for (const a of plan.lots) for (const b of plan.lots) if (a !== b) { const w = walk(a, b); for (let i = 1; i < w.length; i++) assert.ok(Math.abs(w[i][0] - w[i - 1][0]) < 1e-6 || Math.abs(w[i][1] - w[i - 1][1]) < 1e-6, 'no road runs across a lot') }
})
test('a map is framed round its places, over the date line too', () => {
  const f = frameFor([{ lon: 170, lat: 10 }, { lon: -170, lat: -10 }], 1920, 1080)
  assert.ok(Math.abs(Math.abs(f.lon) - 180) < 0.2)
  assert.ok(f.zoom > 3)
  assert.ok(frameFor([{ lon: -100, lat: 40 }, { lon: 110, lat: 20 }], 1920, 1080).zoom < 2)
})

test('the jobs film says what the file says', () => {
  const rows = jobsFile.trim().split('\n').slice(1).map((r) => r.split(',')), by = new Map(rows.map((r) => [r[0], r])), sb = historyFilm(), b = booksOf(sb.econ)
  assert.equal(rows.length, 120)
  assert.equal(b.get('most').n, Number(by.get('2006-04')[1]))
  assert.equal(b.get('fewest').n, Math.min(...rows.map((r) => Number(r[1]))))
  assert.equal(b.say('kept'), '70%')
  assert.deepEqual(sourceGaps(sb), [])
  assert.match(econCredits(sb).join('\n'), /U\.S\. Bureau of Labor Statistics/)
  assert.match(notesOf(sb), /No number changed/)
})
test('two answers to a dearer shipping bill are shown, and neither is given as what will happen', () => {
  const b = booksOf(productFilm().econ), left = (s) => b.get('left', s).n
  assert.deepEqual([left('base'), left('absorb'), left('pass')], [60 - 11 - 14 - 6 - 20, 60 - 11 - 14 - 10 - 20, 64 - 11 - 14 - 10 - 20])
  const ways = productFilm().scenes.at(-1).objects.find((o) => o.kind === 'causes')
  assert.ok(ways.links.every((l) => l.only && l.proof === 'assumed'))
})
test('both films are forty seconds, pass their own checks and come back the same', () => {
  for (const make of [productFilm, historyFilm]) {
    const sb = make()
    assert.equal(sb.scenes.reduce((n, s) => n + s.durationInSeconds, 0), 40)
    for (const s of sb.scenes.filter(edit.isEcon)) assert.deepEqual(econNotes(sb, s), [], `${sb.meta.title}: ${s.headline}`)
    assert.deepEqual(readStoryboard(JSON.stringify(sb)).storyboard, sb)
  }
})
test('a date is a moment that can be moved, and a scene cut in two keeps its time', () => {
  const sb = historyFilm(), s = sb.scenes[0], m = momentsOf(s).find((x) => x.key === 'date:d1')
  assert.equal(m.at, 1)
  assert.equal(retime(s, { 'date:d1': 2.5 }).dates[1].at, 2.5)
  const cut = splitScene(sb, s.id, 3), [a, b] = cut.scenes
  for (const t of [0.5, 2]) assert.ok(Math.abs(nowAt(b, a, t).v - nowAt(s, null, 3 + t).v) < 0.01)
  assert.ok(Math.abs(nowAt(a, null, 2.9).v - nowAt(s, null, 2.9).v) < 0.01)
})
test('follow, come closer and step through each make a scene of their own', () => {
  const sb = productFilm(), at = sb.scenes.find((s) => s.objects.some((o) => o.id === 'town')).id, [near, id] = edit.comeCloser(sb, at, 'town', 'home')
  assert.equal(near.scenes.find((s) => s.id === id).objects[0].near, 'home')
  const last = sb.scenes.at(-1), [steps, first] = edit.stepThrough(sb, last.id, 'ways')
  assert.equal(steps.scenes.length, sb.scenes.length + 2)
  assert.deepEqual(steps.scenes.find((s) => s.id === first).objects.find((o) => o.id === 'ways').focus, ['up', 'l1', 'take'])
})

test('a money look changes colours and pattern, never the numbers, and its parts can be told apart', async () => {
  const { themes } = await import('../../src/studio/themes.ts'), { dressed, lookOf } = await import('../../src/studio/econ/look.ts'), { readable } = await import('../../src/studio/look.ts'), { unlike } = await import('../../src/studio/palette.ts'), { behind } = await import('../../src/studio/econ/backs.ts')
  const looks = Object.entries(themes).filter(([, t]) => t.econ)
  assert.equal(looks.length, 10)
  assert.equal(new Set(looks.map(([, t]) => t.econ.back)).size, 10, 'each has its own paper')
  for (const [id, t] of looks) {
    const l = lookOf(t), o = { color: '#244bda', value: '$15', items: [{ color: '#123456' }, { color: '#83C9AC' }] }, got = dressed(o, l, t.ink)
    assert.equal(got.value, '$15'); assert.equal(got.items[0].color, '#123456', 'an own colour stays')
    if (id !== 'everyday') { assert.equal(got.color, l.series[1]); assert.equal(got.items[1].color, l.good) }
    for (let i = 1; i < l.series.length; i++) assert.ok(unlike(l.series[i], l.series[i - 1]) > 0.06, `${id} ${i}`)
    assert.ok(readable(l.onSheet, l.sheet) >= 7, id)
    // The first two carry lines and curves.
    for (const c of l.series.slice(0, 2)) assert.ok(readable(c, t.bg) >= 3, `${id} ${c} ${readable(c, t.bg)}`)
    for (const [W, H] of [[1920, 1080], [1080, 1920]]) for (const x of behind(l.back, W, H, 1)) assert.ok(x.d.length > 0 && !/NaN|Infinity/.test(x.d))
  }
})
