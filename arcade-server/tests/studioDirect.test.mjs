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
import { bestOf, pickBest, picturesFor, SURE } from '../../src/studio/commons.ts'
import { readLands, unknown } from '../../src/studio/lands.ts'
import { dropSearches, linksOf, picturesIn, swapPicture } from '../../src/studio/links.ts'
import { readAnswer } from '../../src/studio/mend.ts'
import { cityNamed, learnPlaces, placeNamed } from '../../src/studio/places.ts'
import { muster } from '../../src/studio/muster.ts'
import { filmPrompt, promptExample } from '../../src/studio/prompt.ts'
import { allRealms, realm } from '../../src/studio/realms.ts'
import { parseStoryboard } from '../../src/studio/schema.ts'
import { askIn, fits, searchFor, searchIn, waysToAsk } from '../../src/studio/search.ts'

const topo = createRequire(import.meta.url)('world-atlas/countries-110m.json')
const lands = readLands(JSON.parse(readFileSync(new URL('../../public/studio/map/lands.json', import.meta.url), 'utf8')))
const shore = feature(topo, topo.objects.land).features[0]
const countries = feature(topo, topo.objects.countries).features.map((f) => ({ name: f.properties.name, center: geoCentroid(f), zoom: 5 }))
learnPlaces(readFileSync(new URL('../../public/studio/map/places.txt', import.meta.url), 'utf8'))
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

test('every city on Earth is known, in any spelling, and what is not known is said', () => {
  const near = (name, at, around) => { const p = placeNamed(name, countries, around); assert.ok(p && Math.hypot(p.coords[0] - at[0], p.coords[1] - at[1]) < 0.4, `${name} ${p?.coords}`) }
  // The film about Korea that lost its cities, its routes and its ship.
  for (const [n, at] of [['Busan', [129.04, 35.1]], ['Pusan', [129.04, 35.1]], ['Incheon', [126.7, 37.46]], ['Inchon', [126.7, 37.46]], ['Daejeon', [127.38, 36.35]], ['Daegu', [128.6, 35.87]], ['Kaesong', [126.55, 37.97]], ['Osan', [127.07, 37.15]], ['Sinuiju', [124.4, 40.1]], ['Yokohama', [139.6, 35.45]], ['Panmunjom', [126.68, 37.96]], ['Chosin Reservoir', [127.25, 40.48]]]) near(n, at)
  near('Cambridge', [0.12, 52.2]); near('Cambridge', [-71.1, 42.37], [[-71.06, 42.36]])
  assert.equal(cityNamed('Nowhereville upon Nothing'), null)
  const r = readAnswer(JSON.stringify({ meta: { title: 'T' }, scenes: [
    { type: 'map', pins: ['Seoul', 'Busan', 'Grumbleton Pass'], routes: [{ from: 'Seoul', to: 'Busan', by: 'army' }], narrationText: 'In 1950 they had to go south.' },
    { type: 'tabletop', act: 'voyage', ride: 'ship', parts: [{ label: 'Yokohama' }, { label: 'Busan' }], narrationText: 'Ships brought supplies.' },
  ] }), world)
  assert.deepEqual(r.lost, ['Grumbleton Pass'])
  const [m, t] = r.storyboard.scenes
  assert.deepEqual(m.pins.map((p) => p.label), ['Seoul', 'Busan']); assert.equal(m.routes.length, 1)
  assert.ok(m.highlights.some((h) => h.country === 'South Korea' && h.quiet), 'the ground it happens on')
  assert.ok(t.parts.every((p) => p.coords), 'the table never has to look a place up')
  const again = readAnswer(JSON.stringify({ meta: { title: 'T' }, scenes: [{ type: 'map', pins: ['Seoul', 'Grumbleton Pass'], narrationText: 'x' }] }), { ...world, places: { 'Grumbleton Pass': [127, 38] } })
  assert.deepEqual(again.lost, []); assert.equal(again.storyboard.scenes[0].pins.length, 2)
})

test('two countries are two colours, a giant next door is only tinted, and a year is never early', () => {
  const [a, b, c] = read([
    { type: 'map', highlights: ['North Korea', 'South Korea'], pins: ['Seoul'], narrationText: 'Two halves.' },
    { type: 'map', highlights: ['China'], pins: ['Seoul', 'Pyongyang'], narrationText: 'Up to the border.' },
    { type: 'map', empires: [{ name: 'Japanese Empire', years: [1895, 1910, 1937] }], narrationText: 'It grew.' },
  ]).scenes
  assert.deepEqual(a.areas.map((x) => x.label), ['North Korea', 'South Korea']); assert.equal(a.highlights.length, 0)
  assert.ok(b.highlights.find((h) => h.country === 'China').quiet)
  assert.ok(!c.areas[0].lands.some((l) => /Korea/.test(l)), 'Korea was not Japanese in 1895')
})

