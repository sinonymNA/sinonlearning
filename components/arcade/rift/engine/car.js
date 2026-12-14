// The hero car, built in code (original design): a lofted fastback body with flared fenders and cut wheel arches,
// wraparound glass, LED light strips, full-width tail bar, splitter, side skirts, diffuser and a rear wing.
// Each car = 5 draw calls (paint, glass, trim, head lights, tail lights). Wheels for ALL cars are 4 instanced meshes.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CAR } from "../../../../arcade-server/rift/config.mjs";

const L = 4.5,
  HL = L / 2,
  TRACKW = 0.84; // wheel centre x
let WR = 0.34; // wheel radius (the real car model sets its own)
export const WHEELS = [
  { x: TRACKW, z: CAR.a, front: true },
  { x: -TRACKW, z: CAR.a, front: true },
  { x: TRACKW + 0.02, z: -CAR.b, front: false },
  { x: -TRACKW - 0.02, z: -CAR.b, front: false },
];

// The real car model (carModel.js), when loaded. Without it every car falls back to the procedural body below.
let template = null;
export const hasRealCar = () => !!template;
// Body bounds for the livery shader (car space: +z forward, y up, x across).
let paintBox = { min: new T.Vector3(-0.98, 0.1, -2.25), max: new T.Vector3(0.98, 1.3, 2.25) };
export function applyCarTemplate(t) {
  template = t;
  if (!t) return;
  paintBox = { min: t.box.min.clone(), max: t.box.max.clone() };
  WR = t.radius;
  t.wheels.forEach((w, i) => Object.assign(WHEELS[i], w));
}

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Piecewise-smooth curve through [t, value] knots.
function curve(knots) {
  return (t) => {
    if (t <= knots[0][0]) return knots[0][1];
    for (let i = 1; i < knots.length; i++)
      if (t <= knots[i][0]) {
        const [t0, v0] = knots[i - 1],
          [t1, v1] = knots[i];
        const f = (t - t0) / (t1 - t0);
        return lerp(v0, v1, f * f * (3 - 2 * f));
      }
    return knots[knots.length - 1][1];
  };
}
const halfW = curve([[0, 0.8], [0.04, 0.9], [0.14, 0.985], [0.3, 0.955], [0.5, 0.93], [0.7, 0.955], [0.84, 0.95], [0.95, 0.86], [1, 0.72]]);
const belt = curve([[0, 0.79], [0.08, 0.83], [0.24, 0.85], [0.42, 0.8], [0.62, 0.74], [0.8, 0.71], [0.93, 0.62], [1, 0.5]]);
const cabin = curve([[0.17, 0], [0.24, 0.12], [0.33, 0.62], [0.42, 0.95], [0.5, 1], [0.56, 0.97], [0.65, 0.55], [0.73, 0.05], [0.76, 0]]);
const ROOF = 1.2,
  CW = 0.69;
const tOf = (z) => (z + HL) / L;
const AXLES = WHEELS.slice(0, 1).concat(WHEELS.slice(2, 3)).map((w) => tOf(w.z));
// Fender bulge near each axle (0..1).
const bulge = (t) => Math.max(...AXLES.map((a) => Math.exp(-((((t - a) * L) / 0.62) ** 2))));
function bottomAt(t) {
  const z = t * L - HL;
  let y = 0.2;
  for (const w of WHEELS.slice(0, 1).concat(WHEELS.slice(2, 3))) {
    const dz = z - w.z,
      R = 0.41;
    if (Math.abs(dz) < R) y = Math.max(y, WR + Math.sqrt(R * R - dz * dz) + 0.01);
  }
  return y;
}

