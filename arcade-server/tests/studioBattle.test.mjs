// Battles from above: the clock of the phases, where everyone stands, and
// the edits that change one phase without touching the others.
import assert from 'node:assert/strict'
import test from 'node:test'
import { endsAt, fieldAt, fieldView, focusAt, leavesAt, offField, onField, opensAt, passes, phaseNow, phaseTimes, planned, plans, restOf, strengths, viewAt, withMove, withoutPhase, withoutSide, withoutUnit } from '../../src/studio/battle.ts'
import { battles } from '../../src/studio/battles.ts'
import { creditsOf } from '../../src/studio/credits.ts'
import { momentsOf } from '../../src/studio/moments.ts'
import { mountOf } from '../../src/studio/mount.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { cuesFor } from '../../src/studio/sound.ts'
import { boardFrom } from '../../src/studio/templates.ts'
import { fontPairs } from '../../src/studio/themes.ts'
import { metrics } from '../../src/studio/metrics.ts'
import { demoStoryboard } from '../../src/studio/demo.ts'
import { notesFor } from '../../src/studio/notes.ts'
import { promptExample } from '../../src/studio/prompt.ts'
import { beats } from '../../src/studio/story.ts'
import { choppy } from '../../src/studio/text.ts'
import { smallWidth, widthOf } from '../../src/studio/type.ts'

