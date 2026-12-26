// The people of the acted scenes: original figures made of soft blocks, with
// elbows, knees and a face. Every piece hangs from the one above it, and the
// angles come from poses.ts. Nothing is decided here.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Bench, keep, move, pieceShape } from "../table/shapes.js";
import { boundsOf, things } from "../table/things.ts";

export const SKIN = ["#F7D3B5", "#EDBE98", "#E2AC80", "#CD9263", "#B3764A", "#8F5A38", "#6F432A", "#523021"];
const TAU = Math.PI * 2;
export const tint = (hex, k) => "#" + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(Math.max(0, Math.min(255, k < 0 ? v * (1 + k) : v + (255 - v) * k))).toString(16).padStart(2, "0"); }).join("").toUpperCase();
const block = (b, color, w, h, d, m, r = 0.05) => b.geometry(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), color, m);
const ball = (b, color, m, a = 14, c = 10) => b.geometry(new THREE.SphereGeometry(1, a, c), color, m);
const tube = (b, color, top, low, h, m, around = 18) => b.geometry(new THREE.CylinderGeometry(top, low, h, around), color, m);

const HIP = 0.62, SHOULDER = 0.44, NECK = 0.55, THIGH = 0.3, UPPER = 0.24;
const torso = (p) => keep(`t:${p.top}:${p.bottom}:${p.robe}:${p.apron}:${p.suit}:${p.badge}:${p.name.length % 4}`, () => {
  const b = new Bench(), trim = tint(p.top, p.top < "#555555" ? 0.35 : -0.28);
  block(b, p.top, 0.45, 0.55, 0.28, move(0, 0.29, 0), 0.09);
  if (p.robe) { block(b, trim, 0.47, 0.09, 0.3, move(0, 0.12, 0), 0.035); for (const s of [-1, 1]) block(b, trim, 0.055, 0.32, 0.03, move(s * 0.055, 0.4, 0.138, 1, 1, 1, 0, 0, s * -0.34), 0.012); }
  else if (p.suit) { // a shirt and a tie between two lapels
    const lapel = tint(p.top, p.top < "#555555" ? 0.16 : -0.2), tie = ["#A8322E", "#2F5C9E", "#3E7A56", "#C79A35"][p.name.length % 4];
    b.geometry(new THREE.ShapeGeometry(new THREE.Shape([[-0.1, 0.56], [0.1, 0.56], [0, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)))), "#F4F2EA", move(0, 0, 0.1425)); block(b, tie, 0.05, 0.045, 0.02, move(0, 0.515, 0.15), 0.01); block(b, tie, 0.048, 0.24, 0.014, move(0, 0.38, 0.147), 0.006);
    for (const s of [-1, 1]) { block(b, lapel, 0.062, 0.36, 0.03, move(s * 0.072, 0.395, 0.147, 1, 1, 1, 0, 0, s * -0.29), 0.012); block(b, "#F4F2EA", 0.075, 0.04, 0.05, move(s * 0.05, 0.55, 0.12, 1, 1, 1, 0, 0, s * 0.5), 0.012); } for (const y of [0.17, 0.07]) ball(b, lapel, move(0, y, 0.143, 0.016, 0.016, 0.009), 8, 6); block(b, "#F4F2EA", 0.07, 0.03, 0.012, move(0.13, 0.4, 0.143), 0.004);
  }
  else { block(b, tint(p.bottom, -0.2), 0.455, 0.07, 0.285, move(0, 0.035, 0), 0.03); block(b, "#E7C15A", 0.07, 0.055, 0.02, move(0, 0.035, 0.145), 0.01); for (const s of [-1, 1]) block(b, tint(p.top, 0.42), 0.11, 0.045, 0.05, move(s * 0.06, 0.545, 0.115, 1, 1, 1, 0, 0, s * 0.5), 0.015); for (let i = 0; i < 3; i++) ball(b, trim, move(0, 0.44 - i * 0.12, 0.142, 0.014, 0.014, 0.008), 8, 6); }
  if (p.badge) { block(b, "#22283A", 0.045, 0.24, 0.016, move(0, 0.4, 0.145), 0.006); b.geometry(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 6), "#EDB92E", move(0.125, 0.41, 0.146, 1, 1, 1, Math.PI / 2)); for (const s of [-1, 1]) block(b, trim, 0.1, 0.085, 0.012, move(s * 0.125, 0.33, 0.142), 0.01); }
  if (p.apron) { block(b, "#EFE6D2", 0.34, 0.5, 0.03, move(0, 0.2, 0.145), 0.012); }
  return b.done();
});
const skirt = (p) => keep(`k:${p.top}:${p.apron}`, () => { const b = new Bench(), g = new THREE.CylinderGeometry(0.235, 0.335, 0.62, 4, 1); g.rotateY(Math.PI / 4); const soft = new THREE.CylinderGeometry(0.24, 0.31, 0.56, 22, 1); b.geometry(soft, p.top, move(0, -0.25, 0, 1, 1, 0.72)); tube(b, tint(p.top, -0.28), 0.311, 0.318, 0.05, move(0, -0.515, 0, 1, 1, 0.72), 22); if (p.apron) block(b, "#EFE6D2", 0.33, 0.42, 0.03, move(0, -0.18, 0.2, 1, 1, 1, -0.09), 0.012); return b.done(); });
const thigh = (color) => keep(`h:${color}`, () => { const b = new Bench(); block(b, color, 0.19, THIGH + 0.12, 0.21, move(0, -THIGH / 2, 0), 0.07); return b.done(); });
const shin = (color, robe) => keep(`s:${color}:${robe}`, () => { const b = new Bench(); block(b, color, 0.175, 0.3, 0.19, move(0, -0.12, 0), 0.06); block(b, robe ? "#2B2A2E" : "#3A2A20", 0.185, 0.1, 0.29, move(0, -0.27, 0.045), 0.045); return b.done(); });
const upper = (color) => keep(`u:${color}`, () => { const b = new Bench(); block(b, color, 0.155, UPPER + 0.13, 0.17, move(0, -UPPER / 2 + 0.01, 0), 0.07); return b.done(); });
const lower = (color, skin, robe) => keep(`l:${color}:${skin}:${robe}`, () => { const b = new Bench(), c = SKIN[skin]; block(b, color, robe ? 0.18 : 0.145, 0.24, robe ? 0.2 : 0.155, move(0, -0.09, 0), 0.055); block(b, c, 0.135, 0.14, 0.13, move(0, -0.255, 0.005), 0.058); block(b, c, 0.045, 0.09, 0.055, move(0, -0.235, 0.075, 1, 1, 1, 0.3), 0.02); return b.done(); });

