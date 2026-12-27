// Single-cylinder cutaway for the learning path (lessons fire-push, push-spin,
// four-strokes, four-needs). Rendering only: piston, rod and crank positions
// come from cycle() in sim.mjs, so the explainer moves exactly like the
// simulated engine. Units are mm, +Y up, crank centre at the origin, the cut
// plane is z = 0 and the camera looks from +Z. Phase follows cycle(): 0 = top
// of the power stroke, 180 exhaust, 360 intake, 540 compression.
//
// Visual language (see docs/autolab/VISUALS.md): air blue, fuel amber, mix
// seafoam-gold, spark cyan, fire orange-white, exhaust charcoal, force gold.
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { cycle } from './sim.mjs'

export const palette = {
  air: '#38bdf8',
  dirt: '#8c7a6b',
  fuel: '#f59e0b',
  mix: '#b9d472',
  spark: '#00f5ff',
  fire: '#ff5400',
  fireCore: '#fff3b0',
  exhaust: '#64748b',
  force: '#facc15',
  pressure: '#ff4d6d',
}
const wrap = (x) => ((x % 720) + 720) % 720
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ease = (t) => 1 - Math.pow(1 - clamp(t), 3)
const mix = (a, b, t) => a + (b - a) * t

// ── Geometry helpers ────────────────────────────────────────────────────
const shape = (pts, holes = []) => {
  const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)))
  for (const h of holes) s.holes.push(new T.Path(h.map(([x, y]) => new T.Vector2(x, y))))
  return s
}
const mirror = (pts) => pts.map(([x, y]) => [-x, y]).reverse()
const extrude = (s, depth, bevel = 1.2) => {
  const g = new T.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 18,
  })
  g.translate(0, 0, -depth)
  return g
}
const rect = (x0, y0, x1, y1) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
]

function materials() {
  const m = (color, metalness, roughness, extra = {}) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, ...extra })
  return {
    cut: m('#cfd5db', 0.3, 0.55),
    cast: m('#8f99a4', 0.75, 0.45),
    back: m('#5f6a76', 0.55, 0.6),
    liner: m('#9ea8b2', 0.85, 0.28, { side: T.DoubleSide }),
    steel: m('#b9c2cb', 0.92, 0.24),
    forged: m('#a3adb8', 0.88, 0.34),
    dark: m('#59626c', 0.7, 0.4),
    ring: m('#3c444d', 0.8, 0.35),
    ceramic: m('#eef1f4', 0.0, 0.4),
    spring: m('#7d8792', 0.9, 0.32),
    hole: m('#20262c', 0.3, 0.8),
  }
}

// Points along the left intake port (mirror for exhaust), outside to seat.
const portPath = [
  [-128, 250],
  [-92, 247],
  [-66, 240],
  [-44, 231],
  [-27, 222],
]
const along = (path, t) => {
  const n = path.length - 1,
    k = clamp(t) * n,
    i = Math.min(n - 1, Math.floor(k)),
    f = k - i
  return [mix(path[i][0], path[i + 1][0], f), mix(path[i][1], path[i + 1][1], f)]
}

// Valve axis on the pent roof (left = intake). Seat centre and unit axis.
const seat = [-26.4, 220.2],
  axis = [-0.348, 0.937]

