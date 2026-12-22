// The narrator: how history is read aloud, breath by breath, and what may be
// read again. The voice itself is not tested here.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { closeUp } from '../../src/studio/cuts.ts'
import { battles } from '../../src/studio/battles.ts'
import { phaseTimes } from '../../src/studio/battle.ts'
import { creditsOf } from '../../src/studio/credits.ts'
import { ownFiles } from '../../src/studio/files.ts'
import { fitTake, narrationTimes } from '../../src/studio/moments.ts'
import { isStale, madeFrom, readerIds, readers, readingOf, unread } from '../../src/studio/readers.ts'
import { knownIn, marked, names, soundsOf, unmarked } from '../../src/studio/say.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { aloud, breathsOf, CEILING, joined, LEVEL, loudness, mastered, ordinal, talkOf, wavOf, yearWords } from '../../src/studio/speak.ts'
import { speechSpans } from '../../src/studio/voice.ts'

const board = (scenes, meta = {}) => { const r = parseStoryboard({ meta: { title: 'T', ...meta }, scenes }); assert.ok(r.ok, JSON.stringify(r.errors)); return r.storyboard }
const scene = (narrationText, more = {}) => ({ ...blankScene('title'), narrationText, ...more })

test('years, kings, wars and money are said the way a teacher says them', () => {
  for (const [y, words] of [[1066, 'ten sixty-six'], [1453, 'fourteen fifty-three'], [1900, 'nineteen hundred'], [1906, 'nineteen oh six'], [2000, 'two thousand'], [2008, 'two thousand eight'], [2024, 'twenty twenty-four'], [216, 'two sixteen'], [509, 'five oh nine'], [44, 'forty-four'], [1000, 'one thousand'], [1001, 'one thousand one']]) assert.equal(yearWords(y), words)
  assert.deepEqual([1, 2, 3, 8, 12, 14, 20, 21, 31].map(ordinal), ['first', 'second', 'third', 'eighth', 'twelfth', 'fourteenth', 'twentieth', 'twenty-first', 'thirty-first'])
  for (const [said, words] of [
    ['In 1066, William won.', 'In ten sixty-six, William won.'],
    ['World War II ended.', 'World War two ended.'],
    ['Louis XIV and Henry VIII’s wives', "Louis the fourteenth and Henry the eighth's wives"],
    ['Elizabeth I was queen. Then I left. Malcolm X spoke.', 'Elizabeth the first was queen. Then I left. Malcolm X spoke.'],
    ['Charles V, 1861–1865', 'Charles the fifth, eighteen sixty-one to eighteen sixty-five'],
    ['It was 1861–65', 'It was eighteen sixty-one to sixty-five'],
    ['in 216 BCE and AD 79', 'in two sixteen B C E and A D seventy-nine'],
    ['the 1860s', 'the eighteen sixties'],
    ['on 3 July 1863', 'on the third of July eighteen sixty-three'],
    ['On July 4, 1776', 'On July fourth, seventeen seventy-six'],
    ['July 1863', 'July eighteen sixty-three'],
    ['1,250 men and $1500', '1,250 men and $1500'],
    ['c. 1840, *really*', 'around eighteen forty, really'],
    ['€2.5 million', '2.5 million euros'],
  ]) assert.equal(aloud(said), words)
})

