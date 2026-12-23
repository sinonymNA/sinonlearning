// The economics side of the studio: exact numbers, formulas, scenarios, and
// the burger film as something that can be edited by changing one number.
import test from 'node:test'
import assert from 'node:assert/strict'
import { of, parse, add, sub, mul, div, num, digits, round } from '../../src/studio/econ/exact.ts'
import { addScenario, booksOf, changes, followers, loopIn, plainIn, resetNumber, setNumber, typed, usedIn, withVariable } from '../../src/studio/econ/model.ts'
import { partsOf, layout, problemsIn } from '../../src/studio/econ/breakdown.ts'
import { arrivesAt, onStage, stateAt } from '../../src/studio/econ/stage.ts'
import { schedule } from '../../src/studio/econ/loan.ts'
import { blankEcon, burgerFilm, films } from '../../src/studio/econ/films.ts'
import * as edit from '../../src/studio/econ/edit.ts'
import { views } from '../../src/studio/econ/schema.ts'
import { parseStoryboard, readStoryboard, sceneSchema, withAspect } from '../../src/studio/schema.ts'
import { splitScene } from '../../src/studio/actions.ts'
import { momentsOf, retime } from '../../src/studio/moments.ts'
import { cuesFor } from '../../src/studio/sound.ts'
import { notesFor } from '../../src/studio/notes.ts'
import { demoStoryboard } from '../../src/studio/demo.ts'

const say = (e, f, s) => booksOf(e).say(f, s)
const base = (...v) => ({ code: 'USD', scenarios: [], sources: [], datasets: [], variables: v.map(([id, unit, value, more]) => ({ id, name: id, unit, per: '', value, evidence: 'illustrative', note: '', ...more })) })
const priced = (n, sb = burgerFilm()) => edit.withEcon(sb, (e) => setNumber(e, 'price', n))
const breakdowns = (sb) => sb.scenes.flatMap((s) => s.objects.filter((o) => o.kind === 'breakdown').map((o) => [o, o.scenario ?? s.scenario]))

test('sums are exact, however many cents go into them', () => {
  assert.equal(num(add(parse('0.1'), parse('0.2'))), 0.3)
  let t = of(0)
  for (let i = 0; i < 1000; i++) t = add(t, parse('0.01'))
  assert.equal(digits(t, 2), '10.00')
  assert.equal(num(mul(div(of(1), of(3)), of(3))), 1)
  assert.equal(digits(round(parse('2.345'), 2), 2), '2.35')
  assert.equal(digits(round(parse('-2.345'), 2), 2), '\u22122.35')
  assert.equal(digits(sub(parse('123456789012345678901234567890.01'), parse('0.01')), 0), '123,456,789,012,345,678,901,234,567,890')
})

test('a formula never runs as code, and says what is wrong with it', () => {
  const e = base(['a', 'money', 10], ['b', 'money', 4])
  for (const bad of ['alert(1)', 'a.constructor', 'a["x"]', '(a', 'a +', 'a ; b', '`x`', 'window', '__proto__', 'constructor', 'a b']) {
    const r = booksOf(e).value(bad)
    assert.equal(r.ok, false, bad)
    assert.ok(r.why.length > 8, bad)
  }
  assert.equal(booksOf(e).value('a / 0').ok, false)
  assert.match(booksOf(e).value('a / (b - 4)').why, /zero/i)
  assert.equal(booksOf(e).n('(a - b) × 2 ÷ 4'), 3)
})

test('money cannot be added to a percentage, nor a monthly amount to a one-off', () => {
  const e = base(['rent', 'money', 900, { per: 'month' }], ['cash', 'money', 100], ['rate', 'percent', 5], ['n', 'count', 3])
  const v = (f) => booksOf(e).value(f)
  assert.equal(v('cash + rate').ok, false)
  assert.equal(v('cash + rent').ok, false)
  assert.equal(v('cash + n').ok, false)
  assert.equal(say(e, 'cash * rate'), '$5')
  assert.equal(v('cash * n').ok, true)
})

test('a number that depends on itself is refused with the whole circle', () => {
  let e = base(['a', 'money', 1, { formula: 'b + 1' }], ['b', 'money', 1, { formula: 'c' }], ['c', 'money', 5])
  assert.equal(loopIn(e, 'c', 'a'), booksOf(withVariable(e, 'c', { formula: 'a' })).get('c').why)
  assert.match(loopIn(e, 'c', 'a'), /→.*→/)
  assert.equal(loopIn(e, 'c', '7'), null)
})

