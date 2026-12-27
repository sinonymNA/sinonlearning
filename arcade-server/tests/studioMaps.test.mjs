// The map engine: dates, the clock, colours, label places, holders, cuts,
// fronts, figures, the atlas and border files.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { splitScene } from '../../src/studio/actions.ts'
import { plateOf, readAtlas, withCuts, withPlate } from '../../src/studio/atlas.ts'
import { areaFrom, findBorders, readBorders } from '../../src/studio/borders.ts'
import { areaAt, dateAt, frontMoves, frontTimes, HIDDEN, pinAt, routeAt, routeSpan, stepTimes } from '../../src/studio/clock.ts'
import { creditsOf } from '../../src/studio/credits.ts'
import { cutWeb, topoOf, webOf } from '../../src/studio/cut.ts'
import { dateOf, partsOf, readYear, yearName } from '../../src/studio/dates.ts'
import { bands, bandOf, figureName, placed, readFigures } from '../../src/studio/figures.ts'
import { breakUp, holdings } from '../../src/studio/holders.ts'
import { evenly } from '../../src/studio/land.ts'
import { landIds, readLands, unknown } from '../../src/studio/lands.ts'
import { momentsOf } from '../../src/studio/moments.ts'
import { mapColors, mix, unlike, WASH } from '../../src/studio/palette.ts'
import { aroundPoint, clash, place } from '../../src/studio/place.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { themes } from '../../src/studio/themes.ts'

const topo = JSON.parse(readFileSync(new URL('../../public/studio/map/lands.json', import.meta.url), 'utf8'))
const lands = readLands(topo)
const board = (more) => { const r = parseStoryboard({ meta: { title: 'T' }, scenes: [{ ...blankScene('map'), id: 'm', durationInSeconds: 12, pins: [], routes: [], highlights: [], ...more }] }); assert.ok(r.ok, r.errors?.join('; ')); return r.storyboard }
const map = (more) => board(more).scenes[0]

test('dates are read as people write them, and written back', () => {
  for (const [text, name] of [['7 December 1941', '7 Dec 1941'], ['June 6, 1944', '6 June 1944'], ['Dec 1941', 'Dec 1941'], ['1941', '1941'], ['44 BC', '44 BCE'], ['15 Mar 44 BCE', '15 Mar 44 BCE']]) assert.equal(yearName(readYear(text)), name, text)
  assert.ok(readYear('June 1944') < readYear('6 June 1944') && readYear('6 June 1944') < readYear('7 June 1944') && readYear('31 Dec 1944') < 1945)
  assert.ok(readYear('14 Mar 44 BC') < readYear('15 Mar 44 BC'))
  for (let m = 0; m < 12; m++) for (const d of [0, 1, 15, 28]) for (const y of [-218, 1, 1812]) { const p = partsOf(dateOf(y, m, d)); assert.deepEqual([p.year, p.month, p.day ?? 0], [y, m, d]) }
  assert.equal(readYear('soon'), null)
})

test('one clock runs through everything on the map, in order', () => {
  const s = map({ pins: [{ label: 'B', coords: [0, 0], year: 1914 }], routes: [{ from: [0, 0], to: [5, 5], year: 1916 }], areas: [{ label: 'A', lands: ['France'], year: 1900, steps: [{ year: 1918, add: ['Belgium'] }] }] })
  const t = [areaAt(s, 0), pinAt(s, 0), routeAt(s, 0), stepTimes(s, 0)[0]]
  assert.deepEqual([...t].sort((a, b) => a - b), t)
  let last = -Infinity
  for (let x = 0; x <= 12; x += 0.1) { const y = dateAt(s, x); assert.ok(y >= last, `${x}`); last = y }
  assert.equal(last, 1918)
  assert.equal(dateAt(s, pinAt(s, 0) + 0.1), 1914)
  assert.equal(dateAt(map({}), 3), null)
})

