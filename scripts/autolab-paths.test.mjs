import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { buildVehicle } from '../app/autolab/vehicle.js'
import { buildEngine } from '../app/autolab/engine.js'
import { paths } from '../app/autolab/paths.mjs'
import { fresh } from '../app/autolab/sim.mjs'
test('every trace points to real meshes and a finite sensor value', () => {
  const ids = new Map()
  for (const build of [buildVehicle, buildEngine])
    build((id) => {
      const g = new Group()
      ids.set(id, g)
      return g
    })
  for (const path of Object.values(paths)) {
    for (const id of path.ids) assert(ids.get(id)?.children.length, id)
    assert(Number.isFinite(path.value(fresh())[0]))
  }
})
