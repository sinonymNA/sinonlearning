// See-through S1 car for the learning path (lessons car-jobs, power-flow,
// bay-rules, air-paths). It reuses the real S1 model (vehicle.js, engine.js),
// so the car a learner studies is the car they later repair. The body turns
// into a glass shell and each system gets its VISUALS.md colour. Static parts
// are merged per material for few draw calls; wheels, the clutch, the fan,
// the hood and the radiator cap stay live. Units are mm, +Y up, front +Z.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { buildEngine } from './engine.js'
import { buildVehicle } from './vehicle.js'
import { createStudio, ghostMaterial, clamp, mix } from './studio.js'

const colors = {
  engine: '#ff9f1c',
  drive: '#e3b341',
  brakes: '#e63946',
  steer: '#3b82f6',
  battery: '#22d3ee',
  cooling: '#4f86c6',
  gearbox: '#e3b341',
  radiator: '#4f86c6',
  air: '#eef2f6',
  cabin: '#eef2f6',
  neutral: '#9aa4ae',
}
const dim = new T.Color('#aab3bc')
const hot = new T.Color('#ef4444')
// A focused system includes its covers unless the lesson X-rays them.
const family = { drive: ['gearbox'], cooling: ['radiator'] }
const dirty = new T.Color('#6b5540')
const engineSystems = new Set([
  'Short block',
  'Valvetrain',
  'Ignition',
  'Combustion',
  'Lubrication',
  'Timing drive',
  'Air and fuel',
])
// From outside the engine only its casings and bolt-ons are visible. The
// internals (pistons, valves, chain...) are dropped: they were most of the
// triangles and the cutaway lessons already show them.
const engineOutside =
  /^(block|crankcase|head|headRear|cover|coverRear|headGasket|gasketRear|intake|throttle|vacuumHose|fuelRail|injector\d|coil\d|sump|oilFilter|oilCap|flywheel)$/
function category({ id, system }) {
  if (system === 'Workshop') return 'hide'
  if (engineSystems.has(system) && !engineOutside.test(id)) return 'hide'
  if (id === 'hood') return 'hood'
  if (system === 'Body' || system === 'Interior') return 'ghost'
  if (engineSystems.has(system) || id === 'belt' || id === 'exhaustManifold') return 'engine'
  if (id === 'gearbox') return 'gearbox'
  if (id === 'radiator') return 'radiator'
  if (system === 'Drivetrain') return 'drive'
  if (/^(caliper|pad)\d$/.test(id) || ['booster', 'master', 'abs', 'brakeLines'].includes(id)) return 'brakes'
  if (system === 'Steering') return 'steer'
  if (['battery', 'terminalPos', 'terminalNeg', 'batteryClamp', 'starter', 'alternator', 'fuse', 'harness', 'ecm'].includes(id))
    return 'battery'
  if (/^light/.test(id) || system === 'Wheels' || /^rotor\d$/.test(id)) return 'keep'
  if (['radiator', 'fan', 'hose', 'returnHose', 'reservoir', 'waterPump', 'thermostat'].includes(id)) return 'cooling'
  if (id === 'airFilter' || id === 'airBox') return 'air'
  if (id === 'cabinFilter') return 'cabin'
  return 'neutral'
}

const views = {
  car: { target: [0, 120, -1250], h: 1900, w: 4900, yaw: 0.72, pitch: 0.42 },
  engine: { target: [0, 150, 60], h: 1150, w: 2100, yaw: 0.6, pitch: 0.5 },
  drive: { target: [-300, -60, -60], h: 1000, w: 1900, yaw: -0.5, pitch: 0.85 },
  brakes: { target: [740, -185, -180], h: 760, w: 1250, yaw: 1.05, pitch: 0.22 },
  steer: { target: [150, 20, -450], h: 1500, w: 2900, yaw: 0.5, pitch: 0.62 },
  battery: { target: [250, 180, 80], h: 1100, w: 2000, yaw: 0.5, pitch: 0.55 },
  clutch: { target: [-260, 0, 0], h: 640, w: 1000, yaw: -0.95, pitch: 0.35 },
  bay: { target: [0, 180, 180], h: 1200, w: 1900, yaw: 0.12, pitch: 0.95 },
  cap: { target: [-200, 260, 380], h: 700, w: 1100, yaw: 0.2, pitch: 0.75 },
  fan: { target: [0, 100, 420], h: 820, w: 1300, yaw: 0.3, pitch: 0.35 },
  filters: { target: [-380, 280, -340], h: 1050, w: 1800, yaw: -0.95, pitch: 0.45 },
}

