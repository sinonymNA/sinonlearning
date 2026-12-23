// The host carved: a head with curls, glasses and a beard on a body whose arms
// move. The body and the head are two pieces, so that the head can nod. Each
// is made once for every pose and kept.
import * as THREE from "three";
import { Bench, keep, lathe, move, putHat, smooth, solid } from "./shapes.js";

const SKIN = "#D99A72", BLUSH = "#DE7F66", HAIR = "#33241C", LOCK = "#46332A", BEARD = "#5A3320", FRAME = "#22324A", WHITE = "#FBF8F1", TEE = "#F3EDDF", TROUSER = "#39445A", TAU = Math.PI * 2;
const ball = new THREE.SphereGeometry(1, 20, 14), small = new THREE.SphereGeometry(1, 10, 8), V = (x, y, z) => new THREE.Vector3(x, y, z);

// One lock of hair: a comma that thins out to its tip.
const lock = (() => {
  const p = [], q = [], ring = 9, long = 12, bend = (u) => V(Math.sin(u * 2.3) * 0.36, u * 0.12 + (1 - Math.cos(u * 2.3)) * 0.2, 0), at = [];
  for (let i = 0; i <= long; i++) { const u = i / long, c = bend(u), d = bend(u + 0.01).sub(c).normalize(), side = V(-d.y, d.x, 0), r = 0.24 * Math.sin(Math.PI * Math.min(1, u ** 0.6)) ** 0.62 + 0.002; at.push([...Array(ring)].map((_, k) => { const a = (k / ring) * TAU, n = side.clone().multiplyScalar(Math.cos(a)).add(V(0, 0, Math.sin(a))); return [c.clone().addScaledVector(n, r), n]; })); }
  for (let i = 0; i < long; i++) for (let k = 0; k < ring; k++) { const [a, b, c, d] = [at[i][k], at[i][(k + 1) % ring], at[i + 1][k], at[i + 1][(k + 1) % ring]]; for (const [v, n] of [a, c, b, b, c, d]) { p.push(v.x, v.y, v.z); q.push(n.x, n.y, n.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(q), 3)); return g;
})();
// The beard is the part of the jaw below a ragged line from ear to moustache.
const beard = (() => {
  const g = new THREE.SphereGeometry(1, 72, 44).toNonIndexed(), a = g.attributes.position, n = g.attributes.normal, p = [], q = [];
  const line = (f) => (f < 0.3 ? -0.66 : f < 0.52 ? -0.66 + ((f - 0.3) / 0.22) * 0.32 : f < 0.72 ? -0.34 - ((f - 0.52) / 0.2) * 0.1 : -0.44 + ((f - 0.72) / 0.85) * 0.92);
  for (let i = 0; i < a.count; i += 3) {
    const x = (a.getX(i) + a.getX(i + 1) + a.getX(i + 2)) / 3, y = (a.getY(i) + a.getY(i + 1) + a.getY(i + 2)) / 3, z = (a.getZ(i) + a.getZ(i + 1) + a.getZ(i + 2)) / 3, f = Math.abs(Math.atan2(x, z));
    if (f > 1.62 || y > line(f) + 0.05 * Math.sin(x * 91 + z * 57)) continue;
    for (let k = i; k < i + 3; k++) { p.push(a.getX(k), a.getY(k), a.getZ(k)); q.push(n.getX(k), n.getY(k), n.getZ(k)); }
  }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); out.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(q), 3)); return out;
})();
const roundRect = (w, h, r) => { const s = new THREE.Path(), [x, y] = [-w / 2, -h / 2]; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
const rim = (() => { const s = new THREE.Shape(roundRect(0.7, 0.54, 0.17).getPoints(5)); s.holes.push(new THREE.Path(roundRect(0.55, 0.39, 0.12).getPoints(5))); const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelOffset: -0.012, bevelSegments: 2 }); g.translate(0, 0, -0.025); return g; })();
const box = new THREE.BoxGeometry(1, 1, 1);
const cap = (w, h) => { const out = [[-w / 2, 0.02]]; for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; out.push([(Math.cos(a) * w) / 2, Math.sin(a) * h]); } return out; }; // a grin: flat above, round below

// Which brows and mouth go with a pose.
const faces = { rest: [0, 0, 0], point: [0.03, 0, 0], think: [0.02, 0.2, 1], thumb: [0.04, 0, 0], wow: [0.13, 0, 2], explain: [0.05, 0, 0] }; // how high the brows, how uneven, which mouth: grin, pressed, open

