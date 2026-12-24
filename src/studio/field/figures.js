// The people and machines of the model battlefields, built in code. A person is
// one unit tall and faces away from the camera (north). Every point knows its
// colour, how much of its side's colour it takes, and which limb it is part of.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const paint = new THREE.Color();
// limb: 0 body, 1 leg (swings), 2 weapon arm (comes down to fight), 3 cloth (waves), 4 fore or hind leg of a horse
function bit(geo, color, { side = 0, limb = 0, py = 0, pz = 0, sign = 1, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1] } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)));
  const n = g.attributes.position.count, tint = new Float32Array(n * 4), part = new Float32Array(n * 4);
  paint.set(color);
  for (let i = 0; i < n; i++) { tint.set([paint.r, paint.g, paint.b, side], i * 4); part.set([limb, py, pz, sign], i * 4); }
  g.setAttribute("tint", new THREE.BufferAttribute(tint, 4));
  g.setAttribute("part", new THREE.BufferAttribute(part, 4));
  g.deleteAttribute("uv");
  return g;
}
const all = (...p) => mergeGeometries(p.flat(Infinity));
const tube = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n, 1);
const ball = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const dome = (r, w = 9, h = 4) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI / 2);
const SKIN = "#c98f68", STEEL = "#b9bec4", WOOD = "#6d4a2c", LEATHER = "#5a3d28", DARK = "#2b2723";

const legs = (color, boot) => [-1, 1].flatMap((s) => [
  bit(tube(0.062, 0.048, 0.4, 6), color, { limb: 1, py: 0.45, sign: s, at: [s * 0.072, 0.25, 0] }),
  bit(box(0.085, 0.07, 0.16), boot, { limb: 1, py: 0.45, sign: s, at: [s * 0.072, 0.035, -0.03] }),
]);
const head = (y = 0.86) => [bit(ball(0.082), SKIN, { at: [0, y, 0] }), bit(tube(0.045, 0.05, 0.08, 6), SKIN, { at: [0, y - 0.09, 0] })];

