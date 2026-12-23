// Captions, markers, sounds and saved pieces. Expected answers were written by hand.
import test from 'node:test'
import assert from 'node:assert/strict'
import { blankScene, parseStoryboard, upToDate } from '../../src/studio/schema.ts'
import { splitScene } from '../../src/studio/actions.ts'
import { captionRows, change, laid, loudness, move, ownCaptions, peaks, placeCaptions, putAt, readCaptions, roll, without, writeCaptions } from '../../src/studio/strips.ts'
import { musicLevel, musicPlan } from '../../src/studio/music.ts'
import { merged, pieceOf, pieceSchema, placePiece } from '../../src/studio/kit.ts'
import { booksOf } from '../../src/studio/econ/model.ts'
import { burgerFilm, historyFilm, productFilm } from '../../src/studio/econ/films.ts'

const film = (...lengths) => { const r = parseStoryboard({ meta: {}, scenes: lengths.map((n, i) => ({ id: `s${i + 1}`, type: 'canvas', durationInSeconds: n })) }); assert.ok(r.ok); return r.storyboard }
const SRT = '1\r\n00:00:01,000 --> 00:00:02,500\r\nThe price\r\ngoes <i>up</i>\r\n\r\n2\r\n00:00:04,250 --> 00:00:06,000\r\nThen what?\r\n'

test('reads SRT and WebVTT, with their oddities', () => {
  const a = readCaptions(SRT)
  assert.ok(a.ok)
  assert.deepEqual(a.rows, [{ from: 1, to: 2.5, text: 'The price goes up' }, { from: 4.25, to: 6, text: 'Then what?' }])
  const b = readCaptions('\uFEFFWEBVTT - made somewhere\n\nNOTE not a caption\n\nintro\n00:01.000 --> 00:02.500 align:start position:10%\n<v Ana>Rent &amp; food\n\n01:00:00.5 --> 01:00:01.000\nMuch later')
  assert.ok(b.ok)
  assert.deepEqual(b.rows.map((r) => [r.from, r.to, r.text]), [[1, 2.5, 'Rent & food'], [3600.5, 3601, 'Much later']])
  // No blank line between two, one running into the next, one with no words, one backwards.
  const c = readCaptions('1\n00:00:01,000 --> 00:00:05,000\nOne\n2\n00:00:03,000 --> 00:00:04,000\nTwo\n\n3\n00:00:06,000 --> 00:00:07,000\n\n4\n00:00:09,000 --> 00:00:08,000\nBack')
  assert.ok(c.ok)
  assert.deepEqual(c.rows, [{ from: 1, to: 3, text: 'One' }, { from: 3, to: 4, text: 'Two' }])
  assert.equal(c.notes.length, 3)
  for (const bad of ['', 'just words', '{"a":1}', '00:00 --> later']) assert.equal(readCaptions(bad).ok, false)
})

test('captions go to the scene they start in and come out at the same times', () => {
  const sb = placeCaptions(film(4, 4), readCaptions(SRT).rows)
  assert.deepEqual(sb.scenes.map((s) => s.captions.map((c) => [c.at, c.to])), [[[1, 2.5]], [[0.25, 2]]])
  assert.ok(ownCaptions(sb))
  assert.deepEqual(readCaptions(writeCaptions(sb, 'srt')).rows, readCaptions(SRT).rows)
  assert.deepEqual(readCaptions(writeCaptions(sb, 'vtt')).rows, readCaptions(SRT).rows)
  assert.match(writeCaptions(sb, 'vtt'), /^WEBVTT\n\n00:00:01\.000 --> 00:00:02\.500\n/)
  const back = parseStoryboard(JSON.parse(JSON.stringify(sb)))
  assert.ok(back.ok); assert.deepEqual(back.storyboard.scenes, sb.scenes)
  // An angle bracket survives WebVTT.
  const lt = placeCaptions(film(4), [{ from: 0, to: 1, text: 'cost < price & more' }])
  assert.equal(readCaptions(writeCaptions(lt, 'vtt')).rows[0].text, 'cost < price & more')
})

test('without captions of its own, a film speaks its narration', () => {
  const sb = film(5, 5); sb.scenes[1].narrationText = 'Six words are said in here.'
  assert.equal(ownCaptions(sb), false)
  const rows = captionRows(sb)
  assert.equal(rows.length, 1); assert.equal(rows[0].from, 5); assert.ok(rows[0].to <= 10)
})

test('a scene that moves takes its captions, markers and sounds; a cut shares them out', () => {
  let sb = placeCaptions(film(6, 4), [{ from: 1, to: 2, text: 'a' }, { from: 4, to: 5, text: 'b' }])
  sb = putAt(sb, 'markers', [{ from: 7, it: { id: 'm1', at: 0, name: 'turn' } }])
  sb = putAt(sb, 'sounds', [{ from: 3.5, it: { id: 'n1', url: 'media:x', name: 'Till', at: 0, seconds: 2, skip: 0, volume: 1, fadeIn: 0, fadeOut: 0 } }])
  assert.equal(laid(sb, 'markers')[0].it.at, 1)
  const cut = splitScene(sb, 's1', 3)
  assert.deepEqual(cut.scenes.map((s) => [s.captions.map((c) => c.text + c.at + '-' + c.to), s.sounds.map((x) => x.at), s.markers.length]), [[['a1-2'], [], 0], [['b1-2'], [0.5], 0], [[], [], 1]])
  assert.deepEqual(laid(cut, 'captions').map((x) => x.from), [1, 4], 'nothing moved in time')
  const [next, scene, id] = move(sb, 'markers', 's2', 'm1', 2.25)
  assert.deepEqual([scene, next.scenes[0].markers[0].at, next.scenes[1].markers.length, id], ['s1', 2.25, 0, 'm1'])
  assert.equal(change(next, 'markers', 's1', 'm1', { name: 'x' }).scenes[0].markers[0].name, 'x')
  assert.equal(without(next, 'markers', 's1', 'm1').scenes[0].markers.length, 0)
})