function wearHat(b, id, color) {
  const dark = tint(color, -0.3), light = tint(color, 0.3);
  if (id === "crown") { tube(b, "#EDB92E", 0.21, 0.2, 0.1, move(0, 0.5, 0)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; b.geometry(new THREE.ConeGeometry(0.075, 0.12, 4), "#EDB92E", move(Math.cos(a) * 0.17, 0.59, Math.sin(a) * 0.17, 1, 1, 0.5, 0, Math.PI / 2 - a, 0)); ball(b, "#EDB92E", move(Math.cos(a) * 0.17, 0.655, Math.sin(a) * 0.17, 0.024), 8, 6); if (i % 2) ball(b, "#C93A32", move(Math.cos(a) * 0.21, 0.5, Math.sin(a) * 0.21, 0.022), 8, 6); } }
  else if (id === "top") { tube(b, color, 0.33, 0.33, 0.03, move(0, 0.45, 0), 28); tube(b, color, 0.21, 0.2, 0.32, move(0, 0.6, 0), 28); tube(b, "#B7413A", 0.206, 0.207, 0.06, move(0, 0.5, 0), 28); }
  else if (id === "bowler") { tube(b, color, 0.31, 0.31, 0.03, move(0, 0.44, 0), 28); b.geometry(new THREE.SphereGeometry(0.22, 22, 10, 0, TAU, 0, Math.PI / 2), color, move(0, 0.45, 0, 1, 0.95, 1)); tube(b, dark, 0.224, 0.224, 0.05, move(0, 0.475, 0), 28); }
  else if (id === "straw") { tube(b, color, 0.4, 0.42, 0.03, move(0, 0.43, 0), 28); tube(b, color, 0.17, 0.22, 0.17, move(0, 0.52, 0), 24); tube(b, "#B5563C", 0.222, 0.226, 0.05, move(0, 0.465, 0), 24); }
  else if (id === "cone") { b.geometry(new THREE.ConeGeometry(0.44, 0.27, 26), color, move(0, 0.55, 0)); for (const [r, y] of [[0.31, 0.5], [0.18, 0.58]]) b.geometry(new THREE.TorusGeometry(r, 0.008, 5, 26), dark, move(0, y, 0, 1, 1, 1, Math.PI / 2)); }
  else if (id === "turban") { for (let i = 0; i < 4; i++) b.geometry(new THREE.TorusGeometry(0.21 - i * 0.03, 0.075, 8, 22), i % 2 ? light : color, move(0, 0.44 + i * 0.062, 0, 1, 1, 1, Math.PI / 2 + (i % 2 ? 0.12 : -0.12), 0, 0)); ball(b, color, move(0, 0.6, 0, 0.13)); ball(b, "#E7B33C", move(0, 0.52, 0.26, 0.035)); }
  else if (id === "helmet") { b.geometry(new THREE.SphereGeometry(0.27, 22, 10, 0, TAU, 0, Math.PI / 2), color, move(0, 0.35, 0, 1, 1.05, 1)); tube(b, dark, 0.29, 0.3, 0.045, move(0, 0.36, 0), 24); tube(b, "#C93A32", 0.012, 0.05, 0.11, move(0, 0.68, 0), 10); ball(b, "#E7B33C", move(0, 0.63, 0, 0.04), 10, 8); }
  else if (id === "skull") { b.geometry(new THREE.SphereGeometry(0.255, 22, 9, 0, TAU, 0, Math.PI / 2.1), color, move(0, 0.34, 0, 1, 0.92, 1)); ball(b, "#C93A32", move(0, 0.6, 0, 0.035)); tube(b, light, 0.262, 0.262, 0.05, move(0, 0.375, 0), 24); }
  else if (id === "official") { tube(b, color, 0.25, 0.25, 0.13, move(0, 0.47, 0), 24); b.geometry(new THREE.SphereGeometry(0.22, 20, 8, 0, TAU, 0, Math.PI / 2), "#B7302A", move(0, 0.52, 0, 1, 0.7, 1)); ball(b, "#E7B33C", move(0, 0.7, 0, 0.045)); tube(b, dark, 0.3, 0.25, 0.07, move(0, 0.44, 0), 24); }
  else if (id === "scarf") { b.geometry(new THREE.SphereGeometry(0.285, 22, 12, 0, TAU, 0, Math.PI / 1.75), color, move(0, 0.28, -0.015, 1, 0.98, 1, -0.32)); ball(b, dark, move(0, 0.14, -0.26, 0.07, 0.09, 0.05)); }
  else if (id === "tricorn") { const g = new THREE.CylinderGeometry(0.4, 0.3, 0.1, 3); b.geometry(g, color, move(0, 0.48, 0, 1, 1, 0.92, 0, Math.PI)); b.geometry(new THREE.SphereGeometry(0.2, 18, 8, 0, TAU, 0, Math.PI / 2), color, move(0, 0.48, 0)); }
  else if (id === "hard") { b.geometry(new THREE.SphereGeometry(0.27, 22, 10, 0, TAU, 0, Math.PI / 2), color, move(0, 0.4, 0, 1, 0.8, 1)); tube(b, color, 0.31, 0.31, 0.025, move(0, 0.405, 0.03), 24); block(b, light, 0.06, 0.06, 0.44, move(0, 0.6, 0), 0.02); ball(b, "#FFF3C4", move(0, 0.52, 0.245, 0.055, 0.055, 0.03)); }
  else if (id === "chef") { tube(b, "#F6F3EA", 0.2, 0.2, 0.16, move(0, 0.5, 0)); for (let i = 0; i < 6; i++) ball(b, "#F6F3EA", move(Math.cos(i * 1.047) * 0.13, 0.65, Math.sin(i * 1.047) * 0.13, 0.13, 0.11, 0.13)); }
  else if (id === "police") { tube(b, color, 0.27, 0.235, 0.09, move(0, 0.535, -0.01, 1, 1, 1, 0.06), 26); tube(b, tint(color, 0.12), 0.255, 0.27, 0.025, move(0, 0.59, -0.012, 1, 1, 1, 0.06), 26); tube(b, "#14161D", 0.24, 0.245, 0.07, move(0, 0.465, 0), 26); block(b, "#14161D", 0.34, 0.025, 0.17, move(0, 0.43, 0.27, 1, 1, 1, 0.28), 0.012); b.geometry(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 6), "#EDB92E", move(0, 0.52, 0.255, 1, 1, 1, Math.PI / 2 - 0.1)); }
  else if (id === "steel") { b.geometry(new THREE.SphereGeometry(0.285, 24, 12, 0, TAU, 0, Math.PI / 2), color, move(0, 0.36, 0, 1, 0.94, 1)); tube(b, dark, 0.29, 0.315, 0.04, move(0, 0.365, 0), 26); }
  else if (id === "beanie") { b.geometry(new THREE.SphereGeometry(0.258, 22, 12, 0, TAU, 0, Math.PI / 2), color, move(0, 0.38, -0.005, 1, 1.02, 1)); tube(b, light, 0.264, 0.264, 0.085, move(0, 0.41, -0.005), 24); }
  else if (id === "cap") { b.geometry(new THREE.SphereGeometry(0.255, 22, 9, 0, TAU, 0, Math.PI / 2), color, move(0, 0.38, 0, 1, 0.66, 1)); block(b, dark, 0.34, 0.03, 0.18, move(0, 0.395, 0.27, 1, 1, 1, 0.12), 0.014); }
}
const covered = new Set(["police", "steel", "beanie", "cap", "bowler", "helmet", "turban", "skull", "scarf", "hard", "chef", "official", "straw", "cone", "top", "tricorn"]);
const head = (p) => keep(`d:${p.skin}:${p.hair}:${p.cut}:${p.hat}:${p.hatColor}:${p.beard}:${p.glasses}`, () => {
  const b = new Bench(), s = SKIN[p.skin], low = covered.has(p.hat);
  tube(b, tint(s, -0.12), 0.085, 0.09, 0.12, move(0, 0, 0));
  block(b, s, 0.46, 0.43, 0.42, move(0, 0.25, 0), 0.125);
  for (const x of [-1, 1]) ball(b, s, move(x * 0.235, 0.23, 0, 0.04, 0.06, 0.045), 10, 8);
  ball(b, tint(s, -0.13), move(0, 0.205, 0.222, 0.036, 0.032, 0.034), 12, 8);
  if (p.cut !== "bald") {
    if (p.cut === "curly" && low) { block(b, p.hair, 0.482, 0.24, 0.13, move(0, 0.33, -0.165), 0.055); for (const x of [-1, 1]) block(b, p.hair, 0.045, 0.13, 0.24, move(x * 0.226, 0.365, -0.05), 0.02); }
    else if (p.cut === "curly") { for (let i = 0; i < 22; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / 22) * 0.235, y = 0.47 - r * r * 1.2, z = Math.sin(a) * r - 0.025; if (z > 0.14 && y < 0.42) continue; ball(b, p.hair, move(Math.cos(a) * r, y, z, 0.075), 10, 8); } }
    else {
      if (!low) { block(b, p.hair, 0.49, 0.15, 0.45, move(0, 0.435, -0.012), 0.07); block(b, p.hair, 0.3, 0.085, 0.08, move(-0.07, 0.4, 0.2, 1, 1, 1, 0, 0, 0.1), 0.035); }
      block(b, p.hair, 0.485, p.cut === "queue" ? 0.2 : 0.27, 0.13, move(0, 0.32, -0.165), 0.06);
      if (p.cut !== "queue") for (const x of [-1, 1]) block(b, p.hair, 0.055, 0.17, 0.2, move(x * 0.225, 0.345, -0.06), 0.025);
      if (p.cut === "long") { block(b, p.hair, 0.47, 0.46, 0.13, move(0, 0.13, -0.19), 0.06); for (const x of [-1, 1]) block(b, p.hair, 0.075, 0.36, 0.16, move(x * 0.225, 0.17, -0.06), 0.035); }
      if (p.cut === "bun") ball(b, p.hair, move(0, low ? 0.3 : 0.55, low ? -0.27 : -0.1, 0.11));
      if (p.cut === "queue") for (let i = 0; i < 6; i++) ball(b, p.hair, move(0, 0.2 - i * 0.085, -0.25 - 0.018 * Math.sin(i), 0.047 - i * 0.003, 0.058, 0.045), 10, 8);
    }
  }
  if (p.beard) { block(b, p.hair, 0.4, 0.14, 0.13, move(0, 0.055, 0.17), 0.055); b.geometry(new THREE.ConeGeometry(0.13, 0.24, 12), p.hair, move(0, -0.06, 0.185, 1, 1, 0.55, Math.PI)); for (const x of [-1, 1]) block(b, p.hair, 0.055, 0.17, 0.12, move(x * 0.215, 0.13, 0.11), 0.025); }
  if (p.glasses) { for (const x of [-1, 1]) b.geometry(new THREE.TorusGeometry(0.075, 0.011, 6, 20), "#2A2D35", move(x * 0.105, 0.275, 0.232)); block(b, "#2A2D35", 0.06, 0.014, 0.014, move(0, 0.28, 0.235), 0.005); }
  wearHat(b, p.hat, p.hatColor);
  return b.done();
});

