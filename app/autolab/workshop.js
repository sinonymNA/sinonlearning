// Workshop dimensions in mm. The flat slab uses procedurally mixed cement
// grain with lower-frequency mottling and scored expansion joints.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
function cement() {
  const edge = 512
  const data = new Uint8Array(edge * edge * 4)
  let seed = 337
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const grain = Array.from({ length: 256 }, () => rand())
  const at = (x, y) => grain[(x & 15) + 16 * (y & 15)]
  for (let y = 0; y < edge; y++)
    for (let x = 0; x < edge; x++) {
      const i = 4 * (x + y * edge)
      const u = x >> 5,
        v = y >> 5,
        dx = x / 32 - u,
        dy = y / 32 - v
      const low =
        (at(u, v) * (1 - dx) + at(u + 1, v) * dx) * (1 - dy) +
        (at(u, v + 1) * (1 - dx) + at(u + 1, v + 1) * dx) * dy
      const g = (x === 0 || y === 0 ? 41 : 74) + rand() * 15 + low * 13 - (rand() < 0.012 ? 22 : 0)
      data.set([g, g + 6, g + 11, 255], i)
    }
  const tex = new T.DataTexture(data, edge, edge)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(9, 9)
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
export function workshop() {
  const room = new T.Group()
  const stone = cement()
  const floor = new T.Mesh(
    new T.PlaneGeometry(22500, 22500),
    new T.MeshStandardMaterial({ map: stone, roughness: 0.82, color: 0x999fac }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, -505, -1410)
  room.add(floor)
  const bins = new Map()
  function add(c, geo, x, y, z, rz = 0) {
    geo.rotateZ(rz)
    geo.translate(x, y, z)
    if (!bins.has(c)) bins.set(c, [])
    bins.get(c).push(geo.index ? geo.toNonIndexed() : geo)
  }
  function box(c, x, y, z, w, h, d, r = 0) {
    add(c, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), x, y, z)
  }
  const dark = 0x202832,
    blue = 0x174071,
    steel = 0x727f8a,
    light = 0xe0edff,
    yellow = 0xe5a747
  // Rear bench, tool rail and rolling drawers.
  box(dark, 0, 1170, -5230, 8350, 3350, 54)
  for (let i = -4; i <= 4; i++) {
    box(0x344150, i * 890, 1190, -5180, 874, 3250, 30)
    box(steel, i * 890, 370, -5150, 878, 26, 24)
    box(dark, i * 890, 73, -5150, 878, 561, 24)
  }
  box(steel, -1030, 455, -4690, 3950, 75, 760, 16)
  box(dark, -1030, 850, -5090, 3940, 710, 64, 12)
  box(light, -1030, 1260, -4950, 3850, 26, 63)
  for (let i = 0; i < 9; i++) {
    const x = -2530 + i * 128
    add(steel, new T.CylinderGeometry(12, 10, 300 - i * 11, 10), x, 940, -5030)
    add(steel, new T.TorusGeometry(30 - i, 8, 6, 16), x, 1090 - i * 5.5, -5030)
    box(steel, x - 10, 790 + i * 5.5, -5030, 15, 50, 20)
    box(steel, x + 10, 790 + i * 5.5, -5030, 15, 50, 20)
  }
  for (let j = 0; j < 3; j++) {
    const x = -2360 + j * 1340
    box(blue, x, 0, -4680, 1050, 812, 610, 26)
    for (let k = 0; k < 5; k++) {
      box(dark, x, 304 - 151 * k, -4365, 984, 135, 35, 8)
      box(steel, x, 350 - 151 * k, -4332, 870, 19, 35, 5)
    }
    for (const side of [-1, 1])
      add(dark, new T.CylinderGeometry(52, 52, 44, 16).rotateX(Math.PI / 2), x + side * 430, -448, -4440)
  }
  for (let i = 0; i < 14; i++) box(0x3e4957, 2130, -401 + i * 182, -5130, 2000, 173, 40)
  for (const side of [-1, 1]) {
    box(yellow, side * 1240, -502, -1400, 34, 2, 4960)
    for (let i = 0; i < 7; i++) box(steel, side * 1520, -502, -3550 + i * 710, 130, 2, 22)
    box(dark, side * 3380, 520, -5040, 145, 2040, 126)
    box(light, side * 3380, 681, -4950, 43, 1380, 30)
  }
  for (const [color, geos] of bins) {
    const mat =
      color === light
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({ color, metalness: color === steel ? 0.6 : 0.12, roughness: 0.57 })
    room.add(new T.Mesh(mergeGeometries(geos), mat))
  }
  return { room, dispose: () => stone.dispose() }
}
