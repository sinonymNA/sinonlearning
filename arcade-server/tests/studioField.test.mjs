// The model battlefields: the lie of the land, where everybody stands, and that
// what is drawn in 3D is where the flat layer thinks it is. Plus the storage
// that has to survive a phone putting the page to sleep.
import assert from 'node:assert/strict'
import test from 'node:test'
import { endsAt, engine, fieldAt, modelled, offField, onField, phaseTimes, restOf, viewAt } from '../../src/studio/battle.ts'
import { battles } from '../../src/studio/battles.ts'
import { isFull, keep } from '../../src/studio/keep.ts'
import { mountOf } from '../../src/studio/mount.ts'
import { notesFor } from '../../src/studio/notes.ts'
import { crowdOf, everybody, lightAt, puffsAt } from '../../src/studio/ranks.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { boardFrom } from '../../src/studio/templates.ts'
import { afloatAt, ashore, coverAt, FH, FW, landOf, seaAt, standAt, WATER } from '../../src/studio/terrain.ts'

const shapes = [[1920, 1080], [1080, 1920], [1080, 1080]]
const moments = (s) => [0.5, 3, ...phaseTimes(s).flatMap((t, k) => [t + 0.7, t + 1.6, restOf(s, k)]), endsAt(s) + 2]
const examples = battles.map((b) => ({ ...b.scene(), id: b.id }))

test('older battles open as models, with daylight and grass, and can stay flat', () => {
  const old = { type: 'battle', id: 'a', durationInSeconds: 10, units: [], phases: [{ time: '', title: 'x', moves: [], focus: [] }] }
  const r = parseStoryboard({ meta: { title: 'x' }, scenes: [old] })
  assert.ok(r.ok, JSON.stringify(r.errors))
  const s = r.storyboard.scenes[0]
  assert.deepEqual([s.look, s.light, s.soil, s.phases[0].light], ['model', 'day', 'grass', undefined])
  assert.ok(modelled(s) && !modelled({ ...s, look: 'flat' }) && !modelled({ ...s, troops: 'blocks' }))
  engine.works = false
  assert.ok(!modelled(s), 'no 3D: the drawing')
  engine.works = true
})
test('a click on the model lands where it was drawn, on hills too', () => {
  for (const s of examples) for (const [W, H] of shapes) for (const t of moments(s)) {
    const v = viewAt(s, t, mountOf('museum', W, H), W, H)
    assert.ok(v.tilt)
    for (const u of fieldAt(s, t)) {
      const q = offField(v, onField(v, [u.x, u.y]))
      assert.ok(Math.hypot((q[0] - u.x) * FW, (q[1] - u.y) * FH) < 6, `${s.id} ${W}x${H} at ${t.toFixed(1)}: ${u.unit.name} is off by ${Math.hypot((q[0] - u.x) * FW, (q[1] - u.y) * FH).toFixed(1)}`)
    }
  }
})
test('everybody is on screen when all eyes are on them', () => {
  for (const s of examples) for (const [W, H] of shapes) s.phases.forEach((p, k) => {
    const t = restOf(s, k), m = mountOf('museum', W, H), v = viewAt(s, t, m, W, H)
    for (const n of fieldAt(s, t)) if (p.focus.includes(n.unit.id)) { const [x, y] = onField(v, [n.x, n.y]); assert.ok(x > m.x && x < m.x + m.w && y > m.y + H * 0.1 && y < m.y + m.h, `${s.id} ${W}x${H} phase ${k + 1}: ${n.unit.name} at ${Math.round(x)}, ${Math.round(y)}`) }
  })
})
test('nobody walks on water', () => {
  const wet = blankScene('battle', { units: [{ id: 'a', side: 0, kind: 'foot', name: '', commander: '', x: 0.52, y: 0.5, angle: 90, w: 0.12, sure: true, enters: 0 }, { id: 'b', side: 1, kind: 'horse', name: '', commander: '', x: 0.8, y: 0.5, angle: 90, w: 0.12, sure: true, enters: 0 }, { id: 'c', side: 1, kind: 'foot', name: '', commander: '', x: 0.25, y: 0.5, angle: 90, w: 0.12, sure: true, enters: 0 }], ground: [{ kind: 'sea', label: '', points: [[0.55, 0], [0.55, 1], [1, 1], [1, 0]] }, { kind: 'river', label: '', points: [[0.25, 0], [0.25, 1]] }] })
  for (const s of [...examples, wet]) for (const t of moments(s)) {
    const land = landOf(s.ground), { all, now } = everybody(s, t, crowdOf(s, 1920, 1080)), boats = all.filter((o) => o.part === 'boat').length
    for (const o of all) {
      if (['ship', 'plane', 'boat'].includes(o.part)) continue
      if (seaAt(land, o.x, o.y) < 2) assert.ok(boats > 0, `${s.id} at ${t.toFixed(1)}: ${o.part} out at sea without a boat`)
      else if (land.high(o.x, o.y) < WATER - 4) assert.ok(o.part === 'flag' || o.h < WATER - 6, `${s.id} at ${t.toFixed(1)}: ${o.part} stands on the river, not in it`)
    }
    if (s !== wet) assert.equal(boats, 0, `${s.id}: nobody crosses the sea here`)
    assert.ok(now.length)
  }
  const { all } = everybody(wet, 2, 1), land = landOf(wet.ground)
  assert.ok(all.some((o) => o.part === 'boat'), 'the horsemen out at sea have boats')
  assert.ok(all.filter((o) => o.part === 'foot' && o.x > 0.4 * FW).every((o) => seaAt(land, o.x, o.y) >= 2), 'those by the sea stay on the shore')
  assert.ok(all.some((o) => o.part === 'foot' && o.x < 0.4 * FW && o.h < WATER), 'and some are wading')
  // The drawing asks the same two questions of the same land.
  for (let x = 0.5 * FW; x < 0.95 * FW; x += 9) { const boats = afloatAt(land, x, 400), [p, q] = standAt(land, x, 400, boats, 16); assert.ok(boats > 0 || seaAt(land, p, q) >= 2, `${x}: on the sea with no boat`) }
  const [x, y] = ashore(land, 0.6 * FW, 400)
  assert.ok(seaAt(land, x, y) > 10)
})
test('the same second always gives the same field', () => {
  for (const s of examples) {
    const t = restOf(s, 1), a = everybody(s, t, 1.12), b = everybody(structuredClone(s), t, 1.12)
    assert.deepEqual(a.all, b.all)
    assert.deepEqual(puffsAt(s, t, a.now), puffsAt(s, t, b.now))
    for (const o of a.all) for (const [k, v] of Object.entries(o)) if (k !== 'part' && k !== 'vessel') assert.ok(Number.isFinite(v), `${s.id}: ${o.part} ${k}`)
    for (const v of coverAt(landOf(s.ground), 500, 500)) assert.ok(v >= 0 && v <= 1)
  }
})
test('a crowded field is drawn with fewer, larger people', () => {
  const unit = (i) => ({ id: `u${i}`, side: i % 2, kind: 'foot', name: '', commander: '', x: 0.5, y: 0.5, angle: 0, w: 0.5, sure: true, enters: 0 })
  const s = blankScene('battle', { units: Array.from({ length: 40 }, (_, i) => unit(i)) })
  assert.ok(everybody(s, 3, crowdOf(s, 1920, 1080)).all.length < 2200)
  assert.ok(crowdOf(examples[0], 1080, 1920) > crowdOf(examples[0], 1920, 1080), 'and a tall picture draws them larger')
})
test('the light changes with the phases and stays changed', () => {
  const s = examples.find((x) => x.id === 'constantinople'), times = phaseTimes(s)
  assert.equal(lightAt(s, 1).to, 'day')
  assert.equal(lightAt(s, times[2] + 3).to, 'night')
  assert.equal(lightAt(s, times[3] + 3).to, 'night')
  assert.equal(lightAt(s, times[4] + 3).to, 'dawn')
})
test('the Coach notices armies at sea and ships on land', () => {
  const s = battles.find((b) => b.id === 'constantinople').scene()
  const says = (x) => notesFor(boardFrom('x', [x])).map((n) => n.text ?? n.message ?? JSON.stringify(n)).join(' ')
  assert.doesNotMatch(says(s), /out at sea|dry land/)
  assert.match(says({ ...s, units: [...s.units, { ...s.units[1], id: 'zz', x: 0.95, y: 0.9 }] }), /out at sea/)
  assert.match(says({ ...s, units: [...s.units, { ...s.units[4], id: 'zz', x: 0.1, y: 0.5 }] }), /dry land/)
})