test('no value is not nought, and nothing ever reads NaN', () => {
  const e = base(['a', 'money', null], ['b', 'money', 5], ['c', 'money', 0, { formula: 'a + b' }])
  assert.equal(booksOf(e).get('c').ok, false)
  assert.match(booksOf(e).get('c').why, /no value/)
  for (const f of ['a', 'c', 'c / b', 'b / 0', 'missing']) assert.doesNotMatch(say(e, f), /NaN|Infinity|undefined/)
})

test('a worked-out number is only as good as its weakest part', () => {
  const e = base(['a', 'money', 1, { evidence: 'observed' }], ['b', 'money', 1, { evidence: 'projection' }], ['c', 'money', 0, { formula: 'a + b', evidence: 'observed' }])
  assert.equal(booksOf(e).get('c').evidence, 'projection')
})

test('a number typed with a dollar sign is money, and stays money when it is cut loose', () => {
  const e = burgerFilm().econ, books = booksOf(e)
  assert.equal(say(e, '$5'), '$5')
  assert.equal(typed(books, 'price'), '$15')
  assert.equal(typed(books, 'profit@base - price'), '-$13.5')
  assert.deepEqual([plainIn('-$13.5'), plainIn(4), plainIn('price')], [{ n: -13.5, money: true }, { n: 4, money: false }, null])
  assert.equal(say(e, '$5 + price'), '$20')
  assert.equal(books.value('margin + $5').ok, false)
  assert.equal(books.value('$5').evidence, 'illustrative')
})

test('scenarios change only what they say, and can be put back', () => {
  let [e, id] = addScenario(burgerFilm().econ, 'Rent doubles')
  e = setNumber(e, 'rent', 3, id)
  assert.equal(say(e, 'profit', id), '$0')
  assert.equal(say(e, 'profit'), '$1.50')
  assert.deepEqual(changes(e, 'base', id).map((c) => c.id).sort(), ['costs', 'margin', 'profit', 'rent'])
  assert.deepEqual(changes(e, 'base', id).filter((c) => c.chosen).map((c) => c.id), ['rent'])
  assert.equal(say(resetNumber(e, 'rent', id), 'profit', id), '$1.50')
  assert.deepEqual(followers(e, 'rent').sort(), ['costs', 'margin', 'profit'])
})

test('the burger: costs, what is left, and the margin', () => {
  const e = burgerFilm().econ
  const s = e.scenarios[0].id
  assert.deepEqual([say(e, 'costs'), say(e, 'profit'), say(e, 'margin')], ['$13.50', '$1.50', '10%'])
  assert.deepEqual([say(e, 'costs', s), say(e, 'profit', s), say(e, 'margin', s)], ['$14.75', '$0.25', '≈1.67%'])
  assert.equal(say(e, 'ingredients@' + s + ' - ingredients@base'), '$1.25')
})

test('one price changed reaches every scene: $16, then a loss at $12', () => {
  for (const [price, first, second] of [[16, '$2.50', '$1.25'], [12, '\u2212$1.50', '\u2212$2.75']]) {
    const sb = priced(price), e = sb.econ, s = e.scenarios[0].id
    assert.deepEqual([say(e, 'profit'), say(e, 'profit', s)], [first, second])
    // Nothing on screen still says fifteen: every amount is read from the price.
    for (const o of sb.scenes.flatMap((x) => x.objects)) for (const w of [o.text, o.label, o.title, o.value, o.total, o.item, ...(o.items ?? o.lines ?? []).flatMap((i) => [i.name, i.value])]) assert.ok(typeof w !== 'number' && !/15|\d+\.\d\d/.test(w ?? ''), String(w))
    assert.ok(usedIn(e, sb.scenes, 'price').map((u) => u.scene).filter((x, i, l) => l.indexOf(x) === i).length === sb.scenes.length)
    for (const [o, sc] of breakdowns(sb)) {
      const p = partsOf(o, booksOf(e), sc)
      assert.equal(p.total, price)
      assert.ok(Math.abs(p.lines.reduce((n, l) => n + l.v, 0) + p.rest - price) < 1e-9)
      if (price === 12) assert.ok(problemsIn(o, p).length === 0 || problemsIn(o, p).every((x) => !/NaN/.test(x)))
      for (const v of views) {
        const l = layout(o, v, p, [p], 1200, 860, 1)
        for (const m of [...l.marks.values(), l.bar, l.short].filter(Boolean)) assert.ok(m.w >= 0 && m.h >= 0 && Number.isFinite(m.x + m.y + m.w + m.h), `${v} at ${price}: ${JSON.stringify(m)}`)
        for (const r of l.ribbons) assert.ok(r.h >= 0 && Number.isFinite(r.h + r.y0 + r.y1))
        if (price === 12 && v !== 'waterfall') assert.ok(!l.marks.has('rest'), `${v} draws a leftover that is not there`)
      }
    }
  }
})