function shieldman(which) {
  const round = which === 0;
  return all(
    legs(round ? "#7a5b41" : "#8d7355", LEATHER),
    bit(tube(0.125, 0.185, 0.3, 9), "#ffffff", { side: 0.95, at: [0, 0.5, 0] }), // tunic
    bit(tube(0.15, 0.13, 0.27, 9), round ? "#8f8577" : "#9aa0a5", { side: round ? 0.55 : 0.18, at: [0, 0.68, 0], size: [1, 1, 0.78] }), // chest: cloth or mail
    bit(tube(0.142, 0.142, 0.035, 9), LEATHER, { at: [0, 0.555, 0], size: [1, 1, 0.85] }),
    head(),
    bit(dome(0.1), STEEL, { at: [0, 0.872, 0], size: [1, round ? 1.5 : 1.15, 1] }),
    bit(tube(0.108, 0.108, 0.022, 9), "#8d8f92", { at: [0, 0.873, 0] }),
    round ? [] : bit(box(0.022, 0.1, 0.17), "#ffffff", { side: 1, at: [0, 1.03, 0.01] }), // crest
    // The cloak: what we see of an army from behind, so it carries the colour.
    bit(new THREE.CylinderGeometry(0.165, 0.25, 0.56, 9, 1, true, -1.35, 2.7), "#ffffff", { side: 1, at: [0, 0.53, 0] }),
    // Left arm and shield, held in front.
    bit(tube(0.04, 0.036, 0.26, 6), SKIN, { at: [-0.175, 0.66, -0.06], turn: [0.7, 0, -0.15] }),
    round
      ? [bit(new THREE.CylinderGeometry(0.215, 0.215, 0.03, 14), "#ffffff", { side: 0.92, at: [-0.14, 0.58, -0.2], turn: [Math.PI / 2, 0, 0] }), bit(new THREE.TorusGeometry(0.212, 0.016, 4, 14), "#c9b98c", { at: [-0.14, 0.58, -0.21] }), bit(dome(0.06), "#d6c48f", { at: [-0.14, 0.58, -0.215], turn: [-Math.PI / 2, 0, 0], size: [1, 0.8, 1] })]
      : [bit(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 12), "#ffffff", { side: 0.92, at: [-0.13, 0.53, -0.2], turn: [Math.PI / 2, 0, 0], size: [0.85, 1, 1.55] }), bit(box(0.03, 0.56, 0.02), "#d9cda4", { at: [-0.13, 0.53, -0.222] }), bit(dome(0.055), "#d9cda4", { at: [-0.13, 0.53, -0.215], turn: [-Math.PI / 2, 0, 0] })],
    // Right arm and spear: upright on the march, levelled in a fight.
    bit(tube(0.04, 0.036, 0.26, 6), SKIN, { limb: 2, py: 0.74, at: [0.18, 0.64, -0.05], turn: [0.5, 0, 0.12] }),
    bit(tube(0.0125, 0.0125, 1.62, 5), WOOD, { limb: 2, py: 0.62, pz: -0.12, at: [0.2, 0.84, -0.12] }),
    bit(new THREE.ConeGeometry(0.032, 0.15, 5), "#e6e9ec", { limb: 2, py: 0.62, pz: -0.12, at: [0.2, 1.72, -0.12] }),
  );
}
function musketeer(which) {
  return all(
    legs(which ? "#8b8574" : "#5f738c", DARK),
    bit(tube(0.12, 0.165, 0.3, 9), "#ffffff", { side: 0.92, at: [0, 0.52, 0] }),
    bit(tube(0.145, 0.125, 0.27, 9), "#ffffff", { side: 0.92, at: [0, 0.69, 0], size: [1, 1, 0.78] }),
    bit(box(0.05, 0.42, 0.012), "#e6dcc4", { at: [0, 0.66, -0.118], turn: [0, 0, 0.62] }), bit(box(0.27, 0.03, 0.235), DARK, { at: [0, 0.555, 0] }),
    bit(box(0.15, 0.13, 0.07), "#4b4038", { at: [0, 0.66, 0.145] }), bit(tube(0.032, 0.032, 0.17, 7), "#a19680", { at: [0, 0.755, 0.15], turn: [0, 0, Math.PI / 2] }),
    head(),
    bit(tube(0.074, 0.09, 0.085, 9), "#ffffff", { side: 0.85, at: [0, 0.95, 0.012], turn: [0.12, 0, 0] }), bit(box(0.12, 0.012, 0.09), DARK, { at: [0, 0.905, -0.1] }),
    bit(tube(0.04, 0.036, 0.27, 6), "#ffffff", { side: 0.9, at: [-0.17, 0.66, -0.06], turn: [0.6, 0, -0.12] }),
    bit(tube(0.04, 0.036, 0.27, 6), "#ffffff", { side: 0.9, limb: 2, py: 0.74, at: [0.17, 0.65, -0.05], turn: [0.6, 0, 0.12] }),
    bit(tube(0.016, 0.022, 0.8, 5), WOOD, { limb: 2, py: 0.66, pz: -0.1, at: [0.17, 0.86, -0.1] }), bit(tube(0.011, 0.011, 0.92, 5), "#7f868c", { limb: 2, py: 0.66, pz: -0.1, at: [0.17, 0.98, -0.12] }),
    bit(new THREE.ConeGeometry(0.012, 0.3, 4), "#e6e9ec", { limb: 2, py: 0.66, pz: -0.1, at: [0.17, 1.55, -0.12] }),
  );
}
function rifleman() {
  return all(
    legs("#6b6a52", DARK),
    bit(tube(0.13, 0.15, 0.24, 9), "#77765c", { side: 0.3, at: [0, 0.53, 0] }), bit(tube(0.15, 0.13, 0.27, 9), "#77765c", { side: 0.42, at: [0, 0.69, 0], size: [1, 1, 0.8] }),
    bit(box(0.2, 0.17, 0.1), "#5d5a44", { at: [0, 0.67, 0.16] }), bit(box(0.3, 0.05, 0.25), "#4c4936", { at: [0, 0.56, 0] }),
    head(), bit(dome(0.118), "#5e6048", { side: 0.35, at: [0, 0.875, 0], size: [1, 0.95, 1.12] }),
    bit(tube(0.042, 0.038, 0.27, 6), "#77765c", { side: 0.42, at: [-0.16, 0.66, -0.08], turn: [0.9, 0, 0.3] }),
    bit(tube(0.042, 0.038, 0.27, 6), "#77765c", { side: 0.42, limb: 2, py: 0.74, at: [0.16, 0.65, -0.05], turn: [0.7, 0, 0.1] }),
    bit(box(0.034, 0.5, 0.05), WOOD, { limb: 2, py: 0.66, pz: -0.12, at: [0.15, 0.72, -0.12] }), bit(tube(0.011, 0.011, 0.45, 5), DARK, { limb: 2, py: 0.66, pz: -0.12, at: [0.15, 1.1, -0.13] }),
  );
}
export const footman = (dress, which) => (dress === "shields" ? shieldman(which) : dress === "muskets" ? musketeer(which) : rifleman());

