import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Vector3 } from 'three'
import { buildEngine } from '../app/autolab/engine.js'
import { cycle } from '../app/autolab/sim.mjs'

const parts = new Map(),
  root = new Group()
const update = buildEngine((id, name, system, description, explode) => {
  assert(!parts.has(id), 'Repeated id ' + id)
  assert(name && system && description && explode.length === 3 && explode.every(Number.isFinite))
  const g = new Group()
  root.add(g)
  parts.set(id, g)
  return g
})
function part(id) {
  const g = parts.get(id)
  assert(g, 'Missing ' + id)
  return g
}
function close(a, b) {
  assert(Math.abs(a - b) < 1e-6, a + ' != ' + b)
}

test('Engine mesh groups have finite spatial bounds and expected dimensions in mm', () => {
  for (const [id, g] of parts) {
    const b = new Box3().setFromObject(g)
    assert(!b.isEmpty() && Number.isFinite(b.getSize(new Vector3()).length()), id)
  }
  const { x, y, z } = new Box3().setFromObject(root).getSize(new Vector3())
  assert(x > 450 && x < 540 && y > 490 && y < 540 && z > 365 && z < 395)
})

test('Rigid rod endpoints match pins for two revolutions, cams and valve pairs follow their lift law', () => {
  for (let a = 0; a <= 720; a += 5) {
    update(a, true, [])
    root.updateMatrixWorld(true)
    for (let n = 1; n <= 4; n++) {
      const s = cycle(a, n)
      const rod = part('rod' + n)
      const top = new Vector3(0, 143, 0).applyMatrix4(rod.matrixWorld)
      close(top.distanceTo(part('pin' + n).position), 0)
      close(top.distanceTo(part('piston' + n).position), 0)
      close(top.z, 0)
      const crankpin = new Vector3(141 - (n - 1) * 94, n === 1 || n === 4 ? 43 : -43, 0).applyMatrix4(
        part('crank').matrixWorld,
      )
      close(crankpin.distanceTo(rod.position), 0)
      for (const kind of ['intake', 'exhaust']) {
        close(part(kind + 'Cam').rotation.x, (a * Math.PI) / 360)
        close(part(kind + 'Gear').rotation.x, part(kind + 'Cam').rotation.x)
        for (const suffix of [n, n + 'B']) {
          const valve = part(kind + 'Valve' + suffix)
          close(valve.position.y, 224 - s[kind])
          assert(valve.position.y > top.y + 26, 'Valve-to-crown clearance')
          close(part(kind + 'Spring' + suffix).scale.y * 25, 25.5 - s[kind])
        }
      }
    }
  }
})

test('Removing the ignition connector suppresses visible spark only in affected cylinder', () => {
  const brightness = (n) => part('charge' + n).children[0].material.emissiveIntensity
  update(180, true, ['connector2'])
  assert(brightness(3) > 1)
  update(180, true, ['connector3'])
  assert(brightness(3) < 1)
  update(180, false)
  assert(brightness(3) < 1)
})

test('Head bolt poses follow release and tightening per position', () => {
  const head = part('headBolts')
  assert.equal(head.children.length, 10)
  const end = head.getObjectByName('headBolts.E2')
  const mid = head.getObjectByName('headBolts.C1')
  const service = { deck: { release: ['E2'], tighten: [] }, replaced: [] }
  update(0, false, [], { service })
  close(end.position.y, 0.25)
  close(mid.position.y, 0)
  service.deck.release.push('E2')
  update(0, false, [], { service })
  close(end.position.y, 5)
  service.replaced.push('headBolts')
  service.deck.tighten.push('C1')
  update(0, false, [], { service })
  close(mid.position.y, 0.25)
  close(end.position.y, 5)
  update(0)
})
