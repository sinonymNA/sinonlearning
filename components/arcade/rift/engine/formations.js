// Sandstone rock formations made in code: flat-topped buttes with terraced ledges, and slim hoodoo spires with a cap
// rock. They use the terrain material, so the world-space strata bands and the sand-on-flats / rock-on-slopes blend
// run straight through them and they read as part of the same canyon (scanned boulders blown up to 5-9x read as
// faceted crates). Geometry is merged per chunk with identity transforms (the terrain shader works in world space).
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Small deterministic 3D value noise (fbm of three octaves).
function hash(x, y, z) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
}
function vnoise(x, y, z) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    zi = Math.floor(z);
  const fx = x - xi,
    fy = y - yi,
    fz = z - zi;
  const u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy),
    w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
const fbm3 = (x, y, z) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.12;

/**
 * A lathe-like rock: rings of `seg` vertices up the height, radius from profile(t) times noise, closed with a domed cap.
 * profile(t) -> radius factor (t = 0 at the base, 1 at the top).
 */
function rock({ R, H, seg, rings, profile, seed, rough = 0.16, squash = 1 }) {
  const pos = [],
    uv = [],
    idx = [];
  const ox = seed * 13.1,
    oz = seed * 7.3;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings,
      y = t * H;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2,
        ca = Math.cos(a),
        sa = Math.sin(a);
      const n = fbm3(ca * 1.3 + ox, y / 9 + seed, sa * 1.3 + oz);
      const fine = vnoise(ca * 4 + ox, y / 2.2, sa * 4 + oz) * 0.05;
      const r = R * profile(t) * (1 + n * rough + fine);
      pos.push(ca * r, y, sa * r * squash);
      uv.push(i / seg, t);
    }
  }
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i,
        b = j * seg + ((i + 1) % seg),
        c = a + seg,
        d = b + seg;
      idx.push(a, c, b, b, c, d);
    }
  // Cap: two inner rings toward a slightly domed, lumpy centre.
  const top = rings * seg,
    rTop = R * profile(1);
  let prev = top;
  for (const [k, lift] of [
    [0.55, 0.25],
    [0.15, 0.45],
  ]) {
    const start = pos.length / 3;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * rTop * k, H + lift + vnoise(Math.cos(a) * 3 + ox, seed, Math.sin(a) * 3) * 0.35, Math.sin(a) * rTop * k * squash);
      uv.push(i / seg, 1);
    }
    for (let i = 0; i < seg; i++) {
      const a = prev + i,
        b = prev + ((i + 1) % seg),
        c = start + i,
        d = start + ((i + 1) % seg);
      idx.push(a, c, b, b, c, d);
    }
    prev = start;
  }
  const centre = pos.length / 3;
  pos.push(0, H + 0.55, 0);
  uv.push(0.5, 1);
  for (let i = 0; i < seg; i++) idx.push(prev + i, centre, prev + ((i + 1) % seg));
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Terraced butte: a wide base that flares into the ground, steps of ledges (each layer slopes in a little), flat top.
function butte(rnd, s, tier) {
  const steps = 3 + Math.floor(rnd() * 3),
    lean = 0.08 + rnd() * 0.1;
  const profile = (t) => {
    const k = Math.min(steps - 1, Math.floor(t * steps)),
      f = t * steps - k;
    const ledge = 1 - k * (0.11 + lean * 0.4) - f * 0.06; // each layer narrows a bit, then steps in
    return Math.max(0.35, ledge) * (1 + Math.max(0, 0.12 - t) * 3.2);
  };
  return rock({ R: (13 + rnd() * 16) * s, H: (18 + rnd() * 26) * s, seg: tier >= 2 ? 26 : tier >= 1 ? 20 : 14, rings: tier >= 2 ? 22 : tier >= 1 ? 16 : 10, profile, seed: rnd() * 100, rough: 0.14, squash: 0.65 + rnd() * 0.6 });
}
// Hoodoo: a slim, waisted column of softer rock with a harder, wider cap stone on top.
function hoodoo(rnd, s, tier) {
  const waist = 0.55 + rnd() * 0.2;
  const profile = (t) => {
    if (t > 0.86) return 1.25 - (t - 0.86) * 2.2; // the cap rock
    const neck = waist + (1 - waist) * Math.abs(Math.cos(t * 3.4 + 0.3));
    return neck * (1 + Math.max(0, 0.15 - t) * 4);
  };
  const R = (2.4 + rnd() * 2.6) * s;
  return rock({ R, H: R * (2.4 + rnd() * 2.4), seg: tier >= 1 ? 14 : 10, rings: tier >= 1 ? 16 : 10, profile, seed: rnd() * 100, rough: 0.2, squash: 0.8 + rnd() * 0.4 });
}

// Boulder: a lumpy, slightly flattened dome (half buried), for rubble at the feet of the formations and by the road.
function boulder(rnd, s, tier) {
  const flat = 0.55 + rnd() * 0.35;
  const profile = (t) => Math.sqrt(Math.max(0.02, 1 - (t * 0.92) ** 2)) * (1 + Math.max(0, 0.2 - t));
  const R = (1.1 + rnd() * 1.6) * s;
  return rock({ R, H: R * flat * 1.4, seg: tier >= 1 ? 12 : 9, rings: tier >= 1 ? 6 : 4, profile, seed: rnd() * 100, rough: 0.28, squash: 0.7 + rnd() * 0.5 });
}

/**
 * spots: [{ x, y, z, yaw, kind: "butte"|"hoodoo"|"boulder", s }]. Returns a Group of merged meshes (one per 600 m chunk).
 */
export function buildFormations(spots, material, rnd, tier) {
  const chunks = new Map();
  for (const p of spots) {
    const g = (p.kind === "butte" ? butte : p.kind === "hoodoo" ? hoodoo : boulder)(rnd, p.s, tier);
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(p.x, p.y - (p.kind === "butte" ? 2.5 : p.kind === "hoodoo" ? 0.8 : 0.4 * p.s), p.z), new T.Quaternion().setFromEuler(new T.Euler(0, p.yaw, 0)), new T.Vector3(1, 1, 1)));
    const key = `${Math.floor(p.x / 600)},${Math.floor(p.z / 600)}`;
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(g);
  }
  const group = new T.Group();
  for (const list of chunks.values()) {
    const geo = mergeGeometries(list);
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, material);
    m.castShadow = tier >= 1;
    m.receiveShadow = tier >= 1;
    group.add(m);
    for (const g of list) g.dispose();
  }
  return group;
}