function buildBlock(M) {
  const g = new T.Group()
  // U-shaped block section: walls, crankcase and sump flange, open at the bore.
  const outer = [
    [-68, 214],
    [-68, 74],
    [-82, 54],
    [-94, 20],
    [-92, -44],
    [-100, -46],
    [-100, -56],
    [-84, -60],
    [-80, -100],
  ]
  const inner = [[52, 214], [52, 70], [62, 50]]
  const arc = []
  for (let a = 39; a >= -50; a -= 7) arc.push([80 * Math.cos((a * Math.PI) / 180), 80 * Math.sin((a * Math.PI) / 180)])
  const sump = [
    [62, -88],
    [-62, -88],
  ]
  const arcL = mirror(arc)
  const pts = [...outer, ...mirror(outer), ...inner, ...arc, ...sump, ...arcL, ...mirror(inner)]
  const jackets = [rect(56, 104, 63, 204), rect(-63, 104, -56, 204)]
  const block = new T.Mesh(extrude(shape(pts, jackets), 64), [M.cut, M.cast])
  g.add(block)
  // Crankcase back wall with the main bearing boss.
  const backShape = shape([...arc.map(([x, y]) => [x, y]), ...sump, ...arcL, [-62, 50], [-52, 70], [52, 70], [62, 50]])
  const back = new T.Mesh(new T.ShapeGeometry(backShape, 12), M.back)
  back.position.z = -60
  g.add(back)
  const boss = new T.Mesh(new T.CylinderGeometry(32, 34, 20, 28), M.cast)
  boss.rotation.x = Math.PI / 2
  boss.position.z = -52
  g.add(boss)
  // Half liner: the curved back wall of the bore, plus its cut faces.
  const liner = new T.Mesh(
    new T.LatheGeometry(
      [
        [43, 70],
        [51.6, 70],
        [51.6, 214],
        [43, 214],
        [43, 70],
      ].map(([x, y]) => new T.Vector2(x, y)),
      36,
      Math.PI / 2,
      Math.PI,
    ),
    M.liner,
  )
  g.add(liner)
  for (const s of [1, -1]) {
    const f = new T.Mesh(new T.PlaneGeometry(8.6, 144), M.cut)
    f.position.set(s * 47.3, 142, 0.05)
    g.add(f)
  }
  // Water jacket backs, so the slots read as channels rather than holes.
  for (const s of [1, -1]) {
    const w = new T.Mesh(new T.PlaneGeometry(7, 100), M.hole)
    w.position.set(s * 59.5, 154, -40)
    g.add(w)
  }
  return g
}

function buildHead(M) {
  const g = new T.Group()
  // Left pieces (mirrored for the right). Pent roof from the bore edge to the
  // plug bore, a port to the side wall and a spring pocket open at the top.
  const lower = [
    [-92, 214],
    [-43, 214],
    [-37.75, 215.95],
    [-50, 220.5],
    [-70, 226.5],
    [-92, 233],
  ]
  const upper = [
    [-15, 224.4],
    [-8, 227],
    [-7, 227],
    [-7, 306],
    [-44.4, 306],
    [-28.8, 264.1],
    [-53.2, 255.1],
    [-72.1, 306],
    [-80, 306],
    [-92, 292],
    [-92, 263],
    [-66, 250],
    [-40, 238],
  ]
  for (const pts of [lower, upper, mirror(lower), mirror(upper)])
    g.add(new T.Mesh(extrude(shape(pts), 58), [M.cut, M.cast]))
  const back = new T.Mesh(new T.PlaneGeometry(184, 92), M.back)
  back.position.set(0, 260, -50)
  g.add(back)
  // Valves with springs and retainers.
  const valves = []
  for (const s of [1, -1]) {
    const v = new T.Group()
    const prof = [
      [0, 0],
      [12.1, 0],
      [12.1, 1.4],
      [4.2, 6.5],
      [3.3, 11],
      [3.3, 86],
      [0, 86],
    ].map(([x, y]) => new T.Vector2(x, y))
    const valve = new T.Mesh(new T.LatheGeometry(prof, 24), M.steel)
    v.add(valve)
    const coil = []
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2 * 6
      coil.push(new T.Vector3(9 * Math.cos(a), (i / 120) * 30, 9 * Math.sin(a)))
    }
    const spring = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(coil), 180, 1.5, 6), M.spring)
    spring.position.y = 48
    v.add(spring)
    const retainer = new T.Mesh(new T.CylinderGeometry(11, 7, 4, 20), M.forged)
    retainer.position.y = 80
    v.add(retainer)
    const angle = Math.atan2(-axis[0] * s, axis[1])
    v.rotation.z = angle
    v.userData = { s, spring, retainer, base: new T.Vector3(seat[0] * s, seat[1], 0) }
    v.position.copy(v.userData.base)
    g.add(v)
    valves.push(v)
  }
  // Spark plug: threads, shell, hex, ceramic and terminal.
  const plug = new T.Group()
  const part = (geo, mat, y) => {
    const m = new T.Mesh(geo, mat)
    m.position.y = y
    plug.add(m)
    return m
  }
  part(new T.CylinderGeometry(6, 6, 20, 16), M.dark, 237)
  part(new T.CylinderGeometry(6.4, 6.4, 60, 16), M.forged, 276)
  part(new T.CylinderGeometry(10.5, 10.5, 10, 6), M.steel, 311)
  part(new T.CylinderGeometry(5.6, 7, 30, 16), M.ceramic, 331)
  part(new T.CylinderGeometry(3.4, 3.4, 10, 12), M.steel, 351)
  part(new T.BoxGeometry(1.6, 4, 1.6), M.steel, 226)
  g.add(plug)
  // Fuel injector aimed down the intake port at the back of the valve.
  const inj = new T.Group()
  const body = new T.Mesh(new T.CylinderGeometry(6, 6, 30, 16), M.dark)
  body.position.y = 15
  const nozzle = new T.Mesh(new T.CylinderGeometry(2.5, 3.5, 8, 12), M.steel)
  nozzle.position.y = -3
  const plugTop = new T.Mesh(new T.BoxGeometry(14, 10, 10), M.ring)
  plugTop.position.y = 34
  inj.add(body, nozzle, plugTop)
  inj.position.set(-58, 258, 14)
  inj.rotation.z = 0.75
  g.add(inj)
  return { g, valves, plug }
}