// Half cross-section control points, bottom centre -> top centre.
function section(t) {
  const b = bulge(t);
  const hw = halfW(t) + 0.035 * b,
    yb = bottomAt(t),
    yl = belt(t) + 0.05 * b,
    c = cabin(t),
    h = yl - yb;
  const top = lerp(yl + 0.1, ROOF, c);
  return [
    [0, yb + 0.02],
    [hw * 0.84, yb],
    [hw * 0.975, yb + 0.22 * h],
    [hw, yb + 0.58 * h],
    [hw * 0.985, yl - 0.06 * h],
    [lerp(hw * 0.9, CW, c), yl + 0.025],
    [lerp(hw * 0.56, CW * 0.8, c), lerp(yl + 0.085, top - 0.05, c)],
    [0, top],
  ];
}
// Smooth a section through its control points with a FIXED number of samples per segment, so the same index means the
// same place on every station (arc-length resampling slides points around and ripples the reflections).
const SEG = [2, 2, 3, 2, 1, 3, 4];
function resample(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = SEG[i];
    for (let k = 0; k < n; k++) {
      const s = k / n,
        s2 = s * s,
        s3 = s2 * s;
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * s + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * s2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * s3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function body() {
  const NS = 90,
    M = SEG.reduce((a, b) => a + b, 1); // stations, points per half section
  const rings = [],
    glassV = [];
  for (let i = 0; i <= NS; i++) {
    const t = i / NS,
      z = t * L - HL;
    // Round the nose and tail in plan view by pulling the end stations in.
    const half = resample(section(t));
    const ring = [];
    for (let j = M - 1; j > 0; j--) ring.push([-half[j][0], half[j][1], z]);
    for (let j = 0; j < M; j++) ring.push([half[j][0], half[j][1], z]);
    rings.push(ring);
    const c = cabin(t);
    glassV.push(ring.map((p, j) => {
      const u = Math.abs(j - (M - 1)) / (M - 1); // 0 bottom centre .. 1 top centre
      const side = u > 0.6 && u < 0.84 && c > 0.6;
      const screen = u >= 0.84 && c > 0.05 && (t > 0.585 || (t < 0.405 && t > 0.2));
      return side || screen ? 1 : 0;
    }));
  }
  // Nose/tail rounding: ease z of end rings.
  const pos = [],
    uv = [],
    glassFlag = [];
  const R = rings[0].length;
  rings.forEach((ring, i) => {
    const t = i / NS;
    ring.forEach((p, j) => {
      let [x, y, z] = p;
      if (t > 0.9) z -= ((t - 0.9) / 0.1) ** 2 * 0.17 * (Math.abs(x) / 0.9) ** 2;
      if (t < 0.06) z += ((0.06 - t) / 0.06) ** 2 * 0.08 * (Math.abs(x) / 0.9) ** 2;
      pos.push(x, y, z);
      uv.push(0.01, 0.01);
      glassFlag.push(glassV[i][j]);
    });
  });
  const paint = [],
    glass = [],
    under = [];
  const P = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
  for (let i = 0; i < NS; i++)
    for (let j = 0; j < R - 1; j++) {
      const a = i * R + j,
        b = a + 1,
        c = a + R,
        d = c + 1;
      const g = glassFlag[a] + glassFlag[b] + glassFlag[c] + glassFlag[d] >= 3;
      // Faces that look down (floor, arch liners) are dark trim, not paint.
      const [pa, pb, pc] = [P(a), P(b), P(c)];
      const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2], vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1;
      (g ? glass : ny / nl < -0.3 ? under : paint).push(a, b, c, b, d, c);
    }
  // End caps (fan from the section centroid).
  for (const [ri, flip] of [[0, true], [NS, false]]) {
    const base = ri * R;
    let cx = 0,
      cy = 0,
      cz = 0;
    for (let j = 0; j < R; j++) (cx += pos[(base + j) * 3]), (cy += pos[(base + j) * 3 + 1]), (cz += pos[(base + j) * 3 + 2]);
    const ci = pos.length / 3;
    pos.push(cx / R, cy / R, cz / R);
    uv.push(0.01, 0.01);
    for (let j = 0; j < R - 1; j++) paint.push(...(flip ? [ci, base + j + 1, base + j] : [ci, base + j, base + j + 1]));
    paint.push(...(flip ? [ci, base, base + R - 1] : [ci, base + R - 1, base]));
  }
  const mk = (idx) => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g.toNonIndexed();
  };
  return { paint: mk(paint), glass: mk(glass), under: mk(under) };
}

const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const g = new T.BoxGeometry(w, h, d);
  g.rotateX(rx);
  g.rotateY(ry);
  g.rotateZ(rz);
  g.translate(x, y, z);
  return g.toNonIndexed();
};
const cyl = (r1, r2, h, x, y, z, rx = 0, ry = 0, rz = 0, seg = 16) => {
  const g = new T.CylinderGeometry(r1, r2, h, seg);
  g.rotateX(rx);
  g.rotateY(ry);
  g.rotateZ(rz);
  g.translate(x, y, z);
  return g.toNonIndexed();
};
const strip = (pts, w) => {
  // A thin flat ribbon through 3D points (light strips), width w, facing outward (+normal guessed from x/z).
  const pos = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const up = [0, w / 2, 0];
    const q = [
      [a[0] - up[0], a[1] - up[1], a[2]],
      [b[0] - up[0], b[1] - up[1], b[2]],
      [b[0] + up[0], b[1] + up[1], b[2]],
      [a[0] + up[0], a[1] + up[1], a[2]],
    ];
    pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
    pos.push(...q[0], ...q[2], ...q[1], ...q[0], ...q[3], ...q[2]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0.01), 2));
  g.computeVertexNormals();
  return g;
};

