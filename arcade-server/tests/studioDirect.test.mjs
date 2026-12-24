// A chatbot gives names and plain words; Movy stages them. These hold what it
// must get right: everything in frame, ships on water, empires in their own
// lands, armies that stand somewhere, and pictures that are looked for.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { geoCentroid, geoContains } from 'd3-geo'
import { feature } from 'topojson-client'
import { battles } from '../../src/studio/battles.ts'
import { fieldAt, restOf } from '../../src/studio/battle.ts'
import { pickBest } from '../../src/studio/commons.ts'
import { readLands, unknown } from '../../src/studio/lands.ts'
import { dropSearches, linksOf } from '../../src/studio/links.ts'
import { readAnswer } from '../../src/studio/mend.ts'
import { muster } from '../../src/studio/muster.ts'
import { filmPrompt, promptExample } from '../../src/studio/prompt.ts'
import { allRealms, realm } from '../../src/studio/realms.ts'
import { parseStoryboard } from '../../src/studio/schema.ts'
import { searchFor, searchIn } from '../../src/studio/search.ts'

const topo = createRequire(import.meta.url)('world-atlas/countries-110m.json')
const lands = readLands(JSON.parse(readFileSync(new URL('../../public/studio/map/lands.json', import.meta.url), 'utf8')))
const shore = feature(topo, topo.objects.land).features[0]
const countries = feature(topo, topo.objects.countries).features.map((f) => ({ name: f.properties.name, center: geoCentroid(f), zoom: 5 }))
const world = { countries, land: shore.geometry.coordinates, lands }
const read = (scenes, meta = {}) => { const r = readAnswer(JSON.stringify({ meta: { title: 'T', ...meta }, scenes }), world); assert.ok(r.ok, r.error); assert.ok(parseStoryboard(structuredClone(r.storyboard)).ok); return r.storyboard }

test('every old empire is made of land the map knows', () => {
  let n = 0
  for (const [name, spans] of allRealms) for (const [year, list] of spans) { n++; assert.deepEqual(unknown(lands, list.split('|')), [], `${name} ${year}`) }
  assert.ok(n > 40)
  assert.ok(realm('the Ottoman Empire', 1481)); assert.equal(realm('Empire of Nowhere', 1481), null)
})

test('places given by name are found, and everything is in the frame', () => {
  const [m] = read([{ type: 'map', camera: 'follow', headline: 'The road', pins: ['Venice', { label: 'Constantinople' }], routes: [{ from: 'Venice', to: 'Constantinople', by: 'ship' }], narrationText: 'From Venice they sailed to Constantinople.' }]).scenes
  const at = Object.fromEntries(m.pins.map((p) => [p.label, p.coords]))
  assert.ok(Math.abs(at.Venice[0] - 12.3) < 1 && Math.abs(at.Venice[1] - 45.4) < 1)
  assert.ok(Math.abs(at.Constantinople[0] - 29) < 1 && Math.abs(at.Constantinople[1] - 41) < 1)
  assert.equal(m.camera, 'follow')
})

test('a ship goes round the land and not over it', () => {
  const [m] = read([{ type: 'map', routes: [{ from: 'Lisbon', to: 'Goa', traveller: 'ship' }], narrationText: 'They sailed from Lisbon to Goa.' }]).scenes
  const r = m.routes[0], line = [r.from, ...r.via, r.to]
  assert.ok(r.via.length >= 3)
  let over = 0, all = 0
  for (let i = 1; i < line.length; i++) for (let k = 1; k < 10; k++) { const p = [0, 1].map((j) => line[i - 1][j] + (line[i][j] - line[i - 1][j]) * (k / 10)); all++; if (geoContains(shore, p)) over++ }
  assert.ok(over / all < 0.12, `${over} of ${all} on land`)
})

test('an empire by name grows on its own land, and never makes a file that will not open', () => {
  const [m] = read([{ type: 'map', empires: [{ name: 'Roman Empire', years: [-50, 117, 400] }, { name: 'Ottoman Empire', years: [1300, 1481] }], narrationText: 'It grew.' }]).scenes
  assert.equal(m.areas.length, 2)
  for (const a of m.areas) { assert.ok(a.lands.length > 0 && a.steps.length > 0); for (const s of a.steps) assert.ok(s.add.length <= 600) }
})

test('a battle told in words stands on the field, and nobody attacks from another county', () => {
  const s = read([{ type: 'battle', title: 'A siege', year: 1453, field: 'wall', defends: 'City', sides: [{ name: 'City' }, { name: 'Army' }],
    units: [{ id: 'guard', side: 'City', kind: 'foot', label: 'Guard', where: 'on the wall' }, { id: 'guns', side: 'Army', kind: 'guns', label: 'Cannons', where: 'back' }, { id: 'men', side: 'Army', kind: 'foot', label: 'Soldiers', where: 'centre' }],
    phases: [{ title: 'The cannons open up on the wall', moves: [{ unit: 'guns', does: 'fire', target: 'guard' }] }, { title: 'The soldiers run at the wall', moves: [{ unit: 'men', does: 'attack', target: 'guard' }] }], narrationText: 'x' }]).scenes[0]
  assert.equal(s.units.length, 3); assert.equal(s.phases.length, 2)
  for (let k = -1; k < 2; k++) for (const u of fieldAt(s, k < 0 ? 0 : restOf(s, k)).units ?? fieldAt(s, k < 0 ? 0 : restOf(s, k))) assert.ok(u.x >= 0 && u.x <= 1 && u.y >= 0 && u.y <= 1)
  const end = fieldAt(s, restOf(s, 1)), of = (id) => (end.units ?? end).find((u) => (u.id ?? u.unit?.id) === id)
  assert.ok(Math.hypot(of('men').x - of('guard').x, of('men').y - of('guard').y) < 0.35)
  assert.ok(s.ground.length > 0, 'there is a wall')
})

test('a battle that somebody laid out by hand is left alone', () => {
  for (const b of battles) { const s = b.scene(), was = structuredClone(s); muster(s); assert.deepEqual(s, was) }
})

test('pictures travel as words, and a search that finds nothing leaves them behind', () => {
  assert.equal(searchIn(searchFor('siege of  Vienna')), 'siege of Vienna')
  assert.equal(searchIn('https://commons.wikimedia.org/wiki/File:A.jpg'), null)
  const sb = read([{ type: 'framedClip', find: 'Mehmed II portrait', narrationText: 'This is him.' }])
  const [link] = linksOf(sb); assert.equal(searchIn(link), 'Mehmed II portrait')
  const lost = dropSearches(sb, [link]).scenes[0]
  assert.deepEqual([lost.mediaUrl, lost.mediaName, lost.caption], ['', 'Mehmed II portrait', 'Find: Mehmed II portrait'])
  assert.equal(pickBest('x', []), null)
})

test('the prompt asks for names, and its own example comes back whole', () => {
  const p = filmPrompt('How the Ottomans took Constantinople', 4, 'history', 'I know about the ships over the hill')
  for (const w of ['How the Ottomans took Constantinople', '4 minutes', 'ships over the hill', 'Ottoman Empire']) assert.ok(p.includes(w), w)
  const r = readAnswer(JSON.stringify(promptExample), world); assert.ok(r.ok); assert.equal(r.mended, 0)
  const again = readAnswer(JSON.stringify(r.storyboard), world); assert.deepEqual(again.storyboard, r.storyboard, 'a film made here is not staged twice')
})
