// The outlines of things.ts given depth: turned, sawn, carved and painted. One
// mesh for each piece, with its paint, shine and roughness kept in the points.
import * as THREE from "three";
import { mergeGeometries, mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { BASE, lighter, mould } from "./own.ts";
import { between, folk, sawAt, thingFrom, thingOf } from "./things.ts";

const TAU = Math.PI * 2, rgb = new Map();
export const paint = (hex) => { if (!rgb.has(hex)) rgb.set(hex, new THREE.Color(hex).toArray()); return rgb.get(hex); };
const roll = (x, y, z) => { let h = (Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 73856093)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const noise = (x, y, z) => {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)], s = (t) => t * t * (3 - 2 * t), [u, v, w] = [s(x - i), s(y - j), s(z - k)];
  let n = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) n += roll(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  return n * 2 - 1;
};
const GOLD = new Set(["#E7B33C", "#F5D27A", "#EDB92E", "#F7D980", "#C9921D"]), GLASS = new Set(["#BFE3EE", "#7CC8F2"]), CRUMB = new Set(["#F6E3BA", "#7F4630", "#E8B574", "#F3DDAE", "#F4E4B4"]);
const DULL = new Set(["#3B8CBD", "#79BDD8", "#BFE1EE", "#F0DBA4", "#8FB96A", "#E6C684", "#EDF3F6", "#A9B96E", "#33241C", "#46332A", "#5A3320"]); // hair takes no shine
const finish = (color) => (GOLD.has(color) ? 1 : GLASS.has(color) ? 0.5 : DULL.has(color) ? 0.12 : 0); // 1: metal, one half: glass

export class Bench {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; }
  tri(p, n, color, bump = 0, m) {
    const c = paint(color), shine = finish(color);
    for (let i = 0; i < p.length; i += 3) {
      let [x, y, z, nx, ny, nz] = [p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]];
      if (m) { const v = new THREE.Vector3(x, y, z).applyMatrix4(m), w = new THREE.Vector3(nx, ny, nz).transformDirection(m); [x, y, z, nx, ny, nz] = [v.x, v.y, v.z, w.x, w.y, w.z]; }
      this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.s.push(shine, bump);
    }
  }
  geometry(g, color, m, bump = 0) { const q = g.index ? g.toNonIndexed() : g; this.tri(q.attributes.position.array, q.attributes.normal.array, color, bump, m); return this; }
  done() {
    const g = new THREE.BufferGeometry(), put = (name, a, k) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), k));
    put("position", this.p, 3); put("normal", this.n, 3); put("color", this.c, 3); put("finish", this.s, 2);
    const lean = mergeVertices(g, 1e-4); lean.computeBoundingSphere(); g.dispose();
    return lean;
  }
}
export const move = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