// brow: [height, tilt], eye: how open, mouth: how far it curls
const FACE = { calm: [0, 0, 1, 0.12], happy: [0.022, -0.1, 0.92, 1], sad: [0.012, -0.42, 0.75, -0.9], angry: [-0.022, 0.46, 0.8, -0.75], scared: [0.035, -0.36, 1.18, -0.5], shocked: [0.055, -0.12, 1.32, 0], sly: [-0.004, 0.24, 0.62, 0.75], tired: [-0.006, -0.22, 0.5, -0.25] };
const face = (p, mood, mouth, blink) => keep(`f:${mood}:${mouth}:${blink}:${p.hair}:${p.beard}:${p.skin}`, () => {
  const b = new Bench(), [high, slant, open, curl] = FACE[mood], z = 0.212, lid = tint(SKIN[p.skin], -0.32), brow = p.hair === "#231A17" || p.hair === "#2B201A" ? "#1C1412" : tint(p.hair, -0.25);
  for (const x of [-1, 1]) {
    if (blink) block(b, lid, 0.1, 0.016, 0.014, move(x * 0.105, 0.27, z + 0.002), 0.006);
    else { ball(b, "#FFFFFF", move(x * 0.105, 0.275, z - 0.008, 0.062, 0.07 * open, 0.018), 18, 12); ball(b, "#201713", move(x * 0.1, 0.272, z + 0.008, mood === "shocked" || mood === "scared" ? 0.024 : 0.033, Math.min(0.042, 0.062 * open) * (mood === "shocked" ? 0.65 : 1), 0.01), 14, 10); ball(b, "#FFFFFF", move(x * 0.1 + 0.012, 0.29, z + 0.017, 0.009, 0.009, 0.004), 8, 6); }
    block(b, brow, 0.12, 0.028, 0.026, move(x * 0.105, 0.372 + high, z + 0.012, 1, 1, 1, 0, 0, x * slant), 0.011);
  }
  const y = p.beard ? 0.118 : 0.105, dark = "#4A1D1B";
  if (mouth > 1 && mood === "happy") { // a laugh is flat on top and round below
    b.geometry(new THREE.CircleGeometry(1, 22, Math.PI, Math.PI), dark, move(0, y + 0.03, z + 0.008, 0.092, 0.098, 1), 0); b.geometry(new THREE.CircleGeometry(1, 16, Math.PI, Math.PI), "#D8605C", move(0, y - 0.018, z + 0.011, 0.05, 0.042, 1), 0); block(b, "#FFFFFF", 0.13, 0.02, 0.008, move(0, y + 0.02, z + 0.012), 0.003);
  } else if (mouth) { const wide = mouth > 1 ? 0.075 : 0.055, tall = mouth > 1 ? (mood === "happy" ? 0.055 : 0.07) : 0.032; ball(b, dark, move(0, y, z - 0.004, wide, tall, 0.014), 18, 12); ball(b, "#D8605C", move(0, y - tall * 0.5, z + 0.004, wide * 0.6, tall * 0.35, 0.01), 12, 8); if (mouth > 1) block(b, "#FFFFFF", wide * 1.15, 0.018, 0.012, move(0, y + tall * 0.68, z + 0.005), 0.005); }
  else if (Math.abs(curl) < 0.2) block(b, dark, 0.1, 0.017, 0.012, move(0, y, z + 0.001), 0.006);
  else { const w = Math.abs(curl) * 2.2, r = 0.062 / Math.sin(Math.min(1.5, w / 2)), g = new THREE.TorusGeometry(r, 0.0095, 6, 18, w); b.geometry(g, dark, curl > 0 ? move(0, y + r * 0.86, z + 0.002, 1, 1, 0.8, 0, 0, -Math.PI / 2 - w / 2) : move(0, y - r * 0.92, z + 0.002, 1, 1, 0.8, 0, 0, Math.PI / 2 - w / 2)); }
  return b.done();
});

