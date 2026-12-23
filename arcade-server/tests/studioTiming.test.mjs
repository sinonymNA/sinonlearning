// Timing, camera, music, history checks and the class sheet of the Story Studio.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import test from 'node:test'
import { cameraAt, cssOf, viewAt } from '../../src/studio/camera.ts'
import { demoStoryboard } from '../../src/studio/demo.ts'
import { forAudience, splitScene } from '../../src/studio/actions.ts'
import { oldMap, outOfTime, placeOf, sceneYears, storyAt, yearsIn } from '../../src/studio/era.ts'
import { fitTake, landOnWords, momentsOf, namedAt, narrationTimes, retime } from '../../src/studio/moments.ts'
import { musicLevel, musicPlan } from '../../src/studio/music.ts'
import { notesFor } from '../../src/studio/notes.ts'
import { blankScene, newLayer, parseStoryboard, totalFrames } from '../../src/studio/schema.ts'
import { sheetHtml } from '../../src/studio/sheet.ts'
import { cuesFor, HIDDEN, questionTimes } from '../../src/studio/sound.ts'
import { boardFrom } from '../../src/studio/templates.ts'
import { wordTimes } from '../../src/studio/text.ts'
import { writeCaptions } from '../../src/studio/strips.ts'
import { trackIds } from '../../src/studio/tracks.ts'
import { speechSpans } from '../../src/studio/voice.ts'

