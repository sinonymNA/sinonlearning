// From a chatbot's answer to an episode: the brief, mending what comes back,
// and picture links. Run: node --test arcade-server/tests/studioProcess.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { bringIn, commonsTitle, linkIn, linksOf, swapLinks } from '../../src/studio/links.ts'
import { CUT_OFF, readAnswer } from '../../src/studio/mend.ts'
import { fitTake, narrationTimes } from '../../src/studio/moments.ts'
import { rowOfLink } from '../../src/studio/museum.ts'
import { notesFor } from '../../src/studio/notes.ts'
import { layoutPrompt, partnerPrompt, promptExample } from '../../src/studio/prompt.ts'
import { searchIn } from '../../src/studio/search.ts'
import { parseStoryboard } from '../../src/studio/schema.ts'
import { readingTime } from '../../src/studio/script.ts'

const ok = (text) => { const r = readAnswer(text); assert.ok(r.ok, r.error); return r }
const answer = (scenes, meta = { title: 'T' }) => 'Here it is!\n```json\n' + JSON.stringify({ meta, scenes }) + '\n```\nPaste it into the studio.'
const LINK = 'https://commons.wikimedia.org/wiki/File:Opium_smokers_(1858).jpg'

test('the brief walks through five steps in order, and the author tells the story', () => {
  const p = partnerPrompt('Silk Road', 4)
  const at = ['STEP 1. WHAT I KNOW', 'STEP 2. FILL MY GAPS', 'STEP 3. I TELL THE STORY', 'STEP 4. MY CHOICES', 'STEP 5. MY SCRIPT AND THE FILE', 'THE FILE\n'].map((s) => p.indexOf(s))
  assert.ok(at.every((x, i) => x > (at[i - 1] ?? 0)), at.join())
  for (const w of ['speech to text', 'one question at a time', 'Special:MediaSearch', 'about 620 words', 'about 7 moments', 'Never give me a link to a picture yourself', 'I choose every picture', 'square brackets', '"when"', 'hushWhen'].map((x) => x.toLowerCase())) assert.ok(p.toLowerCase().includes(w), w)
  assert.ok(!/undefined|NaN|\[object/.test(p + layoutPrompt('x')))
})

test('the example in the brief comes back whole', () => {
  const { storyboard: sb, mended } = ok(answer(promptExample.scenes, promptExample.meta))
  assert.equal(mended, 0)
  assert.deepEqual(sb.scenes.map((s) => s.type), promptExample.scenes.map((s) => s.type))
  assert.equal(sb.meta.score, 'curious')
  const clip = sb.scenes[3], note = clip.layers[0]
  assert.equal(searchIn(clip.mediaUrl), 'silver denarius Nero', 'words to look for travel as a search')
  // The note lands on "less silver", which is said past the middle.
  const said = narrationTimes(clip).find((w) => w.text === 'less')
  assert.ok(Math.abs(note.start - said.from) < 0.2, `${note.start} for ${said.from}`)
})

test('one bad value costs that value, and the words are always kept', () => {
  const words = ['One tulip cost a house.', 'It came from the mountains.', 'Everyone wanted one, and then nobody did.', 'Look at this.', 'The end of it.']
  const { storyboard: sb, mended } = ok(answer([
    { type: 'title', durationInSeconds: '4 seconds', title: 'Tulips', transition: 'swoosh', narrationText: words[0] },
    { type: 'map', durationInSeconds: 5, focusCoords: [200, 41], zoom: 90, pins: [{ label: 'Nowhere' }, { label: 'Istanbul', coords: [28.9, 41] }], narrationText: words[1] },
    { type: 'hologram', durationInSeconds: 5, narrationText: words[2] },
    { type: 'framedClip', durationInSeconds: 1, frameStyle: 'golden', effects: 'rain', layers: [{ kind: 'text', text: 'wow', size: 4, enter: 'zoomies' }, { kind: 'sticker' }, { kind: 'image', mediaUrl: '', mediaName: 'a tulip' }], narration: words[3] },
    { type: 'timeline', durationInSeconds: 5, events: [], narrationText: words[4] },
  ]))
  assert.deepEqual(sb.scenes.map((s) => s.narrationText), words)
  assert.ok(mended >= 7)
  assert.deepEqual(sb.scenes.map((s) => s.type), ['title', 'map', 'canvas', 'framedClip', 'canvas'])
  assert.deepEqual(sb.scenes[3].layers.map((l) => [l.kind, l.enter]), [['text', 'pop']])
  assert.deepEqual(sb.scenes[3].effects, ['rain'])
  for (const s of sb.scenes) assert.ok(s.durationInSeconds >= readingTime(s.narrationText))
  const map = ok(answer([{ type: 'map', durationInSeconds: 5, focusCoords: [28, 41], zoom: 90, pins: [{ label: 'Nowhere' }, { label: 'Istanbul', coords: [28.9, 41] }], narrationText: 'x' }])).storyboard.scenes[0]
  assert.deepEqual([map.zoom, map.pins.map((p) => p.label)], [5, ['Istanbul']], 'framed by the app')
})

test('loose JSON is read, answers in parts are joined, and half an answer is refused', () => {
  const s = (n) => `{"type":"quote","durationInSeconds":4,"quote":"Q${n}","narrationText":"Line ${n}"}`
  assert.equal(ok(`{"meta":{"title":"A"}, // the title\n"scenes":[${s(1)},\n${s(2)},],}`).storyboard.scenes.length, 2)
  assert.equal(ok(`{"scenes":[{"type":"quote","durationInSeconds":4,"quote":"two\nlines // kept"}]}`).storyboard.scenes[0].quote, 'two lines // kept')
  assert.equal(ok(`{“scenes”:[{“type”:“quote”,“durationInSeconds”:4,“quote”:“Bent”}]}`).storyboard.scenes[0].quote, 'Bent')
  const both = ok(`Part 1 {of 2}:\n\`\`\`json\n{"meta":{"title":"Whole"},"scenes":[${s(1)}]}\n\`\`\`\nPart 2:\n\`\`\`json\n{"scenes":[${s(2)}]}\n\`\`\``).storyboard
  assert.deepEqual([both.meta.title, ...both.scenes.map((x) => x.quote)], ['Whole', 'Q1', 'Q2'])
  assert.deepEqual(readAnswer(`{"scenes":[${s(1)},{"type":"quo`), { ok: false, error: CUT_OFF })
  assert.match(readAnswer('{"scenes": [}]').error, /not valid/)
  assert.equal(readAnswer('no file here').ok, false)
})

test('an episode made here keeps its own timing', () => {
  const made = parseStoryboard({ scenes: [{ id: 'a', type: 'quote', durationInSeconds: 2, quote: 'Q', narrationText: 'Many more words than two seconds of time will ever hold for anyone', layers: [{ id: 'l', kind: 'text', text: 'time', start: 0.4 }] }] }).storyboard
  assert.deepEqual(ok(JSON.stringify(made)).storyboard, made)
})

test('links are found however they were pasted', () => {
  assert.equal(linkIn(`[painting](${LINK})`), LINK)
  assert.equal(linkIn(`see <${LINK}>.`), LINK)
  assert.equal(linkIn('http://a.org/b.jpg,'), 'https://a.org/b.jpg')
  assert.equal(linkIn('the link I gave you'), '')
  for (const u of [LINK, LINK + '?uselang=nl', 'https://commons.m.wikimedia.org/wiki/File:Opium_smokers_(1858).jpg', 'https://nl.wikipedia.org/wiki/Bestand:Opium_smokers_(1858).jpg', 'https://en.wikipedia.org/wiki/Opium#/media/File:Opium_smokers_(1858).jpg',
    'https://upload.wikimedia.org/wikipedia/commons/a/ab/Opium_smokers_%281858%29.jpg', 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Opium_smokers_%281858%29.jpg/330px-Opium_smokers_%281858%29.jpg', 'https://commons.wikimedia.org/wiki/Special:FilePath/Opium_smokers_(1858).jpg'])
    assert.equal(commonsTitle(u), 'Opium smokers (1858).jpg', u)
  for (const u of ['https://en.wikipedia.org/wiki/First_Opium_War', 'https://example.com/wiki/File:A.jpg', 'https://wikipedia.org.example.com/wiki/File:A.jpg']) assert.equal(commonsTitle(u), null, u)
  const rows = JSON.parse(readFileSync(new URL('../../public/studio/museum.json', import.meta.url), 'utf8')), of = (m) => rows.find((r) => r[3] === m && !r[5].startsWith('https'))
  for (const [m, link] of [[0, (r) => `https://www.si.edu/object/somebody:npg_${r[5]}`], [2, (r) => `https://americanart.si.edu/artwork/a-title-${r[5]}`], [1, (r) => `https://n2t.net/ark:/65665/ng49ca746${r[5]}`], [4, (r) => `https://ids.si.edu/ids/deliveryService?id=NPM-${r[4]}&max=800`]])
    assert.equal(rowOfLink(rows, link(of(m)))?.[4], of(m)[4])
  assert.equal(rowOfLink(rows, 'https://www.si.edu/object/nothing:nmah_1'), null)
})

test('a picture takes the place of its link, with its credit', async () => {
  const { storyboard: sb } = ok(answer([
    { type: 'framedClip', durationInSeconds: 5, mediaUrl: `[here](${LINK})`, mediaName: 'Smokers', caption: 'Find: smokers', narrationText: 'Look.', layers: [{ kind: 'image', mediaUrl: LINK, w: 0.9 }] },
    { type: 'versus', durationInSeconds: 5, left: { label: 'A', mediaUrl: LINK }, right: { label: 'B' }, narrationText: '' },
    { type: 'credits', durationInSeconds: 5, sources: ['A book'] },
    { type: 'photos', durationInSeconds: 5, items: [{ mediaUrl: 'https://example.com/x.jpg', caption: 'x' }], narrationText: '' },
  ]))
  assert.deepEqual(linksOf(sb), [LINK, 'https://example.com/x.jpg'])
  const got = new Map([[LINK, { url: 'media:one', name: 'Opium smokers (1858)', type: 'image', aspect: 0.5, credit: 'A. Painter, Public domain, Wikimedia Commons' }]])
  const next = swapLinks(sb, got), [a, b] = next.scenes
  assert.deepEqual([a.mediaUrl, a.mediaName, a.aspect, a.caption, a.sourceLabel], ['media:one', 'Smokers', 0.5, '', 'A. Painter, Public domain, Wikimedia Commons'])
  assert.equal(b.left.mediaUrl, 'media:one')
  assert.deepEqual(next.scenes[2].sources.slice(0, 2), ['A book', 'Smokers: A. Painter, Public domain, Wikimedia Commons'])
  const l = a.layers[0]
  assert.ok((l.w * next.meta.width) / l.aspect <= next.meta.height * 0.63, 'it stays on the stage')
  assert.equal(l.style, 'print')
  assert.deepEqual(linksOf(next), ['https://example.com/x.jpg'])
  assert.ok(parseStoryboard(next).ok)
  assert.ok(notesFor(next).some((n) => n.kind === 'Missing' && /still only a link to example\.com/.test(n.text)))
  await assert.rejects(bringIn('https://www.youtube.com/watch?v=x'), /video page/)
})

test('what was timed by a guess follows its words into the first recording', () => {
  const { storyboard: sb } = ok(answer([{ type: 'framedClip', durationInSeconds: 6, narrationText: 'They waited for a very long time, and then the whole tower came down.', layers: [{ kind: 'mark', shape: 'circle', when: 'tower came down' }], shots: [{ when: 'tower', x: 0.5, y: 0.5, zoom: 1 }] }]))
  const s = sb.scenes[0], word = (x) => narrationTimes(x).find((w) => w.text === 'tower').from
  assert.ok(Math.abs(s.layers[0].start - word(s)) < 0.2 && Math.abs(s.shots[0].at - word(s)) < 0.2)
  const slow = fitTake(s, 'media:t', 11, [[0.2, 10.8]]).scene
  assert.ok(Math.abs(slow.layers[0].start - word(slow)) < 0.25, `${slow.layers[0].start} for ${word(slow)}`)
  assert.ok(Math.abs(slow.shots[0].at - word(slow)) < 0.25)
})

test('a close-up never pushes a note off the screen, and maps are credited', () => {
  const text = 'Every country had its own building, all of them in a long row standing along the water.'
  const clip = (when, shot) => ({ type: 'framedClip', durationInSeconds: 6, narrationText: text, layers: [{ kind: 'text', text: 'one each', x: 0.17, y: 0.2, when }], shots: [{ when: shot, x: 0.5, y: 0.5, zoom: 1.4 }] })
  const { storyboard: sb } = ok(answer([clip('own building', 'along the water'), clip('along the water', 'long row'), { type: 'map', durationInSeconds: 4, focusCoords: [0, 0], narrationText: '' }, { type: 'credits', durationInSeconds: 4 }]))
  const [a, b] = sb.scenes
  assert.ok(a.layers[0].end <= a.shots[0].at && a.layers[0].end - a.layers[0].start >= 1.4)
  assert.deepEqual([b.shots.length, b.layers[0].end], [0, undefined])
  assert.deepEqual(sb.scenes[3].sources, ['Maps: Natural Earth, public domain'])
})
