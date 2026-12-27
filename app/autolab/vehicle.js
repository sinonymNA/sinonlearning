// Sinon S1 platform. Millimeters, local origin on the crankshaft.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const X = Math.PI / 2
export function buildVehicle(add, low = false) {
  const mat = (color, metalness = 0.4, roughness = 0.38, opacity = 1) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      side: T.DoubleSide,
      opacity,
      transparent: opacity < 1,
      depthWrite: opacity === 1,
    })
  const paint = mat(0x1062ca, 0.57, 0.23),
    dark = mat(0x151b24, 0.2),
    steel = mat(0x949eac, 0.74),
    chrome = mat(0xe3e9f0, 0.8, 0.22),
    red = mat(0xcb2635),
    amber = mat(0xf9ac42),
    rubber = mat(0x18191e, 0, 0.76),
    glass = mat(0x193751, 0.56, 0.12, 0.71),
    cloth = mat(0x364457, 0, 0.92),
    lamp = mat(0xdaefff)
  lamp.emissive.setHex(0x88cfff)
  const parts = [],
    hinges = [],
    rollers = []
  function part(id, name, system, description, explode = [0, 350, 0], at = [0, 0, 0]) {
    const g = add(id, name, system, description, explode)
    g.position.set(...at)
    parts.push(g)
    return g
  }
  const body = (id, n, d, e, a) => part(id, n, 'Body', d, e, a)
  const vec = (a) => new T.Vector3(...a)
  function mesh(g, m, geometry, pos, rx = 0, ry = 0, rz = 0) {
    const o = new T.Mesh(geometry, m)
    o.position.set(...vec(pos).sub(g.position).toArray())
    o.rotation.set(rx, ry, rz)
    g.add(o)
    return o
  }
  const box = (g, m, p, w, h, d, r = 0, ...rot) =>
    mesh(g, m, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), p, ...rot)
  const cyl = (g, m, p, r, h, ...rot) =>
    mesh(g, m, new T.CylinderGeometry(r, r, h, low ? 12 : 32), p, ...rot)
  const ring = (g, m, p, r, t, ...rot) =>
    mesh(g, m, new T.TorusGeometry(r, t, low ? 5 : 10, low ? 24 : 48), p, ...rot)
  function tube(g, m, r, ...points) {
    const curve = new T.CatmullRomCurve3(points.map(vec))
    mesh(g, m, new T.TubeGeometry(curve, points.length * 4, r, low ? 5 : 8), [0, 0, 0])
  }
  // Loft smooth panels with shared vertices, including curved wheel openings.
  function loft(g, m, u, v, fn) {
    const p = [],
      i = []
    for (let j = 0; j <= v; j++)
      for (let k = 0; k <= u; k++) {
        const a = p.length / 3,
          b = a + u + 1
        p.push(...fn(k / u, j / v))
        if (j < v && k < u) i.push(a, a + 1, b, b, a + 1, b + 1)
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setIndex(i)
    geo.computeVertexNormals()
    mesh(g, m, geo, [0, 0, 0])
  }
  const shell = body(
    'shell',
    'Unibody',
    'The welded floor and pillars carry suspension loads around the passenger cell.',
    [0, 500, 0],
  )
  box(shell, dark, [0, -255, -1650], 1590, 90, 2100, 35)
  box(shell, dark, [0, -185, -3050], 1400, 95, 720, 30)
  box(shell, dark, [0, 95, -540], 1550, 560, 60)
  const hood = body(
    'hood',
    'Hood',
    'Rear hinges expose the engine bay. Keep clear of rotating accessories.',
    [0, 820, 0],
    [0, 455, -525],
  )
  hinges.push([hood, 'hood', 'x', -1.12])
  function bonnet(x, z) {
    return (
      457 -
      115 * ((z + 530) / 1170) ** 2 -
      36 * (x / 890) ** 2 +
      10 * Math.exp(-((Math.abs(x) - 495) ** 2) / 1200)
    )
  }
  loft(hood, paint, 60, 15, (u, v) => {
    const x = (u * 2 - 1) * (650 - v * 75),
      z = -525 + v * (1160 - 75 * (x / 600) ** 2)
    return [x, bonnet(x, z), z]
  })
  const roof = body('roof', 'Roof panel', 'The crowned skin transfers load to the roof rails.')
  loft(roof, paint, 18, 20, (u, v) => [
    (u * 2 - 1) * 695,
    947 - 43 * (2 * u - 1) ** 2 - 32 * (2 * v - 1) ** 2,
    -1220 - v * 1550,
  ])
  loft(shell, glass, 22, 8, (u, v) => [
    (u * 2 - 1) * (817 - 122 * v),
    456 + 459 * v - 42 * (u * 2 - 1) ** 2,
    -530 - 690 * v,
  ])
  const hatch = body(
    'trunk',
    'Liftgate',
    'Top hinges swing the rear glass and latch panel outward.',
    [0, 300, -680],
    [0, 875, -2770],
  )
  hinges.push([hatch, 'trunk', 'x', 1.16])
  loft(hatch, glass, 20, 6, (u, v) => [
    (2 * u - 1) * (695 + 55 * v),
    915 - 435 * v - 42 * (2 * u - 1) ** 2,
    -2770 - 552 * v,
  ])
  box(hatch, paint, [0, 199, -3350], 1420, 535, 140, 66)
  box(hatch, paint, [0, 880, -2845], 1440, 50, 240, 24)
  box(hatch, dark, [0, 155, -3422], 520, 158, 12, 5)
  box(shell, paint, [0, -147, -3310], 1710, 315, 295, 115)
  box(shell, dark, [0, -265, -3310], 1620, 106, 318, 42)
  const nose = body(
    'bumper',
    'Front fascia',
    'Directs air through the heat exchangers and shields the crash beam.',
    [0, 0, 430],
  )
  const face = (x) => 635 - 105 * (x / 880) ** 2
  loft(nose, paint, 36, 15, (u, v) => {
    const x = 1740 * u - 870
    return [x, -299 + v * (299 + bonnet(x, face(x))), face(x) - 90 + 90 * Math.sin(v * 2.3)]
  })
  box(nose, dark, [0, -115, 579], 1080, 275, 134, 62)
  for (let i = -4; i <= 4; i++) box(nose, cloth, [0, -113 + i * 26, 650], 960 - Math.abs(i) * 13, 6, 12)
  box(nose, dark, [0, 211, 611], 830, 125, 71, 33)
  box(nose, chrome, [0, 147, 642], 790, 9, 10)
  box(nose, dark, [0, -289, 520], 1660, 54, 230, 23)
  ring(nose, chrome, [0, 210, 656], 44, 7)
  const dash = part(
    'dashboard',
    'Instrument panel',
    'Interior',
    'Carries instruments, outlets and the passenger restraint module.',
  )
  box(dash, dark, [0, 316, -790], 1580, 236, 464, 100)
  const wheel = part(
    'steering',
    'Steering wheel',
    'Steering',
    'Driver torque passes through the column and pinion to move the rack.',
  )
  ring(wheel, dark, [400, 336, -1120], 172, 19, 0.4)
  cyl(wheel, cloth, [400, 335, -1110], 79, 90, X + 0.4)
  tube(wheel, dark, 26, [400, 335, -1120], [400, 275, -970], [395, -130, -420])
  box(wheel, steel, [400, 335, -1120], 330, 35, 28, 10)
  const axles = [-150, -2660]
  for (const side of [1, -1]) {
    const left = side === 1,
      sign = left ? 'Left' : 'Right'
    const edge = (z) => 885 - 90 * (Math.max(0, z) / 600) ** 2 - 95 * (Math.min(0, z + 2910) / 520) ** 2
    const sideAt = (z, y) =>
      edge(z) - 23 + 22 * Math.cos((y - 100) / 260) + 12 * Math.exp(-(((y - 323) / 32) ** 2))
    const arch = (z) =>
      Math.min(...axles.map((a) => Math.abs(z - a))) < 358
        ? -185 + Math.sqrt(Math.max(0, 358 ** 2 - Math.min(...axles.map((a) => (z - a) ** 2))))
        : -302
    function skin(g, z1, z2) {
      loft(g, paint, 112, 20, (u, v) => {
        const z = z1 + (z2 - z1) * u,
          y = arch(z) * (1 - v) + v * (z > -525 ? bonnet(edge(z), z) : 420 - 0.019 * (z + 525))
        return [side * sideAt(z, y), y, z]
      })
    }
    skin(shell, 534, -530)
    // Close the rolled edge between fender and front fascia.
    loft(shell, paint, 9, 16, (u, v) => {
      const y = -299 + v * (299 + bonnet(870, face(870)))
      return [
        side * (sideAt(534, y) * (1 - u) + 870 * u),
        y,
        534 * (1 - u) + u * (face(870) - 90 + 90 * Math.sin(v * 2.3)),
      ]
    })
    tube(
      shell,
      paint,
      12,
      [side * 828, bonnet(851, -523), -525],
      [side * 860, bonnet(885, -50), -50],
      [side * 835, bonnet(862, 265), 265],
      [side * 770, bonnet(827, 531), 530],
    )
    tube(shell, dark, 12, [side * 837, 425, -533], [side * 847, 446, -1501], [side * 838, 456, -2264])
    tube(shell, dark, 17, [side * 695, 864, -1220], [side * 695, 895, -1940], [side * 692, 864, -2775])
    skin(shell, -2270, -3390)
    loft(shell, paint, 12, 16, (u, v) => {
      const z = -530 + 1100 * v,
        x = 652 - v * 75 + u * (edge(z) - 677 + 75 * v)
      return [side * x, bonnet(x, z), z]
    })
    box(shell, dark, [side * 837, -292, -1400], 102, 100, 1770, 32)
    for (const z of axles)
      loft(shell, rubber, 54, 2, (u, v) => [
        side * (884 - v * 235),
        -185 + 351 * Math.sin(u * Math.PI),
        z + 350 * Math.cos(u * Math.PI),
      ])
    tube(
      shell,
      paint,
      43,
      [side * 815, 410, -528],
      [side * 688, 875, -1230],
      [side * 690, 878, -2100],
      [side * 690, 855, -2775],
      [side * 781, 424, -3320],
    )
    tube(shell, dark, 37, [side * 845, 410, -1500], [side * 692, 885, -1510])
    loft(shell, paint, 6, 4, (u, v) => [
      side * (851 - v * 155),
      453 + v * 412,
      -2270 - 140 * v - u * (1030 - 660 * v),
    ])
    const lights = part(
      'light' + side,
      sign + ' light cluster',
      'Electrical',
      'LED optics spread the beam. The outer lens protects the reflectors.',
      [side * 440, 0, 100],
    )
    box(lights, dark, [side * 620, 205, 558], 457, 156, 101, 49, 0, side * 0.29, -side * 0.09)
    for (const offset of [-95, 22])
      cyl(lights, chrome, [side * (620 + offset), 212, 606 - offset * 0.29], 46, 22, X, 0, -side * 0.29)
    tube(lights, lamp, 10, [side * 414, 161, 681], [side * 725, 135, 571], [side * 827, 230, 548])
    box(lights, red, [side * 677, 315, -3391], 375, 115, 138, 54)
    box(lights, lamp, [side * 690, 325, -3454], 278, 12, 12)
    box(nose, dark, [side * 675, -121, 555], 182, 183, 70, 32, 0, side * 0.23)
    for (let j = 0; j < 2; j++) {
      const n = 1 + Number(!left) + 2 * j,
        z = j ? -1504 : -536,
        end = j ? -2264 : -1496
      const d = body(
        'door' + n,
        sign + (j ? ' rear' : ' front') + ' door',
        'An impact beam ties the hinge edge to the latch. The glass slides into the door shell.',
        [side * 710, 0, 0],
        [side * 845, 300, z],
      )
      hinges.push([d, 'doors', 'y', -side * 1.03])
      skin(d, z, end)
      box(d, dark, [side * 807, 69, (end + z) / 2], 80, 653, z - end - 24, 36)
      loft(d, glass, 8, 5, (u, v) => [
        side * (838 - 142 * v),
        422 + 448 * v,
        z + (end - z) * u - v * (j ? 144 * u : 690 * (1 - u)),
      ])
      tube(d, dark, 10, [side * 838, 424, end], [side * 695, 865, end - (j ? 140 : 0)])
      box(d, chrome, [side * 880, 277, end + 145], 33, 35, 155, 16)
      if (!j) box(d, paint, [side * 916, 491, -776], 218, 100, 138, 48)
      const seat = part(
        'seat' + n,
        sign + (j ? ' rear' : ' front') + ' seat',
        'Interior',
        'A supported seating position keeps the belt aligned across the pelvis and shoulder.',
      )
      const sz = j ? -2340 : -1390
      box(seat, cloth, [side * 398, -12, sz], 572, 202, 557, 93)
      box(seat, cloth, [side * 398, 310, sz - 208], 554, 666, 155, 68, 0.17)
      box(seat, dark, [side * 398, 701, sz - 256], 325, 181, 145, 62)
    }
  }
  // 205/55R16 section, 5-bolt pattern. Axial brake stack outboard to inboard.
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? -1 : 1,
      n = i + 1,
      z = axles[i >> 1],
      y = -185,
      p = (a, b = 0, c = 0) => [a * s, b + y, c + z]
    const at = (id, label, d, r, system = 'Brakes') => {
      const rolling = ['wheel', 'rotor', 'lug'].includes(id)
      const g = part(
        id + n,
        (i < 2 ? 'Front ' : 'Rear ') + (s > 0 ? 'left ' : 'right ') + label,
        system,
        d,
        [s * r, 0, i < 2 ? 70 : -70],
        rolling ? p(0) : undefined,
      )
      if (rolling) rollers.push(g)
      return g
    }
    const tire = at(
      'wheel',
      'wheel',
      'The tire carries load through inflation pressure. The bead seals against the rim flange.',
      990,
      'Wheels',
    )
    const profile = [
      [172, -100],
      [204, -100],
      [209, -90],
      [248, -105],
      [295, -97],
      [313, -82],
      [315, -56],
      [308, -54],
      [308, -48],
      [315, -46],
      [315, -5],
      [308, -3],
      [308, 3],
      [315, 5],
      [315, 46],
      [308, 48],
      [308, 54],
      [315, 56],
      [313, 82],
      [295, 97],
      [248, 105],
      [209, 90],
      [204, 100],
      [172, 100],
      [172, -100],
    ]
    mesh(
      tire,
      rubber,
      new T.LatheGeometry(
        profile.map((pt) => new T.Vector2(...pt)),
        64,
      ),
      p(763),
      0,
      0,
      X,
    )
    for (const x of [675, 851]) ring(tire, chrome, p(x), 194, 11, 0, X)
    ring(tire, dark, p(863), 254, 4, 0, X)
    cyl(tire, steel, p(820), 79, 42, 0, 0, X)
    cyl(tire, dark, p(845), 35, 18, 0, 0, X)
    const lug = at(
      'lug',
      'wheel bolts',
      'Five bolts clamp the wheel face against the hub. Uneven preload can distort the joint.',
      1320,
      'Wheels',
    )
    for (let j = 0; j < 5; j++) {
      const t = j * Math.PI * 0.4,
        f = (x, r, theta = t) => p(x, r * Math.cos(theta), r * Math.sin(theta))
      for (const offset of [-0.135, 0.135]) {
        box(tire, steel, f(836, 128, t + offset), 27, 156, 24, 8, t + offset * 1.6)
        box(tire, chrome, f(850, 128, t + offset), 4, 146, 17, 0, t + offset * 1.6)
      }
      mesh(lug, chrome, new T.CylinderGeometry(13, 13, 31, 6), f(846, 56, t + 0.62), 0, 0, X)
    }
    const rotor = at(
      'rotor',
      'disc rotor',
      'The two faces absorb friction heat. Internal vanes move cooling air as the rotor spins.',
      602,
    )
    for (const x of [746, 768]) cyl(rotor, steel, p(x), 144, 9, 0, 0, X)
    for (let j = 0; j < 18; j++) {
      const t = (j * Math.PI) / 9
      box(rotor, dark, p(757, 108 * Math.cos(t), 108 * Math.sin(t)), 17, 63, 6, 0, t)
    }
    cyl(rotor, dark, p(782), 76, 33, 0, 0, X)
    const pad = at(
      'pad',
      'brake pads',
      'Friction material slows the disc. Compare inner and outer thickness to detect a sticking slide.',
      722,
    )
    for (const x of [734, 780]) box(pad, cloth, p(x, 0, -111), 13, 102, 56, 5)
    const caliper = at(
      'caliper',
      'caliper',
      'Hydraulic piston force clamps the friction pads across the rotating disc.',
      800,
    )
    box(caliper, red, p(756, 0, -159), 94, 124, 23, 10)
    for (const x of [716, 796]) box(caliper, red, p(x, 0, -122), 20, 118, 79, 9)
    cyl(caliper, steel, p(701, 0, -112), 42, 36, 0, 0, X)
    cyl(
      at(
        'bearing',
        'hub bearing',
        'Rolling elements carry radial and lateral loads while allowing the hub to turn.',
        404,
        'Suspension',
      ),
      chrome,
      p(704),
      48,
      79,
      0,
      0,
      X,
    )
    const pickup = at(
      'speed',
      'wheel speed sensor',
      'Reads a rotating encoder. ABS compares wheel deceleration to detect impending lock.',
      330,
      'Electrical',
    )
    tube(pickup, dark, 8, p(682, 35), p(622, 84), p(550, 140, -115))
    cyl(pickup, amber, p(679, 31), 13, 33, 0, 0, X)
    const strut = at(
      'strut',
      i < 2 ? 'strut' : 'spring and damper',
      'The spring stores energy. Hydraulic resistance in the damper dissipates oscillation as heat.',
      414,
      'Suspension',
    )
    cyl(strut, dark, p(556, 120), 44, 318)
    cyl(strut, steel, p(556, 300), 19, 220)
    for (const yy of [195, 396]) cyl(strut, dark, p(556, yy), 89, 19)
    tube(
      strut,
      steel,
      9,
      ...Array.from({ length: 80 }, (_, k) =>
        p(556 + 71 * Math.sin(k * 0.41), 198 + 2.45 * k, 71 * Math.cos(k * 0.41)),
      ),
    )
    const arm = at(
      'arm',
      'control arm',
      'Elastomer bushings locate the suspension and isolate vibration.',
      265,
      'Suspension',
    )
    tube(arm, dark, 32, p(276, -49, -168), p(563, -60), p(276, -49, 158))
    tube(arm, steel, 39, p(555, 82), p(611, -38), p(682, 0))
    if (i < 2) {
      const ax = at(
        'axle',
        'CV axle',
        'A plunging inner joint accommodates suspension travel. The outer joint transmits torque through steering angles.',
        234,
        'Drivetrain',
      )
      const start = s > 0 ? -289 : 380
      tube(ax, steel, 20, p(start), p(652))
      for (const x of [start, 596])
        for (let k = 0; k < 6; k++) cyl(ax, rubber, p(x + k * 13), 41 + k * 3, 10, 0, 0, X)
    }
  }
  const drive = (id, n, d, e) => part(id, n, 'Drivetrain', d, e ?? [-565, 0, 0])
  const clutch = drive(
    'clutch',
    'Clutch disc',
    'Friction couples the flywheel to the splined gearbox input shaft. Slipping converts power to heat.',
    [-280, 0, 0],
  )
  cyl(clutch, dark, [-232, 0, 0], 105, 12, 0, 0, X)
  const pressure = drive(
    'pressurePlate',
    'Pressure plate',
    'A diaphragm spring clamps the driven plate to the flywheel. The release bearing deflects the fingers to unload the disc.',
    [-345, 75, 0],
  )
  const release = drive(
    'releaseBearing',
    'Release bearing',
    'The thrust bearing lets the stationary actuator push against the rotating diaphragm spring.',
    [-390, 135, 0],
  )
  const shaft = drive(
    'inputShaft',
    'Transaxle input shaft',
    'Splines lock the friction disc to this shaft while allowing axial movement when the clutch disengages.',
    [-520, 155, 0],
  )
  cyl(pressure, steel, [-246, 0, 0], 111, 16, 0, 0, X)
  ring(pressure, chrome, [-254, 0, 0], 94, 6, 0, X)
  ring(release, steel, [-270, 0, 0], 27, 8, 0, X)
  ring(release, dark, [-276, 0, 0], 26, 6, 0, X)
  cyl(shaft, steel, [-326, 0, 0], 12, 202, 0, 0, X)
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9,
      radial = (x, r) => [x, r * Math.cos(a), r * Math.sin(a)]
    box(pressure, chrome, radial(-258, 55), 6, 59, 8, 0, a)
    box(shaft, chrome, radial(-248, 12), 44, 3, 2, 0, a)
    if (i % 3 === 0) cyl(pressure, dark, radial(-258, 101), 4, 7, 0, 0, X)
    if (i % 3 === 0) cyl(clutch, steel, radial(-232, 91), 2.4, 13, 0, 0, X)
  }
  const gb = drive(
    'gearbox',
    'Five-speed transaxle',
    'Synchronizers match gear speed before the selected gear locks to the shaft.',
  )
  mesh(gb, steel, new T.CylinderGeometry(133, 133, 190, low ? 20 : 48, 1, true), [-354, 0, 0], 0, 0, X)
  cyl(gb, steel, [-448, 0, 0], 132, 7, 0, 0, X)
  box(gb, steel, [-396, -64, -110], 200, 204, 292, 56)
  for (let j = 0; j < 5; j++) ring(gb, chrome, [-275 - j * 38, 0, 0], 133, 6, 0, X)
  cyl(
    drive(
      'diff',
      'Front differential',
      'The final drive splits torque while allowing the outside wheel to rotate faster.',
      [-420, -170, -200],
    ),
    dark,
    [-350, -185, -150],
    92,
    140,
    0,
    0,
    X,
  )
  const rack = part(
    'rack',
    'Steering rack',
    'Steering',
    'Converts rotation into lateral motion. Tie rods pivot the front knuckles.',
    [0, -300, -130],
  )
  cyl(rack, dark, [0, -165, -361], 38, 806, 0, 0, X)
  for (const s of [-1, 1]) tube(rack, steel, 15, [s * 402, -165, -361], [s * 635, -162, -257])
  const brake = (id, n, d) => part(id, n, 'Brakes', d)
  cyl(
    brake('booster', 'Brake booster', 'Vacuum across a diaphragm assists pedal force.'),
    dark,
    [306, 205, -395],
    109,
    102,
    X,
  )
  const master = brake(
    'master',
    'Master cylinder',
    'Tandem pistons turn pedal input into pressure in two brake circuits.',
  )
  cyl(master, steel, [306, 205, -267], 26, 153, X)
  box(master, mat(0xe0d9b3), [306, 260, -284], 77, 73, 133, 15)
  const abs = brake(
    'abs',
    'ABS modulator',
    'Solenoid valves hold or release hydraulic pressure at individual wheels.',
  )
  box(abs, steel, [522, 74, -361], 101, 121, 98, 15)
  for (let i = 0; i < 4; i++)
    tube(
      abs,
      steel,
      4,
      [490 + 17 * i, 120, -360],
      [490 + 17 * i, 170, -360],
      [462 + i * 22, 146, -312],
      [461 + i * 22, 65, -276],
    )
  const fuel = (id, n, d) => part(id, n, 'Fuel & air', d, [0, 480, 0])
  box(
    fuel(
      'tank',
      'Fuel tank',
      'Stores gasoline behind the passenger floor. A vent system controls vapor release.',
    ),
    dark,
    [0, -260, -2130],
    1000,
    154,
    557,
    65,
  )
  const pump = fuel(
    'fuelPump',
    'Fuel pump',
    'An electric motor feeds the low-pressure supply line through a strainer.',
  )
  cyl(pump, steel, [226, -224, -2129], 81, 138)
  tube(
    fuel(
      'fuelLine',
      'Fuel feed line',
      'Carries regulated fuel from the tank module to the injector rail.',
    ),
    dark,
    9,
    [225, -172, -2129],
    [382, -312, -1790],
    [385, -320, -842],
    [347, -237, -540],
    [266, 156, -186],
  )
  const exhaust = (id, n, d) => part(id, n, 'Exhaust', d, [0, -401, 0])
  const manifold = exhaust(
    'exhaustManifold',
    'Exhaust manifold',
    'Collects exhaust pulses from all four cylinders upstream of the oxygen sensor.',
  )
  for (const x of [-141, -47, 47, 141]) {
    tube(
      manifold,
      steel,
      17,
      [x, 253, 78],
      [x, 252, 158],
      [x * 0.88, 175, 198],
      [x * 0.29, 114, 178],
      [0, 106, 190],
    )
    cyl(manifold, dark, [x, 253, 90], 23, 13, X)
  }
  const pipe = exhaust(
    'pipe',
    'Exhaust pipe',
    'Routes hot gases under the floor while allowing engine movement.',
  )
  tube(
    pipe,
    steel,
    27,
    [0, 106, 190],
    [0, 37, 282],
    [0, -299, 205],
    [0, -342, -433],
    [0, -338, -1664],
    [-575, -320, -2048],
    [-575, -211, -2615],
    [-222, -184, -3174],
  )
  cyl(
    exhaust(
      'converter',
      'Catalytic converter',
      'A coated honeycomb promotes oxidation of CO and hydrocarbons and reduction of NOx.',
    ),
    mat(0xba8861),
    [0, -327, -602],
    64,
    374,
    X,
  )
  cyl(
    exhaust(
      'oxygen',
      'Upstream oxygen sensor',
      'Exhaust oxygen feedback lets the controller correct fuel delivery.',
    ),
    chrome,
    [0, -293, -292],
    16,
    86,
  )
  const muff = exhaust(
    'muffler',
    'Rear silencer',
    'Chambers and perforated tubing attenuate exhaust pulses.',
  )
  box(muff, steel, [-292, -239, -3160], 550, 161, 302, 75)
  cyl(muff, chrome, [-492, -268, -3370], 44, 268, X)
  cyl(muff, dark, [-492, -268, -3507], 38, 8, X)
  const elec = (id, n, d) => part(id, n, 'Electrical', d, [350, 350, 0])
  const battery = elec(
    'battery',
    '12 V battery',
    'Stores starting energy chemically. Terminal voltage can sag sharply under starter current.',
  )
  box(battery, dark, [461, 209, 123], 200, 189, 255, 17)
  box(battery, cloth, [461, 304, 123], 201, 25, 256, 7)
  for (const s of [1, -1]) {
    cyl(battery, steel, [415, 326, 123 + s * 94], 11, 20)
    const term =
      s > 0
        ? elec(
            'terminalPos',
            'Positive cable',
            'Feeds the starter and fuse box. Avoid bridging this connection to the body.',
          )
        : elec(
            'terminalNeg',
            'Negative cable',
            'Completes the circuit through chassis ground. Isolating this first reduces accidental short risk.',
          )
    cyl(term, s > 0 ? red : dark, [415, 335, 123 + s * 94], 17, 19)
    tube(
      term,
      s > 0 ? red : rubber,
      8,
      [415, 335, 123 + s * 94],
      [378, 330, 123 + s * 130],
      [346, 295, 123 + s * 177],
      [351, 71, 123 + s * 180],
    )
  }
  box(
    elec(
      'batteryClamp',
      'Battery hold-down',
      'Secures the heavy case against vibration and terminal strain.',
    ),
    steel,
    [461, 321, 123],
    225,
    12,
    26,
  )
  box(
    elec('fuse', 'Fuse box', 'Fusible links open overloaded circuits to protect wiring.'),
    dark,
    [438, 230, -145],
    137,
    88,
    139,
    14,
  )
  const alt = elec(
    'alternator',
    'Alternator',
    'A belt-driven rotor induces alternating voltage. Diodes rectify it for the DC bus.',
  )
  cyl(alt, steel, [164, -47, 242], 71, 127, 0, 0, X)
  for (let i = 0; i < 12; i++) {
    const t = (i * Math.PI) / 6
    box(alt, dark, [161, -47 + 71 * Math.cos(t), 242 + 71 * Math.sin(t)], 71, 5, 13, 0, t)
  }
  cyl(alt, dark, [246, -47, 242], 34, 38, 0, 0, X)
  const belt = part(
    'belt',
    'Accessory belt',
    'Drivetrain',
    'Transfers crankshaft power to accessories. Loss of grip reduces charging.',
    [360, 0, 0],
  )
  loft(belt, rubber, 60, 1, (u, v) => {
    const sample = Math.round(u * 60),
      r = sample < 30 || sample === 60 ? 36 : 64
    const t = Math.PI * (sample === 60 ? 2 : sample < 30 ? sample / 29 : 1 + (sample - 30) / 29)
    return [233 + v * 20, r * Math.cos(t) + (r === 36 ? -47 : 0), r * Math.sin(t) + (r === 36 ? 242 : 0)]
  })
  cyl(
    elec(
      'starter',
      'Starter motor',
      'A solenoid engages a pinion with the flywheel ring gear during cranking.',
    ),
    dark,
    [-307, -105, 130],
    54,
    167,
    0,
    0,
    X,
  )
  const cool = (id, n, d) => part(id, n, 'Cooling', d, [0, 0, 540])
  const rad = cool(
    'radiator',
    'Radiator',
    'Thin fins increase surface area, transferring heat from circulating coolant to air.',
  )
  box(rad, dark, [0, 63, 464], 831, 423, 55, 17)
  for (let i = 0; i < 35; i++) box(rad, steel, [0, -121 + i * 11, 493], 746, 3, 6)
  const fan = cool(
    'fan',
    'Radiator fan',
    'Forces airflow at low road speed, when the vehicle cannot drive enough air through the fins.',
  )
  ring(fan, dark, [0, 74, 401], 177, 17, X)
  cyl(fan, dark, [0, 74, 401], 42, 59, X)
  for (let i = 0; i < 4; i++) box(fan, cloth, [0, 74, 401], 53, 339, 12, 0, 0.3, 0, (i * Math.PI) / 8)
  tube(
    cool(
      'hose',
      'Upper radiator hose',
      'Carries hot coolant toward the radiator when the thermostat opens.',
    ),
    rubber,
    19,
    [-196, 163, 61],
    [-332, 191, 110],
    [-328, 190, 310],
    [-341, 239, 429],
  )
  cyl(
    cool(
      'thermostat',
      'Thermostat housing',
      'A wax element regulates flow through the radiator as the engine warms.',
    ),
    steel,
    [-234, 163, 61],
    41,
    78,
    0,
    0,
    X,
  )
  const water = cool(
    'waterPump',
    'Electric coolant pump',
    'An impeller maintains jacket circulation. Flow can continue during engine stop.',
  )
  cyl(water, steel, [-475, 110, 347], 67, 120, X)
  cyl(water, dark, [-475, 110, 286], 49, 78, X)
  tube(
    cool('returnHose', 'Radiator return hose', 'Returns cooled fluid to the pump inlet.'),
    rubber,
    18,
    [-360, -78, 450],
    [-468, -29, 403],
    [-475, 110, 390],
  )
  tube(water, rubber, 18, [-475, 110, 256], [-387, 90, 211], [-149, 72, 103])
  const reservoir = cool(
    'reservoir',
    'Expansion tank',
    'Provides space for coolant expansion and returns liquid as the system cools.',
  )
  box(reservoir, mat(0xeadbc2), [-627, 236, 349], 162, 111, 148, 22)
  cyl(reservoir, dark, [-621, 301, 350], 37, 30)
  tube(reservoir, dark, 8, [-570, 230, 345], [-454, 260, 387], [-403, 232, 449])
  cyl(
    cool(
      'tempSensor',
      'Coolant temperature sender',
      'A thermistor changes resistance as coolant temperature rises.',
    ),
    amber,
    [-233, 213, 61],
    11,
    32,
  )
  const ecm = elec(
    'ecm',
    'Engine control module',
    'Combines sensor inputs to schedule spark and fuel delivery.',
  )
  box(ecm, steel, [-399, 208, -380], 188, 81, 157, 11)
  for (let i = 0; i < 12; i++) box(ecm, chrome, [-484 + i * 15, 253, -380], 6, 18, 134)
  const wires = elec(
    'harness',
    'Engine wiring harness',
    'Protects low voltage sensor and actuator circuits from heat and vibration.',
  )
  for (const x of [-431, -374]) {
    box(wires, dark, [x, 220, -293], 47, 35, 38, 5)
    tube(
      wires,
      rubber,
      11,
      [x, 220, -285],
      [x, 190, -268],
      [-200, 170, -338],
      [91, 166, -358],
      [379, 183, -161],
    )
  }
  const lines = brake(
    'brakeLines',
    'Hydraulic brake lines',
    'Transmit modulated pressure to each caliper through rigid pipe and flexible wheel hoses.',
  )
  for (const side of [1, -1])
    for (const z of axles) {
      tube(
        lines,
        steel,
        4,
        [508, 142, -375],
        [497, 105, -450],
        [side * 481, -212, -500],
        [side * 587, -226, z - 111],
        [side * 701, -185, z - 110],
      )
    }
  const blower = part(
    'blower',
    'HVAC blower',
    'HVAC',
    'A centrifugal impeller pressurizes the ventilation ducts.',
  )
  cyl(blower, dark, [-642, 244, -734], 72, 108)
  for (let j = 0; j < 16; j++) {
    const t = (j * Math.PI) / 8
    box(
      blower,
      steel,
      [-642 + 52 * Math.cos(t), 316, -734 + 52 * Math.sin(t)],
      29,
      43,
      4,
      0,
      0,
      -t + 0.43,
    )
  }
  const core = part(
    'heaterCore',
    'Heater core',
    'HVAC',
    'Transfers engine heat to cabin air through a compact coolant radiator.',
  )
  box(core, steel, [0, 155, -685], 255, 141, 55, 10)
  for (let j = 0; j < 18; j++) box(core, dark, [j * 13 - 115, 156, -715], 5, 127, 6)
  const base = fuel(
    'airTray',
    'Lower air box',
    'Supports the filter seal and directs ambient air through the pleats.',
  )
  box(base, dark, [-453, 193, 103], 202, 56, 242, 22)
  tube(base, dark, 33, [-543, 195, 93], [-617, 197, 143], [-653, 151, 295], [-625, 136, 449])
  const filter = fuel(
    'airFilter',
    'Engine air filter',
    'Pleats increase the area available to trap dust without excessive restriction.',
  )
  box(filter, amber, [-453, 238, 103], 193, 45, 230, 6)
  for (let i = 0; i < 22; i++) box(filter, lamp, [-453, 262, i * 10], 174, 11, 4)
  box(
    fuel('airBox', 'Air cleaner lid', 'Seals the clean side of the filter from unmetered dirt.'),
    dark,
    [-453, 291, 103],
    207,
    49,
    245,
    14,
  )
  const clips = fuel(
    'airClips',
    'Air box clips',
    'Spring latches maintain clamping pressure on the cover seal.',
  )
  for (const z of [36, 170]) box(clips, steel, [-557, 273, z], 18, 72, 19, 6)
  const maf = fuel(
    'maf',
    'Mass airflow sensor',
    'A heated film cools as air passes. The controller infers intake mass from the electrical power needed to maintain temperature.',
  )
  tube(
    maf,
    dark,
    37,
    [-456, 290, 0],
    [-454, 289, -201],
    [-382, 238, -280],
    [-209, 167, -260],
    [-88, 163, -192],
  )
  box(maf, cloth, [-453, 332, -123], 67, 40, 73, 11)
  const cabin = part(
    'cabinFilter',
    'Cabin air filter',
    'HVAC',
    'Traps dust upstream of the blower to protect interior air quality.',
  )
  for (let i = 0; i < 21; i++) box(cabin, amber, [-551 + 12 * i, 179, -766], 7, 67, 101)
  box(
    part(
      'cabinDoor',
      'Cabin filter access door',
      'HVAC',
      'Closes the filter slot behind the glove box to prevent bypass.',
    ),
    dark,
    [-425, 167, -920],
    342,
    123,
    21,
    10,
  )
  const frame = part(
    'liftFrame',
    'Lift bed',
    'Workshop',
    'Guides the scissor rollers. Check the safety locks before working below the vehicle.',
    [0, 0, 0],
  )
  const scissors = [1, -1].map((dir, i) =>
    part(
      'link' + i,
      i ? 'Inner lift linkage' : 'Outer lift linkage',
      'Workshop',
      'Opposed levers convert hydraulic stroke into vertical motion.',
      [0, 0, 0],
      [0, -420, -1400],
    ),
  )
  const arms = part(
    'liftPads',
    'Lift arms',
    'Workshop',
    'Four pads support the reinforced sill points. Center the load before raising.',
    [0, 0, 0],
  )
  for (const s of [1, -1]) {
    box(frame, dark, [s * 673, -482, -1400], 285, 36, 1940, 16)
    box(arms, cloth, [s * 673, -373, -1400], 296, 53, 1940, 18)
    for (let i = 0; i < 2; i++) {
      box(scissors[i], amber, [s * (638 + i * 74), -420, -1400], 58, 74, 1810, 12)
      cyl(scissors[i], steel, [s * (638 + i * 74), -420, -1400], 36, 75, 0, 0, X)
      cyl(arms, rubber, [s * 733, -326, -1400 + (i ? 674 : -674)], 75, 54)
    }
  }
  // Merge each part's same-finish surfaces without merging independent pick targets.
  for (const g of parts) {
    const groups = new Map()
    for (const child of [...g.children]) {
      child.updateMatrix()
      if (!groups.has(child.material)) groups.set(child.material, [])
      const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry
      geo.deleteAttribute('uv')
      groups.get(child.material).push(geo.applyMatrix4(child.matrix))
      g.remove(child)
    }
    for (const [material, geos] of groups) {
      const mesh = new T.Mesh(mergeGeometries(geos), material)
      mesh.castShadow = mesh.receiveShadow = true
      g.add(mesh)
    }
  }
  return function update(options) {
    pressure.rotation.x = ((options.angle || 0) * Math.PI) / 180
    clutch.rotation.x = shaft.rotation.x = options.inputAngle || 0
    release.position.x = (1 - (options.clutch ?? 1)) * 5
    for (const g of rollers) g.rotation.x = options.wheelAngle || 0
    for (const [g, key, axis, angle] of hinges) g.rotation[axis] = options[key] ? angle : 0
    frame.position.y = options.lift ? -1200 : 0
    for (let i = 0; i < 2; i++) {
      scissors[i].position.y = options.lift ? -1020 : -420
      scissors[i].rotation.x = (i ? 1 : -1) * Math.asin((options.lift ? 1260 : 60) / 1810)
    }
  }
}