const near = (a, b, d = 0.002) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`)
const board = (s) => { const r = parseStoryboard({ meta: { title: "T" }, scenes: [s] }); assert.ok(r.ok, JSON.stringify(r.errors)); return r.storyboard }
const battle = (plan = 'ring', more = {}) => ({ ...planned(blankScene('battle'), plan), durationInSeconds: 14, ...more })

test('every plan is a valid scene, and its phases follow one another', () => {
  for (const id of Object.keys(plans)) {
    const s = board(battle(id)).scenes[0], times = phaseTimes(s)
    assert.ok(times.every((t, i) => t > (times[i - 1] ?? 0) && t < s.durationInSeconds), id)
    s.phases.forEach((p, k) => {
      assert.equal(phaseNow(s, restOf(s, k)), k)
      const now = fieldAt(s, restOf(s, k))
      for (const m of p.moves) { const n = now.find((x) => x.unit.id === m.unit); near(n.x, m.x); near(n.y, m.y); assert.equal(n.status, m.status) }
      for (const f of p.focus) assert.ok(s.units.some((u) => u.id === f))
    })
    assert.equal(phaseNow(s, restOf(s, -1)), -1)
    for (const n of fieldAt(s, restOf(s, -1))) { near(n.x, n.unit.x); assert.equal(n.show, 1) }
  }
})

test('coming down from the map leaves room, and so does going back up', () => {
  const s = battle('ring', { coords: [16, 41], back: true })
  assert.ok(opensAt(s) > 2 && leavesAt(s) < 13 && phaseTimes(s)[0] > opensAt(s) && phaseTimes(s).at(-1) < leavesAt(s))
  assert.equal(opensAt(battle()), 0)
  assert.deepEqual(phaseTimes(battle('ring', { phases: battle().phases.map((p, i) => ({ ...p, at: 3 + i * 3 })) })), [3, 6, 9])
})

test('numbers fall as a unit is worn down, and nobody is counted by guess', () => {
  let s = battle('line'); const men = [1000, 1000, 1000, 100, 900, 900, 900]
  assert.deepEqual(strengths(s, fieldAt(s, 0)), [null, null])
  s = { ...s, units: s.units.map((u, i) => ({ ...u, men: men[i] })) }
  s = withMove(s, 'u6', 1, { status: 'gone' })
  assert.deepEqual(strengths(s, fieldAt(s, restOf(s, 0))), [3100, 2700])
  assert.deepEqual(strengths(s, fieldAt(s, restOf(s, 1))), [3100, 1800])
})

test('a move changes its own phase only', () => {
  const s = battle('ring'), t = withMove(s, 'u6', 1, { x: 0.4, y: 0.4 })
  near(fieldAt(t, restOf(t, 0)).find((n) => n.unit.id === 'u6').x, 0.5)
  near(fieldAt(t, restOf(t, 1)).find((n) => n.unit.id === 'u6').x, 0.4)
  assert.equal(t.phases[1].moves.at(-1).status, 'fights', 'it goes on fighting')
  assert.equal(withMove(s, 'u6', -1, { men: 80000 }).units[5].men, 80000)
  assert.equal(withMove(s, 'nobody', 1, { x: 0 }), s)
})

test('a unit turns the short way round', () => {
  let s = battle('line'); s = { ...s, units: s.units.map((u) => ({ ...u, angle: 350 })) }
  s = withMove(s, 'u1', 0, { angle: 10 })
  const n = fieldAt(s, restOf(s, 0))[0]
  near(((n.angle % 360) + 360) % 360, 10, 0.1); near(n.angle, 370, 0.1)
})

test('taking things out leaves nothing behind', () => {
  const s = battle('ring', {}), a = withoutUnit(s, 'u6')
  assert.ok(!JSON.stringify(a).includes('"u6"'))
  const b = withoutSide(s, 0)
  assert.deepEqual([b.sides.length, b.units.length, b.units.every((u) => u.side === 0)], [1, 3, true])
  const c = withoutPhase({ ...s, units: s.units.map((u, i) => ({ ...u, enters: i ? 0 : 3 })) }, 0)
  assert.deepEqual([c.phases.length, c.units[0].enters], [2, 2])
  for (const x of [a, b, c]) board(x)
})

test('the field fits the frame, and a point comes back where it was', () => {
  for (const [W, H] of [[1920, 1080], [1080, 1920], [1080, 1080]]) for (const world of ['journal', 'comic', undefined]) {
    const s = battle('landing'), m = mountOf(world, W, H), v = fieldView(s, m, W, H), p = onField(v, [0.3, 0.7]), q = offField(v, p)
    near(q[0], 0.3); near(q[1], 0.7)
    for (const u of s.units) { const [x, y] = onField(v, [u.x, u.y]); assert.ok(x > m.x && x < m.x + m.w && y > m.y && y < m.y + m.h, `${W}x${H} ${world}`) }
  }
})

test('a name is never led across somebody else', () => {
  const roman = { l: 400, r: 600, t: 100, b: 200 }
  assert.ok(passes([500, 300], [500, 60], [roman]), 'over the Romans')
  assert.ok(!passes([500, 300], [500, 380], [roman]) && !passes([500, 300], [340, 300], [roman]))
})

test('focus eases in and out, phases can be tapped in time, sounds and sources follow', () => {
  const s = battle('ring', { source: 'Polybius, book 3' }), times = phaseTimes(s)
  assert.equal(focusAt(s, times[1]).back, 0)
  assert.equal(focusAt(s, restOf(s, 2)).back, 1)
  assert.equal(focusAt(s, restOf(s, 2)).on.size, 6)
  assert.ok(momentsOf(s).filter((m) => /phase|centre|horsemen|ring/i.test(m.label ?? m.name ?? JSON.stringify(m))).length >= 3)
  assert.ok(creditsOf(board(s)).some((c) => c.includes('Polybius')))
  for (const t of times) assert.ok(cuesFor(s, 'cut').some((c) => Math.abs(c.at - t) < 1.5), 'a phase is heard')
})

// ---- For somebody who knows nothing about battles --------------------------
test('the examples say who, why and who won, in short plain sentences', () => {
  assert.ok(battles.length >= 5)
  for (const b of battles) {
    const s = board(b.scene()).scenes[0], ids = new Set(s.units.map((u) => u.id))
    for (const k of ['headline', 'opens', 'intro', 'outcome', 'outcomeNote', 'source', 'place']) assert.ok(s[k].trim(), `${b.id} has ${k}`)
    assert.ok(s.sides.every((x) => x.name && x.note), `${b.id} says who is who`)
    for (const p of s.phases) {
      assert.ok(p.title.length > 20 && p.title.length <= 72, `${b.id}: "${p.title}" is ${p.title.length} long`)
      assert.ok(!/\b(flank|vanguard|cavalry|infantry|artillery|brigade|division|regiment|corps|envelop|rout|echelon)/i.test(p.title + s.intro), `${b.id}: "${p.title}" needs no dictionary`)
      for (const x of [...p.moves.map((m) => m.unit), ...p.focus]) assert.ok(ids.has(x), `${b.id}: ${x}`)
    }
    // Time to read each: about three words a second.
    const times = [opensAt(s), ...phaseTimes(s), endsAt(s), s.durationInSeconds]
    ;[s.intro, ...s.phases.map((p) => p.title), s.outcomeNote].forEach((text, i) => assert.ok(times[i + 1] - times[i] >= text.split(/\s+/).length / 4.2 + 0.4, `${b.id}: ${(times[i + 1] - times[i]).toFixed(1)} s for "${text}"`))
    assert.ok(creditsOf(boardFrom(b.name, [b.scene()])).some((x) => x.includes(s.source.slice(0, 12))), `${b.id} is credited`)
  }
})

test('nothing in a video stops and starts', () => {
  assert.ok(choppy('They attack the walls. Twice they are pushed back.'))
  assert.ok(choppy('Rome did not fall in a day. First, its money died.'))
  for (const fine of ['They attack the walls twice and are pushed back both times.', 'He met Gen. Lee at the farm.', 'It was 1730. What would you have paid?', 'The J. P. Morgan bank paid.', '']) assert.equal(choppy(fine), null, fine)
  const told = [...battles.flatMap((b) => { const s = b.scene(); return [s.intro, ...s.phases.map((p) => p.title), s.outcomeNote] }), ...demoStoryboard.scenes.map((s) => s.narrationText), ...promptExample.scenes.map((s) => s.narrationText), ...beats.map((b) => b.example)]
  for (const text of told) assert.ok(!/[a-z\d][.!?] +[A-Z]/.test(text), `one sentence at a time: "${text}"`)
  const s = battles[0].scene()
  assert.ok(notesFor(boardFrom('x', [{ ...s, phases: s.phases.map((p, i) => (i ? p : { ...p, title: 'They attack the walls. Twice they are pushed back.' })) }])).some((n) => n.kind === 'Flow'))
})

test('the camera has everybody it talks about in the picture, in every shape', () => {
  for (const b of battles) for (const [W, H] of [[1920, 1080], [1080, 1920], [1080, 1080]]) for (const world of ['journal', 'museum', undefined]) {
    const s = b.scene(), m = mountOf(world, W, H), base = fieldView(s, m, W, H), n = s.phases.length
    for (let k = -1; k <= n; k++) {
      const t = k < n ? restOf(s, k) : endsAt(s) + 2, v = viewAt(s, t, m, W, H, base), on = new Set(s.phases[k]?.focus ?? [])
      for (const u of fieldAt(s, t)) if (u.show > 0 && u.status !== 'gone' && (!on.size || on.has(u.unit.id)) && (on.size || k < 0 || k === n)) {
        const [x, y] = onField(v, [u.x, u.y])
        assert.ok(x > m.x && x < m.x + m.w && y > m.y + H * 0.1 && y < m.y + m.h, `${b.id} ${W}x${H} ${world} phase ${k}: ${u.unit.id} at ${x | 0},${y | 0}`)
      }
    }
    // It never jumps.
    for (let t = opensAt(s), p; t < s.durationInSeconds; t += 1 / 30) { const v = viewAt(s, t, m, W, H, base), c = [(W / 2 - v.x) / v.k, (H / 2 - v.y) / v.k]; if (p) assert.ok(Math.hypot(c[0] - p[0], c[1] - p[1]) < 60, `${b.id} jumps at ${t.toFixed(2)}`); p = c }
  }
})

test('who won comes last, can be tapped in time, and clears the arrows away', () => {
  const s = battles[0].scene(), end = endsAt(s), last = phaseTimes(s).at(-1)
  assert.ok(end > last + 2 && end < s.durationInSeconds - 2)
  assert.equal(endsAt({ ...s, outcome: '', outcomeNote: '' }), null)
  assert.ok(endsAt({ ...s, outcomeAt: 1 }) > last)
  assert.ok(momentsOf(s).some((m) => m.key === 'outcomeAt'))
  assert.ok(fieldAt(s, end + 1).every((n) => !n.trail || n.trail.fade === 0))
  assert.equal(focusAt(s, end + 1).back, 0)
})

test('small words are measured in their own face', () => {
  for (const f of Object.values(fontPairs)) assert.ok(metrics[/"([^"]+)"/.exec(f.text)[1]], `${f.text} is measured: run scripts/studio-metrics.mjs`)
  assert.ok(smallWidth('William’s soldiers', fontPairs.letterpress, 36) > widthOf('William’s soldiers', fontPairs.letterpress, 36))
})