// A horse stands where a person does, and is as large beside one as it should be.
export function horseman(dress) {
  const COAT = "#6b4427", MANE = "#2a1c13", up = 0.62;
  const leg = (x, z, sign) => [bit(tube(0.055, 0.034, 0.42, 6), COAT, { limb: 4, py: 0.72, pz: z, sign, at: [x, 0.5, z] }), bit(tube(0.032, 0.03, 0.26, 5), COAT, { limb: 4, py: 0.72, pz: z, sign, at: [x, 0.19, z] }), bit(tube(0.045, 0.052, 0.07, 6), DARK, { limb: 4, py: 0.72, pz: z, sign, at: [x, 0.035, z] })];
  const rider = all(
    dress === "shields" ? bit(new THREE.CylinderGeometry(0.165, 0.3, 0.6, 9, 1, true, -1.35, 2.7), "#ffffff", { side: 1, at: [0, 0.54 + up, 0.04] }) : [],
    [-1, 1].map((s) => bit(tube(0.06, 0.046, 0.44, 6), dress === "shields" ? "#7a5b41" : "#55606e", { at: [s * 0.19, 0.36 + up, -0.03], turn: [0.25, 0, s * 0.2] })),
    bit(tube(0.125, 0.17, 0.24, 9), "#ffffff", { side: 0.95, at: [0, 0.55 + up, 0.02] }), bit(tube(0.145, 0.125, 0.26, 9), dress === "shields" ? "#9aa0a5" : "#ffffff", { side: dress === "shields" ? 0.4 : 0.92, at: [0, 0.72 + up, 0.02], size: [1, 1, 0.8] }),
    head(0.9 + up), dress === "shields" ? bit(dome(0.1), STEEL, { at: [0, 0.91 + up, 0], size: [1, 1.4, 1] }) : bit(tube(0.074, 0.092, 0.09, 9), "#ffffff", { side: 0.85, at: [0, 0.99 + up, 0] }),
    dress === "shields" ? bit(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 12), "#ffffff", { side: 0.92, at: [-0.23, 0.66 + up, -0.06], turn: [Math.PI / 2, 0.9, 0], size: [0.9, 1, 1.4] }) : bit(tube(0.04, 0.036, 0.27, 6), "#ffffff", { side: 0.9, at: [-0.17, 0.68 + up, -0.08], turn: [0.9, 0, -0.1] }),
    bit(tube(0.04, 0.036, 0.26, 6), dress === "shields" ? SKIN : "#ffffff", { side: dress === "shields" ? 0 : 0.9, limb: 2, py: 0.8 + up, at: [0.18, 0.69 + up, -0.03], turn: [0.5, 0, 0.12] }),
    bit(tube(0.0135, 0.0135, 1.75, 5), WOOD, { limb: 2, py: 0.66 + up, pz: -0.1, at: [0.21, 0.92 + up, -0.1] }), bit(new THREE.ConeGeometry(0.034, 0.16, 5), "#e6e9ec", { limb: 2, py: 0.66 + up, pz: -0.1, at: [0.21, 1.86 + up, -0.1] }),
  );
  return all(
    leg(-0.11, -0.36, 1), leg(0.11, -0.36, -1), leg(-0.11, 0.36, -1), leg(0.11, 0.36, 1),
    bit(ball(0.24, 10, 8), COAT, { at: [0, 0.84, 0], size: [0.82, 0.95, 2.1] }), bit(ball(0.215, 9, 7), COAT, { at: [0, 0.89, -0.34], size: [0.85, 1.1, 1] }), bit(ball(0.235, 9, 7), COAT, { at: [0, 0.9, 0.32], size: [0.86, 1, 1] }),
    bit(tube(0.09, 0.165, 0.5, 8), COAT, { at: [0, 1.16, -0.56], turn: [-0.72, 0, 0], size: [0.8, 1, 1.1] }),
    bit(tube(0.052, 0.092, 0.34, 7), COAT, { at: [0, 1.29, -0.85], turn: [-1.95, 0, 0], size: [0.85, 1, 1] }), [-1, 1].map((s) => bit(new THREE.ConeGeometry(0.026, 0.09, 4), COAT, { at: [s * 0.045, 1.43, -0.72] })),
    bit(box(0.035, 0.46, 0.11), MANE, { at: [0, 1.23, -0.48], turn: [-0.72, 0, 0] }), bit(tube(0.032, 0.062, 0.52, 6), MANE, { at: [0, 0.74, 0.6], turn: [-0.3, 0, 0] }),
    bit(box(0.42, 0.24, 0.44), "#ffffff", { side: 0.9, at: [0, 0.94, 0.03] }),
    rider,
  );
}
// Half of what it takes to know who is who: a large flag over each unit.
export function flag() {
  const cloth = new THREE.PlaneGeometry(0.98, 0.62, 10, 4), stripe = new THREE.PlaneGeometry(0.98, 0.13, 10, 1);
  return all(
    bit(tube(0.02, 0.024, 2.75, 6), "#4b3421", { at: [0, 1.37, 0] }), bit(ball(0.05), "#e2bd5a", { at: [0, 2.78, 0] }),
    bit(cloth, "#ffffff", { side: 1, limb: 3, at: [0.51, 2.4, 0] }), bit(stripe, "#f4ead2", { limb: 3, at: [0.51, 2.4, 0.006] }), bit(stripe.clone(), "#f4ead2", { limb: 3, at: [0.51, 2.4, -0.006] }),
  );
}
const wheel = (x, r, z = 0) => [bit(new THREE.TorusGeometry(r, r * 0.09, 5, 16), WOOD, { at: [x, r, z], turn: [0, Math.PI / 2, 0] }), bit(tube(r * 0.17, r * 0.17, 0.09, 8), WOOD, { at: [x, r, z], turn: [0, 0, Math.PI / 2] }), [0, 1, 2, 3].map((i) => bit(box(0.03, r * 1.9, 0.035), WOOD, { at: [x, r, z], turn: [(i * Math.PI) / 4, 0, 0] }))];
export function gun(dress) {
  if (dress === "shields") // a great bombard on its sledge
    return all(bit(tube(0.2, 0.2, 1.5, 14), "#6f5a35", { at: [0, 0.42, -0.3], turn: [-Math.PI / 2 + 0.12, 0, 0] }), bit(tube(0.145, 0.15, 0.6, 12), "#5d4b2c", { at: [0, 0.3, 0.72], turn: [-Math.PI / 2 + 0.12, 0, 0] }), [-0.9, -0.35, 0.2].map((z) => bit(new THREE.TorusGeometry(0.21, 0.035, 5, 14), "#8b7244", { at: [0, 0.42 - z * 0.12 - 0.04, z] })), bit(tube(0.14, 0.14, 0.03, 12), "#14110e", { at: [0, 0.515, -1.055], turn: [-Math.PI / 2 + 0.12, 0, 0] }), [-1, 1].map((s) => bit(box(0.13, 0.17, 2), WOOD, { at: [s * 0.27, 0.12, 0] })), [-0.7, 0, 0.7].map((z) => bit(box(0.7, 0.13, 0.15), "#59391f", { at: [0, 0.13, z] })));
  return all(wheel(-0.36, 0.42), wheel(0.36, 0.42), bit(tube(0.028, 0.028, 0.75, 6), DARK, { at: [0, 0.42, 0], turn: [0, 0, Math.PI / 2] }), bit(tube(0.075, 0.115, 1.25, 12), dress === "modern" ? "#5a5d4a" : "#8c6d35", { at: [0, 0.58, -0.32], turn: [-Math.PI / 2 + 0.07, 0, 0] }), bit(ball(0.06), "#8c6d35", { at: [0, 0.53, 0.34] }), bit(box(0.16, 0.13, 1.35), WOOD, { at: [0, 0.31, 0.62], turn: [0.25, 0, 0] }), dress === "modern" ? bit(box(0.75, 0.5, 0.03), "#5a5d4a", { at: [0, 0.65, -0.12] }) : []);
}
export const tank = () => all(
  [-1, 1].map((s) => [bit(box(0.3, 0.34, 2), "#33322c", { at: [s * 0.55, 0.22, 0] }), [-0.75, -0.38, 0, 0.38, 0.75].map((z) => bit(tube(0.15, 0.15, 0.05, 9), "#4d4b40", { at: [s * 0.72, 0.18, z], turn: [0, 0, Math.PI / 2] }))]),
  bit(box(0.95, 0.34, 1.8), "#6b6a52", { side: 0.4, at: [0, 0.46, 0.02] }), bit(box(1.36, 0.06, 1.92), "#6b6a52", { side: 0.4, at: [0, 0.42, 0] }), bit(tube(0.38, 0.46, 0.32, 10), "#6b6a52", { side: 0.5, at: [0, 0.78, 0.1] }), bit(tube(0.045, 0.055, 1.15, 8), "#4a493b", { at: [0, 0.8, -0.8], turn: [-Math.PI / 2, 0, 0] }), bit(tube(0.15, 0.15, 0.08, 9), "#4a493b", { at: [0.12, 0.97, 0.2] }));