test('the bands are the size of the money', () => {
  const sb = burgerFilm(), o = breakdowns(sb).find(([x]) => x.view === 'split')[0], p = partsOf(o, booksOf(sb.econ)), l = layout(o, 'split', p, [p], 1200, 860, 1)
  assert.equal(l.marks.size, 7)
  for (const x of [...p.lines, { id: 'rest', v: p.rest }]) assert.ok(Math.abs(l.marks.get(x.id).h - x.v * l.k) < 1e-6, x.id)
  assert.ok(Math.abs(l.bar.h - 15 * l.k) < 1e-6)
})

test('the same thing carries on: it is where the last scene left it, then moves', () => {
  for (const f of films) for (const tall of [false, true]) {
    const sb = withAspect(f.make(), tall ? '9:16' : '16:9')
    sb.scenes.forEach((s, i) => {
      const prev = edit.before(sb, s.id)
      if (!prev) return
      for (const o of s.objects) {
        const had = prev.objects.find((x) => x.id === o.id && (x.until === undefined || x.until > prev.durationInSeconds))
        if (!had) continue
        const a = stateAt(prev, edit.before(sb, prev.id), had, prev.durationInSeconds, tall).place, b = stateAt(s, prev, o, 0, tall).place
        for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(a[k] - b[k]) < 1e-6, `${f.id} scene ${i + 1}: ${o.id}.${k} jumps from ${a[k]} to ${b[k]}`)
      }
    })
  }
})

test('a moment looks the same however it is reached', () => {
  const sb = burgerFilm()
  const all = (list) => JSON.stringify(list.map((x) => [x.o.id, x.place, x.show, x.gone, x.p]))
  for (const s of sb.scenes) {
    const prev = edit.before(sb, s.id), at = [0.3, 1.7, 2.9]
    const forward = at.map((t) => all(onStage(s, prev, t, false))), back = [...at].reverse().map((t) => all(onStage(s, prev, t, false))).reverse()
    assert.deepEqual(forward, back)
  }
})

test('every film says its numbers are invented, passes the Coach and survives being saved', () => {
  for (const f of films) {
    const sb = f.make(), again = readStoryboard(JSON.stringify(sb))
    assert.ok(again.ok, f.id)
    assert.deepEqual(again.storyboard, JSON.parse(JSON.stringify(sb)))
    assert.equal(sb.scenes.reduce((n, s) => n + s.durationInSeconds, 0), f.seconds, f.id)
    assert.ok(sb.econ.variables.every((v) => v.evidence === 'illustrative' || v.source), f.id)
    for (const s of sb.scenes) assert.equal(s.narrationText, '', `${f.id} must not speak for the author`)
    for (const s of sb.scenes.filter(edit.isEcon)) for (const o of s.objects) { assert.ok(arrivesAt(s, edit.before(sb, s.id), o) < s.durationInSeconds - 0.4, `${f.id}: ${o.id} has no time`) }
    const bad = notesFor(sb).filter((n) => n.text !== 'Put your name on it.') // only its author can
    assert.deepEqual(bad.map((n) => n.text), [], f.id)
    for (const v of sb.econ.variables) for (const sc of ['base', ...sb.econ.scenarios.map((x) => x.id)]) assert.ok(booksOf(sb.econ).get(v.id, sc).ok, `${f.id}: ${v.id}@${sc}`)
  }
})

test('an episode from before economics opens unchanged, and has no numbers', () => {
  const old = JSON.parse(JSON.stringify(demoStoryboard))
  delete old.econ
  const r = parseStoryboard(old)
  assert.ok(r.ok)
  assert.equal(r.storyboard.econ, undefined)
  assert.deepEqual(r.storyboard.scenes, demoStoryboard.scenes)
})

test('a broken file is refused and names what is wrong', () => {
  const sb = JSON.parse(JSON.stringify(burgerFilm()))
  sb.econ.variables[0].value = 'fifteen'
  const r = parseStoryboard(sb)
  assert.equal(r.ok, false)
  assert.ok(r.errors[0].length > 10)
})

