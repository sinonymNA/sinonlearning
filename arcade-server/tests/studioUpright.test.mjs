import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoStoryboard as demo } from '../../src/studio/demo.ts'
import { opiumStoryboard as opium } from '../../src/studio/opium.ts'
import { shortOf } from '../../src/studio/formats.ts'
import { blankScene, newLayer, parseStoryboard } from '../../src/studio/schema.ts'
import { tableFilm } from '../../src/studio/table/film.ts'
import { clipFrame, FLOOR, quoteTop, upright } from '../../src/studio/upright.ts'

const meta = { ...demo.meta, theme: 'journal' }, scene = (id) => demo.scenes.find((s) => s.id === id), bottom = (l) => l.y * 1920 + ((l.w * 1080) / (l.aspect ?? 1)) / 2
test('stickers beside a title keep their arrangement and stand under the words, clear of the captions', () => {
  const was = scene('open').layers, now = upright(scene('open'), meta).layers
  for (const l of now) { assert.ok(l.y > 0.5 && bottom(l) <= FLOOR, `${l.mediaName} at ${l.y}`); assert.ok(l.x - l.w / 2 >= 0 && l.x + l.w / 2 <= 1) }
  assert.ok(now[2].x < now[0].x && now[0].x < now[1].x && now[1].y < now[0].y, 'left of, right of and above as before')
  assert.ok(Math.abs(now[0].w / now[1].w - was[0].w / was[1].w) < 1e-9, 'as large beside each other as before')
  assert.ok((now[0].w * 1080) / (was[0].w * 1920) > 0.7, 'and not shrunk to nothing')
})
test('a ring round something in a picture stays round it, since the picture is cut the same way', () => {
  // The words beside the ring may be pushed in from the edge; the ring and the arrow may not.
  const s = scene('tickets'), t = upright(s, meta), a = clipFrame(s, { tall: false, square: false }, 'journal'), b = clipFrame(t, { tall: true, square: false }, 'journal')
  assert.ok(Math.abs((a.w - 50) / (a.h - 50) - (b.w - 50) / (b.h - 50)) < 1e-6)
  const k = b.w / a.w, [ring, , arrow] = t.layers, [ring0, , arrow0] = s.layers
  assert.ok(Math.abs((ring.w * 1080) / (ring0.w * 1920) - k) < 1e-6, 'the ring shrinks as the picture does')
  assert.ok(Math.abs((ring.x - arrow.x) * 1080 - (ring0.x - arrow0.x) * 1920 * k) < 3 && Math.abs((ring.y - arrow.y) * 1920 - (ring0.y - arrow0.y) * 1080 * k) < 3, 'and the arrow still points at it')
})
test('a clip that fills the screen turns to show what was marked', () => {
  const s = { ...blankScene('framedClip'), frameStyle: 'fullBleed', aspect: 16 / 9, layers: [newLayer('mark', { shape: 'circle', x: 0.85, y: 0.4, w: 0.12, aspect: 1 })] }, t = upright(s, meta)
  assert.ok(t.cropX > 0.95); assert.ok(t.layers[0].x > 0.4 && t.layers[0].x < 0.95); assert.ok(Math.abs(t.layers[0].y - 0.4) < 1e-9)
})
test('a line under a title stays under it, and one round a word stays on that word', () => {
  const end = upright(scene('end'), meta).layers[0]; assert.ok(end.x > 0.4 && end.x < 0.6 && end.y > 0.5 && end.y < 0.72, `${end.x} ${end.y}`)
  const s = { ...blankScene('title'), kicker: '', subtitle: '', align: 'center', title: 'One', layers: [newLayer('mark', { shape: 'circle', x: 0.5, y: 485 / 1080, w: 0.2, aspect: 1.6 })] }, t = upright(s, meta).layers[0]
  assert.ok(Math.abs(t.x - 0.5) < 0.02 && Math.abs(t.y - 780 / 1920) < 0.03, `${t.x} ${t.y}`)
})
test('what stood on the right side of two goes to the lower half with it', () => {
  const [l] = upright(scene('swap'), meta).layers; assert.ok(l.y > 0.53 && l.y < 0.8 && l.x > 0.6 && l.x + l.w / 2 < 1)
})
test('stickers and words beside a quote stand under it', () => {
  const s = opium.scenes.find((x) => x.type === 'quote' && x.layers.length), t = upright(s, opium.meta); assert.ok(quoteTop(t)); assert.ok(t.layers.every((l) => l.y > 0.5 && l.y < 0.83), JSON.stringify(t.layers.map((l) => l.y)))
})
test('a row of labels too wide for a phone becomes two rows, in the same order', () => {
  const s = opium.scenes.find((x) => x.layers.filter((l) => l.text?.length && l.y === 0.2).length === 4), t = upright(s, opium.meta).layers; assert.ok(new Set(t.map((l) => l.y)).size > 1); assert.ok(t.every((l, i) => !i || l.x > t[i - 1].x))
})
test('words written beside things on the table go along its near edge', () => { const s = tableFilm('toys').scenes.find((x) => x.layers.some((l) => l.kind === 'text')); assert.ok(upright(s, meta).layers.every((l) => l.y > 0.76 && l.y < 0.82)) })
test('every scene of the real films still opens, and nothing of the author’s is lost', () => {
  for (const sb of [demo, opium]) {
    const cut = shortOf(sb, sb.scenes.map((s) => s.id)), read = parseStoryboard(JSON.parse(JSON.stringify(cut))); assert.ok(read.ok, JSON.stringify(read.errors))
    cut.scenes.forEach((s, i) => { assert.equal(s.layers.length, sb.scenes[i].layers.length); s.layers.forEach((l, k) => { assert.deepEqual([l.kind, l.start, l.end], [sb.scenes[i].layers[k].kind, sb.scenes[i].layers[k].start, sb.scenes[i].layers[k].end]); assert.ok(l.x > 0 && l.x < 1 && l.y > 0 && l.y < 1, `${s.type} ${l.kind} ${l.x} ${l.y}`) }) })
  }
  assert.equal(upright(scene('news'), meta).fit, 'contain')
})