let shared = null;
function sharedGeometry() {
  if (shared) return shared;
  const { paint, glass, under } = body();
  // Details are placed by raycasting onto the finished body, so nothing floats or sinks.
  const probe = new T.Mesh(mergeGeometries([paint, glass, under].map(plain)), new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const rc = new T.Raycaster();
  const hit = (o, d) => {
    rc.set(new T.Vector3(...o), new T.Vector3(...d).normalize());
    const h = rc.intersectObject(probe)[0];
    return h ? h.point : null;
  };
  const front = (x, y) => hit([x, y, 4], [0, 0, -1])?.z ?? HL;
  const rear = (x, y) => hit([x, y, -4], [0, 0, 1])?.z ?? -HL;
  const top = (x, z) => hit([x, 3, z], [0, -1, 0])?.y ?? 0.9;
  const side = (y, z) => hit([3, y, z], [-1, 0, 0])?.x ?? 0.95;
  const p = [paint],
    gl = [glass],
    trim = [under],
    head = [],
    tail = [];
  // Rear wing: two swan-neck pylons standing on the deck and a cambered blade.
  const deck = Math.max(top(0.5, -1.92), top(-0.5, -1.92));
  for (const s of [-1, 1]) trim.push(box(0.045, 0.26, 0.22, s * 0.5, deck + 0.1, -1.95, 0.25));
  const blade = new T.BoxGeometry(1.66, 0.03, 0.36, 1, 1, 6);
  const bp = blade.getAttribute("position");
  for (let i = 0; i < bp.count; i++) bp.setY(i, bp.getY(i) + 0.035 * Math.cos((bp.getZ(i) / 0.36) * Math.PI));
  blade.computeVertexNormals();
  blade.rotateX(-0.1);
  blade.translate(0, deck + 0.25, -2.0);
  p.push(blade.toNonIndexed());
  for (const s of [-1, 1]) trim.push(box(0.025, 0.17, 0.42, s * 0.84, deck + 0.24, -2.0));
  // Splitter, side skirts, diffuser with fins, grille, intakes, exhaust tips, mirrors.
  const nose = front(0, 0.24);
  trim.push(box(1.56, 0.035, 0.3, 0, 0.175, nose - 0.08));
  for (const s of [-1, 1]) trim.push(box(0.06, 0.08, 1.9, s * (side(0.27, 0) - 0.01), 0.23, -0.1));
  const tailZ = rear(0, 0.32);
  trim.push(box(1.42, 0.05, 0.42, 0, 0.24, tailZ + 0.12, -0.28));
  for (let i = -3; i <= 3; i++) trim.push(box(0.018, 0.08, 0.34, i * 0.19, 0.27, tailZ + 0.1, -0.28));
  trim.push(box(0.9, 0.14, 0.12, 0, 0.36, front(0, 0.36) - 0.04, -0.15));
  for (const s of [-1, 1]) trim.push(box(0.3, 0.09, 0.12, s * 0.6, 0.31, front(s * 0.6, 0.31) - 0.04, 0, s * 0.3));
  for (const s of [-1, 1]) for (const k of [0, 1]) trim.push(cyl(0.048, 0.048, 0.14, s * (0.32 + k * 0.12), 0.33, rear(s * (0.32 + k * 0.12), 0.33) - 0.02, Math.PI / 2));
  for (const s of [-1, 1]) {
    const mz = 0.62,
      my = belt(tOf(mz)) + 0.07,
      mx = side(my - 0.02, mz);
    trim.push(box(0.08, 0.025, 0.05, s * (mx + 0.02), my - 0.01, mz));
    p.push(box(0.13, 0.075, 0.1, s * (mx + 0.08), my + 0.01, mz - 0.02, 0, s * 0.12));
  }
  // Lights follow the body: LED eyes + DRL hooks at the nose, full-width bar and blades at the tail.
  const eye = (y, xs, out) => xs.map((x) => [x, y, front(x, y) + out]);
  for (const s of [-1, 1]) {
    head.push(strip(eye(0.6, [0.32, 0.45, 0.58, 0.7, 0.79].map((x) => s * x), 0.012), 0.05));
    head.push(strip(eye(0.53, [0.5, 0.62, 0.74].map((x) => s * x), 0.012), 0.022));
  }
  const bar = (y, xs) => xs.map((x) => [x, y, rear(x, y) - 0.012]);
  tail.push(strip(bar(0.77, [-0.84, -0.6, -0.3, 0, 0.3, 0.6, 0.84]), 0.04));
  for (const s of [-1, 1]) tail.push(strip(bar(0.69, [0.58, 0.72, 0.84].map((x) => s * x)), 0.06));
  const merge = (list) => mergeGeometries(list.map(plain));
  shared = { paint: merge(p), glass: merge(gl), trim: merge(trim), head: merge(head), tail: merge(tail) };
  return shared;
}
function plain(g) {
  g = g.index ? g.toNonIndexed() : g;
  if (!g.getAttribute("normal")) g.computeVertexNormals();
  const out = new T.BufferGeometry();
  out.setAttribute("position", g.getAttribute("position"));
  out.setAttribute("normal", g.getAttribute("normal"));
  out.setAttribute("uv", g.getAttribute("uv") ?? new T.Float32BufferAttribute(new Array(g.getAttribute("position").count * 2).fill(0.01), 2));
  return out;
}

// Liveries, painted in the shader (no extra geometry or textures). Works on any body via its bounding box:
// 0 plain, 1 twin stripes, 2 side bolt, 3 flames, 4 checker hood, 5 roundel, 6 two-tone.
const LIVERY_GLSL = `
  vec3 bmin = uBoxMin, bmax = uBoxMax;
  float len = bmax.z - bmin.z, hgt = bmax.y - bmin.y;
  float f = (vLocal.z - bmin.z) / len, hy = (vLocal.y - bmin.y) / hgt, ax = abs(vLocal.x);
  float sideF = smoothstep(0.45, 0.8, abs(vSideN)), topF = smoothstep(0.35, 0.55, vUp);
  float st = 0.0; vec3 lc = stripe;
  if (livery > 0.5 && livery < 1.5) st = step(0.09, ax) * step(ax, 0.2) * topF;
  else if (livery < 2.5 && livery > 1.5) { float zz = hy - (0.43 + 0.13 * abs(fract(f * 4.0) * 2.0 - 1.0)); st = step(0.0, zz) * step(zz, 0.075) * sideF * step(0.08, f) * step(f, 0.94); }
  else if (livery < 3.5 && livery > 2.5) {
    float h = 0.62 * smoothstep(0.3, 0.92, f) + 0.07 * sin(f * 48.0 + hy * 9.0);
    st = step(hy, h) * step(0.14, hy) * sideF * step(0.3, f);
    lc = mix(vec3(1.0, 0.82, 0.12), stripe, smoothstep(0.0, 0.9, hy / max(h, 0.01)));
  }
  else if (livery < 4.5 && livery > 3.5) { float c = mod(floor(vLocal.x / 0.16) + floor(vLocal.z / 0.16), 2.0); st = topF * step(0.7, f) * step(f, 0.97); lc = mix(stripe, vec3(0.94), c); }
  else if (livery < 5.5 && livery > 4.5) { float d = length(vec2(vLocal.z - (bmin.z + len * 0.47), vLocal.y - (bmin.y + hgt * 0.42))); st = step(d, 0.3) * sideF; lc = mix(stripe, vec3(0.95), step(d, 0.24) - step(d, 0.12)); }
  else if (livery > 5.5) { st = step(hy, 0.4); lc = mix(stripe, vec3(0.92), step(0.375, hy)); }
  diffuseColor.rgb = mix(diffuseColor.rgb, lc, st);`;
export const FINISHES = { gloss: "Gloss", chrome: "Chrome", matte: "Matte", pearl: "Pearl" };
function finishOf(m, finish, tier) {
  const phys = m.isMeshPhysicalMaterial;
  if (finish === "chrome") Object.assign(m, { metalness: 1, roughness: 0.07, envMapIntensity: 1.25 }), phys && (m.clearcoat = 0.4);
  else if (finish === "matte") Object.assign(m, { metalness: 0.15, roughness: 0.62, envMapIntensity: 0.7 }), phys && (m.clearcoat = 0);
  else if (finish === "pearl") Object.assign(m, { metalness: 0.35, roughness: 0.3, envMapIntensity: 1.05 }), phys && Object.assign(m, { clearcoat: 1, iridescence: tier >= 2 ? 0.7 : 0, iridescenceIOR: 1.6 });
  else if (phys) Object.assign(m, { metalness: 0.2, roughness: 0.42, clearcoat: 1, envMapIntensity: 0.95, iridescence: 0 });
  else Object.assign(m, { metalness: 0.25, roughness: 0.32, envMapIntensity: 1 });
  m.needsUpdate = true;
}
function paintMaterial(color, stripe, tier, livery = 1, finish = "gloss") {
  const m =
    tier >= 1
      ? new T.MeshPhysicalMaterial({ color, metalness: 0.2, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.95 })
      : new T.MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.32, envMapIntensity: 1 });
  const damage = { value: 0 }; // 0 clean .. 1 battered: scuffs and grime from wall hits and contact
  const u = { stripe: { value: new T.Color(stripe) }, livery: { value: livery }, uBoxMin: { value: paintBox.min }, uBoxMax: { value: paintBox.max } };
  m.userData.damage = damage;
  m.userData.livery = u;
  m.userData.finish = finish;
  if (finish !== "gloss") finishOf(m, finish, tier);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { damage });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLocal; varying float vUp; varying float vSideN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocal = position; vUp = normal.y; vSideN = normal.x;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLocal; varying float vUp; varying float vSideN; uniform vec3 stripe; uniform float damage; uniform float livery; uniform vec3 uBoxMin; uniform vec3 uBoxMax;\nfloat dh(vec3 p){return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);}")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n" + LIVERY_GLSL + "\n// scuffs: horizontal scratch streaks on the flanks and nose, plus grime low down\nfloat side = 1.0 - abs(vUp);\nfloat sc = step(1.0 - damage * 0.42, dh(floor(vLocal * vec3(9.0, 70.0, 2.2)))) * side;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.57), sc * 0.75);\ndiffuseColor.rgb *= 1.0 - damage * 0.35 * smoothstep(0.75, 0.2, vLocal.y) * side;",
      );
  };
  m.customProgramCacheKey = () => "riftpaint" + tier;
  return m;
}
/** Repaint an existing paint material in place: colour, livery colour/pattern and finish. */
export function repaint(m, { color, stripe, livery, finish }, tier) {
  if (color != null) m.color.setHex(color);
  const u = m.userData.livery;
  if (u && stripe != null) u.stripe.value.setHex(stripe);
  if (u && livery != null) u.livery.value = livery;
  if (finish && finish !== m.userData.finish) {
    m.userData.finish = finish;
    finishOf(m, finish, tier);
  }
}