const near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a}, expected about ${b}`)

test('talking is found in a recording, and a hum or silence is not talking', () => {
  const rate = 8000, spans = [[0.4, 1.6], [2.2, 3.1], [4.5, 6]]
  const tape = (hum, loud) => Float32Array.from({ length: rate * 7 }, (_, i) => {
    const t = i / rate, on = spans.some(([a, b]) => t >= a && t < b)
    return hum * Math.sin(i * 12.9898) + (on ? loud * Math.sin(t * 900) * (0.6 + 0.4 * Math.sin(t * 25)) : 0)
  })
  const found = speechSpans(tape(0.004, 0.3), rate)
  assert.equal(found.length, 3)
  found.forEach((s, i) => { near(s[0], spans[i][0], 0.05); near(s[1], spans[i][1], 0.05) })
  assert.equal(speechSpans(tape(0.05, 0.4), rate).length, 3) // a noisy room
  assert.deepEqual(speechSpans(tape(0.004, 0), rate), [])
  assert.deepEqual(speechSpans(new Float32Array(rate), rate), [])
  assert.deepEqual(speechSpans([], rate), [])
})

test('words follow the pauses that were really made', () => {
  const text = 'Rice was money. Then one day the harvest failed, and nobody could pay.'
  const speech = [[0.5, 1.7], [3.5, 5.4], [6, 7.4]]
  const words = wordTimes(text, 8, speech)
  assert.equal(words.map((w) => w.text).join(' '), text)
  words.forEach((w, i) => assert.ok(w.to > w.from && (!i || w.from >= words[i - 1].from)))
  const at = (x) => words.find((w) => w.text.startsWith(x)).from
  near(at('Rice'), 0.5, 0.05); near(at('Then'), 3.5, 0.05); near(at('and'), 6, 0.05)
  // Without a recording it still covers the scene.
  assert.equal(wordTimes(text, 8)[0].from, 0)
  // Subtitles use the same clock.
  assert.match(writeCaptions({ meta: {}, scenes: [blankScene('canvas', { durationInSeconds: 10 }), blankScene('canvas', { durationInSeconds: 8, narrationText: text, voiceUrl: 'media:x', voiceSeconds: 8, speech })] }, 'srt'), /00:00:1[03],\d+ --> /)
})

const map = () => blankScene('map', {
  durationInSeconds: 8, narrationText: 'Everything came through Boston first. A week later the news had reached Paris.',
  pins: [{ label: 'Paris', coords: [2.3, 48.8] }, { label: 'Boston', coords: [-71, 42.3] }], routes: [], highlights: [],
})
test('things land on the word that names them, just before it', () => {
  const s = map(), said = narrationTimes(s), { scene, landed } = landOnWords(s)
  assert.deepEqual(landed.sort(), ['Boston', 'Paris'])
  const when = (w) => said.find((x) => x.text.startsWith(w)).from
  near(scene.pins[0].at, when('Paris') - 0.12, 0.02); near(scene.pins[1].at, when('Boston') - 0.12, 0.02)
  assert.equal(s.pins[0].at, undefined) // the original is untouched
  assert.equal(namedAt('The', said), null)
  assert.equal(namedAt('Tokyo', said), null)
  // What opens a scene stays put; nobody looks at an empty stage.
  const t = blankScene('timeline', { durationInSeconds: 9, narrationText: 'It ended in 1920. It had begun in 1914.', events: [{ date: '1914', label: 'Begins' }, { date: '1920', label: 'Ends' }] })
  const landedT = landOnWords(t).scene
  assert.equal(landedT.events[0].at, undefined)
  assert.ok(landedT.events[1].at !== undefined)
})

test('a take sets the length, lands the names and keeps the silent line on its words', () => {
  const line = narrationTimes(map()).find((w) => w.text === 'Paris.').from
  const s = { ...map(), hushAt: line, layers: [newLayer('text', { text: 'later', start: 7.5, end: 8 })], shots: [{ at: 7.8, x: 0.5, y: 0.5, zoom: 2, glide: 1 }] }
  const speech = [[0.3, 1.9], [2.6, 4.6]], { scene } = fitTake(s, 'media:x', 5, speech)
  assert.equal(scene.durationInSeconds, 5.4)
  near(scene.hushAt, narrationTimes(scene).find((w) => w.text === 'Paris.').from, 0.02)
  for (const m of momentsOf(scene)) assert.ok(m.at < 5.4, m.name)
  assert.ok(parseStoryboard({ scenes: [scene] }).ok)
})

test('every kind of moment can be moved, hidden and put back', () => {
  const kinds = [
    map(), blankScene('timeline'), blankScene('photos', { items: [{ mediaUrl: '/a.png', caption: 'A' }, { mediaUrl: '/b.png', caption: 'B' }] }),
    blankScene('dataCallout', { metric: '7', bulletPoints: ['one', 'two'] }),
    ...['split', 'pair', 'scale', 'bars', 'tape', 'myth', 'reveal'].map((layout) => blankScene('versus', { layout, winner: 'left', left: { label: 'A', value: '4' }, right: { label: 'B', value: '9' }, rows: [{ label: 'Men', left: '1', right: '2' }] })),
    blankScene('canvas', { layers: [newLayer('text', { text: 'Hi', start: 1 })], shots: [{ at: 1, x: 0.5, y: 0.5, zoom: 2, glide: 1 }], hushAt: 2 }),
  ]
  for (const s of kinds) {
    const all = momentsOf(s)
    assert.ok(all.length, s.type)
    assert.equal(new Set(all.map((m) => m.key)).size, all.length)
    for (const m of all) {
      const label = `${s.type} ${s.layout ?? ''} ${m.key}`
      const moved = retime(s, { [m.key]: 3.21 })
      near(momentsOf(moved).find((x) => x.key === m.key).at, 3.21, 0.011, label)
      assert.ok(parseStoryboard({ scenes: [moved] }).ok, label)
      const hidden = retime(s, { [m.key]: HIDDEN })
      assert.ok(momentsOf(hidden).find((x) => x.key === m.key).at >= s.durationInSeconds, label + ' hides')
      cuesFor(hidden, 'cut').forEach((c) => assert.ok(c.at <= s.durationInSeconds + 0.01, label + ' is silent'))
    }
  }
})

test('the camera closes in on a point without leaving the frame', () => {
  const shots = [{ at: 1, x: 0.9, y: 0.1, zoom: 2, glide: 1 }, { at: 4, x: 0.5, y: 0.5, zoom: 1, glide: 0.5 }]
  assert.equal(cssOf(cameraAt(shots, 0.5), 1920, 1080), undefined)
  assert.deepEqual(cameraAt(shots, 2.5), viewAt(shots[0]))
  assert.deepEqual(viewAt(shots[0]), { zoom: 2, left: 0.5, top: 0 })
  near(cameraAt(shots, 5).zoom, 1, 1e-9)
  let last = cameraAt(shots, 0)
  for (let t = 0; t < 6; t += 1 / 30) {
    const v = cameraAt(shots, t)
    assert.ok(v.left >= -1e-9 && v.top >= -1e-9 && v.left + 1 / v.zoom <= 1 + 1e-9 && v.top + 1 / v.zoom <= 1 + 1e-9)
    assert.ok(Math.abs(v.zoom - last.zoom) < 0.35, 'no jumps')
    last = v
  }
  // A move that starts early takes over from where the last one had got to.
  const cut = [{ at: 0, x: 0.5, y: 0.5, zoom: 3, glide: 4 }, { at: 1, x: 0.5, y: 0.5, zoom: 1, glide: 1 }]
  near(cameraAt(cut, 1.001).zoom, cameraAt(cut, 0.999).zoom, 0.05)
})

test('cutting a scene keeps its moments, music and camera in step', () => {
  const s = { ...retime(map(), { 'pins:0': 6, 'pins:1': 1 }), hushAt: 6.5, score: 'tense', shots: [{ at: 1, x: 0.8, y: 0.5, zoom: 2, glide: 0.5 }, { at: 6, x: 0.5, y: 0.5, zoom: 1, glide: 1 }] }
  const [a, b] = splitScene(boardFrom('x', [s]), s.id, 4).scenes
  assert.equal(a.hushAt, undefined); near(b.hushAt, 2.5, 0.01)
  assert.equal(b.pins[1].at, 0); near(b.pins[0].at, 2, 0.01)
  assert.equal(a.score, 'tense'); assert.equal(b.score, 'keep')
  const before = cameraAt(s.shots, 4), after = cameraAt(b.shots, 0.1)
  near(before.zoom, after.zoom, 0.01); near(before.left, after.left, 0.01)
})

test('music changes where it is told to and is silent for the big line', () => {
  const sb = boardFrom('x', [blankScene('title', { durationInSeconds: 5 }), blankScene('title', { durationInSeconds: 5, hushAt: 2 }), blankScene('title', { durationInSeconds: 5, score: 'tense' }), blankScene('title', { durationInSeconds: 5, score: 'none' })])
  sb.meta.score = 'curious'
  const plan = musicPlan(sb)
  assert.deepEqual(plan.stretches, [{ track: 'curious', from: 0, to: 10 }, { track: 'tense', from: 10, to: 15 }])
  assert.equal(musicLevel(plan, plan.stretches[0], 7), 0)
  assert.equal(musicLevel(plan, plan.stretches[0], 4), 1)
  assert.equal(musicPlan({ ...sb, meta: { ...sb.meta, musicUrl: 'media:a' } }).stretches[0].track, 'own')
  for (const id of trackIds) assert.ok(existsSync(new URL(`../../public/studio/music/${id}.mp3`, import.meta.url)), id)
})

test('years are read from words, and prices and crowds are not', () => {
  assert.deepEqual(yearsIn('In 1832 he vetoed it.'), [1832])
  assert.deepEqual(yearsIn('the 1830s'), [1835])
  assert.deepEqual(yearsIn('18th century silver'), [1750])
  assert.deepEqual(yearsIn('$1500, 1200 men, 1,500 tons and 1900 people'), [])
  assert.equal(storyAt(demoStoryboard, 1).year, 1730)
  near(placeOf(demoStoryboard)[0], 135.5, 0.01)
  assert.ok(oldMap(1730) && !oldMap(1990) && !oldMap(undefined))
  assert.ok(sceneYears(demoStoryboard.scenes[0]).includes(1730))
})

test('the coach notices a country before its time and a picture from the wrong century', () => {
  const world = JSON.parse(readFileSync(new URL('../../node_modules/world-atlas/countries-50m.json', import.meta.url)))
  const names = new Set(world.objects.countries.geometries.map((g) => g.properties.name))
  const src = readFileSync(new URL('../../src/studio/era.ts', import.meta.url), 'utf8')
  const table = src.slice(src.indexOf('const founded'), src.indexOf('export function outOfTime'))
  const listed = [...table.matchAll(/(?:"([^"]+)"|\b([A-Z][a-z]+)): \d{4}/g)].map((m) => m[1] ?? m[2])
  assert.ok(listed.length > 50)
  assert.deepEqual(listed.filter((n) => !names.has(n)), [])
  assert.match(outOfTime('Germany', 1832), /1871/)
  assert.match(outOfTime('United States of America', 1832), /California/)
  assert.equal(outOfTime('Japan', 1730), null)
  assert.equal(outOfTime('Germany', 1932), null)
  const about = (scene) => notesFor(boardFrom('x', [blankScene('title', { durationInSeconds: 4, title: 'Why?' }), scene])).map((n) => n.text).join('\n')
  assert.match(about(blankScene('map', { durationInSeconds: 5, headline: 'Berlin, 1832', highlights: [{ country: 'Germany' }], pins: [] })), /1871/)
  const clip = (sourceLabel) => blankScene('framedClip', { durationInSeconds: 5, mediaUrl: '/x.jpg', caption: 'Jackson in 1832', sourceLabel })
  assert.match(about(clip('Portrait, 1896, public domain')), /64 years after/)
  assert.doesNotMatch(about(clip('Portrait, 1834, gift of 1942, public domain')), /years after/)
})

const ask = () => blankScene('question', { question: 'Would *you* have bought it?', choices: ['Yes', 'No <b>'], answer: 'No <b>', durationInSeconds: 12 })
test('question cards are for class, and wait before they answer', () => {
  const sb = boardFrom('x', [blankScene('title'), ask()])
  assert.equal(ask().audience, 'class')
  assert.equal(forAudience(sb, 'all').scenes.length, 1)
  assert.equal(forAudience(sb, 'class').scenes.length, 2)
  assert.ok(totalFrames(forAudience(sb, 'all')) < totalFrames(sb))
  assert.equal(forAudience(boardFrom('x', [ask()]), 'all').scenes.length, 1) // never an empty video
  const t = questionTimes(ask())
  assert.ok(t.ready < t.up && t.up < 12)
})

test('the sheet is made of the episode, escaped, and keeps its answers back', () => {
  const sb = boardFrom('Rice & <i>coins</i>', [...demoStoryboard.scenes, ask()])
  const page = sheetHtml(sb), key = sheetHtml(sb, true)
  assert.ok(!page.includes('<i>coins') && page.includes('Rice &amp; &lt;i&gt;coins'))
  assert.ok(page.includes('Would you have bought it?') && page.includes('No &lt;b&gt;'))
  assert.ok(page.includes('1697') && page.includes('Natural Earth') && page.includes('Who pays for rice'))
  assert.ok(!page.includes('class="right"') && key.includes('class="right"'))
  assert.ok(!sheetHtml(boardFrom('Empty', [blankScene('title')])).includes('undefined'))
})
