// Territories made of real provinces: finding, joining, growing, dating.
import assert from 'node:assert/strict'
import { geoArea, geoContains } from 'd3-geo'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { splitScene } from '../../src/studio/actions.ts'
import { inked, ringOf } from '../../src/studio/land.ts'
import { heartOf, held, landAt, landIds, landInside, landNames, readLands, roomIn, searchLands, unknown, withLand } from '../../src/studio/lands.ts'
import { notesFor as coach } from '../../src/studio/notes.ts'
import { momentsOf } from '../../src/studio/moments.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { cuesFor, readYear, stepSpan, stepTimes, yearAt, yearName } from '../../src/studio/sound.ts'

const read = (f) => JSON.parse(readFileSync(new URL(`../../public/studio/map/${f}.json`, import.meta.url), 'utf8'))
const lands = readLands(read('lands'))
const area = (more) => ({ label: 'X', lands: [], points: [], steps: [], style: 'held', overSea: false, ...more })

test('the world is covered, once, by named land', () => {
  assert.ok(lands.all.length > 3000)
  assert.ok(lands.all.every((l) => l.name && l.country && l.shape.length))
  assert.equal(new Set(lands.all.map((l) => l.full)).size, lands.all.length, 'every name means one place')
  for (const [name, at] of [['Paris', [2.35, 48.86]], ['Beijing', [116.4, 39.9]], ['Cairo', [31.2, 30.0]], ['Boston', [-71.1, 42.35]], ['Cusco', [-71.97, -13.5]]]) assert.ok(landAt(lands, at), name)
  assert.equal(landAt(lands, [-77.5, 37.5]).full, 'Virginia, United States of America')
  assert.equal(landAt(lands, [-40, 30]), undefined)
  // Every country the map can light up can also be held.
  const world = JSON.parse(readFileSync(new URL('../../node_modules/world-atlas/countries-50m.json', import.meta.url), 'utf8'))
  const missing = unknown(lands, world.objects.countries.geometries.map((g) => g.properties.name))
  assert.ok(missing.length <= 2, missing.join(', '))
})

test('names go to land and back', () => {
  for (const names of [['France'], ['Mongolia', 'Virginia, United States of America'], ['Scotland']]) {
    const ids = landIds(lands, names)
    assert.ok(ids.length)
    assert.deepEqual(landIds(lands, landNames(lands, ids)), ids)
  }
  assert.deepEqual(landNames(lands, landIds(lands, ['france'])), ['France'])
  assert.deepEqual(landIds(lands, ['USA']), landIds(lands, ['United States of America']))
  assert.deepEqual(unknown(lands, ['France', 'Atlantis']), ['Atlantis'])
  assert.equal(searchLands(lands, 'mongolia')[0].token, 'Mongolia')
  assert.equal(searchLands(lands, 'usa')[0].token, 'United States of America')
  assert.ok(searchLands(lands, 'virgin').some((x) => x.token === 'Virginia, United States of America'))
  assert.deepEqual(searchLands(lands, 'x'), [])
})

test('land joins into one clean shape', () => {
  for (const names of [['France'], ['Mongolia', 'China'], ['Russia', 'China', 'Mongolia', 'Kazakhstan', 'Iran']]) {
    const s = lands.shapeOf(landIds(lands, names))
    // Wound the right way: one that is not covers the whole world.
    for (const p of s.fill) assert.ok(geoArea({ type: 'Polygon', coordinates: p.map((r) => r.pts) }) < 2, names.join())
    assert.ok(geoContains({ type: 'MultiPolygon', coordinates: s.fill.map((p) => p.map((r) => r.pts)) }, s.hearts[0]), 'its name sits on it')
    assert.ok(s.points.length > 20)
  }
  // Its border is where it meets other land, not its own inner lines or the sea.
  const near = (s, at, by) => s.some((l) => l.pts.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < by))
  const france = lands.shapeOf(landIds(lands, ['France']))
  assert.ok(near(france.edge, [7.6, 48.1], 0.4), 'the Rhine')
  assert.ok(!near(france.edge, [-4.5, 48.4], 1) && near(france.shore, [-4.5, 48.4], 0.6), 'Brest')
  assert.ok(!near(france.edge, [2.35, 47], 1), 'nothing in the middle')
  assert.equal(lands.shapeOf(landIds(lands, ['Iceland'])).edge.length, 0)
})

test('a rough ring means the land inside it', () => {
  const ohio = landNames(lands, landInside(lands, [[-95, 32], [-82, 34], [-72, 46], [-90, 48]]))
  assert.ok(ohio.includes('Ohio, United States of America') && ohio.includes('Illinois, United States of America'), ohio.join())
  assert.ok(!ohio.some((n) => /Florida|Texas|Virginia, U.*West/.test(n)))
  // A dab on one province is that province.
  assert.deepEqual(landNames(lands, landInside(lands, [[-99, 31], [-98.8, 31], [-98.9, 31.2]])), ['Texas, United States of America'])
  assert.deepEqual(landInside(lands, [[-40, 30], [-39, 30], [-39, 31]]), [])
})

