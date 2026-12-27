// The Opium Wars episode: a whole four minutes, held to the studio's own rules.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { vesselOf } from '../../src/studio/battle.ts'
import { creditsOf } from '../../src/studio/credits.ts'
import { yearsIn } from '../../src/studio/era.ts'
import { ownFiles } from '../../src/studio/files.ts'
import { notesFor } from '../../src/studio/notes.ts'
import { opiumStoryboard as sb } from '../../src/studio/opium.ts'
import { unread } from '../../src/studio/readers.ts'
import { lineOf, travelled } from '../../src/studio/line.ts'
import { parseStoryboard } from '../../src/studio/schema.ts'
import { choppy } from '../../src/studio/text.ts'
import { tidyBoard } from '../../src/studio/tidy.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const film = sb.scenes.filter((s) => s.audience !== 'class')

test('it runs about four minutes and the Coach and Tidy have nothing to say', () => {
  const long = film.reduce((n, s) => n + s.durationInSeconds, 0)
  assert.ok(long > 230 && long < 255, String(long))
  assert.deepEqual(notesFor(sb), [])
  assert.deepEqual(tidyBoard(sb).fixed, [])
  assert.deepEqual(parseStoryboard(JSON.parse(JSON.stringify(sb))).storyboard, sb)
})

test('every sentence runs on to the next one, with no long line and then a short jab', () => {
  for (const s of film) assert.equal(choppy(s.narrationText), choppy(''), s.id)
})

test('every take is there, is of these words, and fits its scene', () => {
  assert.deepEqual(unread(sb.scenes, sb.meta).map((s) => s.id), [])
  for (const s of film.filter((x) => x.narrationText)) assert.ok(s.voiceSeconds < s.durationInSeconds, s.id)
})

test('every picture and take is on the disk, kept for offline, and credited', () => {
  const own = new Set(ownFiles()), credits = readFileSync(join(root, 'public/studio/china/CREDITS.md'), 'utf8')
  const used = new Set([...JSON.stringify(sb).matchAll(/"(\/studio\/[^"]+)"/g)].map((m) => m[1]))
  assert.ok(used.size > 20)
  for (const path of used) {
    assert.ok(existsSync(join(root, 'public', path)), path)
    assert.ok(own.has(path), path)
    if (path.endsWith('.webp')) assert.ok(credits.includes(path.split('/').pop()), path)
  }
  assert.equal(sb.scenes.at(-1).type, 'credits')
  for (const line of creditsOf(sb).filter((x) => /^(Maps|Narration)/.test(x))) assert.ok(sb.scenes.at(-1).sources.includes(line), line)
})

test('a unit of ships sails what it is given, or what suits its age', () => {
  const s = sb.scenes.find((x) => x.type === 'battle')
  assert.equal(vesselOf(s, s.units[0]), 'steamer')
  assert.equal(vesselOf(s, s.units[1]), 'junk')
  const plain = { ...s.units[0], vessel: undefined }
  assert.deepEqual(['shields', 'muskets', 'modern'].map((dress) => vesselOf({ ...s, dress }, plain)), ['galley', 'warship', 'carrier'])
})

test('"the late 1700s" is not 1700', () => {
  const [year] = yearsIn('By the late 1700s they were buying tea.')
  assert.ok(year >= 1770 && year <= 1799, String(year))
})

test('a smooth route passes its turns without halting at them', () => {
  const way = { from: [0, 0], via: [[10, 0], [10, 10]], to: [20, 10], bend: 0.3 }, at = (p) => p
  assert.equal(lineOf(way, at).stops.length, 3)
  const l = lineOf({ ...way, smooth: true }, at)
  assert.equal(l.stops.length, 1)
  for (const turn of way.via) assert.ok(l.pts.some((p) => Math.hypot(p[0] - turn[0], p[1] - turn[1]) < 1e-6))
  let was = 0
  for (let u = 0.02; u < 1; u += 0.02) { const now = travelled(l, u); assert.ok(now > was); was = now }
})