// Body styles share the one car model: proportions follow the physics (wheelbase), plus fitted parts.
// rally: shorter and taller, raised, roof light pod, mud flaps and a skid plate. muscle: longer, wider and lower,
// hood scoop, rear wing and side pipes.
export const BODY_LOOK = {
  gt: { scale: [1, 1, 1], lift: 0 },
  rally: { scale: [0.96, 1.07, 0.92], lift: 0.06 },
  muscle: { scale: [1.05, 0.95, 1.055], lift: -0.01 },
};
const partMats = {};
function bodyParts(id, tier) {
  const g = new T.Group();
  if (id === "gt") return g;
  const b = paintBox,
    hw = b.max.x,
    top = b.max.y,
    len = b.max.z - b.min.z;
  const black = (partMats.black ??= new T.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.55, metalness: 0.2 }));
  const chrome = (partMats.chrome ??= new T.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.12, metalness: 1 }));
  const lamp = (partMats.lamp ??= new T.MeshBasicMaterial({ color: new T.Color(3.5, 3.3, 2.6), toneMapped: false }));
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = tier >= 2;
    g.add(m);
    return m;
  };
  if (id === "rally") {
    // roof light pod with four lamps, near the front of the roof
    const zr = b.min.z + len * 0.5;
    add(new T.BoxGeometry(1.0, 0.11, 0.18), black, 0, top + 0.06, zr);
    for (let i = 0; i < 4; i++) add(new T.CircleGeometry(0.06, 14), lamp, (i - 1.5) * 0.24, top + 0.06, zr + 0.092);
    for (const sx of [-1, 1]) {
      add(new T.BoxGeometry(0.05, 0.14, 0.05), black, sx * 0.4, top - 0.02, zr - 0.02);
      add(new T.BoxGeometry(0.3, 0.26, 0.02), black, sx * WHEELS[2].x, 0.2, WHEELS[2].z - 0.5); // mud flaps
    }
    add(new T.BoxGeometry(1.2, 0.05, 0.5), chrome, 0, 0.14, b.max.z - 0.45); // skid plate
  } else if (id === "muscle") {
    const zh = b.min.z + len * 0.8;
    add(new T.BoxGeometry(0.5, 0.14, 0.62), black, 0, b.min.y + (top - b.min.y) * 0.66, zh); // hood scoop
    const wingZ = b.min.z + 0.28,
      wingY = b.min.y + (top - b.min.y) * 0.84;
    add(new T.BoxGeometry(1.5, 0.035, 0.32), black, 0, wingY, wingZ, -0.12);
    for (const sx of [-1, 1]) {
      add(new T.BoxGeometry(0.04, 0.2, 0.12), black, sx * 0.52, wingY - 0.1, wingZ + 0.04);
      add(new T.CylinderGeometry(0.045, 0.045, 1.3, 10), chrome, sx * (hw + 0.02), 0.27, 0.1, Math.PI / 2); // side pipes
    }
  }
  return g;
}
const darkTrim = new T.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.5, metalness: 0.3 });
const glassMat = (tier) =>
  tier >= 1 ? new T.MeshPhysicalMaterial({ color: 0x06080a, roughness: 0.03, metalness: 0, clearcoat: 1, envMapIntensity: 1.6 }) : new T.MeshStandardMaterial({ color: 0x07090b, roughness: 0.05, metalness: 0.6 });
