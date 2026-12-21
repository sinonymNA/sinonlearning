import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildVehicle } from '../app/autolab/vehicle.js'
import { parts, cases } from '../app/autolab/service.mjs'
import { buildEngine } from '../app/autolab/engine.js'

test('Vehicle and engine form one pickable registry, including repair and diagnostic targets', () => {
  const groups = new Map()
  const add = (id, name, system, description) => {
    assert.ok(id && name && system && description, id)
    assert.ok(!groups.has(id), id)
    const g = new T.Group()
    groups.set(id, g)
    return g
  }
  const update = buildVehicle(add)
  const bounds = (id) => new T.Box3().setFromObject(groups.get(id))
  const whole = new T.Box3()
  for (const id of groups.keys()) {
    const box = bounds(id)
    assert.ok(Number.isFinite(box.min.y) && !box.isEmpty(), id)
    whole.union(box)
  }
  assert.equal(whole.min.y, -500)
  for (let n = 1; n <= 4; n++) assert.equal(bounds('wheel' + n).min.y, -500)
  const closed = bounds('hood')
  update({ hood: true, doors: true, trunk: true, lift: true })
  assert.ok(bounds('hood').max.y > closed.max.y + 800)
  assert.ok(bounds('door1').max.x > 1500)
  assert.ok(bounds('door2').min.x < -1500)
  assert.ok(bounds('trunk').min.z < -3650)
  assert.equal(bounds('liftFrame').min.y + 1200, -500)
  update({})
  assert.deepEqual(bounds('hood'), closed)
  buildEngine(add)
  for (const id of [...Object.keys(parts), ...Object.values(cases).map((c) => c[4])])
    assert.ok(groups.has(id), id)
})
