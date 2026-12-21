import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, start, advance, injectFault } from '../app/autolab/sim.mjs'
import { begin, guide, work, tools } from '../app/autolab/service.mjs'
import { benchOrders } from '../app/autolab/overhaul.mjs'
import { clutchTest } from '../app/autolab/transaxle.mjs'
import { workshop } from '../app/autolab/workshop.js'
import catalog from '../app/autolab/diagramParts.json' with { type: 'json' }

const ids = new Set(catalog.map((p) => p.id))
for (const job of [...Object.keys(benchOrders), 'clutch']) {
  test(job + ' uses registered targets and available tools, restores all parts before starting', () => {
    const s = fresh(),
      access = { hood: true, lift: false }
    begin(s, job)
    s.angle = 135
    for (let i = 0; i < 360; ++i) {
      const step = guide(s, access)
      assert(step)
      if (step.id) assert(ids.has(step.id), step.id)
      if (step.tool) assert(tools.includes(step.tool), step.tool)
      if (!step.action) {
        access.lift = step.label.startsWith('Raise')
        continue
      }
      if (step.action === 'verify') {
        assert.deepEqual(s.removed, [])
        if (job !== 'clutch') {
          assert(s.service.timingPass && s.service.filled && s.service.primed)
          assert.equal(s.service.pinned, false)
        }
        assert.equal(start(s), '')
        advance(s, 2)
      }
      const r = work(s, { ...step, ...access })
      assert(r.ok, step.id + ' ' + r.message)
      if (s.service.done) break
      if (s.service.locked) assert(start(s))
    }
    assert(s.service.done)
    if (job === 'rebuild') {
      assert.equal(s.service.removedOnce.filter((id) => id.includes('Valve')).length, 16)
      assert(s.service.checked.includes('liner4'))
      assert(s.service.replaced.includes('mainBearing5'))
    }
  })
}
test('Mounted stand blocks early timing and hot service', () => {
  const s = fresh()
  begin(s, 'headSeal')
  const apply = (action, id, tool) => work(s, { action, id, tool, hood: true, lift: false })
  assert(apply('lock').ok)
  s.temp = 95
  assert(!apply('mount', 'block', 'Power unit stand').ok)
  s.temp = 20
  assert(apply('mount', 'block', 'Power unit stand').ok)
  assert(!apply('remove', 'chain', 'By hand').ok)
  assert(!apply('unlock').ok)
  assert(!apply('verify').ok)
  assert.equal(s.oil, 0)
  assert.equal(s.coolant, 0)
})
test('Clutch test distinguishes slip from repaired transfer without moving the lesson vehicle', () => {
  const s = fresh()
  begin(s, 'clutch')
  start(s)
  advance(s, 1)
  assert(clutchTest(s))
  injectFault(s, '')
  assert.equal(clutchTest(s), '')
  assert.equal(s.speed, 0)
  assert(s.service.rollerKmh > 10)
})
test('Procedural garage has finite merged geometry', () => {
  const { room, dispose } = workshop()
  assert(room.children.length < 12)
  for (const mesh of room.children) {
    mesh.geometry.computeBoundingSphere()
    assert(Number.isFinite(mesh.geometry.boundingSphere.radius))
  }
  dispose()
})

test('Head service distributes load across all ten bolts and rejects shortcuts', () => {
  const access = { hood: true, lift: false }
  let s = fresh()
  begin(s, 'headService')
  let turns = 0
  for (let i = 0; i < 200 && !s.service.primed; i++) {
    const next = guide(s, access)
    if (next.action === 'bolt') {
      if (!turns) {
        assert.equal(next.bolt, 'E2')
        assert(!work(s, { ...access, ...next, action: 'remove' }).ok)
        assert(!work(s, { ...access, ...next, bolt: 'C1' }).ok)
        assert(!work(s, { ...access, ...next, tool: 'By hand' }).ok)
        assert(!s.removed.includes('headBolts'))
      }
      if (turns === 20) assert.equal(next.bolt, 'C1')
      if (turns === 30) assert.equal(next.tool, 'Angle torque fixture')
      if (turns === 39)
        assert(!work(s, { ...access, action: 'unpin', id: 'crank', tool: 'Timing pins' }).ok)
      turns++
    }
    const result = work(s, { ...access, ...next })
    assert(result.ok, result.message)
    s = JSON.parse(JSON.stringify(s))
  }
  assert.equal(turns, 40)
  const { release, tighten } = s.service.deck
  assert.deepEqual(release, [...tighten].reverse())
  assert.deepEqual(tighten.slice(0, 10), tighten.slice(10))
  assert.equal(new Set(tighten).size, 10)
  assert(s.service.primed)
})