export const plane = () => all(
  bit(tube(0.075, 0.03, 0.72, 9), "#5f6a72", { side: 0.5, at: [0, 0, 0.1], turn: [-Math.PI / 2, 0, 0] }), bit(tube(0.068, 0.078, 0.2, 9), "#3d4349", { at: [0, 0, -0.33], turn: [-Math.PI / 2, 0, 0] }), bit(ball(0.05), "#b8d2dc", { at: [0, 0.066, -0.04], size: [0.8, 0.8, 2] }),
  [-1, 1].map((s) => [bit(box(0.52, 0.018, 0.2), "#5f6a72", { side: 0.6, at: [s * 0.3, -0.02, -0.08], turn: [0, 0, s * 0.07] }), bit(tube(0.062, 0.062, 0.006, 12), "#f3ead6", { at: [s * 0.4, 0.02, -0.08], turn: [0, 0, s * 0.07] })]),
  bit(box(0.36, 0.014, 0.1), "#5f6a72", { side: 0.6, at: [0, 0.01, 0.43] }), bit(box(0.014, 0.16, 0.12), "#5f6a72", { side: 0.8, at: [0, 0.08, 0.43] }), bit(tube(0.19, 0.19, 0.004, 14), "#8d9296", { at: [0, 0, -0.44], turn: [Math.PI / 2, 0, 0] }));