// Turned on a lathe, from one angle to another, and closed where it is cut.
export function lathe(bench, part, a0, a1, m, around = 64) {
  const line = part.line, [cx, cz] = part.at ?? [0, 0], bend = (r, y, a) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    if (part.ruffle) { const k = Math.max(0, Math.min(1, (r - 0.55) / 0.5)); r *= 1 + k * (0.045 * Math.sin(a * 7 + 1) + 0.03 * Math.sin(a * 13)); y += k * k * (0.085 * Math.sin(a * 17 + 1.5 * Math.sin(a * 3)) + 0.03 * Math.sin(a * 29) - 0.05); }
    if (part.corners) { const q = r / Math.max(Math.abs(Math.cos(a + 0.6)), Math.abs(Math.sin(a + 0.6))), over = Math.max(0, q - 1.05); y -= over * 0.95; r = q - over * 0.72; }
    if (part.rough) { const k = 0.045 * part.rough; const d = noise(c * r * 5 + 3, y * 5, s * r * 5 + 9) + 0.6 * noise(c * r * 11, y * 11 + 4, s * r * 11); r += k * d * Math.min(1, r * 2); y += k * 0.7 * d; }
    if (part.zig) y += part.zig * Math.max(0, y - part.zigFrom) * 8 * (Math.abs(((a / TAU) * 5) % 1 - 0.5) * 2);
    return [cx + c * r, y, cz + s * r];
  };
  const n = Math.max(2, Math.ceil(((a1 - a0) / TAU) * around)), edges = line.slice(0, -1).map((p, i) => { const q = line[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; });
  const flow = (i, j) => { const e = edges[i], o = edges[j]; if (!o || e[0] * o[0] + e[1] * o[1] < 0.55) return e; const [x, y] = [e[0] + o[0], e[1] + o[1]], l = Math.hypot(x, y); return [x / l, y / l]; };
  const at = (p, [tx, ty], a) => {
    const P = bend(p[0], p[1], a), e = 0.004, r = Math.max(p[0], 0.012), Q = bend(r + tx * e, p[1] + ty * e, a), O = bend(r, p[1], a), R = bend(r, p[1], a + e), u = [Q[0] - O[0], Q[1] - O[1], Q[2] - O[2]], v = [R[0] - O[0], R[1] - O[1], R[2] - O[2]];
    const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...w) || 1;
    return [P, w.map((x) => x / l)];
  };
  const p = [], nn = [];
  for (let i = 0; i < edges.length; i++) {
    if (line[i][0] < 1e-6 && line[i + 1][0] < 1e-6) continue;
    const lo = flow(i, i - 1), hi = flow(i, i + 1); let last = null;
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n, now = [at(line[i], lo, a), at(line[i + 1], hi, a)];
      if (last) for (const q of [last[0], last[1], now[1], last[0], now[1], now[0]]) { p.push(...q[0]); nn.push(...q[1]); }
      last = now;
    }
  }
  bench.tri(p, nn, part.color, part.rough ? 1 : 0.15, m);
  if (a1 - a0 > TAU - 1e-3) return;
  const flat = line.map(([x, y]) => new THREE.Vector2(x, y)), faces = THREE.ShapeUtils.triangulateShape(flat, []);
  for (const [a, side] of [[a0, 1], [a1, -1]]) {
    const q = [], m2 = [], face = [Math.sin(a) * side, 0, -Math.cos(a) * side];
    for (const f of faces) for (const i of side > 0 === THREE.ShapeUtils.area(flat) < 0 ? f : [f[0], f[2], f[1]]) { q.push(...bend(line[i][0], line[i][1], a)); m2.push(...face); }
    // A cut never faces inwards, whichever way the outline ran.
    for (let i = 0; i < q.length; i += 9) { const [ux, uy, uz, vx, vy, vz] = [q[i + 3] - q[i], q[i + 4] - q[i + 1], q[i + 5] - q[i + 2], q[i + 6] - q[i], q[i + 7] - q[i + 1], q[i + 8] - q[i + 2]]; if ((uy * vz - uz * vy) * face[0] + (ux * vy - uy * vx) * face[2] < 0) for (let k = 0; k < 3; k++) [q[i + 3 + k], q[i + 6 + k]] = [q[i + 6 + k], q[i + 3 + k]]; }
    bench.tri(q, m2, part.inside ?? part.color, CRUMB.has(part.inside) ? 1 : 0.2, m);
  }
}
export const solid = (points, deep, bevel) => {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.002, deep - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3 });
  g.translate(0, 0, -Math.max(0.002, deep - bevel * 2) / 2);
  return toCreasedNormals(g, 0.7);
};
function seeds(bench, part, a0, a1) {
  const dome = part.line, seed = new THREE.SphereGeometry(1, 7, 4), whole = a1 - a0 > TAU - 1e-3;
  for (let i = 0; i < 84; i++) {
    const a = (i * 2.39996) % TAU, r = 0.1 + 0.83 * Math.sqrt((i + 0.5) / 84), gap = 0.055 / r;
    if (!whole && !((a > a0 + gap && a < a1 - gap) || (a + TAU > a0 + gap && a + TAU < a1 - gap))) continue;
    let k = dome.length - 1; while (k > 0 && dome[k - 1][0] < r) k--;
    const [p, q] = [dome[k - 1] ?? dome[k], dome[k]], t = (p[0] - r) / (p[0] - q[0] || 1), y = p[1] + (q[1] - p[1]) * t, up = new THREE.Vector3(Math.cos(a) * (q[1] - p[1]), p[0] - q[0], Math.sin(a) * (q[1] - p[1])).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.7));
    bench.geometry(seed, "#FBEFCB", new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, y + 0.006, Math.sin(a) * r), turn, new THREE.Vector3(0.06, 0.022, 0.034)));
  }
}
const kept = new Map();
export const keep = (key, make) => { let g = kept.get(key); if (g) kept.delete(key); else { g = make(); if (kept.size > 240) { const [old, first] = kept.entries().next().value; first.dispose(); kept.delete(old); } } kept.set(key, g); return g; };