test('every known name has sounds, and is swapped for them only as a whole word', () => {
  assert.ok(Object.keys(names).length > 150)
  for (const [w, s] of Object.entries(names)) {
    assert.ok(soundsOf(s), `${w}: ${s}`)
    assert.ok(/[A-Z]/.test(s) || !s.includes('-'), `${w}: ${s} has a loud part`)
  }
  assert.equal(soundsOf('toh-koo-GAH-wuh'), 'toʊkuːɡˈɑːwə')
  assert.equal(soundsOf('Smith?'), null)
  const { text, sounds } = marked('Moctezuma’s gold, the Qin wall, a chinquapin and Moctezuma')
  assert.equal(text, '[{] gold, the [{{{] wall, a chinquapin and [{{]')
  assert.deepEqual(sounds, ['mɑːktɛzˈuːməz', 'mɑːktɛzˈuːmə', 'tʃˈɪn'])
  assert.equal(unmarked('[{] ɡˈoʊld [{{{]', sounds), 'mɑːktɛzˈuːməz ɡˈoʊld tʃˈɪn')
  // The author's own way comes first, and may be ordinary words.
  assert.equal(marked('Qin', [{ word: 'qin', say: 'KEEN' }]).sounds[0], 'kˈiːn')
  assert.equal(marked('NATO', [{ word: 'NATO', say: 'the N8 alliance' }]).text, 'the N8 alliance')
  assert.deepEqual(knownIn('Zhou Enlai met nobody').map((k) => k.word).sort(), ['Zhou', 'Zhou Enlai'])
  assert.equal(marked('Zhou Enlai').sounds.length, 1, 'the longer name wins')
})

test('narration is cut into breaths the voice can hold, with rests between', () => {
  const b = breathsOf('Dr. Smith met Gen. Lee in the U.S. Army. He waited... Then what? “Nothing.”\nA new thought')
  assert.deepEqual(b.map((x) => x.text), ['Dr. Smith met Gen. Lee in the U.S. Army.', 'He waited...', 'Then what?', '“Nothing.”', 'A new thought.'])
  assert.ok(b[1].pause > b[2].pause && b[2].pause > b[0].pause && b[3].pause > b[1].pause && b[4].pause === 0)
  assert.equal(breathsOf('One. Two.', [], 2)[0].pause, 1.3 / 1.3 * 0.64)
  const long = 'The king wanted gold, and the people wanted bread, '.repeat(20) + 'and nobody got either'
  const parts = breathsOf(long)
  assert.ok(parts.every((p) => p.text.length <= 242))
  assert.equal(parts.map((p) => p.text.replace(/[.,]/g, '')).join(' ').replace(/\s+/g, ' '), long.replace(/,/g, ''), 'not a word is lost')
  assert.ok(breathsOf('a'.repeat(700)).every((p) => p.text.length <= 242))
  assert.deepEqual(breathsOf(' … \n*'), [])
})

test('takes are trimmed, joined and brought to one loudness without clipping', () => {
  const rate = 24000, tone = (seconds, level, hz = 200) => Float32Array.from({ length: seconds * rate }, (_, i) => level * Math.sin((i * hz * 2 * Math.PI) / rate))
  const padded = new Float32Array(rate * 2); padded.set(tone(1, 0.3), rate * 0.5)
  const talk = talkOf(padded, rate)
  assert.ok(talk.length / rate > 1 && talk.length / rate < 1.2, `${talk.length / rate}`)
  assert.equal(talkOf(new Float32Array(rate), rate).length, 0)
  const all = joined([{ samples: talk, pause: 0.5 }, { samples: talk, pause: 0 }], rate)
  assert.equal(speechSpans(all, rate).length, 2)
  for (const level of [0.02, 0.2, 0.9]) {
    const out = mastered(joined([{ samples: tone(1, level), pause: 0.4 }, { samples: tone(1, level * 0.6), pause: 0 }], rate), rate)
    assert.ok(Math.abs(loudness(out, rate) - LEVEL) < 0.6, `${level}: ${loudness(out, rate)}`)
    assert.ok(out.every((v) => Math.abs(v) <= CEILING && !Number.isNaN(v)))
  }
  assert.ok(mastered(new Float32Array(rate), rate).every((v) => v === 0))
  const wav = wavOf(tone(1, 0.5), rate)
  assert.deepEqual([wav.type, wav.size], ['audio/wav', 44 + rate * 2])
})