test('moving one cut leaves everything after it where it was', () => {
  let sb = placeCaptions(film(5, 5, 3), [{ from: 5.5, to: 6, text: 'near the cut' }, { from: 11, to: 12, text: 'last' }])
  const next = roll(sb, 's1', 7)
  assert.deepEqual(next.scenes.map((s) => s.durationInSeconds), [7, 3, 3])
  assert.deepEqual(laid(next, 'captions').map((x) => [x.scene, x.from]), [['s1', 5.5], ['s3', 11]])
  assert.deepEqual(roll(sb, 's1', 99).scenes.map((s) => s.durationInSeconds), [9, 1, 3], 'a scene keeps a second')
  assert.equal(roll(sb, 's3', 5), null, 'nothing follows the last')
})

test('sounds fade by the clock, and the music keeps to its ends', () => {
  const c = { volume: 0.8, fadeIn: 2, fadeOut: 1, seconds: 10 }
  assert.deepEqual([0, 1, 2, 5, 9.5, 10].map((t) => Math.round(loudness(c, t) * 100) / 100), [0, 0.4, 0.8, 0.8, 0.4, 0])
  assert.equal(loudness({ ...c, fadeIn: 0, fadeOut: 0 }, 0), 0.8)
  const sb = film(10, 10); sb.meta.musicUrl = 'media:m'
  const plan = musicPlan(sb), s = plan.stretches[0]
  assert.equal(musicLevel(plan, s, 2, { musicIn: 4, musicOut: 5 }), 0.5)
  assert.equal(musicLevel(plan, s, 17.5, { musicIn: 4, musicOut: 5 }), 0.5)
  assert.equal(musicLevel(plan, s, 0.25), 0.5, 'as it was before there was a choice')
  assert.deepEqual(peaks(Float32Array.from([0, 0.5, -1, 0.25]), 2), [0.5, 1])
})

test('an episode from before opens, and sounds as it did', () => {
  const old = JSON.parse(JSON.stringify(film(4))); delete old.meta.mix; for (const s of old.scenes) { delete s.captions; delete s.markers; delete s.sounds }
  const now = upToDate(old)
  assert.deepEqual([now.scenes[0].captions, now.scenes[0].markers, now.scenes[0].sounds], [[], [], []])
  assert.deepEqual(now.meta.mix, { voice: 1, effects: 1, musicIn: 0.5, musicOut: 1.2 })
})

test('a saved piece brings its numbers to another film', () => {
  const from = burgerFilm(), scene = from.scenes.find((s) => s.objects.some((o) => o.kind === 'breakdown')), split = scene.objects.find((o) => o.kind === 'breakdown')
  const piece = pieceSchema.parse(JSON.parse(JSON.stringify(pieceOf(from, scene, [split.id], 'Where it goes', 'p1'))))
  assert.ok(piece.econ.variables.length >= 7 && piece.econ.variables.length <= from.econ.variables.length)
  // Into an empty film: the same total.
  const empty = parseStoryboard({ meta: {}, scenes: [blankScene('econ')] }).storyboard
  const [a, , ids] = placePiece(empty, empty.scenes[0].id, piece), total = (sb, o) => booksOf(sb.econ).value(o.total)
  assert.equal(ids.length, 1)
  assert.equal(total(a, a.scenes[0].objects[0]).n, 15)
  assert.equal(booksOf(a.econ).value(split.total).n, 15)
  // Into the film it came from: the film's own price, so nothing is doubled.
  const dear = structuredClone(from); dear.econ.variables.find((v) => v.id === 'price').value = 16
  const [b, , [id]] = placePiece(dear, dear.scenes[0].id, piece)
  assert.equal(b.econ.variables.length, dear.econ.variables.length)
  assert.equal(total(b, b.scenes[0].objects.find((o) => o.id === id)).n, 16)
  // Into a film where "price" is something else: it gets another id and both stand.
  const other = structuredClone(empty); other.econ = { code: 'USD', scenarios: [], sources: [], datasets: [], variables: [{ ...from.econ.variables.find((v) => v.id === 'price'), name: 'Price of a shoe', value: 60 }] }
  const [c] = placePiece(other, other.scenes[0].id, piece)
  assert.equal(booksOf(c.econ).get('price').n, 60)
  assert.equal(total(c, c.scenes[0].objects[0]).n, 15)
})

test('a saved scene brings its data and sources, and opens on its own', () => {
  const from = historyFilm(), scene = from.scenes.find((s) => s.type === 'econ' && s.objects.some((o) => o.kind === 'chart')), piece = pieceOf(from, scene, [], 'Jobs', 'p2')
  assert.ok(piece.econ.datasets.length === 1 && piece.econ.sources.length >= 1)
  const to = productFilm(), [next, id] = placePiece(to, to.scenes[0].id, piece)
  assert.equal(next.scenes[1].id, id); assert.notEqual(id, scene.id)
  assert.equal(next.econ.datasets.length, to.econ.datasets.length + 1)
  assert.ok(parseStoryboard(JSON.parse(JSON.stringify(next))).ok)
  // Twice: the data is not kept twice.
  const [again] = placePiece(next, id, piece)
  assert.equal(again.econ.datasets.length, next.econ.datasets.length)
  assert.equal(merged(from.econ, piece.econ, [])[0].sources.length, from.econ.sources.length)
})