test('change one thing: the next scene differs in one number and keeps an outline of the first', () => {
  const sb = burgerFilm(), third = sb.scenes[2], [next, id, sc] = edit.changeOne(sb, third.id, 'labor', 5, 'Dearer labor')
  assert.equal(next.scenes.length, sb.scenes.length + 1)
  assert.equal(next.scenes[3].id, id)
  assert.equal(say(next.econ, 'profit', sc), '$0.50')
  assert.equal(say(next.econ, 'profit'), '$1.50')
  const o = next.scenes[3].objects.find((x) => x.kind === 'breakdown')
  assert.equal(o.ghost, 'base')
  assert.ok(parseStoryboard(next).ok)
  // Nothing moves until there has been time to see where it started.
  const was = stateAt(next.scenes[3], next.scenes[2], o, 0.8, false)
  assert.deepEqual(was.place, stateAt(next.scenes[3], next.scenes[2], o, 0, false).place)
})

test('before and after, following one part, and turning into another shape make ordinary scenes', () => {
  const sb = burgerFilm(), s = sb.scenes[2], o = s.objects.find((x) => x.kind === 'breakdown'), sc = sb.econ.scenarios[0].id
  const [a, ai] = edit.beforeAfter(sb, s.id, 'profit', 'base', sc), bars = a.scenes.find((x) => x.id === ai).objects[0]
  assert.deepEqual(bars.items.map((i) => say(a.econ, i.value)), ['$1.50', '$0.25'])
  const [m] = edit.beforeAfter(sb, s.id, 'price - costs', 'base', sc)
  assert.deepEqual(m.scenes[3].objects[0].items.map((i) => i.value), ['price@base - costs@base', `price@${sc} - costs@${sc}`])
  const [b, bi] = edit.follow(sb, s.id, o.id, 'labor')
  assert.deepEqual(b.scenes.find((x) => x.id === bi).objects.find((x) => x.id === o.id).focus, ['labor'])
  const [c, ci] = edit.turnInto(sb, s.id, o.id, 'waterfall')
  assert.equal(c.scenes.find((x) => x.id === ci).objects.find((x) => x.id === o.id).view, 'waterfall')
  for (const x of [a, b, c]) assert.ok(parseStoryboard(x).ok)
})

test('hold: what is after the playhead waits, what is before it does not', () => {
  const sb = burgerFilm(), s = sb.scenes[4], prev = sb.scenes[3], h = edit.hold(s, 3, 2, prev)
  assert.equal(h.durationInSeconds, s.durationInSeconds + 2)
  for (const o of s.objects) {
    const was = arrivesAt(s, prev, o), now = arrivesAt(h, prev, h.objects.find((x) => x.id === o.id))
    assert.ok(Math.abs(now - (was >= 3 ? was + 2 : was)) < 0.011, `${o.id}: ${was} → ${now}`)
  }
})

test('cutting a scene in two leaves every moment as it was', () => {
  const sb = burgerFilm()
  for (const [i, cut] of [[1, 2.5], [2, 3], [4, 3.4]]) {
    const s = sb.scenes[i], next = splitScene(sb, s.id, cut), [a, b] = [next.scenes[i], next.scenes[i + 1]], prev = sb.scenes[i - 1]
    assert.ok(parseStoryboard(next).ok)
    for (const o of s.objects) {
      for (const t of [cut - 0.4, cut + 1.8]) {
        const want = stateAt(s, prev, o, t, false), first = t < cut, half = (first ? a : b).objects.find((x) => x.id === o.id)
        if (!half) { assert.ok(want.show === 0 || want.gone >= 1, `${o.id} lost at ${t}`); continue }
        const got = stateAt(first ? a : b, first ? prev : a, half, first ? t : t - cut, false)
        for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(want.place[k] - got.place[k]) < 0.02, `scene ${i + 1} ${o.id}.${k} at ${t}: ${want.place[k]} ${got.place[k]}`)
      }
    }
  }
})

test('moving something in a tall video leaves the wide one alone, and the other way round', () => {
  const sb = burgerFilm(), o = sb.scenes[0].objects[0], up = edit.placed({ ...o, keys: [] }, 2, true, { x: 0.2 })
  assert.equal(up.tall.x, 0.2)
  assert.equal(up.x, o.x)
  const wide = edit.placed({ ...o, keys: [] }, 2, false, { y: 0.4 })
  assert.deepEqual([wide.y, wide.tall], [0.4, o.tall])
  const moved = edit.placed({ ...o, keys: [{ at: 1, over: 0.5, ease: 'smooth', x: 0.9 }] }, 2, false, { x: 0.5 })
  assert.deepEqual([moved.x, moved.keys[0].x], [o.x, 0.5])
})