// A hull, a rib at a time from stern to bow. One unit long.
function hull(beam, deep, high, sheer, color, side) {
  const P = [], n = 14, m = 7, rib = (i) => { const u = i / n, wide = Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.8)), 0.62) * (i === n ? 0 : 1), lift = sheer * (2 * u - 0.9) ** 2; return Array.from({ length: m + 1 }, (_, j) => { const a = (j / m) * Math.PI, w = Math.cos(a), d = Math.sin(a); return [w * beam * 0.5 * wide * (j === 0 || j === m ? 1 : 0.96), j === 0 || j === m ? high + lift : (high + lift) * (1 - d) - deep * d ** 0.7, 0.5 - u]; }); };
  for (let i = 0; i < n; i++) { const a = rib(i), b = rib(i + 1); for (let j = 0; j < m; j++) P.push(...a[j], ...b[j], ...a[j + 1], ...b[j], ...b[j + 1], ...a[j + 1]); P.push(...a[0].map((v, k) => (k === 1 ? v - high * 0.25 : v)), ...a[m].map((v, k) => (k === 1 ? v - high * 0.25 : v)), ...b[0].map((v, k) => (k === 1 ? v - high * 0.25 : v)), ...b[0].map((v, k) => (k === 1 ? v - high * 0.25 : v)), ...a[m].map((v, k) => (k === 1 ? v - high * 0.25 : v)), ...b[m].map((v, k) => (k === 1 ? v - high * 0.25 : v))); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  g.computeVertexNormals();
  return bit(g, color, { side });
}
function sail(w, h, belly, at, side, turn = 0) {
  const g = new THREE.PlaneGeometry(w, h, 8, 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -belly * Math.cos((p.getX(i) / w) * Math.PI) * Math.cos((p.getY(i) / h) * Math.PI * 0.8));
  g.computeVertexNormals();
  return bit(g, "#efe3c6", { side, at, turn: [0, turn, 0] });
}
export function ship(vessel) {
  if (vessel === "destroyer") { // grey steel: a long low hull, gun turrets fore and aft, a bridge, two funnels and a lattice mast
    const G = "#7b858d", turret = (z, y, way) => [bit(box(0.062, 0.032, 0.075), "#68727a", { side: 0.25, at: [0, y, z] }), [-0.013, 0.013].map((x) => bit(tube(0.0045, 0.0055, 0.13, 6), "#3a4046", { at: [x, y + 0.006, z - way * 0.09], turn: [-Math.PI / 2 + way * 0.12, 0, 0] }))];
    return all(hull(0.125, 0.035, 0.062, 0.05, G, 0.3), bit(box(0.088, 0.008, 0.78), "#8c7f68", { at: [0, 0.062, 0.03] }), turret(-0.29, 0.088, 1), turret(-0.19, 0.118, 1), turret(0.33, 0.085, -1), bit(box(0.05, 0.05, 0.05), G, { at: [0, 0.08, -0.19] }),
      bit(box(0.082, 0.07, 0.13), G, { side: 0.15, at: [0, 0.1, -0.08] }), bit(box(0.07, 0.04, 0.075), "#8d979f", { at: [0, 0.152, -0.09] }), bit(box(0.072, 0.012, 0.077), "#2a3036", { at: [0, 0.155, -0.09] }), bit(box(0.07, 0.045, 0.2), G, { at: [0, 0.085, 0.13] }),
      [0.04, 0.16].map((z) => [bit(tube(0.021, 0.026, 0.11, 10), "#68727a", { at: [0, 0.15, z], turn: [0.12, 0, 0] }), bit(tube(0.0225, 0.0225, 0.018, 10), "#23282c", { at: [0, 0.2, z + 0.006], turn: [0.12, 0, 0] })]),
      bit(tube(0.004, 0.007, 0.2, 5), "#3a4046", { at: [0, 0.26, -0.05] }), bit(box(0.06, 0.004, 0.004), "#3a4046", { at: [0, 0.31, -0.05] }), bit(box(0.075, 0.045, 0.002), "#ffffff", { side: 1, at: [0.04, 0.33, -0.05] }), bit(tube(0.003, 0.003, 0.13, 4), "#3a4046", { at: [0, 0.12, 0.47] }), bit(box(0.075, 0.045, 0.002), "#ffffff", { side: 1, at: [0.038, 0.165, 0.47] }));
  }
  if (vessel === "carrier")
    return all(hull(0.15, 0.03, 0.06, 0.02, "#6d7780", 0.72), bit(box(0.17, 0.014, 0.98), "#7d7462", { at: [0, 0.078, 0] }), bit(box(0.006, 0.003, 0.9), "#e8e0c8", { at: [0, 0.087, 0] }), bit(box(0.165, 0.003, 0.09), "#ffffff", { side: 1, at: [0, 0.087, 0.44] }), bit(box(0.165, 0.003, 0.11), "#ffffff", { side: 1, at: [0, 0.087, -0.43] }), bit(box(0.035, 0.07, 0.14), "#6d7780", { side: 0.3, at: [0.08, 0.12, -0.05] }), bit(box(0.03, 0.05, 0.06), "#59626a", { at: [0.08, 0.175, -0.06] }), bit(tube(0.004, 0.006, 0.12, 5), "#3a4046", { at: [0.08, 0.25, -0.06] }), [0.36, 0.3, 0.24].flatMap((z, i) => [-0.035, 0.03].map((x) => [bit(box(0.05, 0.006, 0.012), "#4b555d", { side: 0.6, at: [x, 0.092, z + i * 0.004] }), bit(box(0.01, 0.01, 0.045), "#4b555d", { side: 0.6, at: [x, 0.092, z + 0.008] })])));
  const mast = (z, h) => bit(tube(0.007, 0.012, h, 6), "#4b3421", { at: [0, 0.05 + h / 2, z] }), yard = (y, z, w) => bit(tube(0.006, 0.006, w, 5), "#4b3421", { at: [0, y, z], turn: [0, 0, Math.PI / 2] });
  if (vessel === "steamer") { // an iron paddle steamer: low, black, a tall funnel, wheels in boxes at her sides
    const z = 0.03, box2 = (s) => [
      bit(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 20, 1, false, 0, Math.PI), "#1d2023", { at: [s * 0.108, 0.05, z], turn: [0, 0, Math.PI / 2] }), bit(new THREE.CylinderGeometry(0.075, 0.075, 0.066, 16, 1, false, 0, Math.PI), "#ffffff", { side: 1, at: [s * 0.108, 0.052, z], turn: [0, 0, Math.PI / 2] }),
      bit(new THREE.TorusGeometry(0.115, 0.007, 5, 18, Math.PI), "#e0c374", { at: [s * 0.139, 0.05, z], turn: [0, Math.PI / 2, 0] }), bit(box(0.066, 0.012, 0.27), "#a98558", { at: [s * 0.108, 0.05, z] }),
      Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return bit(box(0.045, 0.028, 0.007), "#9b6b3e", { at: [s * 0.108, 0.04 + Math.cos(a) * 0.085, z + Math.sin(a) * 0.09], turn: [a, 0, 0] }); })];
    return all(hull(0.16, 0.035, 0.075, 0.03, "#1b1e21", 0), bit(box(0.135, 0.012, 0.82), "#b99261", { at: [0, 0.066, 0.02] }), [-1, 1].map(box2),
      bit(tube(0.031, 0.036, 0.36, 14), "#131517", { at: [0, 0.24, -0.06] }), bit(tube(0.0385, 0.0385, 0.022, 14), "#c0392b", { at: [0, 0.385, -0.06] }), bit(tube(0.036, 0.036, 0.012, 14), "#2e3236", { at: [0, 0.42, -0.06] }), bit(box(0.08, 0.05, 0.13), "#7a5331", { at: [0, 0.095, 0.13] }), bit(box(0.24, 0.01, 0.045), "#d9c08a", { at: [0, 0.168, z] }),
      mast(-0.27, 0.44), mast(0.29, 0.4), yard(0.42, -0.27, 0.24), sail(0.22, 0.16, 0.03, [0, 0.33, -0.276], 0), [-0.38, 0.41].map((q) => bit(tube(0.013, 0.018, 0.13, 8), "#3a3d40", { at: [0, 0.095, q], turn: [q < 0 ? -1.45 : 1.45, 0, 0] })),
      bit(box(0.12, 0.07, 0.002), "#ffffff", { side: 1, at: [0.06, 0.25, 0.49] }), bit(tube(0.0035, 0.0035, 0.22, 4), "#4b3421", { at: [0, 0.18, 0.49] }));
  }
  if (vessel === "junk") { // a war junk: a high stern, a painted band, stiff sails ribbed with bamboo
    const ribbed = (w, h, y, z, t) => [sail(w, h, 0.012, [w * 0.08, y, z], 0.12, t), Array.from({ length: 6 }, (_, i) => bit(tube(0.0032, 0.0032, w * 1.03, 4), "#7a5530", { at: [w * 0.08, y - h / 2 + (h * i) / 5, z], turn: [0, t, Math.PI / 2] }))];
    return all(hull(0.24, 0.045, 0.085, 0.13, "#7c4f2c", 0), bit(box(0.2, 0.022, 0.5), "#ffffff", { side: 0.9, at: [0, 0.066, 0.02] }), bit(box(0.17, 0.07, 0.16), "#8d5a33", { at: [0, 0.17, 0.4] }), bit(box(0.19, 0.012, 0.19), "#5b3a20", { at: [0, 0.21, 0.4] }), bit(box(0.16, 0.012, 0.6), "#b08c5c", { at: [0, 0.068, -0.02] }),
      [[-0.32, 0.36, 0.2, 0.22], [-0.02, 0.56, 0.32, 0.36], [0.27, 0.38, 0.18, 0.2]].flatMap(([z, h, w, tall]) => [mast(z, h), ribbed(w, tall, 0.07 + h * 0.6, z - 0.012, 0.28)]),
      bit(box(0.09, 0.055, 0.002), "#ffffff", { side: 1, at: [0.045, 0.6, -0.02] }), bit(box(0.07, 0.045, 0.002), "#ffffff", { side: 1, at: [0.035, 0.42, 0.27] }));
  }
  if (vessel === "warship") // a ship of the line
    return all(hull(0.2, 0.05, 0.1, 0.05, "#3a2a1e", 0), bit(box(0.187, 0.02, 0.6), "#ffffff", { side: 0.85, at: [0, 0.062, 0.05] }), [[-0.3, 0.42], [0, 0.5], [0.28, 0.38]].flatMap(([z, h]) => [mast(z, h), [0.62, 0.92].map((q) => yard(0.05 + h * q, z, h * (0.85 - q * 0.4))), sail(h * 0.6, h * 0.34, 0.035, [0, 0.05 + h * 0.44, z], 0.05), sail(h * 0.46, h * 0.26, 0.03, [0, 0.05 + h * 0.77, z], 0.05)]), bit(box(0.09, 0.05, 0.002), "#ffffff", { side: 1, at: [0.045, 0.27, 0.49] }), bit(tube(0.003, 0.003, 0.2, 4), "#4b3421", { at: [0, 0.2, 0.49] }));
  // A galley: oars, one broad sail, shields along the side.
  return all(hull(0.19, 0.04, 0.075, 0.09, "#6e482a", 0), [-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => bit(tube(0.0035, 0.0045, 0.2, 4), "#a98558", { limb: 1, py: 0.07, sign: s, at: [s * 0.155, 0.025, -0.24 + i * 0.062], turn: [0, 0, s * 1.02] }))), [-1, 1].flatMap((s) => Array.from({ length: 8 }, (_, i) => bit(tube(0.024, 0.024, 0.006, 9), i % 2 ? "#e6d7ae" : "#ffffff", { side: i % 2 ? 0 : 1, at: [s * 0.094, 0.072, -0.21 + i * 0.062], turn: [0, 0, Math.PI / 2] }))), mast(-0.04, 0.5), yard(0.5, -0.04, 0.36), sail(0.34, 0.3, 0.06, [0, 0.35, -0.045], 0.12), bit(new THREE.PlaneGeometry(0.1, 0.27), "#ffffff", { side: 1, at: [0, 0.34, -0.112] }), bit(new THREE.PlaneGeometry(0.1, 0.27), "#ffffff", { side: 1, at: [0, 0.34, -0.085], turn: [0, Math.PI, 0] }), bit(tube(0.008, 0.014, 0.16, 6), "#6e482a", { at: [0, 0.17, 0.49], turn: [0.3, 0, 0] }), bit(tube(0.006, 0.013, 0.18, 6), "#6e482a", { at: [0, 0.18, -0.5], turn: [-0.35, 0, 0] }));
}

