import { Group, Vector3, InstancedMesh, DynamicDrawUsage } from 'three'
import { buildEngine } from './engine.js'
import { buildVehicle } from './vehicle.js'
import catalog from './diagramParts.json' with { type: 'json' }

// The catalog is small and independent of GPU resources. Keep one stable
// registry across all views. The first chassis request populates its meshes.
export function createAssemblies(world, low, prepare = () => {}) {
  const index = new Map()
  const parts = []
  function build(builder, car) {
    const start = parts.length
    const pose = builder((id, name, system, description, explode = [0, 0, 0]) => {
      if (index.has(id)) throw Error('Duplicate component ' + id)
      const frame = new Group(),
        group = new Group()
      frame.add(group)
      world.add(frame)
      const part = { id, name, system, description, car, frame, group, offset: new Vector3(...explode) }
      index.set(id, part)
      parts.push(part)
      return group
    }, low)
    if (!car) updateInstances = engineInstances(world.parent || world, parts)
    for (let i = start; i < parts.length; i++) prepare(parts[i])
    return pose
  }
  let updateInstances
  const engine = build(buildEngine, false)
  let vehicle
  function ensureVehicle() {
    if (!vehicle) vehicle = build(buildVehicle, true)
    return vehicle
  }
  return { index, parts, catalog, engine, updateInstances, ensureVehicle, hasVehicle: () => !!vehicle }
}

// Only remove enclosed equipment in a distant, intact exterior view.
// Preserve wheels, brakes, suspension, floor pan, steering and cabin.
export function exteriorView(lab, camera) {
  return (
    lab.car &&
    !lab.hood &&
    !lab.lift &&
    !lab.selected &&
    !lab.isolate &&
    !lab.section &&
    !lab.path &&
    !lab.explode &&
    lab.opacity === 1 &&
    !lab.hidden.length &&
    !lab.s.removed.length &&
    camera.y > 230 &&
    Math.hypot(camera.x, camera.y, camera.z + 1370) > 3700
  )
}
export function enclosed(part) {
  if (!part.car) return true
  return /^(battery|terminalNeg|terminalPos|batteryClamp|fuse|alternator|starter|ecm|harness|booster|master|abs|clutch|pressurePlate|releaseBearing|inputShaft|gearbox|diff|belt|fuelPump|airTray|airFilter|airBox|airClips|maf|exhaustManifold|fan|hose|thermostat|waterPump|returnHose|reservoir|tempSensor|blower|heaterCore|cabinFilter|cabinDoor)$/.test(
    part.id,
  )
}

// The engine generator bakes transforms into some vertices. Equal vertex
// counts alone are insufficient to establish identical meshes.
function identical(a, b) {
  if (a.index || b.index) return false
  const names = Object.keys(a.attributes)
  return (
    names.length === Object.keys(b.attributes).length &&
    names.every((key) => {
      const x = a.attributes[key],
        y = b.attributes[key]
      if (!y || x.itemSize !== y.itemSize || x.array.length !== y.array.length) return false
      for (let i = 0; i < x.array.length; i++) if (x.array[i] !== y.array[i]) return false
      return true
    })
  )
}

// Keep the original pick targets and transforms. Only the draw submission is
// shared. Return to the unbatched materials for per-part highlights and X-ray.
export function engineInstances(scene, parts) {
  const groups = new Map()
  for (const part of parts) {
    if (part.car) continue
    part.group.traverse((mesh) => {
      if (
        !mesh.isMesh ||
        mesh.isInstancedMesh ||
        mesh.material.transparent ||
        Array.isArray(mesh.material)
      )
        return
      const g = mesh.geometry
      const key = [mesh.material.uuid, g.attributes.position.count].join('/')
      const bins = groups.get(key) || []
      const match = bins.find((bin) => identical(bin[0].mesh.geometry, g))
      const item = { part, mesh }
      if (match) match.push(item)
      else bins.push([item])
      groups.set(key, bins)
    })
  }
  const batches = []
  for (const members of [...groups.values()].flat()) {
    if (members.length < 3) continue
    const mesh = members[0].mesh
    const instanced = new InstancedMesh(mesh.geometry, mesh.material, members.length)
    instanced.frustumCulled = false
    instanced.visible = false
    instanced.instanceMatrix.setUsage(DynamicDrawUsage)
    for (const { mesh: other } of members) {
      if (other.geometry !== mesh.geometry) {
        other.geometry.dispose()
        other.geometry = mesh.geometry
      }
      other.userData.instanceProxy = true
    }
    scene.add(instanced)
    batches.push({ members, instanced })
  }
  let active = false
  return function update(enabled) {
    if (!enabled && !active) return
    for (const { members, instanced } of batches) {
      if (active !== enabled) {
        for (const { mesh } of members) mesh.visible = !enabled
        // The viewer may have replaced the source finish during preparation.
        instanced.material = members[0].mesh.material
      }
      let count = 0
      if (enabled)
        for (const { mesh, part } of members) {
          if (part.frame.visible) {
            if (!count) instanced.material = mesh.material
            instanced.setMatrixAt(count++, mesh.matrixWorld)
          }
        }
      instanced.count = count
      instanced.visible = count > 0
      if (count) instanced.instanceMatrix.needsUpdate = true
    }
    active = enabled
  }
}