test('land waits for the army that takes it, and the clock waits too', () => {
  const s = map({ areas: [{ label: 'Germany', lands: ['Germany'], year: 1938, steps: [{ year: 1939, add: ['Poland'] }] }], routes: [{ from: [14, 52], to: [20, 52], style: 'army', year: 1939 }] })
  const start = routeAt(s, 0), won = stepTimes(s, 0)[0]
  assert.ok(won > start + 0.5 && won <= start + routeSpan(s, 0) + 0.2, `${start} ${won}`)
  assert.equal(dateAt(s, won), 1939)
})

test('a dated map cut in two tells the same story', () => {
  const b = board({ pins: [{ label: 'P', coords: [0, 0], year: 1910 }, { label: 'Q', coords: [9, 9], year: 1945 }], areas: [{ label: 'A', lands: ['France'], year: 1900, steps: [{ year: 1920, add: ['Spain'] }, { year: 1950, add: ['Italy'] }] }], fronts: [{ label: 'F', points: [[0, 0], [5, 5]], year: 1914, steps: [{ year: 1940, points: [[1, 0], [6, 5]] }] }] })
  const [s] = b.scenes, two = splitScene(b, 'm', 6).scenes
  for (let x = 0.27; x < 12; x += 0.5) {
    if (Math.abs(x - 6) < 0.3) continue
    const shown = (m, t) => { const [i] = [0]; return [pinAt(m, 0) <= t, pinAt(m, 1) <= t, stepTimes(m, i).filter((y) => y <= t).length, frontTimes(m, i).filter((y) => y <= t).length] }
    assert.deepEqual(x < 6 ? shown(two[0], x) : shown(two[1], x - 6), shown(s, x), `at ${x}`)
  }
  assert.ok(pinAt(two[0], 1) >= HIDDEN, 'what comes later is not seen early')
})

test('every look has at least eight colours that can be told apart', () => {
  for (const [id, t] of Object.entries(themes)) {
    const list = mapColors(t)
    assert.ok(list.length >= 8, `${id} ${list.length}`)
    const wash = list.map((c) => mix(t.land, c, WASH))
    wash.forEach((a, i) => wash.slice(0, i).forEach((b) => assert.ok(unlike(a, b) > 0.03, `${id}: ${list[i]}`)))
  }
})

test('labels step aside for one another and stay in the frame', () => {
  const frame = { l: 0, t: 0, r: 1000, b: 600 }, dots = [[100, 100], [130, 110], [150, 130], [980, 590], [500, 300], [515, 310]]
  const items = dots.map(([x, y], i) => ({ key: `${i}`, choices: aroundPoint({ l: x - 10, r: x + 10, t: y - 10, b: y + 10 }, 120, 40, false) }))
  const got = place(items, [{ l: 0, t: 0, r: 400, b: 60 }], frame), boxes = items.map((it) => it.choices[got.get(it.key)])
  boxes.forEach((a, i) => { assert.ok(a.l >= 0 && a.t >= 0 && a.r <= 1000 && a.b <= 600, `${i} leaves`); boxes.slice(0, i).forEach((b, j) => assert.ok(!clash(a, b), `${i} on ${j}`)) })
  assert.deepEqual([...place(items, [], frame, got)], [...place(items, [], frame, got)])
})

test('land has one holder at a time', () => {
  const s = map({ oneHolder: true, areas: [{ label: 'A', lands: ['France', 'Belgium'], year: 1900, steps: [{ year: 1930, add: ['Belgium'] }] }, { label: 'B', lands: ['Germany'], year: 1900, steps: [{ year: 1914, add: ['Belgium'] }] }] })
  const h = holdings(s, lands), be = landIds(lands, ['Belgium']), has = (x) => be.every((i) => x.ids.includes(i)), none = (x) => be.every((i) => !x.ids.includes(i))
  assert.ok(has(h[0][0]) && none(h[1][0]))
  assert.ok(none(h[0][1]) && has(h[1][1]), 'B took it')
  assert.ok(h[0][1].at >= h[1][1].at, 'and A lets go once the colour has come')
  assert.ok(has(h[0].at(-1)) && none(h[1].at(-1)), 'A has it back')
  // A claim or an occupation lies on top of whoever holds the land.
  const over = holdings(map({ oneHolder: true, areas: [{ label: 'A', lands: ['France'] }, { label: 'C', lands: ['France'], style: 'occupied' }] }), lands)
  assert.equal(over[0].length, 1)
})