const powerUp = [
  [140, 40, 60],
  [-214, 0, 40],
  [-232, 0, 0],
]
const powerDown = [
  [-245, 0, 0],
  [-330, 0, -30],
  [-370, -90, -110],
  [-350, -185, -150],
  [-560, -185, -150],
  [-700, -185, -150],
]
const powerRight = [
  [-350, -185, -150],
  [100, -185, -150],
  [700, -185, -150],
]
const wires = [
  [
    [461, 330, 123],
    [560, 300, 350],
    [640, 260, 560],
  ],
  [
    [461, 330, 123],
    [0, 300, 380],
    [-640, 260, 560],
  ],
  [
    [383, 300, 258],
    [0, 120, 230],
    [-307, -105, 130],
  ],
]
const engineAir = [
  [-450, 340, 760],
  [-455, 310, 360],
  [-453, 291, 103],
  [-380, 250, -60],
  [-285, 238, -161],
  [-100, 220, -165],
  [12, 200, -155],
]
const cabinAir = [
  [-260, 600, -470],
  [-420, 330, -690],
  [-431, 179, -766],
  [-600, 264, -734],
  [-300, 340, -930],
  [0, 380, -1010],
  [250, 720, -1350],
]
// Point at fraction t along a polyline (uniform per segment is enough here).
function along(path, t, out) {
  const n = path.length - 1,
    k = clamp(t) * n,
    i = Math.min(n - 1, Math.floor(k)),
    f = k - i
  return out.set(
    mix(path[i][0], path[i + 1][0], f),
    mix(path[i][1], path[i + 1][1], f),
    mix(path[i][2], path[i + 1][2], f),
  )
}

