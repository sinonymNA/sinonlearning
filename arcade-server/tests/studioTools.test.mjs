// Cutting by words, the command box, tidying up and the version history.
import assert from 'node:assert/strict'
import { geoArea } from 'd3-geo'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { score, wishes } from '../../src/studio/ask.ts'
import { after, closeUp, longPauses, quietest, rangeOf, splice, wav } from '../../src/studio/cuts.ts'
import { demoStoryboard } from '../../src/studio/demo.ts'
import { withLook, withOwnLook } from '../../src/studio/actions.ts'
import { docAt } from '../../src/studio/doc.ts'
import { posterOf, shortOf, shortPick, slidesOf } from '../../src/studio/formats.ts'
import { ownFiles } from '../../src/studio/files.ts'
import { ringOf } from '../../src/studio/land.ts'
import { roomIn } from '../../src/studio/lands.ts'
import { lookFrom, readable, themeOf } from '../../src/studio/look.ts'
import { cuesFor, questionTimes, spotTimes } from '../../src/studio/sound.ts'
import { themes } from '../../src/studio/themes.ts'
import { momentsOf, narrationTimes } from '../../src/studio/moments.ts'
import { blankScene, newLayer, parseStoryboard, sceneFrames, sceneSchema, sceneStarts, upToDate } from '../../src/studio/schema.ts'
import { boardFrom } from '../../src/studio/templates.ts'
import { textBox, tidyBoard } from '../../src/studio/tidy.ts'
import { due, spare } from '../../src/studio/versions.ts'
import { feature } from 'topojson-client'