// Things made for a hand. Long ones stand along +y with the grip at 0.
const long = new Set(["flashlight", "pen", "hammer", "hoe", "broom", "sword", "torch", "flag", "sign", "lantern", "musket", "stick", "flower", "microphone"]), wood = "#8A5A35", iron = "#8D97A3";
const tool = (id) => keep(`tool:${id}`, () => {
  const b = new Bench();
  switch (id) {
    case "pen": tube(b, wood, 0.013, 0.013, 0.24, move(0, 0.02, 0), 8); b.geometry(new THREE.ConeGeometry(0.02, 0.07, 8), "#201A18", move(0, -0.13, 0, 1, 1, 1, Math.PI)); break;
    case "hammer": tube(b, wood, 0.02, 0.022, 0.42, move(0, 0.12, 0), 10); block(b, iron, 0.09, 0.1, 0.21, move(0, 0.33, 0.01), 0.02); break;
    case "hoe": tube(b, wood, 0.02, 0.022, 1.15, move(0, 0.12, 0), 10); block(b, iron, 0.15, 0.03, 0.2, move(0, 0.68, 0.09, 1, 1, 1, 0.35), 0.01); break;
    case "broom": tube(b, wood, 0.018, 0.018, 0.95, move(0, -0.1, 0), 10); tube(b, "#D9B25C", 0.05, 0.14, 0.27, move(0, -0.66, 0, 1, 1, 0.6), 14); break;
    case "sword": tube(b, "#5A3A22", 0.022, 0.022, 0.15, move(0, 0, 0), 10); block(b, "#E7B33C", 0.17, 0.03, 0.05, move(0, 0.085, 0), 0.012); block(b, "#D7DEE5", 0.05, 0.6, 0.016, move(0, 0.4, 0), 0.007); break;
    case "torch": tube(b, wood, 0.028, 0.02, 0.44, move(0, 0.1, 0), 10); ball(b, "#F2742B", move(0, 0.4, 0, 0.08, 0.14, 0.08)); ball(b, "#FFD75A", move(0, 0.37, 0.02, 0.055, 0.1, 0.07)); break;
    case "lantern": tube(b, "#3A2A20", 0.012, 0.012, 0.16, move(0, -0.02, 0), 8); ball(b, "#D8432F", move(0, -0.24, 0, 0.13, 0.15, 0.13)); for (const y of [-0.1, -0.38]) tube(b, "#E7B33C", 0.06, 0.06, 0.035, move(0, y, 0)); break;
    case "flag": tube(b, wood, 0.016, 0.016, 1.15, move(0, 0.4, 0), 10); block(b, "#C93A32", 0.52, 0.32, 0.018, move(0.27, 0.8, 0), 0.007); ball(b, "#E7B33C", move(0, 0.99, 0, 0.032)); break;
    case "sign": tube(b, wood, 0.02, 0.02, 0.62, move(0, 0.14, 0), 10); block(b, "#F1E6CC", 0.54, 0.34, 0.03, move(0, 0.58, 0.01), 0.012); block(b, "#C93A32", 0.4, 0.05, 0.012, move(0, 0.63, 0.03), 0.004); block(b, "#4A4650", 0.3, 0.035, 0.012, move(0, 0.54, 0.03), 0.004); break;
    case "letter": block(b, "#F8F0DB", 0.25, 0.32, 0.012, move(0, 0, 0), 0.005); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) block(b, "#6B5E52", i === 5 ? 0.09 : 0.18, 0.013, 0.004, move(i === 5 ? -0.045 : 0, 0.105 - i * 0.042, s * 0.007), 0.002); ball(b, "#C2342C", move(0.07, -0.115, 0.007, 0.024, 0.024, 0.007)); break;
    case "note": for (let i = 0; i < 3; i++) block(b, ["#D8CDAE", "#CDBF9A", "#E6DCC0"][i], 0.42, 0.2, 0.01, move(i * 0.012, i * 0.01, i * 0.012), 0.004); block(b, "#8E5B4A", 0.36, 0.14, 0.004, move(0.024, 0.02, 0.031), 0.003); block(b, "#E6DCC0", 0.33, 0.11, 0.004, move(0.024, 0.02, 0.034), 0.003); ball(b, "#8E5B4A", move(0.024, 0.02, 0.034, 0.045, 0.045, 0.006)); break; // paper money of no country in particular
    case "flower": tube(b, "#4E8B4A", 0.012, 0.014, 0.42, move(0, 0.1, 0), 8); for (const q of [-1, 1]) ball(b, "#5DA054", move(q * 0.045, 0.1, 0, 0.022, 0.12, 0.012, 0, 0, q * -0.4)); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ball(b, i % 2 ? "#E0524A" : "#F07A5E", move(Math.cos(a) * 0.038, 0.38, Math.sin(a) * 0.038, 0.036, 0.085, 0.036)); } break;
    case "musket": tube(b, wood, 0.026, 0.02, 0.86, move(0, 0.24, 0), 10); block(b, wood, 0.05, 0.26, 0.09, move(0, -0.2, 0.03, 1, 1, 1, 0.25), 0.02); tube(b, iron, 0.012, 0.012, 0.95, move(0, 0.42, 0.028), 8); break;
    case "picture": block(b, "#B98A3C", 0.46, 0.38, 0.035, move(0, 0.04, 0), 0.012); block(b, "#9CC4D8", 0.37, 0.29, 0.012, move(0, 0.04, 0.018), 0.003); ball(b, "#5E9A5B", move(-0.06, -0.055, 0.022, 0.12, 0.06, 0.005)); ball(b, "#F2C54B", move(0.1, 0.11, 0.024, 0.03, 0.03, 0.005)); break;
    case "vase": ball(b, "#F6F3EA", move(0, 0, 0, 0.12, 0.135, 0.12), 22, 16); tube(b, "#F6F3EA", 0.055, 0.045, 0.1, move(0, 0.15, 0), 20); tube(b, "#2F62B5", 0.06, 0.06, 0.016, move(0, 0.2, 0), 20); tube(b, "#2F62B5", 0.121, 0.121, 0.022, move(0, 0.01, 0), 24); tube(b, "#F6F3EA", 0.06, 0.075, 0.03, move(0, -0.13, 0), 20); break;
    case "bottle": tube(b, "#3F8F6B", 0.062, 0.062, 0.2, move(0, 0, 0), 18); b.geometry(new THREE.ConeGeometry(0.062, 0.07, 18), "#3F8F6B", move(0, 0.135, 0)); tube(b, "#3F8F6B", 0.022, 0.022, 0.09, move(0, 0.17, 0), 14); tube(b, "#A9764A", 0.026, 0.026, 0.035, move(0, 0.22, 0), 12); tube(b, "#F4ECD6", 0.064, 0.064, 0.09, move(0, -0.01, 0), 18); break;
    case "jewel": b.geometry(new THREE.CylinderGeometry(0.075, 0.12, 0.055, 8), "#7FD6E8", move(0, 0.075, 0)); b.geometry(new THREE.ConeGeometry(0.12, 0.17, 8), "#4DB9D6", move(0, -0.037, 0, 1, 1, 1, Math.PI)); break;
    case "hat": tube(b, "#4A3A30", 0.19, 0.19, 0.018, move(0, -0.04, 0), 26); tube(b, "#4A3A30", 0.1, 0.115, 0.14, move(0, 0.04, 0), 22); tube(b, "#C9A24A", 0.117, 0.118, 0.03, move(0, -0.01, 0), 22); break;
    case "laptop": block(b, "#B9C0C8", 0.4, 0.02, 0.27, move(0, -0.08, 0.06), 0.008); block(b, "#3B414B", 0.35, 0.006, 0.14, move(0, -0.068, 0.04), 0.002); block(b, "#B9C0C8", 0.4, 0.27, 0.018, move(0, 0.055, -0.1, 1, 1, 1, -0.2), 0.008); block(b, "#5FA8E8", 0.36, 0.22, 0.008, move(0, 0.055, -0.088, 1, 1, 1, -0.2), 0.003); break;
    case "basket": tube(b, "#C08B4C", 0.17, 0.12, 0.15, move(0, -0.05, 0), 18); tube(b, "#8F6231", 0.178, 0.178, 0.022, move(0, 0.025, 0), 20); for (const [x, z, c, k] of [[-0.07, 0.03, "#D8473C", 0.06], [0.05, 0.05, "#F0B63A", 0.055], [0.01, -0.06, "#6FA84F", 0.062], [0.09, -0.03, "#D8473C", 0.05], [-0.09, -0.05, "#E9812F", 0.055]]) ball(b, c, move(x, 0.055, z, k)); break;
    case "plate": tube(b, "#F6F3EA", 0.19, 0.12, 0.03, move(0, -0.03, 0), 26); ball(b, "#A8633A", move(-0.03, 0.01, 0, 0.09, 0.045, 0.07)); ball(b, "#6FA84F", move(0.08, 0.005, 0.03, 0.045, 0.032, 0.045)); ball(b, "#F0DFA8", move(0.05, 0.01, -0.07, 0.055, 0.035, 0.045)); break;
    case "rope": for (let i = 0; i < 3; i++) b.geometry(new THREE.TorusGeometry(0.12, 0.024, 8, 24), i % 2 ? "#BD975A" : "#CDA869", move((i - 1) * 0.012, 0, (i - 1) * 0.04)); block(b, "#A9813F", 0.05, 0.09, 0.15, move(0, 0.12, 0), 0.02); break;
    case "brick": block(b, "#A9A296", 0.27, 0.17, 0.19, move(0, 0, 0), 0.025); break;
    case "trophy": tube(b, "#E7B33C", 0.11, 0.05, 0.17, move(0, 0.1, 0), 20); tube(b, "#E7B33C", 0.02, 0.02, 0.09, move(0, -0.02, 0), 10); tube(b, "#5A3A22", 0.075, 0.085, 0.05, move(0, -0.085, 0), 18); for (const q of [-1, 1]) b.geometry(new THREE.TorusGeometry(0.048, 0.013, 8, 16), "#E7B33C", move(q * 0.115, 0.12, 0)); break;
    case "stick": tube(b, wood, 0.018, 0.022, 0.8, move(0, 0.16, 0), 10); ball(b, "#A8733F", move(0, 0.57, 0, 0.035)); break;
    case "microphone": tube(b, "#2B2F38", 0.024, 0.018, 0.2, move(0, 0, 0), 12); ball(b, "#9AA3AD", move(0, 0.14, 0, 0.05)); break;
    case "camera": block(b, "#2F343D", 0.24, 0.16, 0.1, move(0, 0, 0), 0.02); tube(b, "#4B525D", 0.055, 0.055, 0.08, move(0, 0, 0.08, 1, 1, 1, Math.PI / 2), 18); tube(b, "#8EC3DD", 0.04, 0.04, 0.01, move(0, 0, 0.122, 1, 1, 1, Math.PI / 2), 18); block(b, "#E9E4D8", 0.07, 0.035, 0.05, move(-0.05, 0.09, 0), 0.008); break;
    case "tape": { const g = new THREE.LatheGeometry([[0.085, -0.045], [0.145, -0.045], [0.145, 0.045], [0.085, 0.045], [0.085, -0.045]].map(([x, y]) => new THREE.Vector2(x, y)), 32); b.geometry(g, "#B9C0C8", move(0, 0.06, 0, 1, 1, 1, Math.PI / 2)); const c = new THREE.LatheGeometry([[0.075, -0.047], [0.092, -0.047], [0.092, 0.047], [0.075, 0.047], [0.075, -0.047]].map(([x, y]) => new THREE.Vector2(x, y)), 28); b.geometry(c, "#C9A06A", move(0, 0.06, 0, 1, 1, 1, Math.PI / 2)); block(b, "#C9D0D8", 0.13, 0.012, 0.088, move(0.05, -0.088, 0, 1, 1, 1, 0, 0, 0.12), 0.003); break; }
    case "telephone": block(b, "#23262E", 0.05, 0.25, 0.055, move(-0.03, 0.02, 0), 0.022); for (const y of [0.13, -0.09]) tube(b, "#23262E", 0.05, 0.042, 0.055, move(0.005, y, 0, 1, 1, 1, 0, 0, -Math.PI / 2), 16); for (let i = 0; i < 7; i++) b.geometry(new THREE.TorusGeometry(0.016, 0.006, 6, 10), "#3A3F4A", move(-0.02 - i * 0.004, -0.16 - i * 0.024, 0, 1, 1, 1, Math.PI / 2 + 0.3)); break;
    case "recorder": block(b, "#8A939E", 0.52, 0.36, 0.14, move(0, 0.06, 0), 0.02); block(b, "#2F343D", 0.48, 0.32, 0.01, move(0, 0.06, 0.071), 0.006); for (const x of [-0.12, 0.12]) { tube(b, "#D7DEE5", 0.098, 0.098, 0.018, move(x, 0.115, 0.085, 1, 1, 1, Math.PI / 2), 26); tube(b, "#7A4B33", 0.07, 0.07, 0.022, move(x, 0.115, 0.086, 1, 1, 1, Math.PI / 2), 24); tube(b, "#F4F2EA", 0.026, 0.026, 0.026, move(x, 0.115, 0.088, 1, 1, 1, Math.PI / 2), 14); } for (let i = 0; i < 4; i++) block(b, i === 3 ? "#D8432F" : "#E9E4D8", 0.055, 0.035, 0.02, move(-0.12 + i * 0.08, -0.045, 0.08), 0.006); break;
    case "flashlight": tube(b, "#2F343D", 0.032, 0.03, 0.24, move(0, 0.02, 0), 16); tube(b, "#4B525D", 0.055, 0.034, 0.08, move(0, 0.175, 0), 18); tube(b, "#FFF1B0", 0.048, 0.048, 0.012, move(0, 0.218, 0), 18); block(b, "#D8432F", 0.02, 0.04, 0.012, move(0, 0.06, 0.032), 0.004); break;
    case "door": block(b, "#5B6470", 1.02, 1.96, 0.08, move(0, 0.98, -0.02), 0.015); block(b, "#33548C", 0.86, 1.86, 0.08, move(0, 0.93, 0.02), 0.015); ball(b, "#E7C15A", move(-0.33, 0.92, 0.09, 0.045)); break;
    case "wheel": b.geometry(new THREE.TorusGeometry(0.13, 0.03, 10, 26), "#6F7783", move(0, 0, 0)); for (let i = 0; i < 3; i++) block(b, "#8D97A3", 0.24, 0.028, 0.025, move(0, 0, 0, 1, 1, 1, 0, 0, i * Math.PI / 3), 0.006); tube(b, "#E7B33C", 0.035, 0.035, 0.05, move(0, 0, 0, 1, 1, 1, Math.PI / 2), 14); for (let i = 0; i < 8; i++) block(b, "#6F7783", 0.045, 0.045, 0.05, move(Math.cos(i * Math.PI / 4) * 0.165, Math.sin(i * Math.PI / 4) * 0.165, 0, 1, 1, 1, 0, 0, i * Math.PI / 4), 0.008); break;
    case "cloth": for (let i = 0; i < 3; i++) block(b, ["#D8543C", "#EFE4CA", "#3E8CC7"][i], 0.34, 0.075, 0.25, move(0, i * 0.078, 0), 0.03); break;
    case "stone": { const g = new THREE.TorusGeometry(0.34, 0.15, 12, 30); b.geometry(g, "#B4AA98", move(0, 0.49, 0, 1, 1, 0.62), 0.6); break; }
    case "teacup": tube(b, "#F7F4EC", 0.075, 0.045, 0.1, move(0, 0, 0), 20); tube(b, "#9A5A2C", 0.066, 0.066, 0.006, move(0, 0.05, 0), 20); tube(b, "#3D77C2", 0.0745, 0.066, 0.018, move(0, 0.018, 0), 20); break;
    case "key": b.geometry(new THREE.TorusGeometry(0.06, 0.018, 8, 18), "#E7B33C", move(0, 0.14, 0)); block(b, "#E7B33C", 0.026, 0.22, 0.026, move(0, -0.02, 0), 0.008); block(b, "#E7B33C", 0.08, 0.026, 0.026, move(0.035, -0.11, 0), 0.008); break;
    case "fish": ball(b, "#7FA8BE", move(0, 0, 0, 0.19, 0.09, 0.05)); b.geometry(new THREE.ConeGeometry(0.09, 0.12, 4), "#5F8AA3", move(-0.2, 0, 0, 1, 1, 0.35, 0, 0, -Math.PI / 2)); ball(b, "#201713", move(0.12, 0.025, 0.045, 0.014)); break;
    case "bag": ball(b, "#A87B45", move(0, 0, 0, 0.13, 0.135, 0.12)); tube(b, "#7A5230", 0.05, 0.045, 0.03, move(0, 0.12, 0)); b.geometry(new THREE.ConeGeometry(0.08, 0.08, 12), "#A87B45", move(0, 0.165, 0, 1, 1, 1, Math.PI)); b.geometry(new THREE.TorusGeometry(0.035, 0.01, 6, 14), "#EDB92E", move(0, 0.0, 0.118)); break;
  }
  return b.done();
});
// A thing of the hand or of the table, and how large it has to be to measure `want` across.
export function heldShape(id) {
  if (!(id in things)) return { shape: tool(id), size: 1, low: id === "stone" ? 0 : -0.15, long: long.has(id), h: id === "stone" ? 0.98 : 0.3 };
  const t = things[id], at = boundsOf(t), wide = Math.max(at.w * 2, at.h); return { shape: pieceShape(id, [0, 1]), size: 1 / wide, low: 0, long: false, h: at.h / wide, table: true };
}
const M = () => new THREE.Matrix4(), rx = (a) => M().makeRotationX(a), ry = (a) => M().makeRotationY(a), rz = (a) => M().makeRotationZ(a), to = (x, y, z) => M().makeTranslation(x, y, z);
const two = new Set(["carry", "read", "bow"]);