// A stand-in for the browser's database, which can be made to fail.
function disk({ lose = 0, full = false } = {}) {
  const kept = new Map(), log = { opened: 0 }
  let left = lose
  const later = (f) => setTimeout(f, 0)
  const factory = { open() { log.opened++; const req = {}; later(() => { req.result = { close() {}, createObjectStore() {}, transaction() {
    if (left > 0) { left--; throw Object.assign(new Error('The connection was lost'), { name: 'InvalidStateError' }) }
    const t = { objectStore: () => ({ put(v) { const r = {}; later(() => { if (full) { t.error = Object.assign(new Error('full'), { name: 'QuotaExceededError' }); t.onabort?.() } else { kept.set(v.id, v); r.result = v.id; t.oncomplete?.() } }); return r }, get(id) { const r = {}; later(() => { r.result = kept.get(id); t.oncomplete?.() }); return r } }) }
    return t
  } }; req.onupgradeneeded?.(); req.onsuccess() }); return req } }
  return { factory: () => factory, kept, log }
}
test('storage that a phone has closed is opened again, and nothing is lost', async () => {
  const d = disk({ lose: 2 }), k = keep('x', () => {}, d.factory)
  assert.equal(await k.ready(), true)
  await k.use('projects', 'readwrite', (s) => s.put({ id: 'a', words: 'hello' }))
  assert.equal(d.kept.get('a').words, 'hello')
  assert.equal(d.log.opened, 3)
  assert.equal((await k.use('projects', 'readonly', (s) => s.get('a'))).words, 'hello')
})
test('a full disk says so at once, and a dead one gives up', async () => {
  const full = keep('x', () => {}, disk({ full: true }).factory)
  await assert.rejects(full.use('projects', 'readwrite', (s) => s.put({ id: 'a' })), isFull)
  const dead = disk({ lose: 99 })
  await assert.rejects(keep('x', () => {}, dead.factory).use('projects', 'readwrite', (s) => s.put({ id: 'a' })), /lost/)
  assert.equal(dead.log.opened, 4)
})
