import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, Scene } from 'three'
import { createAssemblies, exteriorView, enclosed } from '../app/autolab/assemblies.mjs'
import { project, createLab } from '../app/autolab/project.mjs'
const scene = new Scene(),
  world = new Group()
scene.add(world)
const registry = createAssemblies(world, true)
const { catalog, index, parts, engine, updateInstances } = registry

test('Cutaway initializes engine only and keeps vehicle search metadata', () => {
  assert(!registry.hasVehicle())
  assert(catalog.some((p) => p.id === 'battery' && p.car))
  assert(!index.has('battery'))
  assert.equal(parts.length, catalog.filter((p) => !p.car).length)
})
test('Instanced motion respects original piston pivots and visibility', () => {
  const batches = scene.children.filter((m) => m.isInstancedMesh)
  assert(batches.length > 0)
  const piston = index.get('piston1')
  const target = batches.find((b) => b.geometry === piston.group.children[0].geometry)
  assert(target)
  for (const angle of [0, 65, 180, 405, 540, 719]) {
    engine(angle)
    world.updateMatrixWorld(true)
    updateInstances(true)
    assert.equal(target.count, 4)
    for (let n = 0; n < 4; n++) {
      const m = new Matrix4()
      target.getMatrixAt(n, m)
      const original = index.get('piston' + (n + 1)).group.children[0]
      assert(!original.visible)
      assert(original.userData.instanceProxy)
      assert(m.elements.every((v, i) => Math.abs(v - original.matrixWorld.elements[i]) < 1e-4))
    }
  }
  piston.frame.visible = false
  updateInstances(true)
  assert.equal(target.count, 3)
  updateInstances(false)
  assert.equal(target.visible, false)
  assert(piston.group.children[0].visible)
  piston.frame.visible = true
})
test('Every search entry resolves to one generated group, chassis is reused', () => {
  const build = registry.ensureVehicle()
  assert.equal(registry.ensureVehicle(), build)
  assert(index.size === catalog.length)
  const store = createLab()
  for (const p of catalog) {
    const generated = index.get(p.id)
    assert(generated, p.id)
    for (const key of ['name', 'car', 'system', 'description'])
      assert.equal(generated[key], p[key], p.id)
    store.getModel().car = false
    store.choose(p)
    assert.equal(store.getModel().car, p.car, p.id)
    assert(!store.getModel().hidden.includes(p.id), p.id)
  }
})
test('Distant car culling never masks inspection or a disassembled car', () => {
  const lab = { ...project(), hidden: [], car: true }
  const camera = { x: 3000, y: 800, z: 2300 }
  assert(exteriorView(lab, camera))
  for (const patch of [
    { hood: true },
    { lift: true },
    { opacity: 0.4 },
    { section: true },
    { hidden: ['hood'] },
    { selected: 'battery' },
    { path: 'Oil' },
    { explode: 0.4 },
    { isolate: true },
    { s: { removed: ['wheel1'] } },
  ]) {
    assert(!exteriorView({ ...lab, ...patch }, camera))
  }
  assert(!exteriorView(lab, { x: 100, y: 320, z: 100 }))
  assert(!exteriorView(lab, { ...camera, y: -200 }))
  assert(enclosed(index.get('crank')) && enclosed(index.get('battery')))
  assert(!enclosed(index.get('wheel1')) && !enclosed(index.get('shell')))
})