function buildPiston(M) {
  const g = new T.Group()
  const prof = [
    [0, 26.5],
    [30, 26],
    [42.6, 25],
    [42.6, 22],
    [41, 22],
    [41, 20],
    [42.6, 20],
    [42.6, 17],
    [41, 17],
    [41, 15],
    [42.6, 15],
    [42.6, 12],
    [41, 12],
    [41, 10],
    [42.6, 10],
    [42.4, -34],
    [37, -34],
    [37, -5],
    [0, -5],
  ].map(([x, y]) => new T.Vector2(x, y))
  const body = new T.Mesh(new T.LatheGeometry(prof, 40), M.steel)
  g.add(body)
  for (const y of [21, 16, 11]) {
    const r = new T.Mesh(new T.TorusGeometry(41.8, 0.9, 5, 48), M.ring)
    r.rotation.x = Math.PI / 2
    r.position.y = y
    g.add(r)
  }
  const boss = new T.Mesh(new T.BoxGeometry(30, 20, 5), M.forged)
  boss.position.set(0, 0, 41)
  g.add(boss)
  const hole = new T.Mesh(new T.CircleGeometry(7, 20), M.hole)
  hole.position.set(0, 0, 43.6)
  g.add(hole)
  return g
}

function buildRod(M) {
  const s = new T.Shape()
  s.absarc(0, 143, 14, 0, Math.PI, false)
  s.lineTo(-11, 110)
  s.lineTo(-20, 22)
  s.absarc(0, 0, 31, Math.PI * 0.8, Math.PI * 2.2, false)
  s.lineTo(11, 110)
  s.lineTo(14, 143)
  const small = new T.Path()
  small.absarc(0, 143, 8, 0, Math.PI * 2, true)
  const big = new T.Path()
  big.absarc(0, 0, 21, 0, Math.PI * 2, true)
  s.holes.push(small, big)
  const rod = new T.Mesh(extrude(s, 16, 1.5), M.forged)
  rod.position.z = 8
  const g = new T.Group()
  g.add(rod)
  return g
}

function buildCrank(M) {
  const g = new T.Group()
  const web = new T.Shape()
  web.moveTo(22, 43)
  web.absarc(0, 43, 22, 0, Math.PI, false)
  web.lineTo(-26, 0)
  web.lineTo(-52, -26)
  web.absarc(0, 0, 58, Math.atan2(-26, -52), Math.atan2(-26, 52), false)
  web.lineTo(26, 0)
  web.lineTo(22, 43)
  for (const z of [22, -10]) {
    const w = new T.Mesh(extrude(web, 12, 1.5), M.steel)
    w.position.z = z
    g.add(w)
  }
  const pin = new T.Mesh(new T.CylinderGeometry(20, 20, 22, 28), M.steel)
  pin.rotation.x = Math.PI / 2
  pin.position.y = 43
  g.add(pin)
  for (const [z, len] of [
    [31, 20],
    [-42, 40],
  ]) {
    const j = new T.Mesh(new T.CylinderGeometry(24, 24, len, 28), M.steel)
    j.rotation.x = Math.PI / 2
    j.position.z = z
    g.add(j)
  }
  const nose = new T.Mesh(new T.CylinderGeometry(14, 14, 16, 20), M.forged)
  nose.rotation.x = Math.PI / 2
  nose.position.z = 48
  g.add(nose)
  return g
}