// What carries an army over water: a rowing boat, or a landing craft. One unit long.
export const boat = (dress) => dress === "modern"
  ? all([-1, 1].map((s) => bit(box(0.03, 0.17, 0.92), "#6d7780", { side: 0.16, at: [s * 0.17, 0.05, 0.03] })), bit(box(0.34, 0.03, 0.92), "#4d565d", { at: [0, 0.01, 0.03] }), bit(box(0.36, 0.2, 0.03), "#6d7780", { side: 0.16, at: [0, 0.07, -0.44], turn: [0.35, 0, 0] }), bit(box(0.36, 0.2, 0.1), "#59626a", { side: 0.1, at: [0, 0.07, 0.46] }))
  : all(hull(0.36, 0.05, 0.075, 0.06, "#7a5030", 0), [-0.22, 0.02, 0.26].map((z) => bit(box(0.32, 0.015, 0.05), "#a07748", { at: [0, 0.055, z] })), [-1, 1].flatMap((s) => [-0.16, 0.08, 0.3].map((z) => bit(tube(0.006, 0.009, 0.34, 4), "#b08c5c", { limb: 1, py: 0.07, sign: s, at: [s * 0.27, 0.05, z], turn: [0, 0, s * 1.15] }))));

// Trees, stones and grass: no sides, no limbs.
const jag = (g, by, seed) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + by * (Math.sin(x * 9.1 + seed) * Math.cos(y * 8.3 + seed * 2) + Math.sin(z * 10.7 + seed * 3) * 0.6); p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g; };
const blob = (r, at, color, seed, size = [1, 1, 1]) => { const g = jag(mergeIco(r), 0.13, seed); return bit(g, color, { at, size }); };
const mergeIco = (r) => new THREE.SphereGeometry(r, 7, 6);
// A crown is many clumps, not one ball.
const crown = (n, seed, wide, tall, mid, colors) => Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, a = i * 2.4 + seed, up = 1 - 2 * u, r = Math.sqrt(1 - up * up), k = 0.6 + 0.12 * Math.sin(i * 5.1 + seed); return blob(0.17 + 0.05 * Math.sin(i * 3.7 + seed), [Math.cos(a) * r * wide * k, mid + up * tall * k, Math.sin(a) * r * wide * k], colors[i % colors.length], i + seed, [1.15, 0.85, 1.15]); });
export const oak = () => all(bit(tube(0.045, 0.085, 0.62, 6), "#4e3a27", { at: [0, 0.3, 0] }), blob(0.3, [0, 0.9, 0], "#33461f", 1, [1.15, 1, 1.15]), crown(17, 1, 0.62, 0.5, 0.92, ["#50672f", "#465b29", "#5d7337", "#3f5325"]));
export const pine = () => all(bit(tube(0.035, 0.07, 0.6, 6), "#4a3524", { at: [0, 0.26, 0] }), [[0.44, 0.5, 0.56], [0.38, 0.46, 0.8], [0.31, 0.44, 1.03], [0.24, 0.4, 1.26], [0.16, 0.36, 1.47], [0.09, 0.3, 1.66]].map(([r, h, y], i) => bit(jag(new THREE.ConeGeometry(r, h, 11, 2), 0.16, i * 3), ["#2b4027", "#30472a", "#364f2e", "#3c5732", "#425f37", "#48673b"][i], { at: [0, y, 0] })));
export const stone = () => bit(jag(new THREE.IcosahedronGeometry(0.5, 1), 0.2, 7), "#8a857a", { size: [1, 0.62, 0.85], at: [0, 0.14, 0] });
export function tuft() {
  const P = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 0.16 + (i % 3) * 0.06, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.62 + (i % 2) * 0.32; P.push(x - Math.sin(a) * 0.05, 0, z + Math.cos(a) * 0.05, x + Math.sin(a) * 0.05, 0, z - Math.cos(a) * 0.05, x * 2.1, h, z * 2.1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  return bit(g, "#6f7f3a");
}