test('a person’s own recording is never read over, and changed words are noticed', () => {
  const sb = board([scene('In 1066, William won.'), scene('My own take.', { voiceUrl: 'media:me', voiceSeconds: 2 }), scene('')])
  assert.deepEqual(unread(sb.scenes, sb.meta).map((s) => s.narrationText), ['In 1066, William won.'])
  const by = madeFrom(sb.scenes[0], sb.meta), read = { ...fitTake(sb.scenes[0], 'media:a', 2, [[0.1, 1.9]]).scene, voiceBy: by }
  assert.equal(isStale(read, sb.meta), false)
  assert.equal(isStale({ ...read, narrationText: 'In  1066, William won. ' }, sb.meta), false, 'spaces are not words')
  assert.equal(isStale({ ...read, narrationText: 'In 1066, Harold lost.' }, sb.meta), true)
  assert.equal(isStale(read, { ...sb.meta, narrator: { ...sb.meta.narrator, voice: 'george' } }), true)
  assert.equal(isStale(read, { ...sb.meta, sayAs: [{ word: 'Cannae', say: 'KAN-eye' }] }), false, 'a name that is not in it')
  assert.equal(isStale(read, { ...sb.meta, sayAs: [{ word: 'William', say: 'VIL-helm' }] }), true)
  // Recording over it makes it yours; cutting words out keeps it in step.
  assert.equal(fitTake(read, 'media:b', 3).scene.voiceBy, undefined)
  const cut = closeUp(read, [[0.5, 1]], [0, 1])
  assert.equal(cut.narrationText, 'William won.')
  assert.equal(isStale(cut, sb.meta), false)
  assert.ok(creditsOf({ ...sb, scenes: [read] }).some((c) => /computer voice/.test(c)))
  assert.ok(!creditsOf(sb).some((c) => /computer voice/.test(c)))
})

// Heard in a real reading by a speech recogniser, second by second.
test('words are where they are heard, and each phase of a battle waits for its own sentence', () => {
  const heard = { Hannibal: 2.4, Rome: 4.5, His: 7.5, away: 9.5, push: 10.7, 'Hannibal’s': 12.0, trap: 14.6, best: 15.6, back: 19.4, nightfall: 21.7, dead: 24.0 }
  const text = 'In 216 BCE, Hannibal is deep inside Italy, and Rome sends its biggest army ever to stop him. His horsemen chase the Roman horsemen away. The Romans push forward, and Hannibal’s middle slowly backs up. It is a trap. His best soldiers close in from both sides, and his horsemen come back to block the only way out. By nightfall, tens of thousands of Romans are dead.'
  const speech = [[0.1, 1.86], [2.3, 4.02], [4.38, 7.04], [7.5, 9.84], [10.34, 11.54], [11.88, 13.7], [14.26, 15.02], [15.52, 18.08], [18.5, 21.04], [21.56, 22.26], [22.54, 24.26]]
  const { scene: s } = fitTake({ ...battles[0].scene(), narrationText: text }, 'media:x', 24.42, speech), said = narrationTimes(s)
  for (const [w, at] of Object.entries(heard)) { const t = said.find((x) => x.text.replace(/[.,]$/, '') === w).from; assert.ok(Math.abs(t - at) < 0.35, `${w}: ${t}, heard at ${at}`) }
  const starts = [7.5, 10.3, 14.3, 18.6]
  phaseTimes(s).forEach((t, i) => assert.ok(Math.abs(t - starts[i]) < 0.4, `phase ${i + 1}: ${t}, said at ${starts[i]}`))
})

test('every voice is there, can be tried first, and can be mixed', () => {
  const copied = readFileSync(new URL('../../scripts/copy-hd-assets.mjs', import.meta.url), 'utf8')
  for (const id of readerIds) {
    assert.ok(copied.includes(`"${readers[id].file}"`), id)
    assert.ok(existsSync(new URL(`../../public/studio/voices/${id}.mp3`, import.meta.url)), id)
    assert.ok(ownFiles().includes(`/studio/voices/${id}.mp3`))
  }
  const { meta } = board([scene('x')], { narrator: { blend: 'michael', mix: 0.4 } })
  assert.deepEqual(readingOf(null, meta).voices, [['af_heart', 0.6], ['am_michael', 0.4]])
  assert.deepEqual(readingOf({ reader: 'george' }, meta).voices, [['bm_george', 1]], 'somebody else reads alone')
})
