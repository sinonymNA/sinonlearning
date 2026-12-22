// Battles from above: the clock of the phases, where everyone stands, and
// the edits that change one phase without touching the others.
import assert from 'node:assert/strict'
import test from 'node:test'
import { fieldAt, fieldView, focusAt, leavesAt, offField, onField, opensAt, passes, phaseNow, phaseTimes, planned, plans, restOf, strengths, withMove, withoutPhase, withoutSide, withoutUnit } from '../../src/studio/battle.ts'
import { creditsOf } from '../../src/studio/credits.ts'
import { momentsOf } from '../../src/studio/moments.ts'
import { mountOf } from '../../src/studio/mount.ts'
import { blankScene, parseStoryboard } from '../../src/studio/schema.ts'
import { cuesFor } from '../../src/studio/sound.ts'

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
