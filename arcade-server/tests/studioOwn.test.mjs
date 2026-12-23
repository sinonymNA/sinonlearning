// Things made from a photo: the edge that is found, the shape that is blown up
// from it, its true shares, and how a film carries them.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readAnswer } from '../../src/studio/mend.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { backdrop, cutLines, holesIn } from '../../src/studio/snip.ts'
import { fillLoop } from '../../src/studio/lift.ts'
import { acts, lookIds } from '../../src/studio/table/schema.ts'
import { camAt, seen, stageAt } from '../../src/studio/table/acts.ts'
import { brighten, changeOwn, edgeColor, idFor, mould, ownIn, ownSchema, standUp, thin, thingFrom, withThing, wobbly } from '../../src/studio/table/own.ts'
import { boundsOf, frontOf, sawAt, thingOf } from '../../src/studio/table/things.ts'

const ring = (x, y, rx, ry = rx, n = 60) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 2 * Math.PI) * rx, y + Math.sin((i / n) * 2 * Math.PI) * ry])
const area = (l) => Math.abs(l.reduce((s, a, i) => { const b = l[(i + 1) % l.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
const own = (loops, more = {}, ratio = 1) => { const { line, holes } = standUp(loops, ratio); return ownSchema.parse({ id: idFor('Thing', line, ''), name: 'Thing', line, holes, ...more }) }
const mug = own([[[0.1, 0.1], [0.6, 0.1], [0.6, 0.25], [0.9, 0.25], [0.9, 0.7], [0.6, 0.7], [0.6, 0.9], [0.1, 0.9]], [[0.65, 0.35], [0.8, 0.35], [0.8, 0.6], [0.65, 0.6]]]), ball = own([ring(0.5, 0.5, 0.4)]), shoe = own([[[0, 0], [0.4, 0], [0.5, 0.5], [1, 0.7], [1, 1], [0, 1]]], {}, 1.6)

// Every edge of a closed skin belongs to exactly two of its triangles.
function closed({ position: p, index }) {
  const at = (i) => [0, 1, 2].map((k) => Math.round(p[i * 3 + k] * 2e4)).join(), sides = new Map()
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) { const [a, b] = [at(index[i + k]), at(index[i + ((k + 1) % 3)])]; if (a === b) continue; const key = a < b ? `${a}|${b}` : `${b}|${a}`; sides.set(key, (sides.get(key) ?? 0) + (a < b ? 1 : -1)) }
  return [...sides.values()].filter((n) => n !== 0).length
}
const front = ({ position: p, index }) => { let s = 0; for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => index[i + k] * 3); if (p[a + 2] > 0 && p[b + 2] > 0 && p[c + 2] > 0) s += ((p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[c] - p[a]) * (p[b + 1] - p[a + 1])) / 2 } return s }

test('a shape from a photo is one closed body, whole or sawn, round or flat, with what is seen through it left open', () => {
  for (const [name, o] of Object.entries({ mug, ball, shoe })) for (const round of [0, 0.6, 1]) for (const [lo, hi] of [[-99, 99], [-99, -0.3], [-0.3, 0.55], [0.55, 99]]) {
    const m = mould({ ...o, round }, lo, hi, 60), where = `${name} ${round} ${lo} ${hi}`
    assert.ok(m.index.length > 100, where); assert.ok(m.position.every(Number.isFinite) && m.normal.every(Number.isFinite), where); assert.equal(closed(m), 0, `${where}: open edges`)
    for (let i = 0; i < m.position.length; i += 3) { assert.ok(m.position[i] >= lo - 1e-3 && m.position[i] <= hi + 1e-3 && m.position[i + 1] > -0.02, where); assert.ok(Math.abs(Math.hypot(m.normal[i], m.normal[i + 1], m.normal[i + 2]) - 1) < 1e-6); assert.ok(m.uv[(i / 3) * 2] > -0.02 && m.uv[(i / 3) * 2] < 1.02) }
    if (lo > -9) assert.ok(m.cut.includes(1), `${where}: the sawn side is bare`)
  }
  const deep = (round) => { const { position } = mould({ ...ball, round }); let z = 0; for (let i = 2; i < position.length; i += 3) z = Math.max(z, position[i]); return z }
  assert.ok(deep(0) < 0.2 && deep(0.6) > deep(0) + 0.15 && deep(1) > deep(0.6)); assert.ok(deep(1) <= boundsOf(thingFrom(ball)).d + 0.2)
})
test('its front, and every share of it, is as large as it should be', () => {
  for (const o of [mug, ball, shoe]) {
    const t = thingFrom(o), all = area(o.line) - o.holes.reduce((n, h) => n + area(h), 0), f = frontOf(t), got = front(mould(o, -99, 99, 110)); assert.ok(Math.abs(got / all - 1) < 0.012, `${got} ${all}`); assert.ok(Math.abs((f.sum.at(-1) * 2 * f.w) / (f.sum.length - 1) / all - 1) < 0.02)
    let at = 0; for (const share of [0.3, 0.15, 0.4, 0.15]) { const piece = front(mould(o, at < 1e-6 ? -99 : sawAt(t, at), at + share > 0.999 ? 99 : sawAt(t, at + share), 110)); assert.ok(Math.abs(piece / all - share) < 0.012, `${share} became ${(piece / all).toFixed(3)}`); at += share }
  }
})
test('it stands on the table, the same photo gets the same name, and a corner needs a base', () => {
  for (const o of [mug, ball, shoe]) { const b = boundsOf(thingFrom(o)); assert.ok(b.w <= 1.21 && b.h <= 1.86 && Math.min(...o.line.map((p) => p[1])) === 0); assert.ok(Math.abs(Math.min(...o.line.map((p) => p[0])) + b.w) < 0.01, 'in the middle') }
  assert.equal(idFor('a', mug.line, 'x'), idFor('a', mug.line, 'x')); assert.notEqual(idFor('a', mug.line, 'x'), idFor('b', mug.line, 'x')); assert.match(idFor('a', mug.line, 'x'), /^own:[a-z0-9]{3,16}$/)
  assert.ok(!wobbly(shoe.line)); assert.ok(wobbly(standUp([[[0, 0.2], [0.5, 0], [1, 0.2], [1, 0.7], [0.5, 1], [0, 0.7]]], 1).line)); assert.ok(thin(ring(0, 0, 1, 1, 3000), 1e-6).length <= 220)
})
const picture = (w, h, back, inside) => { const px = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = inside(x, y) ?? back(x, y); px.set([...c, 255], (y * w + x) * 4) } return px }
test('on a plain backdrop the gap in a handle is seen; on a busy one nothing is guessed', () => {
  const w = 240, h = 200, noise = (x, y) => ((x * 7919 + y * 104729) % 13) - 6, cup = (x, y) => { const body = x > 60 && x < 130 && y > 50 && y < 160, d = Math.hypot(x - 132, y - 100); return body || (x >= 130 && d < 42 && d > 26) ? [170 + noise(x, y), 60, 50] : null }
  const plain = picture(w, h, (x, y) => [150 + x * 0.25 + noise(x, y) * 0.3, 160 + y * 0.1, 170], cup), loop = [[0.18, 0.15], [0.6, 0.15], [0.78, 0.3], [0.78, 0.72], [0.6, 0.88], [0.18, 0.88]], [edge, ...holes] = cutLines(loop, { w, h, px: plain }, true, [], true)
  assert.equal(holes.length, 1); const [cx, cy] = [0, 1].map((k) => holes[0].reduce((n, p) => n + p[k], 0) / holes[0].length); assert.ok(cx * w > 132 && cx * w < 158 && Math.abs(cy * h - 100) < 8)
  const truth = plain.length / 4, want = Array.from({ length: truth }, (_, i) => (cup(i % w, Math.floor(i / w)) ? 1 : 0)).reduce((a, b) => a + b, 0), px = (l) => area(l.map(([x, y]) => [x * w, y * h])); assert.ok(Math.abs((px(edge) - px(holes[0])) / want - 1) < 0.08)
  const busy = picture(w, h, (x, y) => [(x * 37 + y * 11) % 256, (x * y) % 256, (y * 53) % 256], cup); assert.equal(backdrop(busy, w, h, fillLoop(loop.map(([x, y]) => [x * w, y * h]), w, h)), null)
  // A glint on the cup is not a hole.
  const m = fillLoop([[20, 20], [200, 20], [200, 180], [20, 180]], w, h); m[100 * w + 100] = 0; m[100 * w + 101] = 0; assert.equal(holesIn(m, [[20, 20], [200, 20], [200, 180], [20, 180]], w, h).length, 0)
})
test('light is evened out without turning anything into another picture', () => {
  const dark = new Uint8ClampedArray(400 * 4).map((_, i) => (i % 4 === 3 ? 255 : 12 + ((i >> 2) % 60))), lit = brighten(dark), at = (p, i) => p[i * 4]
  assert.ok(at(lit, 59) > at(dark, 59) + 25); for (let i = 1; i < 60; i++) assert.ok(at(lit, i) >= at(lit, i - 1)); assert.ok(lit.every((v, i) => i % 4 !== 3 || v === 255)); assert.match(edgeColor(dark, 20, 20), /^#[0-9a-f]{6}$/)
})
test('a scene carries its own things, lets go of them, and works in every act', () => {
  let s = withThing(blankScene('tabletop', { act: 'scale', parts: [{ label: 'a', amount: 2 }, { label: 'b', amount: 1 }] }), mug.id, undefined, mug); assert.deepEqual([s.thing, s.own.length], [mug.id, 1])
  s = withThing(s, shoe.id, 1, shoe); assert.equal(s.own.length, 2); s = withThing(s, 'pizza', 1); assert.deepEqual(s.own.map((o) => o.id), [mug.id]); s = withThing(s, 'coin'); assert.equal(s.own.length, 0)
  const sb = { scenes: [withThing(blankScene('tabletop'), mug.id, undefined, mug), blankScene('title'), withThing(blankScene('tabletop'), mug.id, undefined, mug)] }, round = changeOwn(sb, mug.id, { round: 0 }); assert.ok(round.scenes.filter((x) => x.own).every((x) => x.own[0].round === 0)); assert.equal(round.scenes[1], sb.scenes[1]); assert.equal(ownIn(round).length, 1)
  for (const act of acts) for (const look of lookIds.slice(0, 1)) for (const aspect of [16 / 9, 9 / 16, 1]) {
    const read = parseStoryboard({ meta: { title: 'x' }, scenes: [{ type: 'tabletop', durationInSeconds: 8, act, look, thing: mug.id, own: [mug, shoe], from: 1, to: 3, tips: 'left', parts: [{ label: 'London', amount: 30, thing: act === 'clash' ? undefined : shoe.id }, { label: 'Canton', amount: 10 }] }] }); assert.ok(read.ok, read.errors?.join())
    const scene = read.storyboard.scenes[0], g = stageAt(scene, 6, aspect), cam = camAt(scene, 6, aspect); assert.equal(g.own.length, 2)
    for (const p of g.pieces) { const [x, y] = seen(cam, p.at); assert.ok(Number.isFinite(x) && x > -0.1 && x < 1.1 && y > -0.1 && y < 1.1, `${act} ${aspect}`) }
  }
  // One that went missing leaves a parcel, never a crash; an older episode has none.
  const lost = parseStoryboard({ meta: { title: 'x' }, scenes: [{ type: 'tabletop', durationInSeconds: 5, thing: 'own:gone12' }] }); assert.ok(lost.ok); assert.equal(thingOf(lost.storyboard.scenes[0], 'own:gone12').name, 'Something'); assert.ok(stageAt(lost.storyboard.scenes[0], 3, 1).pieces.length)
  const back = readAnswer(JSON.stringify({ meta: { title: 'x' }, scenes: [{ type: 'tabletop', durationInSeconds: 5, act: 'show it', thing: mug.id, own: [mug], number: 5 }] })); assert.ok(back.ok); assert.equal(back.storyboard.scenes[0].thing, mug.id)
})