const near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a}, expected about ${b}`)
const topo = JSON.parse(readFileSync(new URL('../../node_modules/world-atlas/countries-110m.json', import.meta.url)))
const countries = feature(topo, topo.objects.countries).features.map((f) => ({ name: f.properties.name, center: [0, 0], zoom: 3 }))

const spokenScene = () => blankScene('map', {
  id: 'm', durationInSeconds: 10.4, voiceUrl: 'media:v', voiceSeconds: 10, speech: [[0.6, 2.4], [4.4, 6.2], [7, 9]], narrationText: 'Rice was money here. Honestly nobody remembers why. Then Osaka changed the rules.',
  pins: [{ label: 'Osaka', coords: [135.5, 34.7], at: 7.4 }], hushAt: 7, shots: [{ at: 4.6, x: 0.5, y: 0.5, zoom: 2, glide: 1 }],
  layers: [newLayer('text', { text: 'why?', start: 5, end: 6 }), newLayer('image', { mediaName: 'Me on camera', mediaType: 'video', mediaUrl: 'media:f', start: 0 })],
})

test('cutting words takes the sound, the captions and the pictures together', () => {
  const s = spokenScene(), said = s.narrationText.split(' '), a = said.indexOf('Honestly'), b = said.indexOf('why.')
  const [from, to] = rangeOf(s, a, b), lost = to - from
  near(from, 4.4, 0.1); near(to, 7, 0.1)
  const cut = closeUp(s, [[from, to]], [a, b], { voiceUrl: 'media:w', voiceSeconds: 10 - lost })
  assert.equal(cut.narrationText, 'Rice was money here. Then Osaka changed the rules.')
  near(cut.durationInSeconds, 10.4 - lost, 0.02)
  near(cut.pins[0].at, 7.4 - lost, 0.02); near(cut.hushAt, 7 - lost, 0.02)
  // Filmed takes are cut with the voice, as two pieces that follow on.
  const film = cut.layers.filter((l) => l.kind === 'image')
  assert.equal(film.length, 2)
  near(film[0].end, from, 0.02); near(film[1].start, from, 0.02); near(film[1].startFromSeconds, to, 0.02)
  assert.notEqual(film[0].id, film[1].id)
  // The word after the cut is heard where the cut was.
  near(narrationTimes(cut).find((w) => w.text === 'Then').from, from, 0.12)
  for (const m of momentsOf(cut)) assert.ok(m.at <= cut.durationInSeconds, m.name)
  assert.ok(parseStoryboard({ scenes: [cut] }).ok)
})

test('long pauses close up, short ones stay', () => {
  const s = spokenScene(), gone = longPauses(s)
  assert.equal(gone.length, 4) // the start, two in the middle, the end
  const tight = closeUp(s, gone)
  assert.equal(tight.narrationText, s.narrationText)
  assert.deepEqual(longPauses({ ...tight, voiceSeconds: 10 - gone.reduce((n, [a, b]) => n + b - a, 0) }), [])
  assert.deepEqual(longPauses(blankScene('title')), [])
  near(after(5, [[1, 2], [4, 6]]), 3, 1e-9)
})

test('the scissors land in a quiet spot and the file is whole', () => {
  const rate = 8000, tape = Float32Array.from({ length: rate * 4 }, (_, i) => (i / rate > 1.95 && i / rate < 2.05 ? 0 : 0.5) * Math.sin(i))
  near(quietest(tape, rate, 1.93), 2, 0.055)
  const cut = splice(tape, rate, [[1, 2], [1.5, 3]])
  near(cut.length / rate, 2, 0.001)
  const file = new DataView(wav(cut, rate))
  assert.equal(file.byteLength, 44 + cut.length * 2)
  assert.equal(file.getUint32(24, true), rate)
  assert.equal(splice(tape, rate, []).length, tape.length)
})

test('the command box understands plain words', () => {
  const names = ['Map scene', 'Tense music', 'Tattered journal', 'Split the scene here', 'Delete this scene', 'Gold coin', 'Make it tall']
  const best = (q) => names.map((n) => [score(q, n), n]).sort((a, b) => b[0] - a[0])[0]
  assert.equal(best('tense')[1], 'Tense music')
  assert.equal(best('add a map')[1], 'Map scene')
  assert.equal(best('make this tall')[1], 'Make it tall')
  assert.equal(best('delete')[1], 'Delete this scene')
  assert.equal(score('zebra', 'Map scene'), 0)
  const ask = (q) => wishes(q, countries)
  assert.deepEqual([ask('add a map of Boston')[0].kind, ask('add a map of Boston')[0].place.name], ['map', 'Boston'])
  assert.equal(ask('pin Paris')[0].kind, 'pin')
  assert.equal(ask('map of France')[0].place.country, 'France')
  assert.deepEqual(ask('make this slower')[0], { kind: 'length', by: 1.5 })
  assert.deepEqual(ask('2 seconds shorter')[0], { kind: 'length', by: -2 })
  assert.deepEqual(ask('8 seconds')[0], { kind: 'length', to: 8 })
  assert.deepEqual(ask('scene 4')[0], { kind: 'scene', n: 4 })
  assert.deepEqual(ask('write “Nobody paid”')[0], { kind: 'text', text: 'Nobody paid' })
  assert.deepEqual(ask('tense music').filter((w) => w.kind === 'length'), [])
})

test('tidying puts words where they can be read, and leaves good work alone', () => {
  const s = blankScene('canvas', { id: 'c', durationInSeconds: 6, narrationText: 'A few words here.', layers: [
    newLayer('text', { id: 'out', text: 'Off the edge of the page', x: 0.97, y: 0.3, w: 0.5, size: 0.08 }),
    newLayer('text', { id: 'cap', text: 'Under the caption', x: 0.3, y: 0.93, w: 0.4, size: 0.06 }),
    newLayer('text', { id: 'tiny', text: 'small print', x: 0.2, y: 0.1, w: 0.4, size: 0.02 }),
    newLayer('text', { id: 'a', text: 'One thing', x: 0.3, y: 0.55, w: 0.3, size: 0.07 }),
    newLayer('text', { id: 'b', text: 'Another', x: 0.31, y: 0.57, w: 0.3, size: 0.07 }),
    newLayer('text', { id: 'pale', text: 'Ghost', x: 0.7, y: 0.7, w: 0.2, size: 0.07, color: '#0D402F' }),
    newLayer('text', { id: 'late', text: 'Too late', x: 0.7, y: 0.5, w: 0.2, size: 0.07, start: 5.9 }),
  ] })
  const sb = boardFrom('x', [s]), { board, fixed } = tidyBoard(sb)
  const got = Object.fromEntries(board.scenes[0].layers.map((l) => [l.id, l]))
  const box = (l) => ({ ...textBox(l, sb.meta) })
  for (const l of Object.values(got)) {
    const b = box(l)
    assert.ok(l.x - b.w / 2 >= 0 && l.x + b.w / 2 <= 1.001, `${l.id} is in the frame`)
    assert.ok(l.y + b.h / 2 <= 0.89, `${l.id} is clear of the captions`)
  }
  assert.ok(got.tiny.size >= 0.034 && got.pale.color === undefined && got.late.start < 5)
  assert.ok(Math.abs(got.a.y - got.b.y) >= (box(got.a).h + box(got.b).h) / 2 - 0.001, 'no overlap')
  assert.ok(fixed.length >= 6)
  assert.deepEqual(tidyBoard(board).fixed, [], 'once is enough')
  assert.deepEqual(board.scenes[0].layers.map((l) => l.text), s.layers.map((l) => l.text))
  assert.ok(parseStoryboard(board).ok)
})
test('the example has nothing to tidy', () => assert.deepEqual(tidyBoard(demoStoryboard).fixed, []))

test('versions come every few minutes of change, and named ones stay', () => {
  const sb = boardFrom('x', [blankScene('title')]), v = (at, name) => ({ id: String(at), project: 'p', at, name, storyboard: sb })
  assert.ok(due(undefined, 0, sb))
  assert.ok(!due(v(0), 10 * 60_000, sb), 'nothing changed')
  const other = boardFrom('y', [blankScene('title')])
  assert.ok(!due(v(0), 60_000, other)); assert.ok(due(v(0), 5 * 60_000, other))
  const many = Array.from({ length: 50 }, (_, i) => v(i, i === 0 ? 'First cut' : undefined))
  const gone = spare(many)
  assert.equal(gone.length, 9)
  assert.ok(!gone.includes('0') && gone.includes('1') && !gone.includes('49'))
})

test('a look taken from a picture can always be read', () => {
  const fill = (...parts) => parts.flatMap(([n, r, g, b]) => Array.from({ length: n }, () => [r, g, b, 255]).flat())
  const pictures = {
    poster: fill([600, 232, 214, 170], [250, 196, 40, 30], [150, 30, 40, 70]),
    night: fill([800, 12, 16, 40], [100, 240, 200, 60], [100, 60, 90, 160]),
    grey: fill([500, 120, 120, 120], [500, 200, 200, 200]),
    white: fill([1000, 255, 255, 255]), black: fill([1000, 0, 0, 0]), neon: fill([500, 255, 0, 255], [500, 0, 255, 0]),
  }
  for (const [name, px] of Object.entries(pictures)) {
    const l = lookFrom(px)
    assert.ok(readable(l.ink, l.bg) >= 7, `${name}: words on the backdrop ${readable(l.ink, l.bg)}`)
    assert.ok(readable(l.muted, l.bg) >= 4.5 && readable(l.onCard, l.card) >= 7 && readable(l.cardMuted, l.card) >= 4.5, name)
    assert.ok(readable(l.accent, l.bg) >= 3, `${name}: accent ${readable(l.accent, l.bg)}`)
    assert.ok(readable(l.onAccent, l.accent) >= 4, `${name}: on accent ${readable(l.onAccent, l.accent)}`)
    assert.ok(readable(l.land, l.ocean) >= 1.3 && readable(l.highlight, l.land) >= 2, `${name}: map ${readable(l.land, l.ocean)}`)
    const sb = withOwnLook(boardFrom('x', [blankScene('title')]), l), back = parseStoryboard(JSON.parse(JSON.stringify(sb)))
    assert.ok(back.ok, back.errors?.join())
    assert.equal(themeOf(back.storyboard.meta).bg, l.bg)
    assert.equal(themeOf({ ...back.storyboard.meta, accent: '#112233' }).accent, '#112233')
    assert.equal(withLook(sb, 'museum').meta.own, undefined, 'a ready-made look takes its place')
  }
  assert.equal(lookFrom([]), null)
})

test('the camera reads a document line by line', () => {
  for (const [W, H] of [[1920, 1080], [1080, 1920], [1080, 1080]]) for (const aspect of [0.4, 0.77, 1.6]) {
    const s = blankScene('document', { durationInSeconds: 10, aspect, spots: [{ x: 0.1, y: 0.2, w: 0.8, h: 0.03, words: 'a' }, { x: 0.5, y: 0.9, w: 0.3, h: 0.02, plain: 'b' }] })
    const t = spotTimes(s), rest = docAt(s, 0, W, H, false)
    assert.equal(rest.now, -1)
    assert.ok(rest.place.x >= 0 && rest.place.y >= 0 && rest.place.x + rest.w <= W && rest.place.y + rest.h <= H, 'the whole page is on screen first')
    t.forEach((at, i) => {
      const { place, w, h, now } = docAt(s, at + 1.2, W, H, false), b = s.spots[i]
      assert.equal(now, i)
      const [l, top, r, bottom] = [place.x + b.x * w * place.k, place.y + b.y * h * place.k, place.x + (b.x + b.w) * w * place.k, place.y + (b.y + b.h) * h * place.k]
      assert.ok(l >= 0 && r <= W && top >= 0 && bottom <= H * 0.53, `${W}x${H} line ${i}: ${[l, top, r, bottom].map(Math.round)}`)
    })
    // It never jumps.
    for (let f = 1, last = docAt(s, 0, W, H, false).place; f < 300; f++) {
      const p = docAt(s, f / 30, W, H, false).place
      assert.ok(Math.abs(Math.log(p.k / last.k)) < 0.25, `zoom at ${f}`)
      last = p
    }
  }
})

test('new arrivals have moments and sounds', () => {
  const ring = [[-90, 30], [-80, 30], [-80, 45]]
  const map = blankScene('map', { durationInSeconds: 8, areas: [{ label: 'New France', points: ring, at: 3 }], routes: [{ from: [-90, 30], to: [-80, 40], style: 'army', at: 5 }] })
  assert.deepEqual(momentsOf(map).map((m) => [m.name, m.at]).filter(([n]) => /Land/.test(n)), [['Land: New France', 3]])
  assert.ok(cuesFor(map, 'cut').some((c) => c.sound === 'steps' && c.at === 5))
  const doc = blankScene('document', { durationInSeconds: 9, spots: [{ x: 0, y: 0, w: 1, h: 0.1, words: 'one' }, { x: 0, y: 0.5, w: 1, h: 0.1, words: 'two', at: 7 }] })
  assert.equal(momentsOf(doc).length, 2)
  assert.equal(momentsOf(doc)[1].at, 7)
  const two = blankScene('versus', { durationInSeconds: 9, layout: 'accounts', left: { label: 'A', note: 'x' }, right: { label: 'B', note: 'y' }, verdict: 'Both agree' })
  const names = momentsOf(two).map((m) => m.name)
  assert.ok(names.includes('What we can say'), names.join())
  for (const s of [map, doc, two]) assert.ok(parseStoryboard({ scenes: [s] }).ok)
  // Older maps open with no territories.
  assert.deepEqual(parseStoryboard({ scenes: [{ type: 'map', focusCoords: [0, 0], durationInSeconds: 4 }] }).storyboard.scenes[0].areas, [])
})

test('one story makes a poster, slides and a short', () => {
  const sb = demoStoryboard, p = posterOf(sb), slides = slidesOf(sb), starts = sceneStarts(sb)
  assert.ok(p.title.length > 3)
  assert.equal(slides.length, sb.scenes.length)
  slides.forEach((s, i) => {
    assert.ok(s.frame >= starts[i] && s.frame < starts[i] + sceneFrames(sb.scenes[i], sb.meta.fps), sb.scenes[i].id)
    if (sb.scenes[i].narrationText) assert.ok(s.notes.startsWith(sb.scenes[i].narrationText.trim()))
  })
  const quiz = blankScene('question', { durationInSeconds: 12, question: 'Why?', answer: 'Money' })
  assert.ok(slidesOf(boardFrom('q', [quiz]))[0].frame < questionTimes(quiz).up * 30, 'a slide does not give the answer away')
  assert.match(slidesOf(boardFrom('q', [quiz]))[0].notes, /Answer: Money/)
  const ids = shortPick(sb), cut = shortOf(sb, ids)
  assert.equal(ids[0], sb.scenes[0].id)
  assert.ok(cut.scenes.reduce((n, s) => n + s.durationInSeconds, 0) <= 50)
  assert.equal(cut.meta.aspectRatio, '9:16')
  assert.ok(cut.meta.height > cut.meta.width)
  assert.ok(!cut.scenes.some((s) => s.type === 'credits'))
  assert.ok(cut.scenes.every((s) => !sb.scenes.some((o) => o.id === s.id)), 'its scenes are its own')
  assert.ok(parseStoryboard(cut).ok)
})

test('every world has backdrops, and its words can be read', () => {
  for (const [id, t] of Object.entries(themes)) {
    assert.ok(readable(t.ink, t.bg) >= 4.5, `${id}: ink ${readable(t.ink, t.bg)}`)
    assert.ok(readable(t.onCard, t.card) >= 7 && readable(t.onAccent, t.accent) >= 3, id)
    assert.ok(readable(t.bright ?? t.accent, t.bg) >= 2.9, `${id}: accent lettering ${readable(t.bright ?? t.accent, t.bg)}`)
    if (t.world) for (const shape of ['wide', 'tall', 'square']) assert.ok(existsSync(new URL(`../../public/studio/worlds/${t.world}-${shape}.webp`, import.meta.url)), `${t.world} ${shape}`)
  }
})

test('everything the studio owns is kept for working offline', () => {
  const root = new URL('../../public/studio/', import.meta.url)
  const disk = readdirSync(root, { recursive: true }).map(String).filter((f) => f === 'map/places.txt' || (/\.\w+$/.test(f) && !/\.(md|txt)$|^museum\.json$/i.test(f))).map((f) => `/studio/${f}`)
  assert.deepEqual([...ownFiles()].sort(), disk.sort())
})

test('a drawn border works whichever way round it was clicked', () => {
  const ring = [[-90, 30], [-80, 30], [-80, 45], [-90, 45]]
  for (const r of [ring, [...ring].reverse()]) assert.ok(geoArea({ type: 'Polygon', coordinates: ringOf(r).coordinates }) < 0.1, 'the land, not the rest of the world')
  // Its name goes where the shape is widest at that height, even in a horseshoe.
  assert.deepEqual(roomIn([[0, 0], [100, 0], [100, 100], [80, 100], [80, 20], [60, 20], [60, 100], [0, 100]], 50), [0, 60])
  assert.equal(roomIn([[0, 0], [10, 0], [5, 5]], 90), null)
})

test('an episode saved before a field existed is brought up to date when it is read back', () => {
  // The least an older studio could have saved: everything that has a default is missing.
  for (const type of sceneSchema.options.map((o) => o.shape.type.value)) {
    const old = { ...blankScene(type) }
    for (const k of Object.keys(old)) if (!['id', 'type'].includes(k)) { const less = { ...old }; delete less[k]; if (sceneSchema.safeParse(less).success) delete old[k] }
    const [s] = upToDate({ meta: { title: 'Old' }, scenes: [old] }).scenes
    assert.ok(Array.isArray(s.layers) && Array.isArray(s.shots), type)
    assert.doesNotThrow(() => { momentsOf(s); cuesFor(s) }, type)
  }
  // One part that cannot be read does not hold back the rest.
  const mixed = upToDate({ meta: { title: 'Old' }, scenes: [{ id: 'x', type: 'gone' }, { id: 'm', type: 'map', durationInSeconds: 4, focusCoords: [0, 0] }] })
  assert.deepEqual([mixed.scenes[0].type, mixed.scenes[1].areas], ['gone', []])
})