export function createCarScene(host, { reduced = false } = {}) {
  const studio = createStudio(host, {
    views,
    reduced,
    shadow: { w: 3200, d: 6200, at: [0, -500, -1300] },
  })
  if (!studio) return null
  const { scene } = studio
  const root = new T.Group()
  scene.add(root)

  // ── Build the real model, then sort parts by category ──
  const parts = []
  const add = (id, name, system) => {
    const frame = new T.Group(),
      group = new T.Group()
    frame.add(group)
    root.add(frame)
    parts.push({ id, name, system, frame, group })
    return group
  }
  buildEngine(add, true)
  const vehicleUpdate = buildVehicle(add, true)
  vehicleUpdate?.({})
  root.updateMatrixWorld(true)
  const centre = {}
  for (const p of parts) centre[p.id] = new T.Box3().setFromObject(p.frame).getCenter(new T.Vector3())

  const mats = {}
  for (const [k, c] of Object.entries(colors))
    mats[k] = new T.MeshStandardMaterial({ color: c, metalness: 0.5, roughness: 0.42, transparent: true })
  const ghost = ghostMaterial()
  const capMat = new T.MeshStandardMaterial({ color: '#e7ecf1', metalness: 0.9, roughness: 0.2 })

  // Live groups: front wheels steer and spin, rear wheels spin, clutch parts.
  const pivot = (c) => {
    const g = new T.Group()
    g.position.copy(c)
    root.add(g)
    return g
  }
  const reparent = (p, into) => {
    into.add(p.frame)
    const w = new T.Vector3()
    into.getWorldPosition(w)
    p.frame.position.sub(w)
  }
  const byId = Object.fromEntries(parts.map((p) => [p.id, p]))
  const wheels = []
  for (const n of [1, 2, 3, 4]) {
    const c = centre['wheel' + n]
    const steerG = pivot(c)
    const spinG = new T.Group()
    steerG.add(spinG)
    for (const id of ['wheel' + n, 'lug' + n, 'rotor' + n]) if (byId[id]) reparent(byId[id], spinG)
    for (const id of ['caliper' + n, 'pad' + n]) if (byId[id]) reparent(byId[id], steerG)
    wheels.push({ steerG, spinG, front: n <= 2 })
  }
  const spinX = (ids) => {
    const g = pivot(new T.Vector3(0, 0, 0))
    for (const id of ids) if (byId[id]) reparent(byId[id], g)
    return g
  }
  const engineSide = spinX(['flywheel'])
  const plateSide = spinX(['pressurePlate'])
  const discSide = spinX(['clutch', 'inputShaft'])
  const axleL = pivot(new T.Vector3(0, -185, -150))
  for (const id of ['axle1', 'axle2']) if (byId[id]) reparent(byId[id], axleL)
  const fanG = pivot(centre.fan)
  reparent(byId.fan, fanG)
  const wheelMats = []
  for (const n of [1, 2, 3, 4])
    for (const id of ['wheel' + n, 'lug' + n])
      byId[id]?.frame.traverse((o) => {
        if (!o.isMesh) return
        o.material = o.material.clone()
        o.material.transparent = true
        o.material.forceSinglePass = true
        wheelMats.push(o.material)
      })
  const live = new Set(['fan', 'flywheel', 'pressurePlate', 'clutch', 'inputShaft', 'axle1', 'axle2'])
  for (const n of [1, 2, 3, 4]) for (const id of ['wheel', 'lug', 'rotor', 'caliper', 'pad']) live.add(id + n)

  // Lamps glow when the battery lesson turns the lights on.
  const lamps = []
  for (const p of parts)
    if (/^light/.test(p.id))
      p.frame.traverse((o) => {
        if (o.material?.emissive && o.material.emissive.getHex() && !lamps.includes(o.material)) lamps.push(o.material)
      })

  // Assign category materials to live parts; merge everything static.
  const buckets = new Map()
  const bucketMesh = {}
  root.updateMatrixWorld(true)
  const inv = new T.Matrix4().copy(root.matrixWorld).invert()
  // The real painted body, kept per original material for the opening fade.
  const real = new Map()
  const toRoot = (o) => {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    if (!g.attributes.normal) g.computeVertexNormals()
    return g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
  }
  for (const p of parts) {
    const cat = category(p)
    if (cat === 'ghost' || cat === 'hood')
      p.frame.traverse((o) => {
        if (!o.isMesh || Array.isArray(o.material) || o.isInstancedMesh) return
        if (!real.has(o.material)) real.set(o.material, [])
        real.get(o.material).push(toRoot(o))
      })
    if (cat === 'hide') {
      p.frame.visible = false
      continue
    }
    const material = (orig) =>
      cat === 'ghost' || cat === 'hood' ? ghost : cat === 'keep' ? orig : mats[cat]
    if (live.has(p.id) || cat === 'hood') {
      p.frame.traverse((o) => {
        if (o.isMesh) o.material = material(o.material)
      })
      if (cat === 'hood') bucketMesh.hood = p.frame
      continue
    }
    p.frame.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material)) return
      const m = material(o.material)
      const key = cat === 'keep' ? 'keep:' + m.uuid : cat
      if (!buckets.has(key)) buckets.set(key, { m, list: [] })
      const base = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      for (const k of Object.keys(base.attributes)) if (k !== 'position' && k !== 'normal') base.deleteAttribute(k)
      if (!base.attributes.normal) base.computeVertexNormals()
      const world = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)
      const one = new T.Matrix4()
      const n = o.isInstancedMesh ? o.count : 1
      for (let i = 0; i < n; i++) {
        const g = i === n - 1 ? base : base.clone()
        if (o.isInstancedMesh) o.getMatrixAt(i, one)
        g.applyMatrix4(o.isInstancedMesh ? new T.Matrix4().multiplyMatrices(world, one) : world)
        buckets.get(key).list.push(g)
      }
    })
    p.frame.removeFromParent()
  }
  const realMats = []
  const realBody = new T.Group()
  for (const [orig, list] of real) {
    const m = orig.clone()
    m.transparent = true
    m.forceSinglePass = true
    m.userData.full = orig.opacity
    realMats.push(m)
    realBody.add(new T.Mesh(mergeGeometries(list, false), m))
    list.forEach((g) => g.dispose())
  }
  root.add(realBody)
  const keepMats = []
  for (const [key, { m: base, list }] of buckets) {
    let m = base
    if (key.startsWith('keep:')) {
      m = base.clone()
      m.transparent = true
      m.forceSinglePass = true
      keepMats.push(m)
      if (lamps.includes(base)) lamps.splice(lamps.indexOf(base), 1, m)
    }
    const mesh = new T.Mesh(mergeGeometries(list, false), m)
    if (key === 'ghost') mesh.renderOrder = 5
    root.add(mesh)
    bucketMesh[key] = mesh
    list.forEach((g) => g.dispose())
  }

  // Radiator cap (the bay lesson's hazard) on the radiator's top tank.
  const cap = new T.Group()
  const capBody = new T.Mesh(new T.CylinderGeometry(32, 32, 18, 24), capMat)
  const capTop = new T.Mesh(new T.CylinderGeometry(22, 30, 10, 24), capMat)
  capTop.position.y = 13
  cap.add(capBody, capTop)
  cap.position.set(-260, 290, 466)
  root.add(cap)
  const neck = new T.Mesh(new T.CylinderGeometry(24, 24, 22, 20), mats.cooling)
  neck.position.set(-260, 276, 466)
  root.add(neck)

  // ── Flow particles: one instanced pool, several streams ──
  const N = 260
  const pool = new T.InstancedMesh(
    new T.ConeGeometry(1, 2.4, 8),
    new T.MeshBasicMaterial({ toneMapped: false, transparent: true, depthTest: false }),
    N,
  )
  pool.renderOrder = 20
  pool.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(pool)
  const PUFFS = 36
  const puffs = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 2),
    new T.MeshStandardMaterial({ color: '#dfe6ee', roughness: 1, transparent: true, opacity: 0.85, depthWrite: false }),
    PUFFS,
  )
  puffs.instanceMatrix.setUsage(T.DynamicDrawUsage)
  puffs.count = 0
  puffs.renderOrder = 22
  root.add(puffs)
  const rings = []
  for (let i = 0; i < 3; i++) {
    const r = new T.Mesh(
      new T.TorusGeometry(40, 3, 6, 36),
      new T.MeshBasicMaterial({ color: '#ff4d6d', transparent: true, opacity: 0, depthTest: false, toneMapped: false }),
    )
    r.rotation.x = Math.PI / 2
    r.position.set(-260, 300, 466)
    r.renderOrder = 21
    root.add(r)
    rings.push(r)
  }

  const st = {
    view: 'car',
    focus: [],
    labels: [],
    engineSpin: 0, // 0..1 engine speed
    wheel: 0, // 0..1 wheel speed
    clutch: false, // pressed: disc pulled away from the flywheel
    power: false, // gold arrows along the drivetrain
    steerWave: false,
    lights: false,
    current: false, // cyan electricity from the battery
    brake: false,
    rumble: false,
    hood: true,
    xray: [], // categories shown as faint glass (gearbox case, radiator)
    hoodOpen: false,
    solid: 0, // 1 = painted body, 0 = see-through shell
    heat: 0,
    pressure: false,
    fan: false,
    capOpen: false,
    steam: 0, // increment to burst
    air: false,
    flow: { engine: 1, cabin: 1 },
    clog: { engine: false, cabin: false },
  }
  const hoodHinge = byId.hood?.group
  let started = false,
    hoodLift = 0,
    solidNow = 0,
    wheelSpeed = 0,
    wheelAngle = 0,
    engAngle = 0,
    discAngle = 0,
    discGap = 0,
    fanSpeed = 0,
    steamAt = -10,
    lastSteam = 0,
    heatNow = 0,
    capLift = 0,
    lampGlow = 0
  const clogNow = { engine: 0, cabin: 0 }
  const tmp = new T.Vector3(),
    nxt = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    q = new T.Quaternion(),
    sc = new T.Vector3(),
    m4 = new T.Matrix4(),
    col = new T.Color()
  const cGold = new T.Color('#facc15'),
    cCyan = new T.Color('#00f5ff'),
    cAir = new T.Color('#38bdf8'),
    cDirt = new T.Color('#8c7a6b')

  function focusColours(dt) {
    const k = 1 - Math.exp(-dt * 6)
    const focus = st.focus.flatMap((c) => [c, ...(family[c] || [])])
    for (const [cat, m] of Object.entries(mats)) {
      const on = !focus.length || focus.includes(cat)
      m.opacity = mix(m.opacity, st.xray.includes(cat) ? 0.16 : on ? 1 : 0.3, k)
      m.depthWrite = m.opacity > 0.9
      let target = on ? new T.Color(colors[cat]) : dim.clone().lerp(new T.Color(colors[cat]), 0.15)
      if (cat === 'air' || cat === 'cabin') target = target.lerp(dirty, clogNow[cat === 'air' ? 'engine' : 'cabin'])
      const heated = ['engine', 'cooling', 'radiator'].includes(cat) ? heatNow : 0
      // Heat: a red tint that breathes, never a colour swap.
      const reach = cat === 'engine' ? 0.4 : 0.82
      if (heated) target.lerp(hot, heated * (reach + 0.08 * Math.sin(studio.time * 3)))
      m.color.lerp(target, k)
      const glow = focus.includes(cat) ? 0.18 : 0
      m.emissive.lerp(col.set(heated ? '#ef4444' : colors[cat]), k)
      m.emissiveIntensity = mix(m.emissiveIntensity, Math.max(glow, heated * 0.25), k)
      if (cat === 'brakes' && st.brake) m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.5)
    }
  }

  function streams(time) {
    let i = 0
    const put = (p, dir, color, size, alpha = 1) => {
      if (i >= N) return
      q.setFromUnitVectors(up, dir)
      sc.setScalar(size)
      m4.compose(p, q, sc)
      pool.setMatrixAt(i, m4)
      pool.setColorAt(i, col.copy(color).multiplyScalar(alpha))
      i++
    }
    const flowAlong = (path, count, speed, color, size, offset = 0, until = 1) => {
      for (let j = 0; j < count; j++) {
        const t = (((j / count + time * speed + offset) % 1) + 1) % 1
        if (t > until) continue
        along(path, t, tmp)
        along(path, Math.min(1, t + 0.01), nxt)
        const dir = nxt.sub(tmp)
        if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1)
        put(tmp, dir.normalize(), color, size)
      }
    }
    if (st.power) {
      flowAlong(powerUp, 6, 0.25 + st.engineSpin * 0.9, cGold, 22)
      if (!st.clutch && wheelSpeed > 0.05) {
        flowAlong(powerDown, 12, 0.15 + wheelSpeed * 0.6, cGold, 22)
        flowAlong(powerRight, 12, 0.12 + wheelSpeed * 0.5, cGold, 22, 0.5)
      }
    }
    if (st.current) for (const [k, w] of wires.entries()) flowAlong(w, 10, 0.9, cCyan, 16, k * 0.33)
    if (st.air) {
      const e = st.flow.engine * (1 - clogNow.engine * 0.85),
        c = st.flow.cabin * (1 - clogNow.cabin * 0.85)
      flowAlong(engineAir, Math.round(4 + 26 * e), 0.18, cAir, 24)
      flowAlong(engineAir, 12, 0.18, cDirt, 22, 0.05, 0.31)
      flowAlong(cabinAir, Math.round(4 + 26 * c), 0.16, cAir, 24, 0.2)
      flowAlong(cabinAir, 12, 0.16, cDirt, 22, 0.25, 0.31)
    }
    // Steam burst from the radiator cap: shaded puffs that grow and rise.
    const s = time - steamAt
    let n = 0
    if (s < 1.8)
      for (let j = 0; j < PUFFS; j++) {
        const a = j * 2.399,
          lag = (j % 6) * 0.06,
          u = clamp((s - lag) / 1.6)
        if (u <= 0 || u >= 1) continue
        const r = 30 + u * 260 * (0.4 + (j % 5) / 6)
        tmp.set(-260 + Math.cos(a) * r * 0.45, 300 + u * 820 * (0.55 + (j % 7) / 12), 466 + Math.sin(a) * r * 0.45)
        m4.compose(tmp, q.identity(), sc.setScalar((40 + u * 110) * Math.sin(Math.PI * Math.min(1, u * 1.4 + 0.1))))
        puffs.setMatrixAt(n++, m4)
      }
    puffs.count = n
    puffs.instanceMatrix.needsUpdate = true
    pool.count = i
    pool.instanceMatrix.needsUpdate = true
    if (pool.instanceColor) pool.instanceColor.needsUpdate = true
  }

  const label = (text, side, id, off = [0, 0, 0]) => [
    text,
    side,
    () => tmp.copy(centre[id]).add(nxt.set(...off)).applyMatrix4(root.matrixWorld),
  ]
  const labelDefs = {
    engine: label('Engine', 'left', 'block', [0, 120, 0]),
    drive: label('Drivetrain', 'left', 'gearbox'),
    gearbox: label('Gearbox', 'left', 'gearbox'),
    clutch: label('Clutch', 'right', 'clutch', [0, 60, 0]),
    axle: label('Axle', 'left', 'axle2'),
    wheel: label('Wheel', 'left', 'wheel2', [0, 200, 0]),
    brakes: label('Brakes', 'right', 'caliper1'),
    steer: label('Steering', 'right', 'steering', [0, 200, 0]),
    battery: label('Battery', 'right', 'battery'),
    radiator: label('Radiator', 'left', 'radiator', [-300, 0, 0]),
    cap: ['Radiator cap', 'left', () => tmp.set(-260, 305, 466).applyMatrix4(root.matrixWorld)],
    fan: label('Electric fan', 'right', 'fan', [120, 0, 0]),
    airFilter: label('Engine air filter', 'left', 'airBox'),
    cabinFilter: label('Cabin filter', 'left', 'cabinFilter'),
    vents: ['Vents', 'right', () => tmp.set(0, 380, -1010).applyMatrix4(root.matrixWorld)],
  }

  studio.onFrame((dt, time) => {
    const k = 1 - Math.exp(-dt * 3)
    // Wheels: target speed, braking decays to a stop.
    const wTarget = st.brake ? 0 : st.wheel
    wheelSpeed = mix(wheelSpeed, wTarget, st.brake ? 1 - Math.exp(-dt * 2.2) : k)
    wheelAngle -= wheelSpeed * dt * 9 * (reduced ? 0.4 : 1)
    engAngle -= (0.15 + st.engineSpin) * dt * 14 * (st.engineSpin > 0 || st.power ? 1 : 0)
    discGap = mix(discGap, st.clutch ? 1 : 0, 1 - Math.exp(-dt * 8))
    discAngle = st.clutch ? discAngle - wheelSpeed * dt * 9 : engAngle
    for (const w of wheels) {
      w.spinG.rotation.x = wheelAngle
      w.steerG.rotation.y = w.front && st.steerWave ? Math.sin(time * 1.6) * 0.38 : mix(w.steerG.rotation.y, 0, k)
    }
    engineSide.rotation.x = plateSide.rotation.x = engAngle
    discSide.rotation.x = discAngle
    // Pedal down: the pressure plate backs off and the disc floats free.
    plateSide.position.x = -discGap * 30
    discSide.position.x = -discGap * 14
    axleL.rotation.x = wheelAngle
    fanSpeed = mix(fanSpeed, st.fan ? 1 : 0, 1 - Math.exp(-dt * (st.fan ? 4 : 1)))
    fanG.rotation.z -= fanSpeed * dt * 22
    if (bucketMesh.engine) {
      const r = st.rumble || (st.engineSpin > 0.2 && st.view !== 'car') ? 1 : 0
      bucketMesh.engine.position.set(Math.sin(time * 41) * 2.5 * r, Math.sin(time * 53) * 2 * r, 0)
    }
    if (bucketMesh.hood) bucketMesh.hood.visible = st.hood
    hoodLift = mix(hoodLift, st.hoodOpen ? 1 : 0, 1 - Math.exp(-dt * 4))
    if (hoodHinge) hoodHinge.rotation.x = -1.12 * hoodLift
    solidNow = mix(solidNow, st.solid, 1 - Math.exp(-dt * 2.2))
    realBody.visible = solidNow > 0.01
    for (const m of realMats) {
      m.opacity = m.userData.full * solidNow
      m.depthWrite = solidNow > 0.9 && m.userData.full === 1
    }
    ghost.opacity = 0.12 * (1 - solidNow)
    heatNow = mix(heatNow, st.heat, 1 - Math.exp(-dt * 2))
    capLift = mix(capLift, st.capOpen ? 1 : 0, 1 - Math.exp(-dt * 6))
    cap.position.y = 290 + capLift * 90
    cap.rotation.z = capLift * 0.6
    cap.position.x = -260 - capLift * 60
    for (const [j, r] of rings.entries()) {
      const ph = (time * 1.4 + j / 3) % 1
      r.scale.setScalar(0.6 + ph * 1.4)
      r.material.opacity = st.pressure ? (1 - ph) * 0.9 : 0
    }
    if (st.steam !== lastSteam) {
      lastSteam = st.steam
      steamAt = time
    }
    for (const c of ['engine', 'cabin']) clogNow[c] = mix(clogNow[c], st.clog[c] ? 1 : 0, 1 - Math.exp(-dt * 3))
    lampGlow = mix(lampGlow, st.lights ? 2.2 : 0.3, 1 - Math.exp(-dt * 6))
    for (const m of lamps) m.emissiveIntensity = lampGlow
    const see = st.focus.includes('brakes') && st.view === 'brakes' ? 0.16 : 1
    for (const m of keepMats) {
      m.opacity = mix(m.opacity, st.focus.length ? 0.22 : 0.55, k)
      m.depthWrite = m.opacity > 0.9
    }
    for (const m of wheelMats) {
      m.opacity = mix(m.opacity, see, k)
      m.depthWrite = m.opacity > 0.9
    }
    focusColours(dt)
    streams(time)
  })

  return {
    canvas: studio.canvas,
    set(next) {
      const prevLabels = st.labels
      Object.assign(st, next)
      if (next.flow) st.flow = { ...st.flow, ...next.flow }
      if (next.clog) st.clog = { ...st.clog, ...next.clog }
      if (next.view) studio.setView(next.view)
      if (next.insets) studio.setInsets(next.insets)
      if (!started) {
        started = true
        solidNow = st.solid
        studio.jumpView?.()
      }
      if (next.labels && next.labels.join() !== prevLabels.join()) studio.setLabels(labelDefs, st.labels)
    },
    burstSteam() {
      st.steam++
    },

    dispose: () => studio.dispose(),
  }
}