const headMat = new T.MeshBasicMaterial({ color: new T.Color(4, 4, 3.8), toneMapped: false, side: T.DoubleSide });

// Soft contact shadow under every car (all tiers): grounds the car even without shadow maps.
let blobTex = null;
function blob() {
  if (!blobTex) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    // Rounded-box falloff (not a radial blob): dark under the whole footprint, soft just past the edges, so the
    // car sits on the road instead of hovering over a smudge.
    const img = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const u = Math.abs((x + 0.5) / 64 - 1),
          v = Math.abs((y + 0.5) / 64 - 1);
        const dx = Math.max(u - 0.6, 0),
          dy = Math.max(v - 0.72, 0);
        const d = Math.hypot(dx, dy) - 0.06 + Math.min(Math.max(u - 0.6, v - 0.72), 0);
        const t = Math.min(1, Math.max(0, (d + 0.12) / 0.4));
        img.data[(y * 128 + x) * 4 + 3] = Math.round(235 * (1 - t * t * (3 - 2 * t)) * (0.85 + 0.15 * (1 - v)));
      }
    g.putImageData(img, 0, 0);
    blobTex = new T.CanvasTexture(c);
  }
  const m = new T.Mesh(new T.PlaneGeometry(3.1, 6.2), new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 1;
  return m;
}