test('lining up, spacing out, grouping, copying and stacking', () => {
  let sb = blankEcon(), s = sb.scenes[0].id, ids = []
  for (const x of [0.2, 0.35, 0.8]) { const [n, id] = edit.addObject(sb, s, 'prop', { x, y: x, w: 0.1, h: 0.1 }); sb = n; ids.push(id) }
  const get = (b) => ids.map((id) => b.scenes[0].objects.find((o) => o.id === id))
  assert.ok(get(edit.aligned(sb, s, ids, 'top', 3)).every((o) => Math.abs(o.y - 0.2) < 1e-6))
  assert.deepEqual(get(edit.aligned(sb, s, ids, 'across', 3)).map((o) => o.x), [0.2, 0.5, 0.8])
  const g = edit.grouped(sb, s, ids.slice(0, 2))
  assert.deepEqual(edit.mates(g.scenes[0], ids[0]), ids.slice(0, 2))
  const [d, made] = edit.duplicateObjects(g, s, ids.slice(0, 2))
  assert.equal(new Set(edit.idsIn(d)).size, 5)
  assert.deepEqual(edit.mates(d.scenes[0], made[0]).sort(), [...made].sort())
  assert.equal(edit.restack(sb, s, ids[0], 'front').scenes[0].objects.at(-1).id, ids[0])
})

test('new things work at once, on the numbers that are there or on ones they bring', () => {
  for (const [name, start] of [['blank', blankEcon()], ['burger', burgerFilm()]]) for (const kind of ['prop', 'tag', 'figure', 'note', 'breakdown', 'bars']) {
    const [sb, id] = edit.addObject(start, start.scenes[0].id, kind)
    assert.ok(parseStoryboard(sb).ok, `${name} ${kind}`)
    const o = sb.scenes[0].objects.find((x) => x.id === id), books = booksOf(sb.econ)
    if ('value' in o) assert.ok(books.value(o.value).ok)
    if (o.kind === 'breakdown') assert.ok(partsOf(o, books).lines.length >= 2 && !partsOf(o, books).why)
    if (name === 'burger') assert.equal(sb.econ.variables.length, start.econ.variables.length)
  }
})

test('copies share their numbers unless they are given their own', () => {
  const sb = burgerFilm(), [own, id] = edit.copyWithOwnNumbers(sb, sb.scenes[2].id)
  const i = own.scenes.findIndex((s) => s.id === id), mine = usedIn(own.econ, [own.scenes[i]], 'price')
  assert.equal(mine.length, 0)
  const copied = own.econ.variables.find((v) => v.id === 'price_2')
  assert.ok(copied)
  const e = setNumber(own.econ, 'price_2', 99), o = own.scenes[i].objects.find((x) => x.kind === 'breakdown')
  assert.equal(partsOf(o, booksOf(e)).total, 99)
  assert.equal(partsOf(sb.scenes[2].objects.find((x) => x.kind === 'breakdown'), booksOf(e)).total, 15)
})

test('another product takes the place of the burger everywhere, words included', () => {
  const sb = edit.swapProduct(burgerFilm(), 'burger', 'coffee', 'Burger', 'Coffee')
  assert.ok(sb.scenes.flatMap((s) => s.objects).filter((o) => o.id === 'burger').every((o) => o.art === 'coffee'))
  assert.doesNotMatch(JSON.stringify([sb.meta.title, sb.econ.variables.map((v) => v.name), sb.scenes.map((s) => s.objects.map((o) => [o.text, o.item, o.title, o.label]))]), /burger/i)
  assert.deepEqual([say(sb.econ, 'profit')], ['$1.50'])
})

test('moments, sounds and timing know the things on an economics scene', () => {
  const sb = burgerFilm(), s = sb.scenes[2], prev = sb.scenes[1], list = momentsOf(s, prev)
  assert.ok(list.filter((m) => m.key.startsWith('part:')).length >= 6)
  const m = list.find((x) => x.key.startsWith('part:') && x.key.endsWith(':labor')), next = retime(s, { [m.key]: 3.3 })
  assert.equal(next.objects.find((o) => o.kind === 'breakdown').lines.find((l) => l.id === 'labor').at, 3.3)
  assert.ok(sceneSchema.safeParse(next).success)
  assert.ok(cuesFor(s, 'cut', prev).length > 3)
  for (const x of sb.scenes) assert.ok(cuesFor(x, 'cut', edit.before(sb, x.id)).every((c) => c.at >= 0 && c.at <= x.durationInSeconds))
})

test('loans: the two car loans, to the cent', () => {
  const s = schedule({ amount: of(30000), rate: of(0.06), months: 48 }), l = schedule({ amount: of(30000), rate: of(0.06), months: 72 })
  const got = [s, l].map((x) => [x.payment, x.interest, x.last].map(num))
  assert.deepEqual(got, [[704.55, 3818.47, 704.62], [497.19, 5797.35, 496.86]])
})
