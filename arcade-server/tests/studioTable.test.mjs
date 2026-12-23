// The tabletop scenes: true shares, clocks, labels that stay put, and the way
// from a chatbot's file to a film.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readAnswer } from '../../src/studio/mend.ts'
import { momentsOf } from '../../src/studio/moments.ts'
import { moneyExample, partnerPrompt, promptExample } from '../../src/studio/prompt.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { cuesFor } from '../../src/studio/sound.ts'
import { camAt, camFor, figure, roomFor, seen, sharesOf, stageAt, tableTimes, turns } from '../../src/studio/table/acts.ts'
import { tableNotes } from '../../src/studio/table/check.ts'
import { tableExamples } from '../../src/studio/table/examples.ts'
import { tableFilm } from '../../src/studio/table/film.ts'
import { charted, detailOf, onLeg, stopAt } from '../../src/studio/table/chart.ts'
import { groundFor, musterOf, winnerOf } from '../../src/studio/table/history.ts'
import { standing } from '../../src/studio/table/standing.ts'
import { headFor, lookOfTable, tagsFor } from '../../src/studio/table/labels.ts'
import { looks } from '../../src/studio/table/looks.ts'
import { acts, lookIds } from '../../src/studio/table/schema.ts'
import { between, boundsOf, folkFor, sawAt, thingFor, thingIds, things } from '../../src/studio/table/things.ts'
import { feature } from 'topojson-client'
import { contrast } from '../../src/studio/tidy.ts'
import { fontPairs } from '../../src/studio/themes.ts'

const made = (scene) => blankScene('tabletop', { parts: [], invented: true, ...scene }), all = tableExamples.map((e) => made(e.scene)), shapes = [[1920, 1080], [1080, 1920], [1080, 1080]]
const area = (line) => Math.abs(line.reduce((n, [x, y], i) => { const [a, b] = line[(i + 1) % line.length]; return n + x * b - a * y }, 0)) / 2

