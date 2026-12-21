// Sinon Labs I4 training cutaway. Dimensions in mm, +X at the timing end.
// Independent component groups are the unit of selection, service and motion.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { deckLayout, boltState } from './deck.mjs'
import { cycle, burns } from './sim.mjs'

const PI = Math.PI,
  rad = PI / 180
const steel = 0xc4ced8,
  alloy = 0x84919a,
  iron = 0x4d5b69,
  dark = 0x222936,
  rubber = 0x101419
const brass = 0xe5af57,
  copper = 0xcb7338,
  paint = 0x164778,
  red = 0xc73729,
  ceramic = 0xf1efda

export function buildEngine(add, low = false) {
  const groups = [],
    motions = [],
    mats = new Map()
  function part(id, name, system, description, explode) {
    const group = add(id, name, system, description, explode)
    group.name = id
    groups.push(group)
    return group
  }
  function mesh(g, geo, color, x, y, z, axis = 'y') {
    if (!mats.has(color)) {
      const nonmetal = [rubber, red, paint, ceramic].includes(color)
      mats.set(
        color,
        new T.MeshStandardMaterial({
          color,
          metalness: nonmetal ? 0.13 : 0.74,
          roughness: color === rubber ? 0.75 : color === steel ? 0.29 : 0.42,
          side: T.DoubleSide,
        }),
      )
    }
    const m = new T.Mesh(geo, mats.get(color))
    if (axis === 'x') m.rotation.z = -PI / 2
    if (axis === 'z') m.rotation.x = PI / 2
    m.position.set(x, y, z)
    g.add(m)
    return m
  }
  const cyl = (g, c, x, y, z, r, h, a = 'y', n = 24) =>
    mesh(g, new T.CylinderGeometry(r, r, h, low ? Math.min(n, 12) : n), c, x, y, z, a)
  const bar = (g, c, x, y, z, w, h, d) => mesh(g, new T.BoxGeometry(w, h, d), c, x, y, z)
  function turned(g, c, x, y, z, p, axis = 'y', segments = 36) {
    const points = p.map(([u, v]) => new T.Vector2(u, v))
    return mesh(
      g,
      new T.LatheGeometry(points, low ? Math.min(segments, 16) : segments),
      c,
      x,
      y,
      z,
      axis,
    )
  }
  function tube(g, c, x, y, z, ri, ro, h, axis = 'y', n) {
    const l = h / 2,
      b = Math.min(0.8, l / 2, (ro - ri) / 3)
    return turned(
      g,
      c,
      x,
      y,
      z,
      [
        [ri, -l],
        [ro - b, -l],
        [ro, b - l],
        [ro, l - b],
        [ro - b, l],
        [ri, l],
        [ri, -l],
      ],
      axis,
      n,
    )
  }
  function hex(g, x, y, z, a = 'y', r = 6) {
    cyl(g, iron, x, y, z, r * 1.25, 1.5, a)
    cyl(g, steel, x + (a === 'x' ? 2 : 0), y + (a === 'y' ? 2 : 0), z + (a === 'z' ? 2 : 0), r, 5, a, 6)
  }
  function profile(g, c, x, y, z, points, depth, axis = 'z', bevel = 1, holes = []) {
    const shape = new T.Shape(points.map(([u, v]) => new T.Vector2(u, v)))
    for (const [u, v, r] of holes) {
      const hole = new T.Path()
      hole.absarc(u, v, r, 0, 2 * PI, true)
      shape.holes.push(hole)
    }
    const geo = new T.ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: low ? 1 : 2,
      curveSegments: low ? 5 : 14,
    })
    geo.translate(0, 0, -depth / 2 + bevel)
    if (axis === 'x') geo.rotateY(PI / 2)
    if (axis === 'y') geo.rotateX(-PI / 2)
    return mesh(g, geo, c, x, y, z)
  }
  // Merge only static children inside each independent material and part.
  function batch(g) {
    const buckets = new Map()
    for (const m of g.children) {
      m.updateMatrix()
      const geom = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
      geom.applyMatrix4(m.matrix)
      const bin = buckets.get(m.material) || []
      bin.push(geom)
      buckets.set(m.material, bin)
      if (geom !== m.geometry) m.geometry.dispose()
    }
    g.clear()
    for (const [mat, bin] of buckets) {
      const out = new T.Mesh(mergeGeometries(bin), mat)
      out.castShadow = out.receiveShadow = true
      g.add(out)
      bin.forEach((geo) => geo.dispose())
    }
  }
  const bottom = 'Short block',
    top = 'Valvetrain',
    drive = 'Timing drive',
    ignition = 'Ignition',
    oil = 'Lubrication'
  const crank = part(
    'crank',
    'Crankshaft',
    bottom,
    'Offset journals turn rod force into torque. The two outside throws rise together, opposite the two middle throws.',
    [0, -185, 0],
  )
  const fly = part(
    'flywheel',
    'Flywheel',
    bottom,
    'Stores rotational energy to smooth the gaps between firing events. Its ring gear engages the starter.',
    [-185, 0, 0],
  )
  const rotate = (g, ratio = 1) =>
    motions.push((angle) => {
      g.rotation.x = angle * rad * ratio
    })
  rotate(crank)
  rotate(fly)
  tube(fly, iron, -218, 0, 0, 30, 118, 19, 'x', 64)
  tube(fly, steel, -228, 0, 0, 66, 114, 5, 'x', 64)
  tube(fly, steel, -218, 0, 0, 117, 122, 12, 'x', 64)
  cyl(fly, alloy, -216, 0, 0, 31, 28, 'x')
  for (let i = 0; i < 112; i++) {
    const t = (i * PI) / 56
    bar(fly, alloy, -218, 124 * Math.cos(t), 124 * Math.sin(t), 12, 5, 4).rotation.x = t
    if (i % 14 === 0) hex(fly, -202, 22 * Math.cos(t), 22 * Math.sin(t), 'x', 5)
  }
  for (let i = 0; i <= 4; i++) {
    const x = 188 - i * 94
    cyl(crank, steel, x, 0, 0, 24, 34, 'x')
    const cap = part(
      'mainCap' + (i + 1),
      'Main bearing cap ' + (i + 1),
      bottom,
      'Supports the lower bearing shell. Cap position and orientation determine the alignment of the crankshaft tunnel.',
      [0, -110, 60],
    )
    profile(
      cap,
      iron,
      x,
      0,
      0,
      [
        [-47, -3],
        [-47, -18],
        [-30, -18],
        [-22, -36],
        [22, -36],
        [30, -18],
        [47, -18],
        [47, -3],
        [27, -3],
        [21, -17],
        [12, -24],
        [-12, -24],
        [-21, -17],
        [-27, -3],
      ],
      23,
      'x',
      0.6,
    )
    for (const z of [-39, 39]) cyl(cap, steel, x, -21, z, 7, 6, 'y', 6)
    const shell = part(
      'mainBearing' + (i + 1),
      'Main bearing ' + (i + 1),
      bottom,
      'Split bearing shells carry the crank on a film of pressurised oil. Loss of pressure permits damaging metal contact.',
      [0, -62, 32],
    )
    tube(shell, brass, x, 0, 0, 24.2, 26, 25, 'x')
  }
  const web = [
    [-34, -48],
    [-22, -58],
    [0, -62],
    [22, -58],
    [34, -48],
    [25, -20],
    [17, -12],
    [17, 47],
    [12, 57],
    [0, 61],
    [-12, 57],
    [-17, 47],
    [-17, -12],
    [-25, -20],
  ]
  const xs = [141, 47, -47, -141]
  for (const [i, x] of xs.entries()) {
    const n = i + 1,
      side = i === 0 || i === 3 ? 1 : -1,
      offset = (x / 141) * 60
    for (const dx of [-22, 22])
      profile(
        crank,
        iron,
        x + dx,
        0,
        0,
        web.map(([u, v]) => [u, side * v]),
        17,
        'x',
        1.3,
      )
    cyl(crank, steel, x, side * 43, 0, 19, 29, 'x')
    const rod = part(
      'rod' + n,
      'Connecting rod ' + n,
      bottom,
      'A stiff I-section joins the wrist pin to the offset crankpin. Rod angularity produces side thrust on the skirt.',
      [offset, 0, 140],
    )
    tube(rod, alloy, 0, 0, 0, 20.6, 25.7, 23, 'x')
    tube(rod, steel, 0, 143, 0, 10.7, 15, 20, 'x')
    tube(rod, brass, 0, 143, 0, 10.1, 11, 21, 'x')
    profile(
      rod,
      iron,
      0,
      0,
      0,
      [
        [-15, 19],
        [-9, 39],
        [-7, 122],
        [-10, 133],
        [10, 133],
        [7, 122],
        [9, 39],
        [15, 19],
      ],
      7,
      'x',
      0.7,
    )
    for (const sign of [-1, 1]) {
      profile(
        rod,
        steel,
        0,
        0,
        0,
        [
          [17, 18],
          [10, 41],
          [8, 123],
          [11, 133],
          [8, 133],
          [5, 124],
          [7, 40],
          [14, 18],
        ].map(([a, b]) => [sign * a, b]),
        15,
        'x',
        0.5,
      )
      cyl(rod, alloy, 0, -2, sign * 25, 5, 20)
      cyl(rod, steel, 0, -14, sign * 25, 5, 5, 'y', 6)
    }
    const bearing = part(
      'rodBearing' + n,
      'Big-end bearing ' + n,
      bottom,
      'An oil-fed plain bearing lets the crankpin rotate while the rod rocks through a limited angle.',
      [offset, 5, 210],
    )
    tube(bearing, brass, 0, 0, 0, 19.1, 20.5, 24, 'x')
    const piston = part(
      'piston' + n,
      'Piston ' + n,
      bottom,
      'Gas pressure pushes on the crown. The skirt guides this aluminium piston in its bore while rings seal the combustion chamber.',
      [offset, 225, 80],
    )
    turned(piston, steel, 0, 0, 0, [
      [34, -24],
      [38, -24],
      [39, -23],
      [39, 2],
      [40.6, 5],
      [40.6, 7],
      [38, 7],
      [38, 10],
      [40.6, 10],
      [40.6, 13],
      [38, 13],
      [38, 15],
      [40.6, 15],
      [40.6, 18],
      [38, 18],
      [38, 20],
      [40.6, 20],
      [40.6, 25],
      [39.6, 26],
      [32, 26],
      [25, 24],
      [0, 24],
      [0, 18],
      [33, 18],
      [34, -24],
    ])
    const pin = part(
      'pin' + n,
      'Wrist pin ' + n,
      bottom,
      'This hollow pin pivots in the small end of the rod and transfers piston load through reinforced pin bosses.',
      [145, 140, 0],
    )
    tube(pin, iron, 0, 0, 0, 6.6, 10, 79, 'x')
    for (const sign of [-1, 1]) tube(piston, alloy, sign * 25, 0, 0, 10, 15, 21, 'x')
    const rings = part(
      'rings' + n,
      'Piston ring pack ' + n,
      bottom,
      'Two compression rings limit gas leakage. The lower oil control ring meters lubricant left on the cylinder wall.',
      [offset, 310, 85],
    )
    for (const y of [8.5, 14, 19]) tube(rings, dark, 0, y, 0, 38, 40.96, y === 8.5 ? 2.9 : 1.9)
    const sleeve = part(
      'liner' + n,
      'Cylinder liner ' + n,
      bottom,
      'The honed iron bore retains an oil film for the rings. The near half is sectioned to expose piston travel.',
      [offset, -15, -115],
    )
    mesh(
      sleeve,
      new T.LatheGeometry(
        [
          [41, 72],
          [43, 72],
          [43, 212],
          [41, 212],
          [41, 72],
        ].map((p) => new T.Vector2(...p)),
        26,
        PI / 2,
        PI,
      ),
      alloy,
      x,
      0,
      0,
    )
    motions.push((angle) => {
      const { pinY, pinZ, crankY } = cycle(angle, n)
      for (const g of [rod, bearing]) {
        g.position.set(x, crankY, pinZ)
        g.rotation.x = Math.atan2(-pinZ, pinY - crankY)
      }
      for (const g of [piston, pin, rings]) g.position.set(x, pinY, 0)
    })
  }
  const camHeight = 302,
    camOffset = 22
  for (const sign of [-1, 1]) {
    const kind = sign > 0 ? 'exhaust' : 'intake',
      label = sign > 0 ? 'Exhaust' : 'Intake',
      z = sign * camOffset
    const cam = part(
      kind + 'Cam',
      label + ' camshaft',
      top,
      'Each lobe presses a bucket follower once every two crank revolutions. Lobe shape sets opening duration and lift.',
      [0, 157, sign * 92],
    )
    cam.position.set(0, camHeight, z)
    cyl(cam, iron, 5, 0, 0, 8, 420, 'x')
    rotate(cam, 0.5)
    for (let i = 0; i <= 4; i++) cyl(cam, steel, 188 - i * 94, 0, 0, 11, 21, 'x')
    for (const [i, x] of xs.entries()) {
      const n = i + 1
      // Sample the matching valve law at each cam angle. Shape approximates
      // a radial follower rather than computing the true bucket envelope.
      const lobe = Array.from({ length: 72 }, (_, j) => {
        const t = (j * PI) / 36,
          r = 10 + cycle(j * 10, n)[kind]
        return [-Math.sin(t) * r, -Math.cos(t) * r]
      })
      for (const [k, dx] of [-16, 16].entries()) {
        profile(cam, steel, x + dx, 0, 0, lobe, 14, 'x', 0.5)
        const suffix = n + (k ? 'B' : '')
        const valve = part(
          kind + 'Valve' + suffix,
          label + ' valve ' + n + (k ? 'B' : 'A'),
          top,
          sign > 0
            ? 'Opens before bottom dead centre to let spent gases expand into the exhaust port.'
            : 'Opens near the end of exhaust. Fresh charge continues entering briefly after bottom dead centre.',
          [0, 70, sign * (k ? 113 : 70)],
        )
        turned(valve, steel, 0, 0, 0, [
          [0, 0],
          [12, 0],
          [12.6, 2],
          [10, 5],
          [6, 7],
          [3, 12],
          [3, 56],
          [0, 56],
        ])
        cyl(valve, brass, 0, 55, 0, 8.3, 3)
        cyl(valve, steel, 0, 62, 0, 10, 12)
        const guide = part(
          kind + 'Guide' + suffix,
          label + ' valve guide ' + n + (k ? 'B' : 'A'),
          top,
          'A close-clearance sleeve keeps the stem concentric with its seat. Excess clearance allows oil to enter the port.',
          [0, 48, sign * (k ? 113 : 70)],
        )
        turned(
          guide,
          iron,
          x + dx,
          0,
          z,
          [
            [3.1, 237],
            [5.6, 237],
            [6.2, 238],
            [6.2, 247],
            [9.5, 247],
            [9.5, 249],
            [5, 249],
            [5, 253],
            [4, 254],
            [3.1, 254],
            [3.1, 237],
          ],
          'y',
          16,
        )
        const spring = part(
          kind + 'Spring' + suffix,
          label + ' return spring ' + n + (k ? 'B' : 'A'),
          top,
          'Stored spring energy closes the valve and keeps the follower in contact with the cam as lift decreases.',
          [0, 126, sign * (k ? 113 : 70)],
        )
        const helix = Array.from(
          { length: 81 },
          (_, j) => new T.Vector3(7 * Math.cos((j * PI) / 8), (j * 25) / 80, 7 * Math.sin((j * PI) / 8)),
        )
        mesh(
          spring,
          new T.TubeGeometry(new T.CatmullRomCurve3(helix), low ? 50 : 80, 1.45, low ? 4 : 6, false),
          copper,
          0,
          0,
          0,
        )
        spring.position.set(x + dx, 250.5, z)
        motions.push((angle) => {
          const lift = cycle(angle, n)[kind]
          valve.position.set(x + dx, 224 - lift, z)
          spring.scale.y = (25.5 - lift) / 25
        })
      }
    }
  }
  for (const [i, x] of xs.entries()) {
    const n = i + 1,
      dx = x * 0.4
    const plug = part(
      'plug' + n,
      'Spark plug ' + n,
      ignition,
      'An insulated centre electrode and a grounded strap form the gap where high voltage initiates combustion.',
      [dx, 120, 0],
    )
    cyl(plug, ceramic, x, 255, 0, 5, 67)
    cyl(plug, steel, x, 239, 0, 7, 21)
    for (let j = 0; j < 10; j++) cyl(plug, iron, x, 229 + j * 2, 0, 7.8, 0.75)
    cyl(plug, steel, x, 254, 0, 10, 9, 'y', 6)
    for (let j = 0; j < 6; j++) cyl(plug, ceramic, x, 263 + j * 3, 0, 6, 2)
    cyl(plug, steel, x, 289, 0, 3, 8)
    cyl(plug, steel, x, 220, 0, 1.2, 6)
    bar(plug, steel, x + 6, 222, 0, 2, 13, 3)
    bar(plug, steel, x + 3, 215, 0, 8, 1.5, 3)
    const coil = part(
      'coil' + n,
      'Ignition coil ' + n,
      ignition,
      'The primary current builds a magnetic field. Switching it off induces the high voltage sent to this cylinder’s plug.',
      [dx, 227, 0],
    )
    tube(coil, rubber, x, 294, 0, 7, 10, 69)
    cyl(coil, dark, x, 332, 0, 16, 25)
    profile(
      coil,
      red,
      x,
      345,
      0,
      [
        [-19, -13],
        [13, -13],
        [19, -7],
        [19, 10],
        [14, 14],
        [-19, 14],
      ],
      21,
      'y',
      1.5,
    )
    bar(coil, rubber, x + 21, 335, 0, 21, 7, 15)
    const connector = part(
      'connector' + n,
      'Coil connector ' + n,
      ignition,
      'A keyed electrical plug carries primary power and the switching signal. A loose terminal can interrupt ignition.',
      [dx, 214, -88],
    )
    bar(connector, dark, x, 345, -22, 25, 15, 19)
    bar(connector, alloy, x, 353, -24, 11, 3, 11)
    for (const dz of [-30, -27, -24]) bar(connector, rubber, x, 345, dz, 28, 17, 1)
    const bolt = part(
      'coilBolt' + n,
      'Coil retaining bolt ' + n,
      ignition,
      'Secures the coil mounting ear so the boot stays seated against engine vibration.',
      [dx, 252, 55],
    )
    hex(bolt, x + 26, 339, 0, 'y', 5)
    cyl(bolt, iron, x + 26, 327, 0, 3, 25)
    const fire = part(
      'charge' + n,
      'Cylinder ' + n + ' charge',
      'Combustion',
      'Colour indicates the moving charge. Blue marks intake, gold compression, orange expansion and grey exhaust. This is a timing illustration.',
      [0, 0, 0],
    )
    // Unit-height cylinder scaled between the crown and the chamber roof.
    cyl(fire, ceramic, 0, 0.5, 0, 39, 1)
    const glow = new T.MeshStandardMaterial({
      color: 0xfc9d4c,
      emissive: 0,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
    fire.children[0].material = glow
    motions.push((angle, running, removed, sim) => {
      const s = cycle(angle, n),
        burn =
          running &&
          (!sim || burns(sim, i)) &&
          !removed.includes('coil' + n) &&
          !removed.includes('plug' + n) &&
          !removed.includes('connector' + n)
      const glow = fire.children[0].material
      const tint =
        s.phase < 180
          ? burn
            ? 0xff6323
            : 0xb1bac8
          : s.phase < 360
            ? 0x929ead
            : s.phase < 540
              ? 0x278fff
              : 0xffbc4c
      fire.position.set(x, s.pinY + 26, 0)
      fire.scale.y = 224 - s.pinY - 26
      glow.color.setHex(tint)
      glow.emissive.setHex(burn && s.spark ? 0xffffff : tint)
      glow.emissiveIntensity = burn && s.spark ? 3 : burn && s.phase < 180 ? 1.1 : 0.38
      glow.opacity = burn && s.spark ? 0.86 : s.injection ? 0.49 : 0.23
    })
  }
  // Mating halves expose a sectional face along the crank axis.
  const headBolts = part(
    'headBolts',
    'Cylinder head bolt set',
    top,
    'Ten long bolts maintain clamping force across the deck. The training fixture stages the load evenly from the center out.',
    [0, 275, 0],
  )
  for (const [index, id] of deckLayout.entries()) {
    const bolt = new T.Group()
    bolt.name = 'headBolts.' + id
    bolt.position.set((index % 5) * 94 - 188, 0, index < 5 ? -50 : 50)
    cyl(bolt, steel, 0, 234, 0, 4, 94)
    hex(bolt, 0, 282, 0, 'y', 7)
    batch(bolt)
    headBolts.add(bolt)
    motions.push((angle, running, removed, sim) => {
      const state = boltState(sim?.service, id)
      bolt.position.y = [5, 0.25, 0][state]
      bolt.rotation.y = [-PI / 4, -PI / 8, 0][state]
    })
  }
  const seal = part(
    'camSeal',
    'Valve cover gasket',
    oil,
    'The continuous elastomer seal retains oil mist where the cam cover meets the head. Hardening can leave a wet seam.',
    [0, 155, 0],
  )
  const fasteners = part(
    'coverBolts',
    'Valve cover bolts',
    top,
    'Shouldered bolts limit compression of the gasket. Even seating helps seal the long edges.',
    [0, 254, 0],
  )
  for (const end of [-199, 199]) bar(seal, rubber, end, 289, 0, 7, 3, 122)
  for (const sign of [-1, 1]) {
    const near = sign === 1
    const block = part(
      near ? 'block' : 'crankcase',
      near ? 'Engine block' : 'Crankcase section',
      bottom,
      'The casting aligns the four bores and carries the main bearings. This training section splits at the crank centreline.',
      [0, 0, sign * 180],
    )
    const head = part(
      near ? 'head' : 'headRear',
      near ? 'Cylinder head' : 'Cylinder head section',
      top,
      'The head seals the chambers and carries the ports, valve guides and cam bearings. The section shows deck and cam supports.',
      [0, 96, sign * 155],
    )
    const cover = part(
      near ? 'cover' : 'coverRear',
      near ? 'Valve cover' : 'Valve cover section',
      top,
      'The cam cover retains splashed oil. Its gasket seals the upper edge of the head.',
      [0, 217, sign * 180],
    )
    const gasket = part(
      near ? 'headGasket' : 'gasketRear',
      near ? 'Head gasket' : 'Head gasket section',
      top,
      'The clamped gasket keeps combustion gases, coolant and oil in their separate passages.',
      [0, 52, sign * 160],
    )
    const lip = []
    for (const x of xs)
      for (let j = 0; j <= 22; j++)
        lip.push([x + 43 * Math.cos((j * PI) / 22), -sign * 43 * Math.sin((j * PI) / 22)])
    const deck = [[201, 0], ...lip, [-201, 0], [-201, -sign * 65], [201, -sign * 65]]
    profile(block, paint, 0, 142, 0, deck, 138, 'y', 0.5)
    profile(block, alloy, 0, 207, 0, deck, 10, 'y', 0.3)
    profile(gasket, copper, 0, 213, 0, deck, 1.8, 'y', 0.15)
    profile(head, alloy, 0, 219, 0, deck, 10, 'y', 0.3)
    bar(block, paint, 0, 4, sign * 74, 402, 140, 12)
    bar(block, iron, 0, -65, sign * 74, 404, 10, 22)
    bar(block, alloy, 0, 73, sign * 68, 403, 8, 24)
    for (let j = 0; j < 3; j++) bar(block, paint, 0, 102 + j * 30, sign * 66, 399, 4, 8)
    bar(head, alloy, 0, 254, sign * 59, 402, 60, 10)
    bar(head, iron, 0, 284, sign * 60, 404, 8, 13)
    bar(seal, rubber, 0, 289, sign * 61, 405, 3, 12)
    profile(
      cover,
      paint,
      0,
      310,
      sign * 57,
      [
        [-200, -19],
        [200, -19],
        [200, 10],
        [190, 20],
        [-190, 20],
        [-200, 10],
      ],
      10,
      'z',
      1,
    )
    bar(cover, paint, 0, 327, sign * 31, 380, 6, 55)
    for (let j = 0; j <= 4; j++) {
      const x = 188 - j * 94
      bar(block, paint, x, 140, sign * 69, 11, 123, 11)
      bar(block, paint, x, 4, sign * 82, 12, 130, 7)
      // Main web with a relieved inner edge for the bearing shell.
      profile(
        block,
        iron,
        x,
        0,
        0,
        [
          [1, 31],
          [15, 26],
          [27, 13],
          [30, 0],
          [69, 0],
          [69, 71],
          [1, 71],
        ].map(([u, v]) => [-u * sign, v]),
        19,
        'x',
        0.7,
      )
      bar(block, paint, x, 34, sign * 55, 24, 66, 14)
      cyl(block, alloy, x, 25, sign * 39, 8, 51)
      bar(head, alloy, x, 259, sign * 29, 13, 71, 52)
      tube(head, alloy, x, 302, sign * 22, 11.2, 15.6, 16, 'x')
      cyl(head, steel, x, 258, sign * 52, 6, 68)
      hex(head, x, 292, sign * 52)
      hex(fasteners, x, 330, sign * 49)
    }
    for (const x of xs) {
      tube(head, iron, x, 253, sign * 70, 17, 22, 16, 'z')
      for (const dx of [-27, 27]) cyl(head, steel, x + dx, 253, sign * 69, 5, 12, 'z', 6)
    }
  }
  const sump = part(
    'sump',
    'Oil pan',
    oil,
    'A wet sump stores returning oil below the crankshaft. Baffles limit surge around the pump pickup.',
    [0, -247, 0],
  )
  profile(
    sump,
    iron,
    0,
    0,
    0,
    [
      [-199, -71],
      [199, -71],
      [194, -108],
      [150, -112],
      [120, -145],
      [-163, -145],
      [-198, -117],
    ],
    151,
    'z',
    2,
  )
  bar(sump, alloy, 0, -72, 0, 404, 5, 167)
  for (let x = -180; x <= 180; x += 40)
    for (const z of [-79, 79]) cyl(sump, steel, x, -76, z, 4, 6, 'y', 6)
  for (let j = 0; j < 6; j++) bar(sump, alloy, -20, -132 + 8 * j, 77, 257, 3, 4)
  const drain = part(
    'drain',
    'Drain plug',
    oil,
    'The threaded plug seals the lowest part of the sump with a compressible washer.',
    [0, -332, 0],
  )
  cyl(drain, copper, 84, -147, 0, 11, 2)
  cyl(drain, steel, 84, -152, 0, 10, 8, 'y', 6)
  const filter = part(
    'oilFilter',
    'Oil filter',
    oil,
    'Pressurised oil passes through pleated media to trap particles before reaching the bearing galleries.',
    [0, 0, -220],
  )
  turned(filter, red, -110, 8, -119, [
    [0, -48],
    [28, -48],
    [35, -42],
    [35, 40],
    [37, 41],
    [37, 45],
    [0, 45],
  ])
  for (let j = 0; j < 12; j++)
    cyl(filter, red, -110 + 34 * Math.cos((j * PI) / 6), -16, -119 + 34 * Math.sin((j * PI) / 6), 2, 30)
  cyl(filter, dark, -110, 55, -119, 33, 4)
  bar(filter, iron, -110, 62, -97, 67, 13, 66)
  const cap = part(
    'oilCap',
    'Oil filler cap',
    oil,
    'Seals the filler neck against vapour and contamination. Oil poured here returns to the sump by gravity.',
    [0, 120, -72],
  )
  cyl(cap, rubber, 94, 336, -32, 20, 13)
  bar(cap, iron, 94, 346, -32, 36, 9, 10)
  const dip = part(
    'dipstick',
    'Dipstick',
    oil,
    'Read the oil film against the marked range with the engine stopped and the vehicle level.',
    [0, 180, -110],
  )
  bar(dip, steel, 175, 96, -90, 5, 414, 2)
  cyl(dip, brass, 175, 284, -90, 6, 32)
  mesh(dip, new T.TorusGeometry(13, 4, 10, 28), brass, 175, 314, -90)
  for (const sign of [0, -1, 1]) {
    const name = sign === 0 ? 'crank' : sign === 1 ? 'exhaust' : 'intake'
    const gear = part(
      name + 'Gear',
      name[0].toUpperCase() + name.slice(1) + ' sprocket',
      drive,
      'The timing chain links a small crank sprocket to two cam sprockets with twice the tooth count.',
      [140, 0, 0],
    )
    gear.position.set(220, sign ? camHeight : 0, sign * camOffset)
    const r = sign ? 20 : 10
    tube(gear, brass, 0, 0, 0, r * 0.62, r, 10, 'x')
    cyl(gear, iron, 0, 0, 0, r * 0.4, 13, 'x')
    hex(gear, 7, 0, 0, 'x', r * 0.28)
    for (let j = 0; j < r * 2; j++) {
      const t = (j * PI) / r
      if (j % 4 === 0)
        bar(gear, brass, 0, 0.5 * r * Math.cos(t), 0.5 * r * Math.sin(t), 8, r * 0.43, 3).rotation.x = t
      bar(gear, brass, 0, r * Math.cos(t), r * Math.sin(t), 8, 2.4, 1.5).rotation.x = t
    }
    rotate(gear, sign ? 0.5 : 1)
  }
  cyl(crank, steel, 220, 0, 0, 9, 41, 'x')
  cyl(crank, dark, 242, 0, 0, 60, 19, 'x')
  for (let j = 0; j < 5; j++) tube(crank, iron, 235 + 3 * j, 0, 0, 59, 63, 2, 'x')
  tube(crank, alloy, 252, 0, 0, 44, 55, 5, 'x')
  hex(crank, 253, 0, 0, 'x', 13)
  const chain = part(
    'chain',
    'Timing chain',
    drive,
    'Positive engagement holds the camshafts in phase with the crank. The illustrated pitch and guide clearances are schematic.',
    [177, 0, 0],
  )
  const path = new T.Path()
  path.moveTo(-42, 302)
  path.absarc(-22, 302, 20, PI, PI / 2, true)
  path.lineTo(22, 322)
  path.absarc(22, 302, 20, PI / 2, 0, true)
  path.lineTo(10, 0)
  path.absarc(0, 0, 10, 0, -PI, true)
  path.closePath()
  // One chain pitch of visible motion per crank sprocket tooth.
  const guides = part(
    'tensioner',
    'Timing tensioner and guides',
    drive,
    'The tensioner pushes a guide against the slack strand, limiting oscillation and skipped teeth.',
    [90, 0, 0],
  )
  for (const sign of [-1, 1]) {
    bar(guides, iron, 220, 156, sign * 32, 11, 204, 5).rotation.x = sign * 0.105
    for (const y of [80, 220]) hex(guides, 226, y, sign * (32 + (y - 156) * 0.105), 'x', 4)
  }
  bar(guides, alloy, 217, 129, -53, 19, 27, 43)
  const length = path.getLength(),
    count = Math.round(length / PI)
  const chainCurve = new T.CatmullRomCurve3(
    Array.from({ length: count }, (_, i) => {
      const p = path.getPointAt(i / count)
      return new T.Vector3(220, p.y, p.x)
    }),
    true,
  )
  mesh(chain, new T.TubeGeometry(chainCurve, count, 2, 5, true), dark, 0, 0, 0)
  function duct(g, color, r, ...waypoints) {
    const path = new T.CatmullRomCurve3(waypoints.map((p) => new T.Vector3(...p)))
    mesh(g, new T.TubeGeometry(path, 24, r, 14, false), color, 0, 0, 0)
  }
  const pump = part(
    'oilPump',
    'Oil pump',
    oil,
    'A crank-driven rotor draws oil into expanding cavities. As the cavities shrink they deliver oil to the filter.',
    [97, -40, 0],
  )
  tube(pump, alloy, 210, 0, 0, 10, 37, 9, 'x')
  tube(pump, iron, 210, 0, 0, 25, 31, 10, 'x')
  for (let i = 0; i < 6; i++)
    hex(pump, 213, 32 * Math.cos((i * PI) / 3), 32 * Math.sin((i * PI) / 3), 'x', 3)
  const pickup = part(
    'pickup',
    'Oil pickup',
    oil,
    'A coarse strainer below the oil surface catches debris. An air leak here can starve the pump.',
    [0, -161, -110],
  )
  duct(pickup, alloy, 6, [210, -30, 0], [208, -84, 0], [113, -91, 0], [38, -95, 0], [13, -113, 0])
  turned(pickup, steel, 13, -117, 0, [
    [0, 7],
    [8, 7],
    [21, 3],
    [23, -5],
    [22, -6],
    [0, -6],
  ])
  for (let j = -3; j <= 3; j++) bar(pickup, iron, 13 + j * 5, -123, 0, 2, 1, 42 - 2 * j * j)
  const air = 'Air and fuel'
  const intake = part(
    'intake',
    'Intake manifold',
    air,
    'A common plenum feeds four runners. Runner volume and length influence pressure waves at the intake valves.',
    [0, 0, -230],
  )
  cyl(intake, dark, 79, 163, -192, 38, 222, 'x')
  for (let j = 0; j < 7; j++) tube(intake, iron, -16 + j * 32, 163, -192, 37, 41, 4, 'x')
  const throttle = part(
    'throttle',
    'Throttle body',
    air,
    'An electric motor turns a butterfly plate to meter airflow. Manifold pressure rises as the restriction opens.',
    [-100, 0, -185],
  )
  tube(throttle, alloy, -60, 163, -192, 31, 39, 56, 'x')
  tube(throttle, steel, -78, 163, -192, 38, 43, 7, 'x')
  bar(throttle, dark, -60, 163, -236, 35, 57, 28)
  const butterfly = part(
    'butterfly',
    'Throttle plate',
    air,
    'This disc pivots across the throttle bore. A small opening limits airflow at idle.',
    [-126, 89, -185],
  )
  butterfly.position.set(-60, 163, -192)
  cyl(butterfly, brass, 0, 0, 0, 30, 2, 'x')
  cyl(butterfly, iron, 0, 0, 0, 3, 79, 'z')
  motions.push((angle, running, removed, s) => {
    butterfly.rotation.z = running ? 0.08 + Math.min(1, s?.throttle || 0) * 1.45 : 0
  })
  const vent = part(
    'vacuumHose',
    'Intake vacuum hose',
    air,
    'This hose carries intake vacuum to a diaphragm. A split downstream of the meter introduces unmeasured air.',
    [88, 85, -170],
  )
  duct(vent, rubber, 5, [107, 244, -147], [128, 262, -176], [164, 256, -167], [178, 201, -134])
  cyl(vent, alloy, 178, 203, -134, 12, 12)
  const rail = part(
    'fuelRail',
    'Fuel rail',
    air,
    'A pressurised gallery feeds each injector. Pressure loss limits delivered fuel even at normal injector pulse width.',
    [0, 109, -165],
  )
  cyl(rail, alloy, 0, 322, -112, 11, 344, 'x')
  for (const x of [-172, 172]) cyl(rail, steel, x, 322, -112, 13, 8, 'x', 6)
  duct(rail, rubber, 6, [172, 322, -112], [220, 322, -115], [251, 305, -165], [266, 156, -186])
  for (const [i, x] of xs.entries()) {
    duct(intake, dark, 21, [x, 253, -77], [x, 253, -126], [x, 238, -173], [155 - i * 56, 163, -192])
    tube(intake, alloy, x, 253, -83, 20, 24, 9, 'z')
    tube(rail, iron, x, 310, -112, 6, 11, 13)
    const injector = part(
      'injector' + (i + 1),
      'Fuel injector ' + (i + 1),
      air,
      'A short current pulse opens a metering valve. Its spray enters the intake port upstream of the inlet valves.',
      [0, 70, -110],
    )
    injector.position.set(x, 288, -105)
    injector.rotation.x = -0.32
    turned(injector, steel, 0, 0, 0, [
      [0, -28],
      [4, -28],
      [4, -17],
      [7, -15],
      [8, -12],
      [8, 9],
      [6, 11],
      [6, 20],
      [0, 20],
    ])
    for (const y of [-16, 15]) tube(injector, red, 0, y, 0, 4, 7, 3)
    cyl(injector, rubber, 0, 0, 0, 9, 18)
    bar(injector, dark, 0, 0, -12, 15, 18, 17)
  }
  for (const g of groups) if (g !== headBolts) batch(g)
  const links = new T.InstancedMesh(new T.CylinderGeometry(1.37, 1.37, 14, 7), mats.get(steel), count)
  const matrix = new T.Matrix4().makeRotationZ(PI / 2)
  chain.add(links)
  motions.push((angle) => {
    for (let i = 0; i < count; i++) {
      const p = path.getPointAt((i + ((angle / 18) % 1)) / count)
      links.setMatrixAt(i, matrix.setPosition(220, p.y, p.x))
    }
    links.instanceMatrix.needsUpdate = true
  })
  function update(angle, running = false, removed = [], sim) {
    for (const motion of motions) motion(angle, running, removed, sim)
  }
  update(0)
  return update
}