const popped = () => keep("eye:out", () => { const b = new Bench(); ball(b, "#FFFFFF", move(0, 0, 0, 0.115, 0.13, 0.1), 20, 14); ball(b, "#201713", move(0, 0, 0.086, 0.036, 0.04, 0.022), 14, 10); return b.done(); });
const puff = () => keep("puff", () => { const b = new Bench(); for (const [x, y, r] of [[0, 0, 0.1], [0.08, 0.03, 0.07], [-0.07, 0.04, 0.075], [0.01, 0.09, 0.07]]) ball(b, "#FFFFFF", move(x, y, 0, r), 12, 8); return b.done(); });
const tear = () => keep("tear", () => { const b = new Bench(); ball(b, "#4FB4EE", move(0, 0, 0, 0.042, 0.052, 0.042), 12, 8); return b.done(); });
// The goose. Nobody knows why it is here. It wears yellow boots.
const bird = () => keep("goose:body", () => {
  const b = new Bench(), w = "#FBFAF5";
  ball(b, w, move(0, 0.42, 0, 0.21, 0.19, 0.3), 24, 16); b.geometry(new THREE.ConeGeometry(0.11, 0.24, 14), w, move(0, 0.5, -0.32, 1, 1, 0.6, -1.15)); tube(b, w, 0.068, 0.1, 0.44, move(0, 0.72, 0.21, 1, 1, 1, 0.12), 18); ball(b, w, move(0, 0.98, 0.25, 0.115, 0.11, 0.13), 20, 14);
  b.geometry(new THREE.ConeGeometry(0.068, 0.2, 16), "#F28A1C", move(0, 0.955, 0.43, 1.15, 1, 0.75, Math.PI / 2)); for (const x of [-1, 1]) { ball(b, "#201713", move(x * 0.085, 1.015, 0.325, 0.024, 0.03, 0.016), 12, 8); ball(b, "#FFFFFF", move(x * 0.092, 1.026, 0.338, 0.008), 8, 6); block(b, "#2A2320", 0.075, 0.018, 0.02, move(x * 0.075, 1.062, 0.33, 1, 1, 1, 0, 0, x * 0.42), 0.007); }
  return b.done();
});
const wing = () => keep("goose:wing", () => { const b = new Bench(); ball(b, "#EDEAE0", move(0, -0.1, -0.03, 0.045, 0.15, 0.22), 16, 12); return b.done(); });
const boot = () => keep("goose:boot", () => { const b = new Bench(); tube(b, "#F28A1C", 0.022, 0.022, 0.16, move(0, 0.2, 0), 10); tube(b, "#FFC928", 0.062, 0.06, 0.14, move(0, 0.09, 0), 16); block(b, "#FFC928", 0.12, 0.075, 0.2, move(0, 0.04, 0.045), 0.034); return b.done(); });
export function goose(g, out) {
  const root = to(...g.at).multiply(ry(g.turn)).multiply(rz(g.tilt)), add = (s, m) => out.push([s, m, 0.12]); add(bird(), root);
  for (const x of [-1, 1]) { add(wing(), root.clone().multiply(to(x * 0.2, 0.5, 0)).multiply(rz(x * (0.12 + 1.35 * g.flap)))); const w = Math.sin(g.step) * x; add(boot(), root.clone().multiply(to(x * 0.09, Math.max(0, w) * 0.09, w * 0.12)).multiply(rx(-w * 0.5))); }
}