/** A car: { root (world placement), body (pitch/roll), tail material (brake lights), update(state) }. */
// Real model: shared merged geometry per material, per-car paint / roof / tail-light materials.
const accentMat = (tier) =>
  tier >= 1 ? new T.MeshPhysicalMaterial({ color: 0x111214, metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06 }) : new T.MeshStandardMaterial({ color: 0x111214, metalness: 0.3, roughness: 0.35 });
let sharedAccent = null,
  sharedSignal = null,
  sharedGlass = null;
function makeRealCar(color, stripe, tier, livery, finish) {
  const root = new T.Group(),
    bodyG = new T.Group();
  root.add(bodyG);
  const tailMat = new T.MeshBasicMaterial({ color: new T.Color(1.6, 0.05, 0.03), toneMapped: false });
  sharedAccent ??= accentMat(tier);
  sharedSignal ??= new T.MeshBasicMaterial({ color: new T.Color(1.4, 0.55, 0.05), toneMapped: false });
  sharedGlass ??=
    tier >= 2
      ? new T.MeshPhysicalMaterial({ color: 0x0b0f13, roughness: 0.04, metalness: 0, clearcoat: 1, envMapIntensity: 1.5, transparent: true, opacity: 0.82 })
      : glassMat(tier);
  const roofMat = paintMaterial(stripe, stripe, tier, 0);
  for (const part of template.body) {
    const mat = { paint: null, accent: sharedAccent, roof: roofMat, glass: sharedGlass, head: headMat, tail: tailMat, signal: sharedSignal }[part.role] ?? part.mat;
    const mesh = new T.Mesh(part.geo, part.role === "paint" ? paintMaterial(color, stripe, tier, livery, finish) : mat);
    if (part.role === "paint" || part.role === "accent" || part.role === "roof") {
      mesh.castShadow = tier >= 1;
      mesh.receiveShadow = tier >= 2;
    }
    if (part.role === "glass") mesh.renderOrder = 1;
    bodyG.add(mesh);
  }
  const meshes = [...bodyG.children];
  const shadow = blob();
  root.add(shadow);
  return {
    root,
    body: bodyG,
    shadow,
    tailMat,
    ...bodyStyle(root, bodyG, tier),
    setDamage(v) {
      meshes[0].material.userData.damage.value = v;
    },
    setBrake(on) {
      tailMat.color.setRGB(on ? 5 : 1.6, on ? 0.12 : 0.05, on ? 0.08 : 0.03);
    },
    setRoof(c) {
      roofMat.color.setHex(c);
    },
  };
}