// Made in head-sized numbers: the skull is one wide. The neck is at nought.
export const headShape = (hat, pose, mouth, blink) => keep(`head:${hat}:${pose}:${mouth}:${blink ? 1 : 0}`, () => {
  const b = new Bench(), R = 0.215, on = (m) => new THREE.Matrix4().makeTranslation(0, 0.168, 0.01).multiply(new THREE.Matrix4().makeRotationX(-0.2)).multiply(new THREE.Matrix4().makeScale(R, R, R)).multiply(m), [raise, uneven, mood] = faces[pose];
  b.geometry(ball, SKIN, on(move(0, 0.14, 0, 0.99, 1.0, 0.95))).geometry(ball, SKIN, on(move(0, -0.34, 0.05, 0.86, 0.76, 0.86)));
  b.geometry(beard, BEARD, on(move(0, -0.33, 0.04, 0.905, 0.83, 0.915)), 0.4);
  for (const s of [-1, 1]) {
    b.geometry(small, SKIN, on(move(s * 0.99, -0.04, -0.04, 0.17, 0.27, 0.13, 0, 0, -s * 0.15))).geometry(small, BLUSH, on(move(s * 1.06, -0.04, 0.03, 0.08, 0.15, 0.07)));
    b.geometry(small, BLUSH, on(move(s * 0.62, -0.25, 0.69, 0.13, 0.085, 0.04, 0, s * 0.7, 0)));
    if (blink) b.geometry(small, "#7A4A35", on(move(s * 0.35, 0.05, 0.93, 0.15, 0.025, 0.05, 0, s * 0.32, 0)));
    else { const look = pose === "think" ? [0.03, 0.05] : [0, 0]; b.geometry(small, WHITE, on(move(s * 0.35, 0.05, 0.85, 0.185, 0.17 + raise * 0.4, 0.1, 0, s * 0.32, 0))).geometry(small, "#241C18", on(move(s * 0.34 + look[0], 0.045 + look[1], 0.945, 0.092, 0.11, 0.035, 0, s * 0.2, 0))).geometry(small, WHITE, on(move(s * 0.34 + look[0] + 0.03, 0.085 + look[1], 0.977, 0.028))); }
    b.geometry(rim, FRAME, on(move(s * 0.385, 0.03, 1.0, 1, 1, 1, 0, s * 0.2, 0))).geometry(box, FRAME, on(move(s * 0.86, 0.11, 0.42, 0.05, 0.075, 0.82, 0, s * 0.3, 0)));
    b.geometry(small, HAIR, on(move(s * 0.38, 0.45 + raise + s * uneven * 0.3, 0.84, 0.25, 0.07, 0.09, 0, s * 0.35, -s * 0.1 + uneven * 1.1)));
    b.geometry(small, BEARD, on(move(s * 0.17, -0.385 + (mood === 2 ? 0.03 : 0), 0.915, 0.235, 0.085, 0.085, 0, s * 0.28, -s * (mood === 0 ? 0.12 : 0.36))));
  }
  b.geometry(box, FRAME, on(move(0, 0.1, 1.045, 0.13, 0.065, 0.06)));
  b.geometry(ball, SKIN, on(move(0, -0.17, 0.98, 0.17, 0.15, 0.19))).geometry(small, SKIN, on(move(-0.12, -0.2, 0.93, 0.1, 0.085, 0.1))).geometry(small, SKIN, on(move(0.12, -0.2, 0.93, 0.1, 0.085, 0.1)));
  const lips = (w, h, tooth) => { b.geometry(solid(cap(w, h), 0.09, 0.02), "#6E2620", on(move(0, -0.475, 0.885, 1, 1, 1, 0.12))); if (tooth) b.geometry(solid([[-w * 0.43, 0], [w * 0.43, 0], [w * 0.36, -tooth], [-w * 0.36, -tooth]], 0.05, 0.012), WHITE, on(move(0, -0.482, 0.922, 1, 1, 1, 0.12))); };
  if (mood === 2 || mouth === 2) b.geometry(small, "#6E2620", on(move(0, -0.59, 0.87, mood === 2 ? 0.19 : 0.17, mood === 2 ? 0.15 : 0.12, 0.07, 0.15))).geometry(small, "#C4574B", on(move(0, -0.65, 0.89, 0.1, 0.05, 0.05)));
  else if (mood === 1 && !mouth) b.geometry(box, "#7A3B2C", on(move(0.02, -0.52, 0.9, 0.26, 0.035, 0.05, 0, 0, 0.16)));
  else lips(mouth ? 0.44 : 0.56, mouth ? 0.24 : 0.23, 0.085);
  const bare = hat === "none";
  b.geometry(ball, HAIR, on(move(0, bare ? 0.33 : 0.2, -0.17, 1.05, bare ? 0.93 : 0.86, 0.98)), 0.45);
  const locks = [ // across, up, forward, size, turn, which way it curls
    [-0.95, 0.42, 0.3, 0.85, 0.7, -1], [-0.82, 0.68, 0.5, 0.95, 0.45, -1], [-0.62, 0.86, 0.62, 1.0, 0.2, -1], [-0.46, 0.84, 0.74, 1.05, -0.75, 1], [-0.16, 0.86, 0.83, 1.1, -0.9, 1], [0.16, 0.84, 0.85, 1.12, -1.05, 1], [0.46, 0.76, 0.78, 1.05, -1.2, 1], [0.74, 0.58, 0.6, 0.98, -1.4, 1], [0.93, 0.38, 0.34, 0.85, -1.6, 1],
    [-0.98, 0.6, 0.02, 1.0, 0.8, -1], [-0.74, 0.92, 0.22, 1.1, 0.5, -1], [-0.46, 1.06, 0.4, 1.14, 0.1, -1], [-0.26, 1.02, 0.54, 1.12, -0.5, 1], [0.06, 1.05, 0.5, 1.16, -0.75, 1], [0.4, 0.98, 0.46, 1.14, -0.95, 1], [0.72, 0.78, 0.32, 1.06, -1.2, 1], [0.97, 0.5, 0.08, 0.95, -1.5, 1],
    [-0.62, 1.02, -0.2, 1.25, 0.4, -1], [-0.2, 1.14, 0.0, 1.25, -0.2, 1], [0.24, 1.12, -0.05, 1.25, -0.6, 1], [0.64, 0.92, -0.16, 1.2, -1, 1], [-0.99, 0.2, -0.12, 0.8, 1.1, -1], [1.0, 0.18, -0.1, 0.8, -1.8, 1],
  ];
  locks.forEach(([x, y, z, k, turn, way], i) => { const fringe = !bare && z > 0.6; if (!bare && !fringe && y > 0.5) return; b.geometry(lock, i % 3 === 1 ? LOCK : HAIR, on(new THREE.Matrix4().compose(V(x, fringe ? y * 0.72 : y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, x * 0.7, turn)), V(k * way, k, k).multiplyScalar(fringe ? 0.7 : 1))), 0.45); });
  if (!bare) putHat(b, hat, on(move(0, hat === "grad" || hat === "crown" ? 0.2 : 0.06, -0.06, 6.15, hat === "top" || hat === "chef" ? 4.6 : 5.6, 6.15, -0.14)), { cap: "#C8402F", top: "#1C2230", bowler: "#30353F", straw: "#E8C15A", hard: "#FFC21A", helmet: "#7D8693", chef: "#FFFFFF", grad: "#1F2733", crown: "#EDB92E" }[hat], "#C2342C");
  return b.done();
});