// Everything one person is made of, as [shape, where it stands, what kind].
export function figure(a, out) {
  const p = a.look, k = p.size, pose = a.pose, add = (shape, m, tag = 0.1) => out.push([shape, m, tag]);
  const root = to(...a.at).multiply(ry(a.turn + pose.spin)).multiply(M().makeScale(k * (a.fun?.sx ?? 1), k * (a.fun?.sy ?? 1), k * (a.fun?.sx ?? 1))).multiply(to(0, pose.up, 0)).multiply(rx(pose.tip)).multiply(rz(pose.roll)), hips = root.clone().multiply(to(0, HIP, 0));
  const bent = Math.max(Math.abs(pose.legL[0]), Math.abs(pose.legR[0])) > 0.8 || pose.legL[1] > 1.1 || pose.legR[1] > 1.1, leg = p.robe ? p.top : p.bottom;
  for (const [s, [swing, bend]] of [[1, pose.legL], [-1, pose.legR]]) { const calm = p.robe && !bent ? 0.6 : 1, t = hips.clone().multiply(to(s * 0.115, -0.01, 0)).multiply(rx(-swing * calm)); add(thigh(leg), t); add(shin(p.robe && !bent ? SKIN[p.skin] : leg, p.robe), t.clone().multiply(to(0, -THIGH, 0)).multiply(rx(bend * calm))); }
  if (p.robe && !bent) add(skirt(p), hips.clone().multiply(rx(-(pose.legL[0] + pose.legR[0]) * 0.2)).multiply(rz(pose.legL[0] * 0.08)));
  const chest = hips.clone().multiply(rx(pose.waist)).multiply(ry(pose.twist)); add(torso(p), chest);
  let hand = null; const grips = [];
  for (const [s, [swing, wide, bend]] of [[1, pose.l], [-1, pose.r]]) { const t = chest.clone().multiply(to(s * 0.275, SHOULDER, 0)).multiply(rx(-swing)).multiply(rz(s * wide)); add(upper(p.top), t); const f = t.clone().multiply(to(0, -UPPER, 0)).multiply(rx(-bend)); add(lower(p.robe || p.top !== "#F1EFE8" ? p.top : p.top, p.skin, p.robe), f); hand = f.clone().multiply(to(0, -0.27, 0)); grips.push(new THREE.Vector3().setFromMatrixPosition(hand)); }
  const skull = chest.clone().multiply(to(0, NECK, 0)).multiply(rx(pose.head[0])).multiply(ry(pose.head[1])).multiply(rz(pose.head[2])); if (a.fun && a.fun.head !== 1) skull.multiply(M().makeScale(a.fun.head, a.fun.head, a.fun.head));
  if (a.fun?.eyes > 0.02) { const e = a.fun.eyes; for (const x of [-1, 1]) add(popped(), skull.clone().multiply(to(x * 0.112, 0.285, 0.2 + 0.09 * e)).multiply(M().makeScale(0.6 + 0.62 * e, 0.6 + 0.62 * e, 0.6 + 0.9 * e)), 0.12); }
  // Steam out of both ears, and tears by the bucket.
  if (a.fun?.steam !== undefined) for (const x of [-1, 1]) for (let i = 0; i < 4; i++) { const u = (a.fun.steam * 1.7 + i / 4) % 1, z = 0.35 + u * 0.9; add(puff(), skull.clone().multiply(to(x * (0.27 + u * 0.42), 0.27 + u * u * 0.3, 0)).multiply(M().makeScale(z, z, z)), 0.12); }
  if (a.fun?.tears !== undefined) for (const x of [-1, 1]) for (let i = 0; i < 6; i++) { const u = (a.fun.tears * 1.6 + i / 6) % 1; add(tear(), skull.clone().multiply(to(x * (0.13 + u * 0.42), 0.26 + u * 0.75 - u * u * 1.5, 0.23 + u * 0.12)), 0.12); }
  add(head(p), skull, 0.12); add(face(p, a.mood, pose.mouth, a.blink), skull, 0.12);
  if (a.held) {
    const h = heldShape(a.held);
    if (h.long && a.does !== "carry") { const down = a.held === "lantern" || a.held === "broom" || a.held === "pen"; add(h.shape, down ? to(...grips[1].toArray()).multiply(ry(a.turn)).multiply(a.held === "pen" ? rx(0.5) : M()).multiply(M().makeScale(k, k, k)) : hand.clone().multiply(rx(Math.PI / 2 - 0.25)), 0.6); }
    else {
      const tiny = a.held === "teacup" || a.held === "key" || a.held === "fish", both = (two.has(a.does) && !tiny) || a.held === "stone", want = a.does === "carry" ? 0.52 : h.table ? 0.36 : 1, mid = both ? grips[0].clone().add(grips[1]).multiplyScalar(0.5) : grips[1], flat = a.held === "letter";
      const turn = ry(a.turn + (flat && a.does !== "read" ? 0 : 0)), size = h.size * (h.table ? want : a.does === "carry" && !flat && !tiny && a.held !== "stone" ? 1.35 : 1) * k, up = flat ? 0.1 : a.held === "stone" ? 0.02 : h.table ? 0.03 : 0.05;
      add(h.shape, to(mid.x, mid.y, mid.z).multiply(turn).multiply(to(0, up * k, (both ? 0.1 : 0.03) * k)).multiply(flat ? rx(a.does === "read" ? 0.5 + pose.waist : a.does === "show" ? -0.12 : -0.5) : M()).multiply(M().makeScale(size, size, size)), 0.6);
    }
  }
}
// Somebody far back: one piece from head to foot.
const small = (p, arms) => keep(`x:${p.skin}:${p.hair}:${p.cut}:${p.hat}:${p.hatColor}:${p.top}:${p.bottom}:${p.robe}:${arms}`, () => {
  const b = new Bench(), s = SKIN[p.skin];
  if (p.robe) b.geometry(new THREE.CylinderGeometry(0.22, 0.31, 0.62, 16), p.top, move(0, 0.31, 0, 1, 1, 0.74)); else for (const x of [-1, 1]) block(b, p.bottom, 0.18, 0.6, 0.2, move(x * 0.115, 0.3, 0), 0.05);
  block(b, p.top, 0.45, 0.56, 0.28, move(0, 0.9, 0), 0.09);
  for (const x of [-1, 1]) if (arms) { block(b, p.top, 0.15, 0.4, 0.16, move(x * 0.33, 1.24, 0.04, 1, 1, 1, 0, 0, -x * 0.32), 0.06); ball(b, s, move(x * 0.41, 1.49, 0.04, 0.075)); } else { block(b, p.top, 0.15, 0.42, 0.17, move(x * 0.29, 0.92, 0.02, 1, 1, 1, -0.12), 0.06); ball(b, s, move(x * 0.29, 0.68, 0.05, 0.072)); }
  block(b, s, 0.46, 0.43, 0.42, move(0, 1.42, 0), 0.125); for (const x of [-1, 1]) ball(b, "#201713", move(x * 0.1, 1.45, 0.21, 0.026, 0.036, 0.01), 8, 6); block(b, "#4A1D1B", 0.09, 0.016, 0.01, move(0, 1.28, 0.21), 0.004);
  if (!covered.has(p.hat)) block(b, p.hair, 0.49, 0.16, 0.45, move(0, 1.6, -0.012), 0.07); block(b, p.hair, 0.485, p.cut === "long" ? 0.55 : 0.27, 0.13, move(0, p.cut === "long" ? 1.36 : 1.49, -0.165), 0.06);
  const h = new Bench(); wearHat(h, p.hat, p.hatColor); for (let i = 1; i < h.p.length; i += 3) h.p[i] += 1.17; for (const q of ["p", "n", "c", "s"]) for (const v of h[q]) b[q].push(v);
  return b.done();
});
export const passer = (e, out) => out.push([small(e.look, e.arms), to(e.at[0], e.hop, e.at[2]).multiply(ry(e.turn)).multiply(M().makeScale(e.size, e.size, e.size)), 0.1]);