test('territories change in steps', () => {
  let a = area({ lands: ['Mongolia'], steps: [{ add: ['China'], drop: [] }, { add: [], drop: ['Mongolia'] }] })
  const [m, c] = [['Mongolia'], ['China']].map((n) => landIds(lands, n))
  assert.deepEqual(held(lands, a).map((x) => x.length), [m.length, m.length + c.length, c.length])
  const virginia = landIds(lands, ['Virginia, United States of America']), tibet = landIds(lands, ['Xizang, China']).length ? landIds(lands, ['Xizang, China']) : [c[0]]
  a = withLand(lands, a, 0, tibet, false)
  assert.equal(held(lands, a)[1].length, m.length + c.length - tibet.length)
  a = withLand(lands, a, 0, tibet, true)
  assert.deepEqual(a.steps[0].add, ['China'], 'a whole country is one word again')
  a = withLand(lands, a, 1, virginia, true)
  assert.deepEqual(a.steps[1].add, ['Virginia, United States of America'])
  a = withLand(lands, a, 1, m, true)
  assert.deepEqual(a.steps[1].drop, [], 'land not lost after all')
  a = withLand(lands, a, -1, m, false)
  assert.deepEqual(a.lands, [])
})

test('the year runs from one change to the next', () => {
  const s = blankScene('map', { durationInSeconds: 12, areas: [{ label: 'Rome', lands: ['Italy'], year: -44, at: 1, steps: [{ year: 14, add: ['France'], at: 4 }, { year: 117, add: ['Romania'], at: 8 }] }] })
  assert.deepEqual([0, 1, 4, 8, 12].map((t) => yearAt(s, t)), [-44, -44, 14, 117, 117])
  for (let t = 0, last = -44; t <= 12; t += 0.1) { const y = yearAt(s, t); assert.ok(y >= last); last = y }
  assert.deepEqual(momentsOf(s).filter((m) => m.key.startsWith('areas:')).map((m) => [m.name, m.at]), [['Land: Rome', 1], ['Rome, 14 CE', 4], ['Rome, 117 CE', 8]].sort((x, y) => x[1] - y[1]))
  assert.equal(cuesFor(s, 'cut').filter((c) => c.sound === 'scratch').length, 3)
  const moved = momentsOf(s).find((m) => m.name === 'Rome, 117 CE').put(s, 9.5)
  assert.equal(moved.areas[0].steps[1].at, 9.5)
  // Left alone, the steps share the scene, in order and inside it.
  for (const n of [1, 5, 24]) {
    const b = blankScene('map', { durationInSeconds: 10, areas: [{ lands: ['Italy'], label: '', steps: Array.from({ length: n }, (_, i) => ({ year: i })) }] }), t = stepTimes(b, 0)
    assert.ok(t.every((x, i) => x > 0 && x <= 10 && (!i || x >= t[i - 1]) && stepSpan(t, i) > 0.3))
  }
  assert.equal(yearAt(blankScene('map'), 2), null)
  assert.deepEqual(['1206', '44 BC', '-44', '476 AD', 'AD 79', '', 'soon', '9999'].map(readYear), [1206, -44, -44, 476, 79, undefined, null, null])
  assert.deepEqual([-44, 79, 1206].map(yearName), ['44 BCE', '79 CE', '1206'])
})

test('older maps open, and a cut keeps the change on its own side', () => {
  const old = parseStoryboard({ scenes: [{ type: 'map', focusCoords: [0, 0], durationInSeconds: 4, areas: [{ label: 'New France', points: [[-90, 30], [-80, 30], [-80, 45]] }] }] }).storyboard.scenes[0]
  assert.deepEqual([old.areas[0].lands, old.areas[0].steps, old.areas[0].style, old.water, yearAt(old, 2)], [[], [], 'held', false, null])
  const { storyboard } = parseStoryboard({ scenes: [{ id: 'm', type: 'map', focusCoords: [0, 0], durationInSeconds: 10, areas: [{ label: 'R', lands: ['Italy'], steps: [{ year: 1, at: 2 }, { year: 2, at: 7 }] }] }] })
  const [a, b] = splitScene(storyboard, 'm', 5).scenes
  assert.deepEqual([a.areas[0].steps.map((s) => s.at), b.areas[0].steps.map((s) => s.at)], [[2], [0, 2]])
  const back = parseStoryboard({ scenes: [{ type: 'map', focusCoords: [0, 0], durationInSeconds: 8, areas: [{ label: 'R', lands: ['Italy'], year: 1800, steps: [{ year: 1700, add: ['France'] }] }] }] }).storyboard
  assert.ok(coach(back).some((n) => /backwards/.test(n.text)))
})

test('a border drawn by hand is a pen line, always the same one', () => {
  const ring = [[-95, 32], [-82, 34], [-72, 46], [-90, 48]], a = inked(ring)
  assert.deepEqual(a, inked(ring))
  assert.ok(a.length > 60)
  assert.ok(Math.abs(geoArea(ringOf(a)) / geoArea(ringOf(ring)) - 1) < 0.15, 'about as large as it was drawn')
  assert.ok(roomIn(a, heartOf([[a]])[1])[1] - roomIn(a, heartOf([[a]])[1])[0] > 10)
})

test('rivers and lakes are there', () => {
  const w = read('water').objects
  for (const [set, name] of [['rivers', 'Nile'], ['rivers', 'Amazonas'], ['lakes', 'Lake Superior'], ['lakes', 'Lake Victoria']]) assert.ok(w[set].geometries.some((g) => g.properties.name === name), name)
})