test('a slice is its true share, in a pie and in strips', () => {
  const s = made({ act: 'split', thing: 'burger', parts: [{ label: 'A', amount: 13.5 }, { label: 'B', amount: 1.5, keep: true }] }), g = stageAt(s, 8, 16 / 9)
  assert.deepEqual(g.pieces.map((p) => Math.round((p.cut[1] - p.cut[0]) * 1000) / 1000).sort(), [0.1, 0.9]) // $1.50 of $15 is a tenth of the circle
  assert.equal(sharesOf(s).sum, 15)
  // A square sawn at a tenth of its front leaves a tenth of its area on the left.
  const square = { name: '', words: '', cut: 'strips', parts: [{ kind: 'flat', z: 0, deep: 1, color: '#fff', line: [[-1, 0], [1, 0], [1, 2], [-1, 2]] }] }
  assert.ok(Math.abs(sawAt(square, 0.1) - -0.8) < 1e-6)
  assert.ok(Math.abs(area(between(square.parts[0].line, -1, sawAt(square, 0.1))) - 0.4) < 1e-6)
  for (const id of thingIds.filter((t) => things[t].cut === 'strips')) { const t = things[id]; let last = -Infinity; for (let u = 0; u <= 1; u += 0.05) { const x = sawAt(t, u); assert.ok(x >= last - 1e-9, id); last = x } assert.ok(boundsOf(t).h > 0.1 && boundsOf(t).w > 0.3, id) }
})
test('every slice together is the whole thing, with no gap and no overlap', () => {
  for (const thing of ['burger', 'paycheck']) { const cuts = stageAt(made({ act: 'split', thing, parts: [3, 1, 4, 1, 5].map((amount, i) => ({ label: `p${i}`, amount })) }), 9, 1).pieces.map((p) => p.cut).sort((a, b) => a[0] - b[0]); for (let i = 1; i < cuts.length; i++) assert.ok(Math.abs(cuts[i][0] - cuts[i - 1][1]) < 1e-9); assert.ok(Math.abs(cuts.at(-1)[1] - cuts[0][0] - 1) < 1e-9) }
})
test('piles are as high as their numbers', () => {
  const g = stageAt(made({ act: 'stacks', parts: [{ label: 'a', amount: 1.2 }, { label: 'b', amount: 2.4 }, { label: 'c', amount: 4.8 }] }), 9, 16 / 9), [a, b, c] = g.piles.map((p) => p.tall)
  assert.ok(Math.abs(b / a - 2) < 1e-9 && Math.abs(c / a - 4) < 1e-9)
  const p = made({ act: 'price', from: 2, to: 5, durationInSeconds: 8 }), low = stageAt(p, tableTimes(p).turn - 0.01, 1).piles[0].tall, high = stageAt(p, 8, 1).piles[0].tall
  assert.ok(Math.abs(high / low - 2.5) < 1e-9)
})
test('the crowd has as many people and things as it says', () => {
  const s = made({ act: 'crowd', goods: 4, goodsThen: 2, buyers: 6, buyersThen: 15, durationInSeconds: 9 }), t = tableTimes(s).turn
  const count = (at) => { const g = stageAt(s, at, 16 / 9); return [g.pieces.length, g.people.length] }
  assert.deepEqual(count(t - 0.01), [4, 6]); assert.deepEqual(count(9), [2, 15])
})
test('the scale tips to the larger number unless told otherwise', () => {
  const tilt = (more, parts = [{ label: 'a', amount: 9 }, { label: 'b', amount: 3 }]) => stageAt(made({ act: 'scale', parts, durationInSeconds: 9, ...more }), 12, 1).planks.find((p) => p.key === 'plank').tilt
  assert.ok(tilt({}) > 0.1); assert.ok(tilt({ tips: 'right' }) < -0.1); assert.ok(Math.abs(tilt({}, [{ label: 'a', amount: 3 }, { label: 'b', amount: 3 }])) < 1e-6)
})
test('the same moment always gives the same picture', () => { for (const s of all) for (const t of [0, 0.4, 2.2, 5]) assert.deepEqual(stageAt(s, t, 16 / 9), stageAt(structuredClone(s), t, 16 / 9)) })
test('nothing on the table leaves the picture, in any shape', () => {
  for (const s of all) for (const [W, H] of shapes) for (const t of [tableTimes(s).turn - 0.05, s.durationInSeconds]) {
    const g = stageAt(s, t, W / H), cam = camAt(s, t, W / H); if (t < 1.6) continue
    for (const p of g.people) for (const y of [0, p.size]) { const [x, v] = seen(cam, [p.at[0], y, p.at[2]]); assert.ok(x > 0 && x < 1 && v > 0 && v < 1, `${s.headline} ${W} person ${p.key} ${x.toFixed(2)} ${v.toFixed(2)}`) }
    for (const p of g.pieces) { const [x, v] = seen(cam, p.at); assert.ok(x > 0 && x < 1 && v > 0 && v < 1, `${s.headline} ${W} ${p.key}`) }
  }
  const r = roomFor(all[0], 16 / 9); assert.ok(r.l < r.r && camFor(all[0], 1).dist > 0)
})
test('labels stay in the picture, clear of each other and of the headline, in every font', () => {
  const long = made({ act: 'split', thing: 'pizza', headline: 'Where every single dollar of the city budget *really* goes', parts: ['Police and fire', 'Schools and libraries', 'Roads and bridges', 'Parks', 'Debt payments', 'Everything else', 'Your street'].map((label, i) => ({ label, amount: 1.25e9 * (i + 1), keep: i === 6 })), durationInSeconds: 12 })
  for (const s of [...all, long]) for (const [W, H] of shapes) for (const [id, f] of Object.entries(fontPairs)) for (const edge of [44, 96]) {
    const boxes = [...tagsFor(s, f, W, H, edge)].map(([key, tag]) => { const end = stageAt(s, s.durationInSeconds + 2, W / H).labels.find((l) => l.key === key), [x, y] = seen(camAt(s, s.durationInSeconds, W / H), end.at); return { key, l: x * W + tag.dx - tag.w / 2, r: x * W + tag.dx + tag.w / 2, t: y * H + tag.dy - tag.h / 2, b: y * H + tag.dy + tag.h / 2 } }), head = headFor(s, f, W, H).box, where = `${s.headline} ${W}x${H} ${id}`
    boxes.forEach((a, i) => {
      assert.ok(a.l > 8 && a.r < W - 8 && a.t > 8 && a.b < H - 8, `${where} ${a.key} outside`)
      for (const b of [...boxes.slice(i + 1), ...(s.headline ? [{ key: 'headline', ...head }] : [])]) assert.ok(Math.min(a.r, b.r) - Math.max(a.l, b.l) < 3 || Math.min(a.b, b.b) - Math.max(a.t, b.t) < 3, `${where}: ${a.key} on ${b.key}`)
    })
    assert.ok(head.r < W - 20 && head.b < H - 20, `${where} headline`)
  }
})
test('words can be read in every look', () => { for (const id of lookIds) { const l = looks[id]; for (const [a, b] of [[l.accent, l.onAccent], [l.card, l.cardInk], [l.ink, l.onInk]]) assert.ok(contrast(a, b) >= 4.5, `${id} ${a} ${b} ${contrast(a, b)}`); if (id !== 'collage' && id !== 'studio') assert.ok(contrast(l.ink, l.back[0]) >= 4.5 && contrast(l.ink, l.floor ?? l.back[1]) >= 4.5, id) } })
test('numbers are written as people write them', () => {
  assert.equal(figure(4.5, { unit: '$', after: '' }), '$4.50'); assert.equal(figure(1000, { unit: '$', after: '' }), '$1,000'); assert.equal(figure(12, { unit: '', after: '%' }), '12%'); assert.equal(figure(1, { unit: '', after: 'coins' }), '1 coin'); assert.equal(figure(2.5e9, { unit: '$', after: '' }), '$2.5 billion')
})
test('things and people answer to everyday names', () => {
  for (const [said, id] of [['a hamburger', 'burger'], ['iPhone', 'phone'], ['gasoline', 'gas'], ['barrel of oil', 'barrel'], ['college tuition', 'book'], ['container ship', 'ship'], ['dollar bills', 'bill']]) assert.equal(thingFor(said), id, said)
  assert.equal(thingFor('zebra'), null)
  for (const [said, id] of [['Labor', 'worker'], ['Rent', 'landlord'], ['Federal taxes', 'official'], ['The Sultan', 'king']]) assert.equal(folkFor(said), id, said)
})
test('moments, sounds and the coach know the table', () => {
  const s = made({ act: 'split', thing: 'burger', invented: false, parts: [{ label: 'Rent', amount: 3 }, { label: 'Profit', amount: 1 }] }), m = momentsOf(s)
  assert.deepEqual(m.map((x) => x.name), ['Rent', 'Profit']); assert.equal(m[0].put(s, 4).parts[0].at, 4)
  const p = made({ act: 'price', from: 1, to: 2 }); assert.ok(turns(p)); assert.equal(momentsOf(p)[0].put(p, 3).turnAt, 3)
  for (const x of all) { const cues = cuesFor(x, 'cut'); assert.ok(cues.length && cues.every((c) => c.at >= 0 && c.at <= x.durationInSeconds), x.headline) }
  assert.ok(tableNotes(s).some((n) => /where these numbers come from/.test(n.text))); for (const x of all) assert.deepEqual(tableNotes(x), [], x.headline)
  assert.ok(tableNotes(made({ act: 'split', after: '%', unit: '', parts: [{ label: 'a', amount: 60 }, { label: 'b', amount: 30 }] })).some((n) => /100%/.test(n.text)))
})
test('the brief for a money video keeps the author in charge and names only what exists', () => {
  const p = partnerPrompt('Why eggs got so expensive', 3, 'money')
  for (const w of ['STEP 1. WHAT I KNOW', 'STEP 2. FILL MY GAPS', 'STEP 3. I TELL THE STORY', 'STEP 4. MY CHOICES', 'STEP 5. MY SCRIPT AND THE FILE', 'Why eggs got so expensive', 'Do not add facts, jokes or sentences of your own', 'Never make up a number yourself']) assert.ok(p.includes(w), w)
  for (const a of acts) assert.ok(p.includes(`  ${a}: `), a); for (const id of [...thingIds, ...lookIds]) assert.ok(p.includes(id), id)
  assert.ok(!/undefined|NaN|\[object/.test(p)); assert.ok(partnerPrompt('Silk Road', 3).includes('pop history video about: Silk Road'))
  for (const ex of [promptExample, moneyExample]) { const r = parseStoryboard(JSON.parse(JSON.stringify(ex).replaceAll('THE LINK I GAVE YOU', ''))); assert.ok(r.ok, r.errors?.join()) }
  assert.deepEqual(new Set([moneyExample, promptExample].flatMap((x) => x.scenes).filter((s) => s.type === 'tabletop').map((s) => s.act)), new Set(acts))
})
test('a pasted answer becomes a film: nothing mended, every word kept, everything on its word', () => {
  const got = readAnswer('Here you go!\n```json\n' + JSON.stringify(moneyExample) + '\n```'); assert.ok(got.ok); assert.equal(got.mended, 0)
  const sb = got.storyboard; assert.equal(sb.meta.table, 'toys'); assert.equal(sb.meta.theme, 'everyday')
  assert.equal(sb.scenes.map((s) => s.narrationText).join(' '), moneyExample.scenes.map((s) => s.narrationText).join(' '))
  const split = sb.scenes.find((s) => s.act === 'split'), at = split.parts.map((p) => p.at); assert.ok(at.every((t) => t !== undefined), at.join()); assert.deepEqual([...at].sort((a, b) => a - b), at)
  assert.ok(sb.scenes.find((s) => s.act === 'price').turnAt > 1)
})
test('a careless answer still becomes a film', () => {
  const got = readAnswer(JSON.stringify({ meta: { title: 'x', table: 'comic' }, scenes: [{ type: 'tabletop', durationInSeconds: 6, act: 'slice it up', thing: 'hamburger', parts: [{ label: 'Rent', amount: '$4.50', who: 'the landlord' }, { name: 'Pay', amount: '10.50' }], narrationText: 'Rent takes some and pay takes more.' }, { type: 'tabletop', durationInSeconds: 5, act: 'demand', thing: 'unicorn', goods: '3', buyers: '40', from: '$1,200', narrationText: 'Everybody wants one.' }] }))
  assert.ok(got.ok); const [a, b] = got.storyboard.scenes
  assert.equal(a.act, 'split'); assert.equal(a.thing, 'burger'); assert.deepEqual(a.parts.map((p) => [p.label, p.amount]), [['Rent', 4.5], ['Pay', 10.5]]); assert.equal(a.parts[0].who, 'landlord')
  assert.equal(b.act, 'crowd'); assert.equal(b.goods, 3); assert.equal(b.buyers, 20); assert.equal(b.from, 1200); assert.equal(got.storyboard.meta.theme, 'comic')
})
test('the example film opens in every look, and old episodes still open', () => {
  for (const id of lookIds) { const sb = tableFilm(id); assert.equal(lookOfTable(sb.scenes[0], sb.meta), id); assert.ok(sb.scenes.filter((s) => s.type === 'tabletop').every((s) => s.invented)) }
  const old = parseStoryboard({ meta: { title: 'old', theme: 'papermoney' }, scenes: [{ type: 'title', durationInSeconds: 3, title: 'x' }] }); assert.ok(old.ok); assert.equal(old.storyboard.meta.table, 'auto'); assert.equal(lookOfTable({ look: 'auto' }, old.storyboard.meta), 'banknote')
})

// ---- History on the table.
const lands = Object.fromEntries(['110m', '50m'].map((d) => { const topo = JSON.parse(readFileSync(new URL(`../../node_modules/world-atlas/countries-${d}.json`, import.meta.url))), g = feature(topo, topo.objects.land).features?.[0]?.geometry ?? feature(topo, topo.objects.land).geometry; return [d, g.type === 'Polygon' ? [g.coordinates] : g.coordinates] }))
const voyage = (stops, more = {}) => made({ act: 'voyage', ride: 'sailship', invented: false, durationInSeconds: 10, parts: stops.map((label) => ({ label })), ...more }), sail = (s, aspect) => charted(s, lands[detailOf(s)], [], detailOf(s), aspect)
const routes = [['London', 'Calcutta', 'Canton'], ['Palos', 'Canary Islands', 'San Salvador Island'], ['Lisbon', 'Cape of Good Hope', 'Calicut'], ['Boston', 'Canton'], ['Acapulco', 'Manila'], ['Seville', 'Rio de Janeiro', 'Guam', 'Manila', 'Cape of Good Hope', 'Seville'], ['Venice', 'Constantinople', 'Caffa'], ['Quanzhou', 'Malacca', 'Calicut', 'Hormuz'], ['Liverpool', 'New York'], ['London', 'Suez Canal', 'Calcutta'], ['New York', 'Panama Canal', 'San Francisco'], ['New York', 'Panama City', 'San Francisco']]
test('a ship keeps to the water on every famous route, and reaches every stop', () => {
  for (const r of routes) for (const aspect of [16 / 9, 9 / 16, 1]) {
    const s = sail(voyage(r), aspect), where = `${r.join(' to ')} ${aspect.toFixed(2)}`; assert.ok(s.chart, where); assert.equal(s.chart.stops.length, r.length, where); assert.equal(s.chart.legs.length, r.length - 1)
    for (const l of s.chart.legs) for (let u = 0.04; u <= 0.96; u += 0.005) { const p = onLeg(l, u); assert.ok(s.chart.wetAt(...p.at), `${where}: aground at ${p.at.map((v) => v.toFixed(2))}`) }
    for (const l of s.chart.legs) for (const [x, z] of l.points) assert.ok(Math.abs(x) < s.chart.w / 2 && Math.abs(z) < s.chart.d / 2, `${where}: off the board`)
  }
})
test('left to itself a journey goes by sea or by land as people did, and no ship crosses land without its canal', () => {
  const way = (...r) => sail(voyage(r, { ride: 'auto' }), 16 / 9).chart.legs.map((l) => l.how).join()
  for (const r of [['London', 'Calcutta', 'Canton'], ['Lisbon', 'Calicut'], ['Venice', 'Constantinople'], ['Boston', 'New York'], ['Alexandria', 'Rome'], ['Mombasa', 'Zanzibar'], ['Suez Canal', 'Calcutta']]) assert.match(way(...r), /^ship(,ship)*$/, r.join())
  for (const r of [['Samarkand', "Xi'an"], ['Constantinople', 'Samarkand'], ['Damascus', 'Mecca'], ['Timbuktu', 'Cairo'], ['New York', 'San Francisco'], ['Berlin', 'Moscow'], ['Delhi', 'Calcutta'], ['Moscow', 'Vladivostok']]) assert.equal(way(...r), 'land', r.join())
  // London to Paris is partly both, and only on water in the Channel.
  const [cross] = sail(voyage(['London', 'Paris'], { ride: 'auto' }), 16 / 9).chart.legs; assert.equal(cross.how, 'auto'); assert.ok(cross.wet.includes(true) && cross.wet.includes(false))
  const long = (...r) => { const c = sail(voyage(r), 16 / 9).chart, [a, b] = [c.stops[0].at, c.stops.at(-1).at]; return c.legs.reduce((n, l) => n + l.long, 0) / Math.hypot(a[0] - b[0], a[1] - b[1]) }
  assert.ok(long('New York', 'San Francisco') > 3, 'round the Horn'); assert.ok(long('New York', 'Panama Canal', 'San Francisco') < 2.4); assert.ok(long('London', 'Calcutta') > 1.25 * long('London', 'Suez Canal', 'Calcutta'))
})
test('a voyage stays in the picture and its names keep clear of each other', () => {
  for (const r of routes) for (const [W, H] of shapes) for (const host of [undefined, { style: 'paper', polo: '#2F7D5C' }]) {
    const s = sail(standing(voyage(r), host), W / H), where = `${r.join(' to ')} ${W}x${H}`
    for (const t of [1, 4, 8, 10]) { const g = stageAt(s, t, W / H), cam = camAt(s, t, W / H), ride = g.pieces.find((p) => p.key === 'ride'), [x, y] = seen(cam, ride.at); assert.ok(x > 0.02 && x < 0.98 && y > 0.05 && y < 0.95, where) }
    const boxes = [...tagsFor(s, fontPairs.chunky, W, H)].map(([key, tag]) => { const end = stageAt(s, 12, W / H).labels.find((l) => l.key === key), [x, y] = seen(camAt(s, 10, W / H), end.at); return { key, l: x * W + tag.dx - tag.w / 2, r: x * W + tag.dx + tag.w / 2, t: y * H + tag.dy - tag.h / 2, b: y * H + tag.dy + tag.h / 2 } }); assert.equal(boxes.length, r.length)
    boxes.forEach((a, i) => { assert.ok(a.l > 8 && a.r < W - 8 && a.t > 8 && a.b < H - 8, `${where} ${a.key} outside`); for (const b of boxes.slice(i + 1)) assert.ok(Math.min(a.r, b.r) - Math.max(a.l, b.l) < 3 || Math.min(a.b, b.b) - Math.max(a.t, b.t) < 3, `${where}: ${a.key} on ${b.key}`) })
  }
})
test('a stop is reached when its name is said, and a place nobody can find is left out, never guessed', () => {
  const s = sail(voyage(['London', 'Calcutta', 'Canton'], { parts: [{ label: 'London' }, { label: 'Calcutta', at: 3 }, { label: 'Canton', at: 7 }] }), 1), ride = (t) => stageAt(s, t, 1).pieces.find((p) => p.key === 'ride').at
  const near = (t, i) => Math.hypot(ride(t)[0] - s.chart.stops[i].port[0], ride(t)[2] - s.chart.stops[i].port[1]) < 0.4; assert.ok(near(3.05, 1) && near(7.05, 2) && !near(5.5, 2))
  const lost = sail(voyage(['London', 'Zzyzx Harbor', 'Canton']), 1); assert.deepEqual(lost.parts.map((p) => p.label), ['London', 'Canton'])
  assert.deepEqual(stopAt({ label: 'My own cove', coords: [10, 20] }), [10, 20]); assert.equal(stopAt({ label: 'Zzyzx Harbor' }), null)
  for (const x of [...tableExamples.map((e) => e.scene), ...promptExample.scenes].filter((x) => x.act === 'voyage')) for (const p of x.parts) assert.ok(stopAt(p), p.label)
})
test('two sides stand in true proportion, meet, and the winner is left standing', () => {
  const s = made({ act: 'clash', tips: 'right', invented: false, durationInSeconds: 8, parts: [{ label: 'Persians', amount: 25000, who: 'soldier' }, { label: 'Greeks', amount: 10000, who: 'soldier' }] })
  for (const aspect of [16 / 9, 9 / 16, 1]) {
    const { counts: [a, b], each } = musterOf(s, aspect); assert.ok(Math.abs(a / b - 2.5) < 0.6, `${a} ${b}`); assert.ok(Math.abs(a * each - 25000) <= each / 2 + 1)
    const end = stageAt(s, 8, aspect), up = (side) => end.people.filter((p) => p.key.startsWith(`f${side}`) && Math.abs(p.lean) < 0.5).length; assert.equal(up(1), b, 'every winner stands'); assert.ok(up(0) < a, 'some of the others have fallen')
  }
  assert.equal(winnerOf(made({ act: 'clash', tips: 'even', parts: s.parts })), -1); const alike = musterOf(made({ act: 'clash', parts: [{ label: 'a' }, { label: 'b' }] }), 1); assert.equal(alike.counts[0], alike.counts[1]); assert.equal(alike.each, 0)
})
test('nobody leaves the board and no ship climbs its rim, on every ground and whoever wins', () => {
  for (const ground of ['field', 'sand', 'snow', 'sea', 'wall']) for (const tips of ['left', 'right', 'even']) for (const thing of [undefined, 'horse']) for (const aspect of [16 / 9, 9 / 16, 1]) {
    const s = made({ act: 'clash', ground, tips, durationInSeconds: 8, parts: [{ label: 'Romans', amount: 900, thing }, { label: 'Carthage', amount: 1000, thing }] }), [w, d] = groundFor(aspect)
    for (const t of [3, 4.5, 6, 8, 11]) { const g = stageAt(s, t, aspect); for (const p of [...g.people, ...g.pieces]) assert.ok(Math.abs(p.at[0]) < w / 2 && Math.abs(p.at[2]) < d / 2, `${ground} ${tips} ${thing} ${aspect.toFixed(2)} ${p.key} at ${t}: ${p.at.map((v) => v.toFixed(2))}`) }
  }
})
test('a careless answer about history is read, and the coach keeps toys away from suffering', () => {
  const got = readAnswer(JSON.stringify({ meta: { title: 'x' }, scenes: [{ type: 'tabletop', durationInSeconds: 8, act: 'sea voyage', ride: 'a caravel', stops: ['Lisbon', { name: 'Calicut', coords: [400, 11] }], narrationText: 'From Lisbon to Calicut.' }, { type: 'tabletop', durationInSeconds: 6, act: 'battle', ground: 'castle siege', sides: [{ label: 'Ottomans' }, { label: 'Byzantines' }], narrationText: 'They met at the walls.' }] })); assert.ok(got.ok)
  const [a, b] = got.storyboard.scenes; assert.equal(a.act, 'voyage'); assert.equal(a.ride, 'sailship'); assert.deepEqual(a.parts.map((p) => p.label), ['Lisbon', 'Calicut']); assert.equal(b.act, 'clash'); assert.equal(b.ground, 'wall'); assert.equal(b.parts.length, 2)
  const says = (s, w, year) => tableNotes(s, year).some((n) => w.test(n.text))
  assert.ok(says(voyage(['Elmina', 'Barbados'], { narrationText: 'Enslaved people were forced across the ocean.' }), /make light/)); assert.ok(says(made({ act: 'clash', tips: 'left', headline: 'The massacre', parts: [{ label: 'a' }, { label: 'b' }] }), /make light/)); assert.ok(!says(made({ act: 'clash', tips: 'left', narrationText: 'The war over slavery came to a head here.', parts: [{ label: 'Union' }, { label: 'Confederates' }] }), /make light/))
  assert.ok(says(voyage(['London', 'New York'], { ride: 'steamship' }), /Steamships came after 1807/, 1750)); assert.ok(!says(voyage(['London', 'New York'], { ride: 'steamship' }), /Steamships/, 1850))
  for (const p of [partnerPrompt('The Mongols', 3), partnerPrompt('Eggs', 3, 'money')]) assert.ok(p.includes('never use it for slavery, massacres, genocide'))
  assert.equal(momentsOf(made({ act: 'clash', parts: [{ label: 'a' }, { label: 'b' }] })).find((m) => m.key === 'turnAt').name, 'They collide')
})