function arrowShape(len, width) {
  const h = width * 1.6
  return shape([
    [-width / 2, 0],
    [width / 2, 0],
    [width / 2, -(len - h)],
    [width * 1.1, -(len - h)],
    [0, -len],
    [-width * 1.1, -(len - h)],
    [-width / 2, -(len - h)],
  ])
}
const glow = (color, opacity = 0.9) =>
  new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })

// ── Scene ───────────────────────────────────────────────────────────────
const views = {
  engine: { target: [0, 128, 0], h: 480, w: 330 },
  top: { target: [0, 222, 0], h: 330, w: 340 },
  crank: { target: [0, 80, 0], h: 330, w: 330 },
  open: { target: [0, 250, 0], h: 400, w: 360 },
}

export function createCutaway(host, { reduced = false } = {}) {
  const canvas = document.createElement('canvas')
  canvas.className = 'ls3-canvas'
  const overlay = document.createElement('div')
  overlay.className = 'ls3-labels'
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', 'ls3-lines')
  host.append(canvas, svg, overlay)
  let renderer
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  } catch {
    canvas.remove()
    svg.remove()
    overlay.remove()
    return null
  }
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.9
  const scene = new T.Scene()
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, 0.04).texture
  room.dispose?.()
  scene.environmentIntensity = 0.5
  scene.add(new T.HemisphereLight('#ffffff', '#7d8a97', 0.55))
  const key = new T.DirectionalLight('#fff6ea', 1.25)
  key.position.set(-300, 500, 600)
  scene.add(key)
  const rim = new T.DirectionalLight('#cfe4ff', 0.7)
  rim.position.set(400, 300, -500)
  scene.add(rim)
  const camera = new T.PerspectiveCamera(25, 1, 10, 6000)

  const M = materials()
  const engine = new T.Group()
  scene.add(engine)
  engine.add(buildBlock(M))
  const head = buildHead(M)
  engine.add(head.g)
  const piston = buildPiston(M)
  const rod = buildRod(M)
  const crank = buildCrank(M)
  engine.add(piston, rod, crank)

  // Soft contact shadow under the engine.
  const sc = document.createElement('canvas')
  sc.width = sc.height = 64
  const cx = sc.getContext('2d')
  const grd = cx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(30,40,52,.35)')
  grd.addColorStop(1, 'rgba(30,40,52,0)')
  cx.fillStyle = grd
  cx.fillRect(0, 0, 64, 64)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(320, 170),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -104
  scene.add(shadow)

  // Gas: particles, fire, spark, arrows, trails.
  const N = 110
  const dot = new T.IcosahedronGeometry(2.4, 0)
  const particles = new T.InstancedMesh(dot, new T.MeshBasicMaterial({ toneMapped: false }), N)
  particles.instanceMatrix.setUsage(T.DynamicDrawUsage)
  engine.add(particles)
  const seeds = Array.from({ length: N }, (_, i) => {
    const r = (k) => {
      const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
      return x - Math.floor(x)
    }
    return { u: r(1), a: r(2), b: r(3), c: r(4), fuel: i % 4 === 0, leak: i % 9 === 0 }
  })
  const fireMat = new T.MeshBasicMaterial({
    color: palette.fire,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
  })
  const fire = new T.Mesh(new T.CylinderGeometry(42, 42, 1, 28, 1, true, Math.PI / 2, Math.PI), fireMat)
  const fireCoreMat = fireMat.clone()
  fireCoreMat.color = new T.Color(palette.fireCore)
  const core = new T.Mesh(new T.SphereGeometry(1, 20, 12), fireCoreMat)
  engine.add(fire, core)
  const fireLight = new T.PointLight(palette.fire, 0, 600, 1.4)
  fireLight.position.set(0, 215, 30)
  engine.add(fireLight)
  const spark = new T.Group()
  const boltPts = [
    [0, 226],
    [2.5, 223],
    [-2, 220.5],
    [1.5, 218],
  ].map(([x, y]) => new T.Vector3(x, y, 4))
  spark.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(boltPts), 12, 0.9, 5), glow(palette.spark, 1)))
  const flash = new T.Mesh(new T.SphereGeometry(7, 16, 10), glow('#e9feff', 0.7))
  flash.position.set(0, 222, 4)
  spark.add(flash)
  spark.visible = false
  engine.add(spark)
  const sparkLight = new T.PointLight(palette.spark, 0, 300, 1.6)
  sparkLight.position.set(0, 222, 20)
  engine.add(sparkLight)
  const forceMat = glow(palette.force, 0)
  forceMat.depthTest = false
  const force = new T.Mesh(new T.ShapeGeometry(arrowShape(54, 16)), forceMat)
  force.position.z = 46
  force.renderOrder = 10
  engine.add(force)
  const torqueMat = glow(palette.force, 0)
  torqueMat.depthTest = false
  const torque = new T.Group()
  const arcM = new T.Mesh(new T.TorusGeometry(74, 3.2, 6, 40, 2.1), torqueMat)
  torque.add(arcM)
  const tip = new T.Mesh(new T.ConeGeometry(8, 18, 12), torqueMat)
  tip.position.set(74 * Math.cos(2.1), 74 * Math.sin(2.1), 0)
  tip.rotation.z = 2.1 + Math.PI
  torque.add(tip)
  torque.position.z = 52
  torque.traverse((o) => (o.renderOrder = 10))
  torque.rotation.z = -1.2
  engine.add(torque)
  const trailMat = glow(palette.force, 0)
  const pinTrail = new T.Mesh(new T.TorusGeometry(43, 1.4, 6, 64), trailMat)
  pinTrail.position.z = 24
  const lineTrail = new T.Mesh(new T.BoxGeometry(2.6, 86, 1), trailMat)
  lineTrail.position.set(0, 169, 48)
  engine.add(pinTrail, lineTrail)

  // ── State ──
  const st = {
    view: 'engine',
    phase: 0,
    rpm: 0, // visual crank speed when auto-running
    labels: [],
    highlight: [],
    headOff: false,
    needs: { air: true, fuel: true, spark: true, compression: true },
    trails: false,
    arrows: true, // true: during combustion; 'always': on every down stroke
    gas: true,
  }
  let headLift = 0
  let jitter = 0
  let cam = { ...views.engine, target: [...views.engine.target] },
    camFrom = null,
    camT = 1
  let tween = null // { from, to, start, dur, then }
  let fireOverride = null // open-top fire: { start }
  let alive = true
  let last = performance.now()
  let time = 0

  const hl = {
    piston: [M.steel],
    rod: [M.forged],
    crank: [M.steel],
    valves: [M.spring],
    plug: [M.ceramic],
    cylinder: [M.liner],
  }
  function applyHighlight() {
    const on = new Set(st.highlight.flatMap((k) => hl[k] || []))
    for (const m of Object.values(M)) {
      m.emissive?.set(on.has(m) ? palette.force : '#000000')
      m.emissiveIntensity = on.has(m) ? 0.28 : 0
    }
  }

  const label = {
    cylinder: ['Cylinder', 'left', () => new T.Vector3(-47, 150, 0)],
    piston: ['Piston', 'right', () => new T.Vector3(40, pinY + 8, 30)],
    rod: ['Connecting rod', 'right', () => rodMid.clone()],
    crank: ['Crankshaft', 'left', () => new T.Vector3(-40, -20, 20)],
    plug: ['Spark plug', 'right', () => new T.Vector3(8, 330, 0).add(head.g.position)],
    intake: ['Intake valve', 'left', () => new T.Vector3(-46, 270, 0).add(head.g.position)],
    exhaust: ['Exhaust valve', 'right', () => new T.Vector3(46, 270, 0).add(head.g.position)],
    injector: ['Fuel injector', 'left', () => new T.Vector3(-70, 244, 0)],
  }
  const labelEls = {}
  function syncLabels() {
    for (const k of Object.keys(labelEls))
      if (!st.labels.includes(k)) {
        labelEls[k].el.remove()
        labelEls[k].line.remove()
        delete labelEls[k]
      }
    for (const k of st.labels)
      if (!labelEls[k] && label[k]) {
        const el = document.createElement('span')
        el.className = 'ls3-label'
        el.textContent = label[k][0]
        overlay.append(el)
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        svg.append(line)
        labelEls[k] = { el, line }
      }
  }

  let pinY = 186
  const rodMid = new T.Vector3()
  function pose(phase) {
    const c = cycle(phase, 1)
    pinY = c.pinY
    const px = c.pinZ,
      py = c.crankY
    piston.position.y = pinY
    crank.rotation.z = (-c.phase * Math.PI) / 180
    rod.position.set(px, py, 0)
    rod.rotation.z = Math.atan2(px, pinY - py)
    rodMid.set(px / 2, (py + pinY) / 2, 12)
    for (const v of head.valves) {
      const lift = (v.userData.s > 0 ? c.intake : c.exhaust) * 1.4
      const d = new T.Vector3(axis[0] * v.userData.s, axis[1], 0).multiplyScalar(-lift)
      v.position.copy(v.userData.base).add(d)
      // Spring compresses as the valve opens; the retainer moves with the stem.
      v.userData.spring.scale.y = (30 - lift) / 30
      v.userData.spring.position.y = 48 + lift
      v.userData.retainer.position.y = 80
    }
    return c
  }

  const color = new T.Color(),
    mat4 = new T.Matrix4(),
    q = new T.Quaternion(),
    sc3 = new T.Vector3(),
    pos = new T.Vector3()
  const cAir = new T.Color(palette.air),
    cFuel = new T.Color(palette.fuel),
    cMix = new T.Color(palette.mix),
    cEx = new T.Color(palette.exhaust),
    cFire = new T.Color('#ffb15a')

  // Fire intensity for the current phase (0..1) and whether it burns at all.
  function burn(c) {
    const n = st.needs
    if (fireOverride) return 0
    const lit = n.air && n.fuel && n.spark
    if (!lit) return 0
    if (c.phase > 170) return 0
    const k = c.phase < 4 ? 0.4 + c.phase / 7 : Math.exp(-(c.phase - 4) / 75)
    return k * (n.compression ? 1 : 0.35)
  }

  function updateGas(c) {
    if (!st.gas) {
      particles.count = 0
      fireMat.opacity = fireCoreMat.opacity = 0
      fireLight.intensity = sparkLight.intensity = 0
      spark.visible = false
      const down = st.arrows === 'always' && c.phase % 360 < 180 ? 0.85 : 0
      forceMat.opacity = down
      force.position.y = pinY + 26.5 + 64
      torqueMat.opacity = down
      trailMat.opacity = st.trails ? 0.75 : 0
      return 0
    }
    particles.count = N
    const n = st.needs
    const crown = pinY + 26.5
    const roof = (x) => 214 + 13 * clamp(1 - Math.abs(x) / 43) * 1
    const f = burn(c)
    let shown = 0
    for (let i = 0; i < N; i++) {
      const s = seeds[i]
      let visible = true,
        x = mix(-38, 38, s.a),
        z = mix(-34, 8, s.c),
        col = cAir
      const inY = (k) => {
        const top = roof(x) - 2.5,
          bot = crown + 2.5
        return mix(bot, Math.max(bot, top), k)
      }
      let y = inY(s.b)
      const kind = s.fuel ? 'fuel' : 'air'
      if (kind === 'air' && !n.air) visible = false
      if (kind === 'fuel' && !n.fuel) visible = false
      const p = c.phase
      if (fireOverride) {
        // Open top: burned gas rises out of the cylinder.
        const t = (time - fireOverride.start) / 1.1
        visible = t < 1 && s.u < 0.6
        y = mix(crown + 4, 330 + s.b * 120, ease(clamp(t * 1.2 - s.u * 0.3)))
        x *= 1 + t * 0.8
        col = t < 0.35 ? cFire : cEx
      } else if (p >= 360 && p < 540) {
        // Intake: drawn in through the left port; fuel joins at the injector.
        const k = ease((p - 360) / 170)
        col = kind === 'fuel' ? cFuel : cAir
        if (s.u > k) {
          const along_ = 1 - (s.u - k) / Math.max(0.0001, 1 - k)
          const [px, py] = along(portPath, along_ * 0.98)
          x = px + (s.b - 0.5) * 8
          y = py + (s.a - 0.5) * 8
          z = (s.c - 0.5) * 20
          if (kind === 'fuel' && along_ < 0.55) visible = false
        }
      } else if (p >= 540) {
        const k = (p - 540) / 180
        col = color.copy(kind === 'fuel' ? cFuel : cAir).lerp(cMix, clamp(k * 1.6))
        if (!n.compression && s.leak && k > 0.2) {
          // A worn ring lets some mix slip past the piston.
          x = (s.a < 0.5 ? -1 : 1) * 41
          y = crown - 6 - (k - 0.2) * 70 * (0.5 + s.b)
          z = mix(-20, 14, s.c)
        }
      } else if (p < 180) {
        col = f > 0.05 ? cFire : n.spark ? cEx : cMix
        if (!(n.air && n.fuel && n.spark)) col = n.air && n.fuel ? cMix : kind === 'fuel' ? cFuel : cAir
        if (f > 0.25) visible = false
      } else {
        // Exhaust: pushed out through the right port.
        const k = ease((p - 180) / 170)
        const burned = n.air && n.fuel && n.spark
        col = burned ? cEx : n.air && n.fuel ? cMix : kind === 'fuel' ? cFuel : cAir
        if (s.u < k) {
          const out = (k - s.u) / Math.max(0.0001, k)
          const [px, py] = along(portPath, 0.98 - out * 0.98)
          x = -px + (s.b - 0.5) * 8
          y = py + (s.a - 0.5) * 8
          z = (s.c - 0.5) * 20
          if (out > 0.92) visible = false
        }
      }
      const j = Math.sin(time * 3 + i) * 0.8
      pos.set(x + j, y + Math.cos(time * 2.6 + i) * 0.8, z)
      sc3.setScalar(visible ? (kind === 'fuel' ? 0.85 : 1) : 0)
      mat4.compose(pos, q, sc3)
      particles.setMatrixAt(i, mat4)
      particles.setColorAt(i, col)
      if (visible) shown++
    }
    particles.instanceMatrix.needsUpdate = true
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true
    // Fireball fills the gas volume.
    const height = Math.max(2, 220 - crown)
    let fo = f
    let fy = crown + height / 2,
      fh = height
    if (fireOverride) {
      const t = (time - fireOverride.start) / 0.9
      fo = t < 1 ? Math.sin(Math.PI * clamp(t)) : 0
      fh = height + 160 * ease(t)
      fy = crown + fh / 2
    }
    fireMat.opacity = 0.78 * fo
    fire.scale.set(1, fh, 1)
    fire.position.y = fy
    core.scale.set(30 * fo + 0.01, Math.min(fh / 2, 30) * fo + 0.01, 24 * fo + 0.01)
    core.position.set(0, fy, 4)
    fireCoreMat.opacity = 0.9 * fo
    fireLight.intensity = 120000 * fo
    fireLight.position.y = fy
    const sparking = n.spark && !fireOverride && (c.phase >= 712 || c.phase < 3)
    spark.visible = sparking || (fireOverride && time - fireOverride.start < 0.12)
    sparkLight.intensity = spark.visible ? 200000 : 0
    // Force on the crown and torque on the crank during the power push.
    const push = st.arrows && c.phase < 150 ? clamp(f * 3) : 0
    forceMat.opacity = 0.95 * push
    force.position.y = crown + 64
    torqueMat.opacity = 0.9 * push
    trailMat.opacity = st.trails ? 0.75 : 0
    return shown
  }

  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(host)
  resize()

  function placeCamera() {
    const v = views[st.view] || views.engine
    if (camT < 1 && camFrom) {
      const t = ease(camT)
      cam = {
        h: mix(camFrom.h, v.h, t),
        w: mix(camFrom.w, v.w, t),
        target: camFrom.target.map((x, i) => mix(x, v.target[i], t)),
      }
    } else cam = { ...v, target: [...v.target] }
    const tan = Math.tan(((camera.fov / 2) * Math.PI) / 180)
    const d = Math.max(cam.h / (2 * tan), cam.w / (2 * tan * camera.aspect))
    const yaw = 0.42 + Math.sin(time * 0.25) * (reduced ? 0 : 0.03),
      pitch = 0.16
    camera.position.set(
      cam.target[0] + d * Math.sin(yaw) * Math.cos(pitch),
      cam.target[1] + d * Math.sin(pitch),
      cam.target[2] + d * Math.cos(yaw) * Math.cos(pitch),
    )
    camera.lookAt(...cam.target)
  }

  function drawLabels() {
    const w = host.clientWidth,
      h = host.clientHeight
    const p = new T.Vector3()
    const items = Object.entries(labelEls).map(([k, { el, line }]) => {
      const [, side, anchor] = label[k]
      p.copy(anchor()).applyMatrix4(engine.matrixWorld).project(camera)
      return { el, line, side, ax: ((p.x + 1) / 2) * w, ay: ((1 - p.y) / 2) * h, lw: el.offsetWidth, lh: el.offsetHeight }
    })
    // Stack labels on each side in anchor order so they never overlap.
    for (const side of ['left', 'right']) {
      let next = 4
      for (const it of items.filter((x) => x.side === side).sort((a, b) => a.ay - b.ay)) {
        it.ly = Math.min(h - it.lh - 4, Math.max(next, it.ay - it.lh / 2))
        next = it.ly + it.lh + 4
      }
    }
    svg.querySelectorAll('circle').forEach((c) => c.remove())
    for (const { el, line, side, ax, ay, lw, lh, ly } of items) {
      const lx = side === 'left' ? 8 : w - lw - 8
      el.style.transform = 'translate(' + lx + 'px,' + ly + 'px)'
      const ex = side === 'left' ? lx + lw : lx
      const ey = ly + lh / 2
      const mx = side === 'left' ? Math.min(ax - 10, ex + 18) : Math.max(ax + 10, ex - 18)
      line.setAttribute('d', 'M' + ex + ' ' + ey + ' H' + mx + ' L' + ax + ' ' + ay)
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      c.setAttribute('cx', ax)
      c.setAttribute('cy', ay)
      c.setAttribute('r', '3.5')
      svg.append(c)
    }
  }

  function frame(now) {
    if (!alive) return
    requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (document.hidden) return
    time += dt
    if (camT < 1) camT = Math.min(1, camT + dt / 0.75)
    if (tween) {
      const t = clamp((now - tween.start) / tween.dur)
      st.phase = wrap(tween.from + (tween.to - tween.from) * (tween.ease || ease)(t))
      if (t >= 1) {
        const then = tween.then
        tween = null
        then?.()
      }
    } else if (st.rpm) st.phase = wrap(st.phase + st.rpm * 6 * dt * (reduced ? 0.4 : 1))
    if (fireOverride && time - fireOverride.start > 1.3) fireOverride = null
    headLift = mix(headLift, st.headOff ? 1 : 0, 1 - Math.exp(-dt * 7))
    head.g.position.y = headLift * 58
    head.g.rotation.z = headLift * -0.05
    head.g.position.x = headLift * 10
    jitter = !st.needs.compression && st.rpm > 0 ? 1 : jitter * 0.9
    engine.rotation.z = jitter * Math.sin(time * 37) * 0.006
    engine.position.x = jitter * Math.sin(time * 23) * 1.5
    const c = pose(st.phase)
    updateGas(c)
    placeCamera()
    renderer.render(scene, camera)
    if (!host.dataset.calls || Math.round(time * 60) % 120 === 0) {
      host.dataset.calls = renderer.info.render.calls
      host.dataset.tris = renderer.info.render.triangles
    }
    drawLabels()
  }
  requestAnimationFrame(frame)

  return {
    canvas,
    set(next) {
      if (next.view && next.view !== st.view) {
        camFrom = { ...cam, target: [...cam.target] }
        camT = 0
      }
      Object.assign(st, next)
      if (next.needs) st.needs = { ...st.needs, ...next.needs }
      if ('phase' in next) tween = null
      if (next.highlight) applyHighlight()
      if (next.labels) syncLabels()
    },
    get phase() {
      return st.phase
    },
    // Turn the crank by `delta` degrees (negative turns back) over `dur` ms.
    turn(delta, dur, then, easing) {
      tween = { from: st.phase, to: st.phase + delta, start: performance.now(), dur, then, ease: easing }
    },
    // Light the mix at the top of compression. Sealed: a full power stroke.
    // Open: the gas escapes upward and the piston barely moves.
    fire(sealed, then) {
      st.rpm = 0
      st.phase = 704
      const smooth = (t) => t * t * (3 - 2 * t)
      if (sealed) {
        // Spark, then the push: slow enough to watch the fire drive it down.
        this.turn(16, 300, () =>
          this.turn(180, 1300, () => this.turn(524, 1000, then, smooth), (t) => 1 - Math.pow(1 - t, 2)),
          (t) => t,
        )
      } else {
        fireOverride = { start: time + 0.3 }
        this.turn(16, 300, () => this.turn(25, 400, () => this.turn(-41, 700, then, smooth)), (t) => t)
      }
    },
    dispose() {
      alive = false
      ro.disconnect()
      scene.traverse((o) => {
        o.geometry?.dispose()
        const m = o.material
        if (Array.isArray(m)) m.forEach((x) => x.dispose())
        else m?.dispose?.()
      })
      scene.environment?.dispose()
      pmrem.dispose()
      renderer.dispose()
      canvas.remove()
      svg.remove()
      overlay.remove()
    },
  }
}