test('a state breaks into its countries, with nothing left over', () => {
  const s = map({ areas: [{ label: 'Yugoslavia', lands: ['Slovenia', 'Croatia', 'Serbia', 'Montenegro', 'Macedonia', 'Bosnia and Herz.'], year: 1945, source: 'An atlas' }] })
  const parts = breakUp(s, lands, 0, { year: 1991 })
  assert.equal(parts.length, 6)
  assert.ok(parts.every((p) => p.year === 1991 && p.source === 'An atlas'))
  assert.deepEqual(parts.flatMap((p) => landIds(lands, p.lands)).sort((a, b) => a - b), landIds(lands, s.areas[0].lands).sort((a, b) => a - b))
})

test('a line divides land into two halves that fit exactly', () => {
  const web = webOf(topo), size = (l) => { const id = l.shape.reduce((n, p) => n + p.reduce((m, r, k) => m + (k ? -1 : 1) * Math.abs(r.reduce((a, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return a + x * v - u * y }, 0) / 2), 0), 0); return id }
  for (const [line, name, sides] of [[[[-100, 37.5], [-99, 24]], 'Texas, United States of America', ['west', 'east']], [[[141, 50], [145, 50]], 'Sakhalin', ['north', 'south']]]) {
    const old = lands.all.find((l) => l.full === name || l.name === name), cut = readLands(topoOf(cutWeb(web, { line, lands: [old.full] }))), halves = cut.all.filter((l) => l.name.startsWith(`${old.name} (`))
    assert.deepEqual(halves.map((l) => /\((\w+)/.exec(l.name)[1]).sort(), [...sides].sort(), name)
    assert.ok(Math.abs(halves.reduce((n, l) => n + size(l), 0) / size(old) - 1) < 1e-3, name)
    assert.equal(cut.all.length, lands.all.length + 1)
    // An episode that already held the whole still finds both halves.
    assert.equal(landIds(cut, [old.full]).length, 2)
  }
  assert.equal(readLands(topoOf(cutWeb(web, { line: [[-40, 30], [-38, 31]] }))).all.length, lands.all.length, 'a line in the sea divides nothing')
})

test('a front moves in order, and each move is a moment', () => {
  const s = map({ fronts: [{ label: 'West', points: [[0, 50], [6, 49]], year: 1914, steps: [{ year: 1916, points: [[1, 50], [7, 49]] }, { year: 1918, points: [[4, 51], [8, 49]] }] }] })
  const t = frontTimes(s, 0), moves = frontMoves(s, 0)
  moves.forEach(([from, to], k) => { assert.equal(to, t[k], 'it is there on its date'); assert.ok(from < to && from >= (moves[k - 1]?.[1] ?? 0)); assert.equal(Math.round(dateAt(s, to)), s.fronts[0].steps[k].year) })
  const undated = map({ fronts: [{ label: 'W', points: [[0, 50], [6, 49]], steps: [{ at: 3, points: [[1, 50], [7, 49]] }] }] })
  assert.equal(frontMoves(undated, 0)[0][0], 3)
  assert.ok(t[0] < t[1] && t[1] < 12)
  assert.equal(momentsOf(s).filter((m) => m.key.startsWith('fronts:')).length, 3)
  const line = evenly([[0, 0], [1, 0], [10, 0]], 11)
  line.forEach((p, i) => assert.ok(Math.abs(p[0] - i) < 1e-6))
})

test('figures are read from a pasted table', () => {
  const { items, unit } = readFigures('Country\tTrack\nFrance\t38,000\n"Germany", $51.5 million\nUnited Kingdom: 32 000\nSpain | 12%\n\nnothing here')
  assert.deepEqual(items, [{ land: 'France', value: 38000 }, { land: 'Germany', value: 51.5e6 }, { land: 'United Kingdom', value: 32000 }, { land: 'Spain', value: 12 }])
  assert.ok(['$', '%'].includes(unit))
  assert.deepEqual([figureName(38000), figureName(38000, '', true), figureName(1234567, '$'), figureName(4.25, '%')], ['38,000', '38k', '$1.2m', '4.3%'])
  for (const v of [[3, 97], [1200, 51000], [0.2, 0.9], [5], [-4, 30]]) { const b = bands(v); assert.ok(b.length <= 7 && b[0] <= Math.min(...v) && bandOf(b, Math.max(...v)) === b.length - 1, `${v}: ${b}`) }
  const f = map({ figures: { items: [{ land: 'Spain', value: 1 }, { land: 'Atlantis', value: 9 }, { land: 'France', value: 5 }], source: 'The census' } })
  assert.deepEqual(placed(f.figures, lands).map((x) => x.land), ['France', 'Spain'])
  assert.ok(creditsOf(board(f)).includes('Figures: The census'))
})

test('the atlas keeps a territory with its source and its cuts', () => {
  const s = map({ areas: [{ label: 'West', lands: ['Texas (west), United States of America'], year: 1846, at: 3, source: 'Book, p. 9' }], cuts: [{ line: [[-100, 37.5], [-99, 24]] }] })
  const p = plateOf(s.areas[0], s.cuts), kept = readAtlas(JSON.stringify(withPlate(withPlate([], p), p)))
  assert.equal(kept.length, 1)
  assert.equal(kept[0].area.at, undefined)
  assert.equal(kept[0].area.source, 'Book, p. 9')
  assert.equal(withCuts(s.cuts, kept[0].cuts).length, 1)
  assert.equal(plateOf({ ...s.areas[0], lands: ['France'] }, s.cuts).cuts.length, 0)
  assert.deepEqual([readAtlas(null), readAtlas('{nonsense'), readAtlas('[{"area":7}]')], [[], [], []])
  assert.ok(creditsOf(board(s)).includes('Borders: Book, p. 9'))
})

test('a border file becomes territories that grow', () => {
  const ring = (w, s, e, n) => [[[w, s], [e, s], [e, n], [w, n], [w, s]]], f = (Name, FromYear, ToYear, ...r) => ({ type: 'Feature', properties: { Name, FromYear, ToYear }, geometry: { type: 'MultiPolygon', coordinates: r } })
  const iberia = ring(-10, 35.8, 3.4, 43.6), france = ring(-5.5, 42.4, 8.4, 51.2)
  const all = readBorders(JSON.stringify({ type: 'FeatureCollection', features: [f('Test Empire', 1500, 1550, iberia), f('Test Empire', 1551, 1600, iberia), f('Test Empire', 1601, 1700, iberia, france), f('Other', -50, 20, france), { type: 'Feature', properties: {}, geometry: null }] }))
  assert.equal(all.length, 4)
  const [found] = findBorders(all, 'test')
  assert.deepEqual([found.from, found.to, found.entries.length], [1500, 1700, 3])
  const a = areaFrom(lands, found, 'my file')
  assert.deepEqual([a.year, a.steps.length, a.steps[0].year, a.steps[0].drop.length], [1500, 1, 1601, 0], 'the same borders twice are one entry')
  assert.ok(landIds(lands, a.lands).length > 20)
  assert.deepEqual(unknown(lands, [...a.lands, ...a.steps[0].add]), [])
  assert.ok(landIds(lands, a.steps[0].add).some((i) => lands.all[i].country === 'France'))
  assert.equal(areaFrom(lands, found, '', [1610, 1650]).steps.length, 0)
  assert.equal(findBorders(all, 'other')[0].from, -50)
  board({ areas: [a] })
  assert.throws(() => readBorders('not json'))
})