// setBody(id): proportions, ride height and fitted parts; wheels follow via root.userData.ws.
function bodyStyle(root, bodyG, tier) {
  let parts = null;
  root.userData.ws = { x: 1, z: 1 };
  return {
    setBody(id) {
      const look = BODY_LOOK[id] ?? BODY_LOOK.gt;
      bodyG.scale.set(...look.scale);
      bodyG.position.y = look.lift;
      root.userData.ws = { x: look.scale[0], z: look.scale[2] };
      if (parts) bodyG.remove(parts);
      parts = bodyParts(id, tier);
      bodyG.add(parts);
    },
  };
}

export function makeCarMesh({ color = 0xd8261c, stripe = 0xf3f0ea, tier = 2, livery = template ? 0 : 1, finish = "gloss" } = {}) {
  if (template) return makeRealCar(color, stripe, tier, livery, finish);
  const geo = sharedGeometry();
  const root = new T.Group(),
    bodyG = new T.Group();
  root.add(bodyG);
  const tailMat = new T.MeshBasicMaterial({ color: new T.Color(1.6, 0.05, 0.03), toneMapped: false, side: T.DoubleSide });
  const meshes = [
    new T.Mesh(geo.paint, paintMaterial(color, stripe, tier, livery, finish)),
    new T.Mesh(geo.glass, glassMat(tier)),
    new T.Mesh(geo.trim, darkTrim),
    new T.Mesh(geo.head, headMat),
    new T.Mesh(geo.tail, tailMat),
  ];
  for (const m of meshes.slice(0, 3)) {
    m.castShadow = tier >= 1;
    m.receiveShadow = tier >= 2;
  }
  bodyG.add(...meshes);
  const shadow = blob();
  root.add(shadow);
  return {
    root,
    body: bodyG,
    shadow,
    tailMat,
    ...bodyStyle(root, bodyG, tier),
    setDamage(v) {
      meshes[0].material.userData.damage.value = v;
    },
    setBrake(on) {
      tailMat.color.setRGB(on ? 5 : 1.6, on ? 0.12 : 0.05, on ? 0.08 : 0.03);
    },
  };
}

const ONE = { x: 1, z: 1 };
/* ---------- Wheels for every car: 4 instanced meshes (tyre, rim, disc, caliper) ---------- */
function tyreGeometry() {
  const pts = [];
  const w = 0.14,
    r0 = 0.235,
    r1 = WR;
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    pts.push(new T.Vector2(r1 - 0.045 + Math.sin(a) * 0.045, -w + (1 - Math.cos(a)) * w));
  }
  pts.unshift(new T.Vector2(r0, -w));
  pts.push(new T.Vector2(r0, w));
  const g = new T.LatheGeometry(pts, 40);
  g.rotateZ(Math.PI / 2);
  return g;
}
function rimGeometry() {
  const parts = [];
  const barrel = new T.CylinderGeometry(0.235, 0.235, 0.24, 32, 1, true);
  barrel.rotateZ(Math.PI / 2);
  parts.push(barrel.toNonIndexed());
  const lip = new T.TorusGeometry(0.232, 0.012, 6, 32);
  lip.rotateY(Math.PI / 2);
  lip.translate(0.12, 0, 0);
  parts.push(lip.toNonIndexed());
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const sp = new T.BoxGeometry(0.03, 0.2, 0.034);
    sp.translate(0, 0.125, 0);
    sp.rotateY(0.18 * (i % 2 ? 1 : -1));
    sp.rotateX(a);
    sp.translate(0.1, 0, 0);
    parts.push(sp.toNonIndexed());
  }
  const hub = new T.CylinderGeometry(0.05, 0.06, 0.06, 12);
  hub.rotateZ(Math.PI / 2);
  hub.translate(0.11, 0, 0);
  parts.push(hub.toNonIndexed());
  return mergeGeometries(parts.map((g) => {
    const o = new T.BufferGeometry();
    o.setAttribute("position", g.getAttribute("position"));
    o.setAttribute("normal", g.getAttribute("normal"));
    return o;
  }));
}