// A thing made from a photo. The picture lies over it as it did over the real
// one; where the saw went through, and round nothing at all, it is plain paint
// (the bottom edge of its picture is kept white for that).
export const WHITE = 1 / 48;
export const ownShape = (o, cut, fine) => keep(`${o.id}:${o.round}:${o.color}:${o.stand}:${fine}:${cut.map((c) => c.toFixed(4))}`, () => {
  const t = thingFrom(o), whole = cut[1] - cut[0] > 0.9995, lo = whole || cut[0] < 0.0005 ? -99 : sawAt(t, cut[0]), hi = whole || cut[1] > 0.9995 ? 99 : sawAt(t, cut[1]), m = mould(o, lo, hi, fine), n = m.cut.length, g = new THREE.BufferGeometry(), inside = paint(lighter(o.color)), color = new Float32Array(n * 3).fill(1), uv = new Float32Array(n * 2), finish = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[i * 2] = m.uv[i * 2]; uv[i * 2 + 1] = m.cut[i] ? WHITE * 0.4 : WHITE + (1 - WHITE) * m.uv[i * 2 + 1]; if (m.cut[i]) { color.set(inside, i * 3); finish[i * 2 + 1] = 0.3; } }
  for (const [name, a, k] of [["position", new Float32Array(m.position), 3], ["normal", new Float32Array(m.normal), 3], ["color", color, 3], ["uv", uv, 2], ["finish", finish, 2]]) g.setAttribute(name, new THREE.BufferAttribute(a, k));
  g.setIndex(m.index);
  if (!o.stand) { g.computeBoundingSphere(); return g; }
  // The base: an oval board under it, sawn where the thing is.
  g.translate(0, BASE.high * 0.72, 0);
  const r = Math.max(...o.line.map((p) => Math.abs(p[0]))) * BASE.wide, side = (k) => { const out = []; for (let i = 0; i <= 28; i++) { const x = Math.max(lo, -r) + ((Math.min(hi, r) - Math.max(lo, -r)) * i) / 28; out.push([x, k * BASE.deep * Math.sqrt(Math.max(0.0004, 1 - (x / r) ** 2))]); } return out; };
  if (Math.min(hi, r) - Math.max(lo, -r) < 0.05) { g.computeBoundingSphere(); return g; }
  const board = solid([...side(-1), ...side(1).reverse()], BASE.high, 0.02), q = board.attributes.position.count, wood = paint("#B98652"); board.rotateX(-Math.PI / 2); board.translate(0, BASE.high / 2, 0);
  const c = new Float32Array(q * 3), v = new Float32Array(q * 2).fill(0.5), f = new Float32Array(q * 2); for (let i = 0; i < q; i++) { c.set(wood, i * 3); v[i * 2 + 1] = WHITE * 0.4; f[i * 2 + 1] = 0.15; }
  board.setAttribute("color", new THREE.BufferAttribute(c, 3)); board.setAttribute("uv", new THREE.BufferAttribute(v, 2)); board.setAttribute("finish", new THREE.BufferAttribute(f, 2));
  const both = mergeGeometries([g.toNonIndexed(), board]); g.dispose(); board.dispose(); both.computeBoundingSphere();
  return both;
});
export const pieceShape = (id, cut) => keep(`${id}:${cut.map((c) => c.toFixed(4))}`, () => {
  const t = thingOf({}, id), bench = new Bench(), whole = cut[1] - cut[0] > 0.9995;
  if (t.cut === "pie") {
    const [a0, a1] = whole ? [0, TAU] : [cut[0] * TAU, cut[1] * TAU];
    for (const p of t.parts) {
      if (p.kind !== "turn") continue;
      if (p.at) { const r = Math.hypot(...p.at), a = Math.atan2(p.at[1], p.at[0]), inside = whole || (r < 0.05 ? cut[1] - cut[0] > 0.5 : [a - TAU, a, a + TAU].some((x) => x > a0 + 0.17 / r && x < a1 - 0.17 / r)); if (inside) lathe(bench, p, 0, TAU, undefined, 20); continue; }
      lathe(bench, p, a0, a1); if (p.seeds) seeds(bench, p, a0, a1);
    }
  } else {
    const [lo, hi] = whole ? [-99, 99] : [cut[0] < 0.0005 ? -99 : sawAt(t, cut[0]), cut[1] > 0.9995 ? 99 : sawAt(t, cut[1])];
    for (const p of t.parts) {
      if (p.kind !== "flat") continue;
      const line = whole ? p.line : between(p.line, lo, hi).filter((q, i, all) => { const o = all[(i + 1) % all.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 1e-4; });
      if (line.length < 3) continue;
      const xs = line.map((q) => q[0]), wide = Math.max(...xs) - Math.min(...xs); if (wide < 0.012) continue;
      const g = solid(line, p.deep, Math.min(0.03, p.deep * 0.28, wide * 0.2)), a = g.attributes, m = move(0, 0, p.z);
      if (whole || !p.inside) { bench.geometry(g, p.color, m); continue; }
      const inner = [[], []], outer = [[], []];
      for (let i = 0; i < a.position.count; i += 3) {
        const x = (a.position.getX(i) + a.position.getX(i + 1) + a.position.getX(i + 2)) / 3, face = Math.abs(a.normal.getX(i)) > 0.9 && (Math.abs(x - lo) < 0.01 || Math.abs(x - hi) < 0.01), to = face ? inner : outer;
        for (let k = i; k < i + 3; k++) { to[0].push(a.position.getX(k), a.position.getY(k), a.position.getZ(k)); to[1].push(a.normal.getX(k), a.normal.getY(k), a.normal.getZ(k)); }
      }
      bench.tri(...outer, p.color, 0, m); bench.tri(...inner, p.inside, 0.3, m);
    }
  }
  return bench.done();
});

const SKINS = ["#EFC6A0", "#8A5A3C", "#D9A273", "#F3D3B4", "#6B4430", "#C98B5E"], HAIR = ["#3A2518", "#1F1714", "#6A3B22", "#C98F3E", "#1B1512", "#4A2E1E"];
const ball = new THREE.SphereGeometry(1, 18, 12), dot = new THREE.SphereGeometry(1, 8, 6);
export const smooth = (points) => { const out = []; for (let i = 0; i < points.length - 1; i++) for (let s = 0; s < 3; s++) { const at = (k) => points[Math.max(0, Math.min(points.length - 1, k))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], t = s / 3; out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); } return [...out, points[points.length - 1]]; };
export function putHat(b, hat, back, top, band) {
  const turned = (line, color, m, more) => lathe(b, { line, color, ...more }, 0, TAU, m, 26);
  if (hat === "chef") turned(smooth([[0, 0.08], [0.15, 0.08], [0.155, 0.1], [0.15, 0.2], [0.2, 0.25], [0.215, 0.33], [0.15, 0.4], [0, 0.42]]), top, back);
  if (hat === "top") { turned([[0, 0.09], [0.24, 0.09], [0.245, 0.105], [0.24, 0.12], [0.155, 0.12], [0.15, 0.36], [0.145, 0.375], [0, 0.375]], top, back); turned([[0.156, 0.12], [0.16, 0.125], [0.158, 0.17], [0.15, 0.172]], band, back); }
  if (hat === "bowler") { turned(smooth([[0, 0.09], [0.21, 0.085], [0.225, 0.11], [0.165, 0.115], [0.155, 0.2], [0.09, 0.255], [0, 0.265]]), top, back); }
  if (hat === "straw") { turned(smooth([[0, 0.085], [0.29, 0.06], [0.3, 0.075], [0.16, 0.115], [0.145, 0.2], [0.08, 0.235], [0, 0.24]]), top, back); turned([[0.158, 0.115], [0.166, 0.12], [0.158, 0.155], [0.15, 0.155]], "#B5452F", back); }
  if (hat === "hard" || hat === "helmet") { turned(smooth([[0, 0.05], [0.175, 0.05], [0.21, 0.055], [0.205, 0.075], [0.178, 0.08], [0.165, 0.16], [0.1, 0.215], [0, 0.23]]), top, back); b.geometry(ball, hat === "hard" ? "#F7F3E9" : "#B5332B", back.clone().multiply(move(0, 0.13, 0, 0.022, hat === "hard" ? 0.108 : 0.15, 0.175))); }
  if (hat === "cap") { turned(smooth([[0, 0.05], [0.168, 0.05], [0.172, 0.08], [0.15, 0.15], [0.085, 0.19], [0, 0.198]]), top, back); b.geometry(ball, top, back.clone().multiply(move(0, 0.066, 0.17, 0.135, 0.016, 0.12, 0.12))); }
  if (hat === "grad") { turned([[0, 0.05], [0.165, 0.05], [0.165, 0.13], [0, 0.13]], top, back); b.geometry(new RoundedBoxGeometry(0.42, 0.024, 0.42, 2, 0.01), top, back.clone().multiply(move(0, 0.145, 0, 1, 1, 1, 0, 0.6, 0))); b.geometry(ball, "#EDB92E", back.clone().multiply(move(0.19, 0.08, 0.1, 0.014, 0.06, 0.014))); }
  if (hat === "helm") { turned(smooth([[0, 0.02], [0.178, 0.02], [0.196, 0.05], [0.186, 0.13], [0.13, 0.2], [0.05, 0.245], [0, 0.25]]), "#A9B3C2", back); b.geometry(new RoundedBoxGeometry(0.035, 0.16, 0.03, 2, 0.01), "#A9B3C2", back.clone().multiply(move(0, 0.0, 0.172, 1, 1, 1, 0.12))); }
  if (hat === "hood") { turned(smooth([[0.14, -0.1], [0.19, -0.02], [0.19, 0.08], [0.14, 0.17], [0.05, 0.235], [0, 0.245]]), top, back.clone().multiply(move(0, 0.01, -0.035, 1, 1, 1, -0.2))); b.geometry(ball, "#D8402F", back.clone().multiply(move(0.12, 0.2, -0.04, 0.012, 0.09, 0.03, 0.3, 0, -0.7))); }
  if (hat === "horns") { turned(smooth([[0, 0.04], [0.22, 0.03], [0.225, 0.05], [0.18, 0.09], [0.16, 0.16], [0.09, 0.215], [0, 0.225]]), top, back); for (const s of [-1, 1]) b.geometry(ball, "#EDB92E", back.clone().multiply(move(s * 0.085, 0.215, 0.13, 0.016, 0.1, 0.018, 0, 0, -s * 0.6))); }
  if (hat === "tricorn") { turned(smooth([[0, 0.08], [0.13, 0.085], [0.24, 0.07], [0.25, 0.09], [0.15, 0.11], [0.13, 0.17], [0.07, 0.2], [0, 0.205]]), top, back); for (const a of [0.5, 2.6, 4.71]) b.geometry(new RoundedBoxGeometry(0.36, 0.09, 0.022, 2, 0.01), top, back.clone().multiply(move(Math.cos(a) * 0.17, 0.13, Math.sin(a) * 0.17, 1, 1, 1, 0, Math.PI / 2 - a, 0))); }
  if (hat === "shako") { turned([[0, 0.06], [0.16, 0.06], [0.165, 0.08], [0.15, 0.3], [0.165, 0.33], [0, 0.335]], top, back); b.geometry(ball, top, back.clone().multiply(move(0, 0.07, 0.15, 0.13, 0.014, 0.08, 0.12))); b.geometry(ball, "#FFFFFF", back.clone().multiply(move(0, 0.38, 0.1, 0.024, 0.08, 0.024))); b.geometry(ball, "#EDB92E", back.clone().multiply(move(0, 0.21, 0.155, 0.04, 0.045, 0.014))); }
  if (hat === "steel") turned(smooth([[0, 0.05], [0.18, 0.04], [0.225, 0.035], [0.23, 0.055], [0.185, 0.09], [0.165, 0.16], [0.1, 0.212], [0, 0.222]]), top, back);
  if (hat === "fur") { turned(smooth([[0, 0.05], [0.18, 0.045], [0.215, 0.085], [0.18, 0.13], [0.09, 0.135]]), "#4B352A", back, { rough: 1 }); turned(smooth([[0.13, 0.12], [0.1, 0.2], [0.04, 0.27], [0, 0.29]]), "#C2342C", back); }
  if (hat === "crown") turned([[0.135, 0.08], [0.15, 0.08], [0.162, 0.17], [0.147, 0.172], [0.135, 0.08]], top, back, { zig: 0.11, zigFrom: 0.08 });
}
// What a figure holds when two sides meet.
function arms(b, f) {
  const stick = (color, m, r, l) => b.geometry(new THREE.CylinderGeometry(r, r, l, 8), color, m), blade = new THREE.ConeGeometry(0.034, 0.13, 6);
  if (f.arm === "spear") { const m = move(0.25, 0.44, 0.09, 1, 1, 1, 0.14, 0, -0.05); stick("#8A5530", m, 0.015, 1.1); b.geometry(blade, "#C6CCD6", m.clone().multiply(move(0, 0.6, 0))); }
  if (f.arm === "sword") { const m = move(0.25, 0.23, 0.09, 1, 1, 1, 0.55, 0, -0.32); b.geometry(new RoundedBoxGeometry(0.042, 0.48, 0.016, 2, 0.007), "#D5DAE2", m.clone().multiply(move(0, 0.3, 0))).geometry(new RoundedBoxGeometry(0.15, 0.03, 0.035, 2, 0.01), "#EDB92E", m.clone().multiply(move(0, 0.055, 0))); stick("#5B3A28", m, 0.016, 0.11); }
  if (f.arm === "bow") { b.geometry(new THREE.TorusGeometry(0.3, 0.014, 6, 18, 2.2), "#8A5530", move(0.02, 0.3, 0.16, 1, 1, 1, 0, 0.2, -1.1)); stick("#F4EFE2", move(0.158, 0.3, 0.135), 0.004, 0.53); }
  if (f.arm === "musket") { const m = move(0.22, 0.36, 0.1, 1, 1, 1, 0.5, 0, -0.14); stick("#3A404C", m.clone().multiply(move(0, 0.16, 0)), 0.015, 0.62); b.geometry(new RoundedBoxGeometry(0.04, 0.34, 0.05, 2, 0.014), "#8A5530", m.clone().multiply(move(0, -0.1, -0.01))); b.geometry(new THREE.ConeGeometry(0.012, 0.14, 6), "#D5DAE2", m.clone().multiply(move(0, 0.53, 0))); }
  if (f.shield) { const m = move(-0.2, 0.27, 0.13, 1, 1, 1, Math.PI / 2, 0, 0.35); b.geometry(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 24), f.coat, m).geometry(new THREE.TorusGeometry(0.165, 0.018, 6, 24), "#EDB92E", m.clone().multiply(move(0, 0.01, 0, 1, 1, 1, Math.PI / 2))).geometry(ball, "#EDB92E", m.clone().multiply(move(0, 0.02, 0, 0.045, 0.03, 0.045))); }
}
// `coat`: the colour of its side; `armed`: it came to fight.
export const personShape = (who, skin, coat, armed) => keep(`who:${who}:${skin % 6}:${coat ?? ""}:${!!armed}`, () => {
  const f = { ...folk[who], ...(coat ? { coat } : {}) }, b = new Bench(), flesh = SKINS[skin % 6], turned = (line, color, m, more) => lathe(b, { line, color, ...more }, 0, TAU, m, 26);
  turned(smooth([[0, 0], [0.19, 0], [0.225, 0.03], [0.205, 0.18], [0.165, 0.34], [0.12, 0.45], [0.075, 0.5], [0, 0.51]]), f.coat);
  turned(smooth([[0.12, 0.415], [0.145, 0.43], [0.13, 0.475], [0.09, 0.49]]), f.top); // a scarf
  // A large head, looking up at whoever is watching.
  const face = (m) => new THREE.Matrix4().makeTranslation(0, 0.5, 0).multiply(new THREE.Matrix4().makeRotationX(-0.3)).multiply(new THREE.Matrix4().makeScale(1.3, 1.3, 1.3)).multiply(new THREE.Matrix4().makeTranslation(0, -0.49, 0)).multiply(m);
  b.geometry(ball, flesh, face(move(0, 0.61, 0, 0.165, 0.162, 0.16)));
  for (const s of [-1, 1]) {
    b.geometry(ball, f.coat, move(s * 0.185, 0.31, 0.03, 0.05, 0.12, 0.055, 0, 0, s * 0.42)).geometry(ball, flesh, move(s * 0.235, 0.205, 0.045, 0.045));
    b.geometry(dot, "#1D1713", face(move(s * 0.058, 0.625, 0.15, 0.02, 0.027, 0.013))).geometry(dot, "#E88C7D", face(move(s * 0.098, 0.58, 0.127, 0.025, 0.016, 0.01, 0, s * 0.6, 0)));
  }
  const smile = new THREE.TorusGeometry(0.036, 0.0065, 6, 12, 2.0); b.geometry(smile, "#7A2F26", face(move(0, 0.592, 0.155, 1, 1, 1, 0.12, 0, Math.PI + 0.57)));
  const hat = f.hat, back = face(move(0, 0.625, -0.012, 1, 1, 1, -0.16));
  if (hat === "none") b.geometry(ball, HAIR[(skin * 5 + 1) % 6], face(move(0, 0.645, -0.036, 0.173, 0.16, 0.162))).geometry(dot, HAIR[(skin * 5 + 1) % 6], face(skin % 2 ? move(0, 0.81, -0.1, 0.065) : move(0.05, 0.765, 0.04, 0.1, 0.05, 0.08, 0, 0, -0.3)));
  putHat(b, hat, back, f.top, who === "official" ? "#F7F3E9" : "#C2342C");
  if (armed) arms(b, f);
  return b.done();
});
export const coinShape = () => keep("coin", () => { const b = new Bench(); lathe(b, { line: [[0, 0], [0.37, 0], [0.395, 0.12], [0.395, 0.86], [0.37, 0.98], [0.33, 0.98], [0.315, 0.86], [0, 0.86]], color: "#E7B33C" }, 0, TAU, undefined, 30); return b.done(); }); // one high, scaled to what it is worth
export const blockShape = () => keep("block", () => new Bench().geometry(new RoundedBoxGeometry(0.72, 0.985, 0.72, 3, 0.05), "#FFFFFF", move(0, 0.5, 0)).done());
export const plankShape = (tone, size) => keep(`${tone}:${size.map((v) => v.toFixed(2))}`, () => {
  const b = new Bench(), [w, h, d] = size;
  if (tone === "wedge") return b.geometry(solid([[-w / 2, 0], [w / 2, 0], [0.06, h], [-0.06, h]], d, 0.04), "#D8432F").done();
  return b.geometry(new RoundedBoxGeometry(w, h, d, 3, Math.min(0.045, h * 0.35)), tone === "dark" ? "#5B3A28" : "#C98F58").done();
});

