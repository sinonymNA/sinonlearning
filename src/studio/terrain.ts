// The lie of the land under a battle: how high it is anywhere, what covers it,
// and where its trees and houses stand. Everything follows from the ground the
// author drew, plus a fixed roll of the dice. In field pixels, height too. Pure.
import type { Battle } from "./battle.ts";

type P = [number, number];
export const FW = 1600, FH = 900, WATER = -7;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const step = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };

// The same number for the same place, always.
export const roll = (i: number, j = 0, k = 0) => { let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 2147483647 ^ 0x5bd1e995)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x: number, y: number, seed = 0): number {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (roll(i, j, seed) * (1 - a) + roll(i + 1, j, seed) * a) * (1 - b) + (roll(i, j + 1, seed) * (1 - a) + roll(i + 1, j + 1, seed) * a) * b;
}
export const rough = (x: number, y: number, seed = 0) => noise(x, y, seed) * 0.55 + noise(x * 2.1, y * 2.1, seed + 1) * 0.3 + noise(x * 4.3, y * 4.3, seed + 2) * 0.15;

const lines = ["river", "road", "wall", "chain"];
// What touches the edge of the field goes on past it, so that the edge is never seen.
function beyond(g: Battle["ground"][number]): P[] {
  const p = g.points.map(([x, y]): P => [x * FW, y * FH]);
  if (lines.includes(g.kind)) {
    if (g.kind === "wall" || g.kind === "chain" || p.length < 2) return p;
    const on = ([x, y]: P) => x < FW * 0.035 || x > FW * 0.965 || y < FH * 0.035 || y > FH * 0.965;
    const go = (a: P, b: P): P => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [b[0] + ((b[0] - a[0]) / l) * 2600, b[1] + ((b[1] - a[1]) / l) * 2600]; };
    return [...(on(p[0]) ? [go(p[1], p[0])] : []), ...p, ...(on(p[p.length - 1]) ? [go(p[p.length - 2], p[p.length - 1])] : [])];
  }
  const past = g.kind === "sea" ? 0.004 : 0.025, far = g.kind === "sea" ? 3000 : 260;
  return p.map(([x, y]) => [x <= FW * past ? x - far : x >= FW * (1 - past) ? x + far : x, y <= FH * past ? y - far : y >= FH * (1 - past) ? y + far : y]);
}
// Round corners: nothing in a landscape has a straight edge.
function curved(p: P[], closed: boolean, bits = 6): P[] {
  if (p.length < 3) return p;
  const n = p.length, at = (i: number) => (closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]), out: P[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [b, c] = [at(i), at(i + 1)], long = Math.hypot(c[0] - b[0], c[1] - b[1]), far = long > 1200;
    // A corner a long way off must not pull the line out of its place.
    const near = (q: P, to: P): P => { const l = Math.hypot(q[0] - to[0], q[1] - to[1]); return l > long * 1.5 ? [to[0] + ((q[0] - to[0]) / l) * long * 1.5, to[1] + ((q[1] - to[1]) / l) * long * 1.5] : q; }, a = near(at(i - 1), b), d = near(at(i + 2), c);
    for (let k = 0; k < bits; k++) { const t = k / bits, t2 = t * t, t3 = t2 * t; out.push(far ? [b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t] : [0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)) as P); }
  }
  if (!closed) out.push(p[n - 1]);
  return out;
}
export type Patch = { kind: Battle["ground"][number]["kind"]; p: P[]; closed: boolean; box: [number, number, number, number]; deep: number };
export function patches(ground: Battle["ground"]): Patch[] {
  return ground.map((g) => {
    const closed = !lines.includes(g.kind), p = g.kind === "wall" ? beyond(g) : curved(beyond(g), closed), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), box: Patch["box"] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    return { kind: g.kind, p, closed, box, deep: closed ? Math.min(box[2] - box[0], box[3] - box[1]) / 2 : 0 };
  });
}
// The part of the land that is measured once, on a grid, and read from there.
export const PLOT = { x: -420, y: -420, w: 2440, h: 1740, cell: 14, nx: 176, ny: 126 };
const measured = new WeakMap<Patch, Float32Array>();
function field(g: Patch): Float32Array {
  let f = measured.get(g);
  if (!f) {
    f = new Float32Array(PLOT.nx * PLOT.ny);
    for (let j = 0, k = 0; j < PLOT.ny; j++) for (let i = 0; i < PLOT.nx; i++) f[k++] = exact(g, PLOT.x + i * PLOT.cell, PLOT.y + j * PLOT.cell, 200);
    measured.set(g, f);
  }
  return f;
}
const read = (f: Float32Array, x: number, y: number) => {
  const u = (x - PLOT.x) / PLOT.cell, v = (y - PLOT.y) / PLOT.cell, i = Math.min(PLOT.nx - 2, Math.floor(u)), j = Math.min(PLOT.ny - 2, Math.floor(v)), a = u - i, b = v - j, k = j * PLOT.nx + i;
  return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + PLOT.nx] * (1 - a) + f[k + PLOT.nx + 1] * a) * b;
};
const onPlot = (x: number, y: number) => x >= PLOT.x && y >= PLOT.y && x <= PLOT.x + PLOT.w && y <= PLOT.y + PLOT.h;
// How far a place is from a patch: below nothing inside it. Not measured beyond `reach`.
export function away(g: Patch, x: number, y: number, reach = 200): number {
  const { box } = g;
  if (x < box[0] - reach || x > box[2] + reach || y < box[1] - reach || y > box[3] + reach) return reach;
  return onPlot(x, y) ? Math.min(reach, read(field(g), x, y)) : exact(g, x, y, reach);
}
function exact({ p, closed, box }: Patch, x: number, y: number, reach = 200): number {
  if (x < box[0] - reach || x > box[2] + reach || y < box[1] - reach || y > box[3] + reach) return reach;
  let d = Infinity, inside = false;
  for (let i = closed ? 0 : 1, j = closed ? p.length - 1 : 0; i < p.length; j = i++) {
    const [ax, ay] = p[j], [bx, by] = p[i], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
    d = Math.min(d, (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2);
    if (closed && ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside ? -Math.sqrt(d) : Math.min(reach, Math.sqrt(d));
}

export type Land = { patches: Patch[]; high: (x: number, y: number) => number };
const kept = new Map<string, Land>();
export function landOf(ground: Battle["ground"]): Land {
  const key = JSON.stringify(ground.map((g) => [g.kind, g.points])), had = kept.get(key);
  if (had) return had;
  const all = patches(ground), land: Land = { patches: all, high: (x, y) => heightAt(all, x, y) };
  if (kept.size > 24) kept.delete(kept.keys().next().value!);
  kept.set(key, land);
  return land;
}
function heightAt(all: Patch[], x: number, y: number): number {
  const out = Math.hypot(Math.max(0, -x - 80, x - FW - 80), Math.max(0, -y - 80, y - FH - 80));
  let h = 1 + rough(x / 210, y / 210) * 9 + step(60, 900, out) * rough(x / 520, y / 520, 9) * 150;
  for (const g of all) {
    if (g.kind === "hill") { const d = away(g, x, y, 60); if (d < 60) h += step(60, -Math.min(120, g.deep * 0.8), d) * (60 + Math.min(120, g.deep * 0.8)) * 0.36 * (0.86 + rough(x / 70, y / 70, 4) * 0.28); }
    else if (g.kind === "town") { const d = away(g, x, y, 60); h += (6 - h) * step(50, 0, d) * 0.7; }
    else if (g.kind === "marsh") { const d = away(g, x, y, 50); h += (WATER + (rough(x / 26, y / 26, 6) - 0.45) * 12 - h) * step(46, -10, d); }
  }
  for (const g of all) {
    if (g.kind === "river") { const d = away(g, x, y, 60); h += (WATER - 9 - h) * step(34, 9, d + (rough(x / 40, y / 40, 3) - 0.5) * 9); }
    else if (g.kind === "sea") { const d = away(g, x, y, 90) + (rough(x / 60, y / 60, 5) - 0.5) * 16; h += (WATER - 6 - 22 * step(0, -90, d) - h) * step(34, -8, d); }
  }
  for (const g of all) if (g.kind === "island") { const d = away(g, x, y, 60); h = Math.max(h, WATER - 30 + step(45, 0, d) * 26 + step(4, -Math.min(70, g.deep), d) * 24); }
  return h;
}

// How far it is to the sea: below nothing out in it. Rivers can be waded and do not count.
export function seaAt(land: Land, x: number, y: number): number {
  let d = 200;
  for (const g of land.patches) if (g.kind === "sea") d = Math.min(d, away(g, x, y));
  if (d < 40) for (const g of land.patches) if (g.kind === "island") d = Math.max(d, 16 - away(g, x, y));
  return d;
}
// How far it is to the middle of a river.
export function riverAt(land: Land, x: number, y: number): number {
  let d = 60;
  for (const g of land.patches) if (g.kind === "river") d = Math.min(d, away(g, x, y, 60));
  return d;
}
// The nearest dry place, `room` from the water.
export function ashore(land: Land, x: number, y: number, room = 16): P {
  for (let i = 0; i < 24; i++) {
    const d = seaAt(land, x, y);
    if (d >= room) break;
    const e = 14, a = seaAt(land, x + e, y) - seaAt(land, x - e, y), b = seaAt(land, x, y + e) - seaAt(land, x, y - e), l = Math.hypot(a, b);
    if (l < 0.01) break;
    x += (a / l) * Math.max(3, (room - d) * 0.8); y += (b / l) * Math.max(3, (room - d) * 0.8);
  }
  return [x, y];
}
// Nobody walks on water, in the model or in the drawing. How far a whole unit is
// in boats, 0 to 1, and where one of its people really stands: whoever would
// only just be in the sea stays on the shore.
export const afloatAt = (land: Land, x: number, y: number) => step(4, 34, -seaAt(land, x, y));
export function standAt(land: Land, x: number, y: number, afloat: number, room: number): P {
  if (afloat >= 1 || seaAt(land, x, y) >= 16) return [x, y];
  const [p, q] = ashore(land, x, y, room);
  return [p + (x - p) * afloat, q + (y - q) * afloat];
}
const slopeAt = (land: Land, x: number, y: number, e = 7) => Math.hypot(land.high(x + e, y) - land.high(x - e, y), land.high(x, y + e) - land.high(x, y - e)) / (2 * e);
// What the ground is covered with, 0 to 1 each: bare earth, sand, rock, and the
// shade under trees. The rest is grass.
export function coverAt(land: Land, x: number, y: number, slope = slopeAt(land, x, y)): [number, number, number, number] {
  let dirt = step(0.6, 0.78, rough(x / 150, y / 150, 21)) * 0.55, sand = 0, rock = 0, shade = 0;
  const wob = (rough(x / 24, y / 24, 8) - 0.5) * 16;
  for (const g of land.patches) {
    const d = away(g, x, y, 90);
    if (d >= 90) continue;
    if (g.kind === "river") sand = Math.max(sand, step(44, 20, d + wob) * 0.8);
    else if (g.kind === "sea") sand = Math.max(sand, step(64, 18, d + wob));
    else if (g.kind === "island") sand = Math.max(sand, step(-34, -4, d + wob));
    else if (g.kind === "road") dirt = Math.max(dirt, step(17, 9, d + wob * 0.3));
    else if (g.kind === "town") dirt = Math.max(dirt, step(30, -6, d + wob) * 0.85);
    else if (g.kind === "wall") dirt = Math.max(dirt, step(44, 12, d + wob) * 0.7);
    else if (g.kind === "wood") shade = Math.max(shade, step(12, -16, d + wob));
    else if (g.kind === "marsh") { dirt = Math.max(dirt, step(30, 0, d + wob) * 0.6); shade = Math.max(shade, step(30, 0, d) * 0.4); }
  }
  rock = step(0.75, 1.15, slope) * 0.8 * (land.high(x, y) > 4 ? 1 : 0);
  return [dirt, sand, rock, shade];
}

export type Thing = { x: number; y: number; h: number; size: number; turn: number; sort: number };
const dry = (land: Land, x: number, y: number) => land.high(x, y) > WATER + 5;
const clear = (land: Land, x: number, y: number, room: number) => land.patches.every((g) => (g.kind === "road" || g.kind === "river" || g.kind === "town" || g.kind === "wall" || g.kind === "sea" ? away(g, x, y, room + 30) > room : true));
// Woods where they were drawn, a few trees by themselves, and more in the distance.
export function treesOf(land: Land, busy: (x: number, y: number) => boolean, few = false): Thing[] {
  const out: Thing[] = [], put = (x: number, y: number, i: number, big = 1) => out.push({ x, y, h: land.high(x, y), size: big * (0.75 + roll(i, 3) * 0.55), turn: roll(i, 5) * 6.28, sort: roll(i, 7) });
  land.patches.forEach((g, gi) => {
    if (g.kind !== "wood") return;
    const gap = Math.max(27, Math.sqrt(((g.box[2] - g.box[0]) * (g.box[3] - g.box[1])) / 420));
    for (let y = g.box[1], j = 0; y < g.box[3]; y += gap, j++) for (let x = g.box[0], i = 0; x < g.box[2]; x += gap, i++) {
      const id = gi * 7919 + j * 211 + i, a = x + (roll(id, 1) - 0.5) * gap * 0.9 + (j % 2) * gap * 0.5, b = y + (roll(id, 2) - 0.5) * gap * 0.9;
      if (away(g, a, b, 20) < -4 && dry(land, a, b)) put(a, b, id);
    }
  });
  const woods = land.patches.filter((g) => g.kind === "wood");
  for (let i = 0; i < 900 && out.length < 760; i++) {
    const x = -1500 + roll(i, 11) * 4600, y = -1500 + roll(i, 12) * 2900, far = x < -60 || x > FW + 60 || y < -60 || y > FH + 60;
    if (!far && roll(i, 13) > (few ? 0.05 : 0.16)) continue;
    if (few && far && roll(i, 13) > 0.2) continue;
    if (far && rough(x / 300, y / 300, 14) < 0.46) continue;
    if (!dry(land, x, y) || !clear(land, x, y, 26) || busy(x, y) || woods.some((g) => away(g, x, y, 10) < 0)) continue;
    put(x, y, 50000 + i, far ? 1.1 : 0.9);
  }
  return out;
}
export function housesOf(land: Land): Thing[] {
  const out: Thing[] = [];
  land.patches.forEach((g, gi) => {
    if (g.kind !== "town") return;
    const gap = Math.max(36, Math.sqrt(((g.box[2] - g.box[0]) * (g.box[3] - g.box[1])) / 150)), lean = (roll(gi, 31) - 0.5) * 0.6;
    for (let y = g.box[1], j = 0; y < g.box[3]; y += gap, j++) for (let x = g.box[0], i = 0; x < g.box[2]; x += gap * 1.12, i++) {
      const id = gi * 7919 + j * 211 + i, a = x + (roll(id, 1) - 0.5) * gap * 0.3, b = y + (roll(id, 2) - 0.5) * gap * 0.3;
      if (roll(id, 4) < 0.1 || away(g, a, b, 20) > -6 || !dry(land, a, b)) continue;
      out.push({ x: a, y: b, h: land.high(a, b), size: gap * (0.52 + roll(id, 3) * 0.2), turn: lean + (roll(id, 5) > 0.5 ? Math.PI / 2 : 0) + (roll(id, 6) - 0.5) * 0.16, sort: roll(id, 7) });
    }
  });
  return out;
}