function realWheels(count, tier) {
  const n = count * 4;
  const parts = template.wheel.map((p) => {
    const m = new T.InstancedMesh(p.geo, p.mat, n);
    m.castShadow = tier >= 2;
    m.frustumCulled = false;
    return { m, spin: p.spin };
  });
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    qs = new T.Quaternion(),
    ax = new T.Vector3(1, 0, 0),
    up = new T.Vector3(0, 1, 0),
    v = new T.Vector3(),
    one = new T.Vector3(1, 1, 1),
    flip = new T.Quaternion().setFromAxisAngle(up, Math.PI),
    still = new T.Quaternion();
  return {
    meshes: parts.map((p) => p.m),
    set(k, car, root) {
      WHEELS.forEach((w, i) => {
        const id = k * 4 + i;
        const ws = root.userData.ws ?? ONE;
        v.set(w.x * ws.x, WR + Math.min(0.05, Math.max(-0.05, car.y - root.position.y)), w.z * ws.z).applyMatrix4(root.matrixWorld);
        q.copy(root.quaternion);
        if (w.front) q.multiply(qs.setFromAxisAngle(up, car.steer));
        if (w.x < 0) q.multiply(flip);
        still.copy(q);
        q.multiply(qs.setFromAxisAngle(ax, w.x < 0 ? -car.spin : car.spin));
        for (const p of parts) p.m.setMatrixAt(id, m4.compose(v, p.spin ? q : still, one));
      });
    },
    commit() {
      for (const p of parts) p.m.instanceMatrix.needsUpdate = true;
    },
    hide(k) {
      m4.makeScale(0, 0, 0);
      for (let i = 0; i < 4; i++) for (const p of parts) p.m.setMatrixAt(k * 4 + i, m4);
    },
  };
}

export function makeWheels(count, tier) {
  if (template) return realWheels(count, tier);
  const rubber = new T.MeshStandardMaterial({ color: 0x121212, roughness: 0.85, metalness: 0 });
  const alloy = new T.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.28, metalness: 1, envMapIntensity: 1.3 });
  const discM = new T.MeshStandardMaterial({ color: 0x6d6a66, roughness: 0.35, metalness: 1 });
  const calM = new T.MeshStandardMaterial({ color: 0xd2a20e, roughness: 0.4, metalness: 0.2 });
  const disc = new T.CylinderGeometry(0.19, 0.19, 0.03, 24);
  disc.rotateZ(Math.PI / 2);
  const cal = new T.BoxGeometry(0.06, 0.16, 0.1);
  cal.translate(0.03, 0.13, 0.04);
  const n = count * 4;
  const meshes = [new T.InstancedMesh(tyreGeometry(), rubber, n), new T.InstancedMesh(rimGeometry(), alloy, n), new T.InstancedMesh(disc, discM, n), new T.InstancedMesh(cal, calM, n)];
  for (const m of meshes) {
    m.castShadow = tier >= 2;
    m.frustumCulled = false;
  }
  const m4 = new T.Matrix4(),
    q = new T.Quaternion(),
    qs = new T.Quaternion(),
    ax = new T.Vector3(1, 0, 0),
    up = new T.Vector3(0, 1, 0),
    v = new T.Vector3(),
    one = new T.Vector3(1, 1, 1),
    flip = new T.Quaternion().setFromAxisAngle(up, Math.PI);
  return {
    meshes,
    /** k = car slot; car = physics state; root = the car's root Object3D (already placed). */
    set(k, car, root) {
      WHEELS.forEach((w, i) => {
        const id = k * 4 + i;
        const ws = root.userData.ws ?? ONE;
        v.set(w.x * ws.x, WR + Math.min(0.05, Math.max(-0.05, car.y - root.position.y)), w.z * ws.z).applyMatrix4(root.matrixWorld);
        q.copy(root.quaternion);
        if (w.front) q.multiply(qs.setFromAxisAngle(up, car.steer));
        const left = w.x < 0;
        if (left) q.multiply(flip);
        const caliper = q.clone();
        q.multiply(qs.setFromAxisAngle(ax, left ? -car.spin : car.spin));
        m4.compose(v, q, one);
        meshes[0].setMatrixAt(id, m4);
        meshes[1].setMatrixAt(id, m4);
        meshes[2].setMatrixAt(id, m4);
        m4.compose(v, caliper, one);
        meshes[3].setMatrixAt(id, m4);
      });
    },
    commit() {
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    },
    hide(k) {
      m4.makeScale(0, 0, 0);
      for (let i = 0; i < 4; i++) for (const m of meshes) m.setMatrixAt(k * 4 + i, m4);
    },
  };
}