// ---- History: a map to travel over, ground to meet on, and what stands there.
const laid = (points, holes, high, y, grow = 0, bevel = 0.008) => { // cut out of a sheet and laid flat: points are [x, z]
  const line = (q) => q.map(([x, z]) => new THREE.Vector2(x, -z)), shape = new THREE.Shape(line(points)); shape.holes = holes.map((h) => new THREE.Path(line(h)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, high - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: grow ? 0.001 : bevel, bevelOffset: grow || -bevel, bevelSegments: grow ? 1 : 2 });
  g.rotateX(-Math.PI / 2); g.translate(0, y + bevel, 0);
  return toCreasedNormals(g, 0.6);
};
const WATER = "#3B8CBD", SHORE = "#79BDD8", FOAM = "#BFE1EE", LAND = "#F0DBA4";
function tray(b, w, d, sea) { // the sea in its wooden frame
  b.geometry(new THREE.BoxGeometry(w, sea, d), WATER, move(0, sea / 2, 0));
  for (const s of [-1, 1]) b.geometry(new RoundedBoxGeometry(w + 0.3, 0.2, 0.15, 3, 0.04), "#8A5530", move(0, 0.1, s * (d / 2 + 0.075))).geometry(new RoundedBoxGeometry(0.15, 0.2, d + 0.02, 3, 0.04), "#8A5530", move(s * (w / 2 + 0.075), 0.1, 0));
}
const wave = (b, x, z, y, k = 1) => { const top = [], low = []; for (let i = 0; i <= 14; i++) { const u = i / 14, q = -0.17 + 0.34 * u, v = -Math.abs(Math.sin(u * Math.PI * 2)) * 0.05; top.push([x + q * k, z + (v - 0.013) * k]); low.unshift([x + q * k, z + (v + 0.013) * k]); } b.geometry(laid([...top, ...low], [], 0.012, y, 0, 0.002), FOAM); };
export const chartShape = (c, sea, land) => keep(`chart:${c.key}`, () => {
  const b = new Bench(); tray(b, c.w, c.d, sea);
  for (const l of c.land) { try { b.geometry(laid(l.outline, [], 0.008, sea - 0.002, 0.05, 0.001), SHORE); } catch {} b.geometry(laid(l.outline, l.holes, land - sea + 0.01, sea - 0.01), LAND); }
  for (const [x, z] of c.waves) wave(b, x, z, sea);
  if (c.rose) { const star = (r, q, a, n) => Array.from({ length: n * 2 }, (_, i) => { const t = a + (i / (n * 2)) * TAU, k = i % 2 ? q : r; return [c.rose[0] + Math.sin(t) * k, c.rose[1] - Math.cos(t) * k]; });
    b.geometry(new THREE.TorusGeometry(0.29, 0.012, 6, 36), FOAM, move(c.rose[0], sea + 0.004, c.rose[1], 1, 1, 1, Math.PI / 2)); b.geometry(laid(star(0.3, 0.07, Math.PI / 4, 4), [], 0.014, sea), FOAM).geometry(laid(star(0.44, 0.075, 0, 4), [], 0.024, sea), "#F7F3E9"); b.geometry(laid([[c.rose[0], c.rose[1] - 0.44], [c.rose[0] + 0.052, c.rose[1] - 0.06], [c.rose[0] - 0.052, c.rose[1] - 0.06]], [], 0.032, sea), "#C2342C"); }
  return b.done();
});
export const groundShape = (kind, w, d, sea, high) => keep(`ground:${kind}:${w}:${d}`, () => {
  const b = new Bench(), rnd = (i, n) => roll(i, n, 77);
  if (kind === "sea") { tray(b, w, d, sea); for (let i = 0; i < 26; i++) wave(b, (rnd(i, 1) - 0.5) * (w - 0.6), (rnd(i, 2) - 0.5) * (d - 0.5), sea, 1.15); return b.done(); }
  const top = { field: "#8FB96A", sand: "#E6C684", snow: "#EDF3F6", wall: "#A9B96E" }[kind];
  b.geometry(new RoundedBoxGeometry(w, high, d, 4, 0.05), top, move(0, high / 2, 0)).geometry(new RoundedBoxGeometry(w + 0.12, high * 0.55, d + 0.12, 3, 0.03), "#8A5530", move(0, high * 0.275, 0));
  for (let i = 0; i < 34; i++) {
    const x = (rnd(i, 3) - 0.5) * (w - 0.4), z = (rnd(i, 4) < 0.62 ? -1 : 1) * (d / 2 - 0.14 - rnd(i, 5) * 0.45), k = 0.7 + rnd(i, 6) * 0.7;
    if (kind === "field" || kind === "wall") for (const [dx, a] of [[-0.03, 0.35], [0, 0], [0.03, -0.35]]) b.geometry(new THREE.ConeGeometry(0.018, 0.13, 5), "#5E8F49", move(x + dx * k, high + 0.05 * k, z, k, k, k, 0, 0, a));
    else if (i % 2) b.geometry(dot, kind === "sand" ? "#C9A05E" : "#FFFFFF", move(x, high, z, 0.1 * k, kind === "sand" ? 0.05 * k : 0.035, 0.08 * k));
  }
  return b.done();
});
export const propShape = (kind, color, flip) => keep(`prop:${kind}:${color}:${!!flip}`, () => {
  const b = new Bench(), pole = (r, h, c = "#5B3A28") => b.geometry(new THREE.CylinderGeometry(r, r, h, 10), c, move(0, h / 2, 0));
  if (kind === "pin") { pole(0.018, 0.4, "#6B7280"); b.geometry(ball, color, move(0, 0.44, 0, 0.088)); b.geometry(new THREE.CylinderGeometry(0.055, 0.065, 0.025, 16), "#6B7280", move(0, 0.012, 0)); }
  if (kind === "flag") { const s = flip ? -1 : 1, top = [], low = []; for (let i = 0; i <= 10; i++) { const u = i / 10, y = 0.045 * Math.sin(u * 5.4); top.push([s * (0.03 + u * 0.72), 1.5 + y]); low.unshift([s * (0.03 + u * 0.72), 1.06 + y]); } pole(0.027, 1.6); b.geometry(ball, "#EDB92E", move(0, 1.62, 0, 0.05)); b.geometry(solid(flip ? [...low, ...top] : [...top, ...low].reverse(), 0.03, 0.006), color); }
  if (kind === "burst") { const star = (k, a) => Array.from({ length: 22 }, (_, i) => { const t = a + (i / 22) * TAU, q = (i % 2 ? 0.34 : 0.56 + 0.13 * roll(i, 3, 5)) * k; return [Math.cos(t) * q, Math.sin(t) * q]; }); b.geometry(solid(star(1.16, 0), 0.06, 0.012), "#D8402F", move(0, 0, -0.03)).geometry(solid(star(0.92, 0.1), 0.07, 0.012), color, move(0, 0, 0.03)).geometry(solid(star(0.5, 0.2), 0.06, 0.012), "#FFFDF2", move(0, 0, 0.08)); }
  if (kind === "wall") { b.geometry(new RoundedBoxGeometry(0.46, 0.86, 1.13, 2, 0.02), color, move(0, 0.43, 0)); for (const z of [-0.38, 0, 0.38]) b.geometry(new RoundedBoxGeometry(0.12, 0.24, 0.22, 2, 0.02), "#C9C3B4", move(-0.18, 0.96, z)); for (let i = 0; i < 9; i++) b.geometry(new RoundedBoxGeometry(0.03, 0.11, 0.2, 2, 0.008), i % 3 ? "#A8A293" : "#C9C3B4", move(-0.232, 0.12 + (i % 4) * 0.2, -0.42 + ((i * 0.37) % 0.86))); }
  return b.done();
});
export const beadShape = () => keep("bead", () => new Bench().geometry(new THREE.SphereGeometry(1, 14, 10), "#FFFFFF").done());