// Where elbows and hands are, for the arm on the left and on the right of the
// picture, and what the hands do.
const arms = {
  rest: [[[-0.35, 0.29, 0.0], [-0.2, 0.18, 0.14], "flat"], [[0.35, 0.29, 0.0], [0.2, 0.18, 0.14], "flat"]],
  point: [[[-0.35, 0.29, 0.0], [-0.2, 0.18, 0.14], "flat"], [[0.33, 0.33, 0.1], [0.46, 0.46, 0.14], "point"]],
  think: [[[-0.24, 0.23, 0.2], [-0.02, 0.425, 0.25], "chin"], [[0.31, 0.25, 0.12], [-0.08, 0.215, 0.25], "flat"]],
  thumb: [[[-0.35, 0.29, 0.0], [-0.2, 0.18, 0.14], "flat"], [[0.35, 0.29, 0.08], [0.39, 0.48, 0.16], "thumb"]],
  wow: [[[-0.35, 0.27, 0.05], [-0.31, 0.45, 0.2], "open"], [[0.35, 0.27, 0.05], [0.31, 0.45, 0.2], "open"]],
  explain: [[[-0.35, 0.31, 0.08], [-0.47, 0.42, 0.18], "palm"], [[0.33, 0.26, 0.1], [0.29, 0.27, 0.29], "palm"]],
};
const rod = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true); g.translate(0, 0.5, 0); return g; })();
function limb(b, from, to, r0, r1, colour) {
  const a = V(...from), d = V(...to).sub(a), long = d.length(), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), r = (r0 + r1) / 2;
  b.geometry(rod, colour, new THREE.Matrix4().compose(a, turn, V(r, long, r))).geometry(small, colour, move(...from, r0)).geometry(small, colour, move(...to, r1));
}
function hand(b, kind, elbow, at, side) {
  const out = V(...at).sub(V(...elbow)).normalize(), c = V(...at).addScaledVector(out, 0.035), R = 0.052, put = (x, y, z, r, rx = r, ry = r) => b.geometry(small, SKIN, move(x, y, z, r, rx, ry)), finger = (dx, dy, dz, long, r = 0.0165) => limb(b, [c.x, c.y, c.z], [c.x + dx * long, c.y + dy * long, c.z + dz * long], r * 1.1, r, SKIN);
  put(c.x, c.y, c.z, R, R * 0.95, R * 0.9);
  if (kind === "point") { finger(side * 0.86, 0.5, 0, 0.145, 0.0185); finger(-side * 0.1, 0.95, 0.3, 0.075); for (const k of [0, 1, 2]) put(c.x + side * 0.032, c.y - 0.012 - k * 0.02, c.z + 0.03, 0.02); }
  else if (kind === "thumb") { finger(side * 0.05, 1, 0, 0.115, 0.0205); for (const k of [0, 1, 2, 3]) put(c.x - side * 0.015, c.y + 0.026 - k * 0.022, c.z + 0.044, 0.028, 0.0135, 0.017); }
  else if (kind === "open") { for (const x of [-0.75, -0.3, 0.15, 0.6]) finger(x, 0.95, 0.12, 0.1); finger(-side * 0.95, 0.15, 0.25, 0.085, 0.019); }
  else if (kind === "palm") { for (const x of [-0.35, 0, 0.35]) finger(side * 0.75 + x * 0.3, 0.35 + x * 0.6, 0.45, 0.1); finger(side * 0.1, 0.95, 0.1, 0.075, 0.019); }
  else if (kind === "chin") { finger(side * -0.8, 0.62, 0.1, 0.1, 0.019); finger(side * 0.55, 0.85, 0.12, 0.07, 0.019); for (const k of [0, 1, 2]) put(c.x + 0.03, c.y - 0.004 - k * 0.02, c.z + 0.034, 0.021); }
  else [-0.3, 0, 0.3].forEach((x) => finger(out.x * 0.85, out.y * 0.7 + x, out.z * 0.7 + 0.25, 0.072));
}
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const turnedRound = ([a, z]) => [z, a].map(([e, h, k]) => [[-e[0], e[1], e[2]], [-h[0], h[1], h[2]], k]);
export const bodyShape = (coat, from, to, u, flip) => keep(`body:${coat}:${from}:${to}:${u}:${flip ? 1 : 0}`, () => {
  const [start, end] = [arms[from], arms[to]].map((x) => (flip ? turnedRound(x) : x));
  const b = new Bench(), turned = (line, colour, wide = 1, deep = 0.82) => lathe(b, { line, color: colour }, 0, TAU, move(0, 0, 0, wide, 1, deep), 34);
  for (const s of [-1, 1]) { limb(b, [s * 0.085, 0.15, 0], [s * 0.095, 0.04, 0], 0.088, 0.075, TROUSER); b.geometry(ball, "#4A2E1E", move(s * 0.1, 0.028, 0.035, 0.078, 0.042, 0.115)); }
  turned(smooth([[0, 0.1], [0.165, 0.1], [0.18, 0.125], [0.183, 0.2], [0.192, 0.3], [0.19, 0.375], [0.155, 0.44], [0.09, 0.475], [0, 0.48]]), coat, 1.05);
  turned([[0.184, 0.1], [0.19, 0.103], [0.19, 0.14], [0.184, 0.143]], "#6B4430", 1.05); b.geometry(box, "#E7B33C", move(0, 0.121, 0.158, 0.05, 0.036, 0.014));
  b.geometry(rod, SKIN, move(0, 0.44, 0.005, 0.072, 0.1, 0.07));
  // An open collar with a white shirt under it.
  b.geometry(solid([[-0.075, 0.075], [0.075, 0.075], [0.012, -0.075], [-0.012, -0.075]], 0.03, 0.008), TEE, move(0, 0.385, 0.142, 1, 1, 1, -0.42));
  for (const s of [-1, 1]) b.geometry(solid([[s * 0.0, -0.085], [s * 0.115, 0.055], [s * 0.075, 0.1], [s * 0.035, 0.075]], 0.026, 0.009), coat, move(s * 0.016, 0.395, 0.15, 1, 1, 1, -0.46, s * 0.3, 0));
  b.geometry(small, TEE, move(0, 0.27, 0.163, 0.011)).geometry(small, TEE, move(0, 0.2, 0.158, 0.011));
  start.forEach((a, i) => {
    const z = end[i], side = i ? 1 : -1, elbow = mix(a[0], z[0], u), wrist = mix(a[1], z[1], u), shoulder = [side * 0.175, 0.385, 0], cuff = mix(elbow, wrist, 0.3);
    limb(b, shoulder, elbow, 0.074, 0.066, coat); limb(b, elbow, cuff, 0.066, 0.063, coat); limb(b, mix(elbow, wrist, 0.26), cuff, 0.071, 0.071, coat); limb(b, cuff, wrist, 0.045, 0.036, SKIN); hand(b, u < 0.5 ? a[2] : z[2], elbow, wrist, side);
  });
  return b.done();
});
export const NECK = 0.485; // where the head sits on the body