// A way in, in a piece of wall, and the door itself on its hinges. The latch is on the side where people stand.
const doorway = () => keep("bit:doorway", () => { const b = new Bench(); block(b, "#77818F", 1.7, 2.6, 0.16, move(0, 1.3, -0.1), 0.02); block(b, "#5C6674", 1.74, 0.16, 0.2, move(0, 0.08, -0.09), 0.02); block(b, "#E9E4D8", 1.12, 2.14, 0.1, move(0, 1.07, -0.04), 0.015); block(b, "#F3CF7A", 0.94, 2.04, 0.06, move(0, 1.02, 0.0), 0.004); block(b, "#C99A4E", 0.94, 0.5, 0.062, move(0, 0.25, 0.001), 0.004); block(b, "#77818F", 1.76, 0.1, 0.3, move(0, 2.6, -0.06), 0.02); return b.done(); });
const leaf = (taped) => keep(`bit:leaf:${taped}`, () => { const b = new Bench(); block(b, "#2F5C9E", 0.92, 2.0, 0.06, move(-0.46, 1.01, 0), 0.012); for (const y of [0.5, 1.5]) block(b, "#3F6FB4", 0.62, 0.66, 0.012, move(-0.46, y, 0.032), 0.01); for (const z of [-1, 1]) { ball(b, "#E7C15A", move(-0.8, 0.98, z * 0.075, 0.045)); tube(b, "#C9A24A", 0.018, 0.018, 0.05, move(-0.8, 0.98, z * 0.045, 1, 1, 1, Math.PI / 2), 10); } block(b, "#C9D0D8", 0.02, 0.2, 0.05, move(-0.918, 1.0, 0), 0.004);
  if (taped) { block(b, "#EEF1F4", 0.2, 0.13, 0.012, move(-0.84, 1.12, 0.036, 1, 1, 1, 0, 0, 0.06), 0.003); block(b, "#EEF1F4", 0.014, 0.13, 0.085, move(-0.928, 1.115, 0, 1, 1, 1), 0.003); block(b, "#D4DAE0", 0.2, 0.012, 0.014, move(-0.84, 1.075, 0.038, 1, 1, 1, 0, 0, 0.06), 0.002); } return b.done(); });