test('a badge is not a photograph', () => {
  const p = (id, title, credit = 'US Army, Public domain') => ({ id, title, thumb: '', full: '', page: '', credit, licence: 'Public domain', aspect: 1.4, width: 1600 })
  assert.equal(pickBest('Korean DMZ blue buildings', [p('1', 'JSA Korean DMZ buildings shoulder patch'), p('2', 'Blue buildings in the Korean DMZ')]).id, '2')
  assert.equal(pickBest('Joint Security Area patch', [p('1', 'Joint Security Area patch')]).id, '1')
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

// Wikimedia, as far as these need it: files by name, a search, and articles with a picture at the top.
const file = (title, about = '', [width, height] = [1600, 1200]) => ({ pageid: title.length * 1000 + about.length, title: `File:${title}`, imageinfo: [{ url: `https://upload.wikimedia.org/${title}`, thumburl: `https://upload.wikimedia.org/330px-${title}`, width, height, mime: 'image/jpeg', descriptionurl: 'https://commons.wikimedia.org/x', extmetadata: { LicenseShortName: { value: 'CC0' }, ImageDescription: { value: `<p>${about}</p>` } } }] })
async function wiki({ files = [], found = [], articles = {} }, go) {
  const was = globalThis.fetch, asked = []
  globalThis.fetch = async (url) => {
    const u = new URL(url), q = u.searchParams; asked.push(q.get('gsrsearch') ?? q.get('titles'))
    const pages = u.hostname.startsWith('en.') ? (q.get('titles') ? [q.get('titles')] : []).flatMap((t) => (articles[t] ? [{ title: t, pageimage: articles[t] }] : []))
      : q.get('titles') ? files.filter((f) => q.get('titles').split('|').includes(f.title.replace(/_/g, ' '))) : found.map((f, i) => ({ ...f, index: i + 1 }))
    return { ok: true, json: async () => ({ query: { pages: Object.fromEntries(pages.map((p, i) => [i, p])) } }) }
  }
  try { return [await go(), asked] } finally { globalThis.fetch = was }
}

test('a picture has to show the thing, not only come from its time', async () => {
  // All three went wrong in a real film about Song China.
  assert.ok(fits('Song dynasty bronze cannon', 'Song Dynasty Bronze Printing Plates') < SURE)
  assert.ok(fits('Song dynasty bronze cannon', 'Bronze cannon, Song dynasty') >= SURE)
  assert.ok(fits('Confucius portrait painting Tang dynasty', 'Confucius Tang Dynasty') >= SURE)
  const [none] = await wiki({ found: [file('Song Dynasty Bronze Printing Plates.jpg', 'Two printing blocks. Photo by a visitor')] }, () => bestOf({ words: 'Song dynasty bronze cannon or gunpowder manuscript', about: 'Early Chinese gunpowder weapon' }))
  assert.equal(none, null, 'a hole, and not a wrong picture under a right caption')
  assert.deepEqual(waysToAsk({ words: 'Great Wall or Song dynasty landscape painting Shan shui', about: 'Song Dynasty landscape painting' }), ['Song dynasty landscape painting Shan shui'])
  const [some] = await wiki({ found: [file('Song Dynasty Bronze Printing Plates.jpg')] }, () => picturesFor({ words: 'Song dynasty bronze cannon' }))
  assert.equal(some.length, 1, 'the author may still choose it')
})

test('the picture at the top of the right article comes first, and slivers come last', async () => {
  const lead = file('Huo qiang.jpg', 'A drawing from the Huolongjing'), [p, asked] = await wiki({ files: [lead], articles: { 'Fire lance': 'Huo_qiang.jpg' }, found: [file('Fire lance.jpg')] }, () => bestOf({ words: 'fire lance', article: 'Fire lance' }))
  assert.equal(p.title, 'Huo qiang'); assert.ok(asked.includes('Fire lance'))
  const scroll = file('Along the River During the Qingming Festival.jpg', '', [30000, 1300]), part = file('Along the River During the Qingming Festival, detail.jpg', '', [1800, 1200])
  assert.equal(pickBest('Along the River During the Qingming Festival', [scroll, part].map((f) => ({ id: f.title, title: f.title.slice(5, -4), width: f.imageinfo[0].width, aspect: f.imageinfo[0].width / f.imageinfo[0].height }))).title.endsWith('detail'), true)
  const link = searchFor('fire lance', { article: 'Fire lance', about: 'An early gun' })
  assert.deepEqual(askIn(link), { words: 'fire lance', article: 'Fire lance', about: 'An early gun' })
})

test('nobody looks at an empty stage, and lists come in order', () => {
  const long = 'If you memorized enough Confucian texts and wrote killer essays, even a farmer could technically get a government job, which made China a true meritocracy.'
  const [v, m, voyage, many] = read([
    { type: 'versus', layout: 'tape', left: { label: 'Song Bureaucracy' }, right: { label: 'Feudal Europe' }, rows: [{ label: 'Song China', left: 'Exam', right: 'Birth' }, { label: 'How you get in', left: 'Essays', right: 'Castle' }, { label: 'Result', left: 'Merit', right: 'Feudalism' }], narrationText: long },
    { type: 'map', headline: 'The rice upgrade', routes: [{ from: 'Hanoi', to: 'Hangzhou', by: 'ship', label: 'Champa rice', when: 'Champa rice' }], note: 'yum', noteWhen: 'Champa rice', narrationText: 'Next came the real secret weapon, because China got its hands on a fast-ripening, drought-resistant crop from Vietnam called Champa rice.' },
    { type: 'tabletop', act: 'voyage', parts: [{ label: 'Hangzhou', note: 'silk and porcelain' }, { label: 'Calicut' }], narrationText: 'Chinese ships, which were giant sailing ships with many masts, packed up silk and porcelain in Hangzhou.' },
    { type: 'framedClip', find: [{ find: 'Aurelian', article: 'Aurelian', when: 'emperor' }, { find: 'Palmyra', when: 'desert city' }], narrationText: 'A new emperor looked east at a rich desert city.' },
  ]).scenes
  const rows = v.rows.map((r) => r.at); assert.deepEqual(rows, [...rows].sort((a, b) => a - b)); assert.ok(rows[0] <= 1.3 && rows[2] < v.durationInSeconds * 0.75)
  assert.deepEqual(v.rows.map((r) => r.label), ['', 'How you get in', 'Result'], 'the name of a side is not what is compared')
  const [r] = m.routes; assert.ok(r.at <= m.durationInSeconds * 0.35 && r.at + r.takes < m.durationInSeconds); assert.ok((m.pins[0].at ?? 0) < r.at, 'it leaves from somewhere')
  assert.ok(m.layers[0].start > 3 && m.layers[0].start <= m.durationInSeconds - 2.3, 'the note waits for its words, and can be read')
  assert.ok((voyage.parts[0].at ?? 0) <= 0.6)
  assert.equal(many.type, 'photos'); assert.equal(many.items.length, 2); assert.ok(many.items[1].at > 0.5); assert.equal(askIn(many.items[0].mediaUrl).article, 'Aurelian')
})

test('an empire told by its first and last year shows what happened in between', () => {
  const [s] = read([{ type: 'map', headline: 'Meet the Song', empires: [{ name: 'Song Dynasty', years: [960, 1127, 1279] }], narrationText: 'The Song ruled for three hundred years and lost the north halfway.' }]).scenes, [a] = s.areas
  assert.deepEqual([a.year, ...a.steps.map((x) => x.year)], [960, 979, 1127])
  assert.ok(a.steps[1].drop.includes('Henan, China'), 'the north is lost in 1127')
})

test('the pictures of a film can be looked over and swapped, credit and all', () => {
  const sb = read([{ type: 'framedClip', find: 'Mehmed II portrait', caption: 'Mehmed II', narrationText: 'Him.' }, { type: 'photos', items: [{ find: 'a wall' }, { find: 'a gun' }], narrationText: 'Two things.' }, { type: 'credits', sources: ['A book'] }])
  const list = picturesIn(sb); assert.deepEqual(list.map((p) => p.words), ['Mehmed II portrait', 'a wall', 'a gun'])
  const first = swapPicture(sb, list[0].n, { url: 'media:one', name: 'One', type: 'image', aspect: 1.5, credit: 'Ann, CC0' }), then = swapPicture(first, list[0].n, { url: 'media:two', name: 'Two', type: 'image', aspect: 0.8, credit: 'Bob, CC0' })
  assert.deepEqual([then.scenes[0].mediaUrl, then.scenes[0].sourceLabel, then.scenes[0].aspect], ['media:two', 'Bob, CC0', 0.8])
  const sources = then.scenes.at(-1).sources; assert.ok(sources.some((x) => x.endsWith('Bob, CC0')) && !sources.some((x) => x.includes('Ann')) && sources.includes('A book'))
  const gun = swapPicture(sb, list[2].n, { url: 'media:gun', name: 'Gun', type: 'image', credit: 'C' }).scenes[1].items; assert.equal(gun[1].mediaUrl, 'media:gun'); assert.notEqual(gun[0].mediaUrl, 'media:gun')
})