const furnish = (kind) => keep(`bit:${kind}`, () => {
  const b = new Bench(), w = "#A26E43", d = "#7C5130";
  if (kind === "chair") { block(b, w, 0.42, 0.06, 0.4, move(0, 0.21, 0), 0.02); block(b, w, 0.42, 0.42, 0.05, move(0, 0.46, -0.2), 0.02); for (const x of [-1, 1]) for (const z of [-1, 1]) block(b, d, 0.05, 0.2, 0.05, move(x * 0.17, 0.1, z * 0.16), 0.01); }
  else if (kind === "desk") { block(b, w, 1.02, 0.06, 0.52, move(0, 0.61, 0), 0.02); for (const x of [-1, 1]) for (const z of [-1, 1]) block(b, d, 0.06, 0.58, 0.06, move(x * 0.45, 0.29, z * 0.2), 0.01); block(b, d, 0.9, 0.12, 0.03, move(0, 0.52, 0.2), 0.01); }
  else if (kind === "loom") { for (const x of [-1, 1]) { block(b, d, 0.07, 1.0, 0.07, move(x * 0.5, 0.5, 0.12), 0.015); block(b, d, 0.07, 0.62, 0.07, move(x * 0.5, 0.31, -0.22), 0.015); } block(b, w, 1.12, 0.08, 0.08, move(0, 0.98, 0.12), 0.02); tube(b, w, 0.05, 0.05, 1.05, move(0, 0.62, -0.22, 1, 1, 1, 0, 0, Math.PI / 2)); for (let i = 0; i < 15; i++) block(b, i % 5 === 2 ? "#C93A32" : "#F1E6CC", 0.035, 0.5, 0.012, move(-0.42 + i * 0.06, 0.79, -0.05, 1, 1, 1, 0.75), 0.004); block(b, "#C93A32", 0.88, 0.02, 0.18, move(0, 0.665, -0.16, 1, 1, 1, 0.1), 0.006); }
  else if (kind === "block") { tube(b, "#8A5A35", 0.2, 0.23, 0.5, move(0, 0.25, 0), 16); block(b, "#5B636E", 0.36, 0.13, 0.19, move(0, 0.565, 0), 0.03); }
  else if (kind === "stand") { tube(b, "#2F343D", 0.17, 0.19, 0.035, move(0, 0.018, 0), 24); tube(b, "#5B636E", 0.016, 0.018, 0.8, move(0, 0.42, 0), 10); }
  else if (kind === "crate") { block(b, "#B98350", 0.92, 0.55, 0.92, move(0, 0.275, 0), 0.03); for (const y of [0.05, 0.5]) block(b, d, 0.96, 0.07, 0.96, move(0, y, 0), 0.015); }
  return b.done();
});
export const bit = (x, out) => {
  if (x.kind !== "door") return void out.push([furnish(x.kind), to(...x.at).multiply(ry(x.turn)), 0.4]);
  const m = to(...x.at).multiply(ry(x.turn)); out.push([doorway(), m, 0.3], [leaf(!!x.taped), m.clone().multiply(to(0.46, 0, 0.06)).multiply(ry(1.75 * (x.open ?? 0))), 0.4]);
};
export function lone(x, out) {
  const h = heldShape(x.thing), size = h.size * x.size * (h.table ? 1 : x.thing === "stone" ? 1.3 : x.size > 0.8 && x.thing !== "letter" ? 1.9 : x.size > 0.3 ? 1 : 0.5), lift = h.table || x.thing === "stone" ? 0 : x.tilt && x.thing === "letter" ? 0.01 : h.long && x.thing !== "lantern" && x.thing !== "broom" && x.thing !== "pen" ? 0.12 * size : x.thing === "broom" ? 0.8 * size : x.thing === "lantern" ? 0.4 * size : 0.16 * size;
  out.push([h.shape, to(x.at[0], x.at[1] + lift, x.at[2]).multiply(ry(x.turn)).multiply(rx(x.tilt)).multiply(M().makeScale(size, size, size)), 1]);
}
