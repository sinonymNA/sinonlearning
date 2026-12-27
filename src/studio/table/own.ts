// A thing of the author's own, made from a photo: the outline that was drawn
// round it, blown up like a balloon, with the picture on both sides. The shape
// is worked out here with plain sums; shapes.js hands it to the graphics card.
// Shares of it are true shares of its front, as with every other flat thing.
import { z } from "zod";
import { even, smooth } from "../snip.ts";
import type { Pt, Thing } from "./things.ts";

export type OwnId = `own:${string}`;
export const isOwn = (id: string | undefined): id is OwnId => !!id?.startsWith("own:");
export const ownSchema = z.object({
  id: z.templateLiteral(["own:", z.string().regex(/^[a-z0-9]{3,16}$/)]),
  name: z.string().max(40).default("My thing"),
  line: z.array(z.tuple([z.number().min(-3).max(3), z.number().min(-0.01).max(3)])).min(3).max(240), // from the middle, and from the bottom up
  holes: z.array(z.array(z.tuple([z.number().min(-3).max(3), z.number().min(-0.01).max(3)])).min(3).max(120)).max(8).default([]), // what is seen through it
  mediaUrl: z.string().default(""), // the picture on it; without one it is plainly painted
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#C98F4E"), // its sides, and all of it when the picture is lost
  round: z.number().min(0).max(1).default(0.6), // 0: cut from a board, 1: blown up
  stand: z.boolean().default(false), // on a small wooden base
});
export type Own = z.infer<typeof ownSchema>;
export const MOST = 12; // in one scene

export const BASE = { high: 0.11, wide: 0.62, deep: 0.62 }; // the base, next to the thing that stands on it
const WIDE = 2.4, TALL = 1.85, RIM = 0.1, DEEP = 0.46;
// The outline as it was found in a picture (fractions, from the top down, with
// what is seen through it after it), standing on the table.
export function standUp([loop, ...through]: Pt[][], ratio: number): { line: Pt[]; holes: Pt[][] } {
  const flip = (l: Pt[]) => l.map(([x, y]): Pt => [x * ratio, -y]), p = flip(loop), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), l = Math.min(...xs), b = Math.min(...ys), w = Math.max(...xs) - l || 1, h = Math.max(...ys) - b || 1, k = Math.min(WIDE / w, TALL / h);
  const put = (q: Pt[], most: number) => thin(still(even(q, Math.max(w, h) / 190)), 0.0022 * Math.max(w, h), most).map(([x, y]): Pt => [(x - l - w / 2) * k, (y - b) * k]);
  // Smoothing moved it by a hair: it is set down once more, in the middle and on the table.
  const line = put(p, 220), low = Math.min(...line.map((q) => q[1])), mid = (Math.min(...line.map((q) => q[0])) + Math.max(...line.map((q) => q[0]))) / 2, down = (q: Pt[]) => q.map(([x, y]): Pt => [Math.round((x - mid) * 1e4) / 1e4, Math.max(0, Math.round((y - low) * 1e4) / 1e4)]);
  return { line: down(line), holes: through.map((q) => down(put(flip(q), 110))).filter((q) => q.length > 2) };
}
// Takes the tremble out of a line without drawing it in (Taubin, 1995).
function still(loop: Pt[], times = 14): Pt[] {
  let p = loop; const pull = (by: number) => { p = p.map((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length]; return [b[0] + by * ((a[0] + c[0]) / 2 - b[0]), b[1] + by * ((a[1] + c[1]) / 2 - b[1])]; }); };
  for (let k = 0; k < times; k++) { pull(0.6); pull(-0.63); }
  return smooth(p, 1);
}
// Whether it needs something to stand on: what was photographed from above rests on one corner.
export function wobbly(line: Pt[]): boolean {
  const xs = line.map((p) => p[0]), h = Math.max(...line.map((p) => p[1])), y = h * 0.09, foot: number[] = [];
  line.forEach((a, i) => { const b = line[(i + 1) % line.length]; if (a[1] > y !== b[1] > y) foot.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])); });
  const [l, r] = [Math.min(...foot), Math.max(...foot)]; return !foot.length || r - l < (Math.max(...xs) - Math.min(...xs)) * 0.42 || l > 0 || r < 0;
}
// As few points as will do: whatever strays less than `by` from a straight line goes.
export function thin(loop: Pt[], by: number, most = 220): Pt[] {
  const go = (a: number, b: number, keep: Set<number>) => {
    const [p, q] = [loop[a], loop[b % loop.length]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); let far = by, at = -1;
    for (let i = a + 1; i < b; i++) { const o = loop[i], d = l < 1e-9 ? Math.hypot(o[0] - p[0], o[1] - p[1]) : Math.abs((q[0] - p[0]) * (p[1] - o[1]) - (p[0] - o[0]) * (q[1] - p[1])) / l; if (d > far) { far = d; at = i; } }
    if (at > 0) { keep.add(at); go(a, at, keep); go(at, b, keep); }
  };
  const keep = new Set([0]), across = loop.reduce((best, p, i) => (Math.hypot(p[0] - loop[0][0], p[1] - loop[0][1]) > Math.hypot(loop[best][0] - loop[0][0], loop[best][1] - loop[0][1]) ? i : best), 0);
  keep.add(across); go(0, across, keep); go(across, loop.length, keep);
  const out = [...keep].sort((a, b) => a - b).map((i) => loop[i]);
  return out.length > most ? thin(loop, by * 1.5, most) : out;
}
// The same outline and picture always get the same name for the file.
export function idFor(name: string, line: Pt[], mediaUrl: string): OwnId {
  let [a, b] = [2166136261, 5381];
  for (const c of JSON.stringify([name, line, mediaUrl])) { a = Math.imul(a ^ c.charCodeAt(0), 16777619); b = (Math.imul(b, 33) ^ c.charCodeAt(0)) | 0; }
  return `own:${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`.slice(0, 20) as OwnId;
}

const kept = new WeakMap<Own, Thing>();
export function thingFrom(o: Own): Thing {
  let t = kept.get(o);
  if (!t) kept.set(o, (t = { name: o.name, words: "", cut: "strips", parts: [{ kind: "flat", line: (o.holes as Pt[][]).reduce(slit, o.line as Pt[]), z: 0, deep: 2 * (RIM + DEEP * 0.8), color: o.color, inside: lighter(o.color) }] }));
  return t;
}
// A hole joined to the outline by a cut with no width, which takes nothing from its area.
function slit(line: Pt[], hole: Pt[]): Pt[] {
  let [best, a, b] = [Infinity, 0, 0];
  line.forEach((p, i) => hole.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best) [best, a, b] = [d, i, j]; }));
  return [...line.slice(0, a + 1), ...hole.slice(b), ...hole.slice(0, b + 1), ...line.slice(a)];
}
export const lighter = (hex: string, by = 0.42) => "#" + [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16); return Math.round(c + (255 - c) * by).toString(16).padStart(2, "0"); }).join("");

/* The shape */

export type Mould = { position: number[]; normal: number[]; uv: number[]; cut: number[]; index: number[] }; // cut: 1 where the saw went through
type Field = { nx: number; ny: number; g: number; x0: number; y0: number; d: Float32Array; u: Float32Array; ux: Float32Array; uy: Float32Array };
// How far inside the outline every crossing of a net is, and how high a skin
// stretched over the outline would stand there if it were blown up.
export function fieldOf(line: Pt[], cells: number, holes: Pt[][] = []): Field {
  const all = [line, ...holes], xs = line.map((p) => p[0]), ys = line.map((p) => p[1]), [l, r, b, t] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], g = Math.max(r - l, t - b) / cells, x0 = l - g * 1.37, y0 = b - g * 1.41, nx = Math.ceil((r - x0) / g) + 2, ny = Math.ceil((t - y0) / g) + 2;
  const d = new Float32Array(nx * ny), u = new Float32Array(nx * ny), ux = new Float32Array(nx * ny), uy = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [x, y] = [x0 + i * g, y0 + j * g]; let near = 1e9, inside = false;
    for (const loop of all) for (let k = 0; k < loop.length; k++) {
      const [ax, ay] = loop[k], [bx, by] = loop[(k + 1) % loop.length], [ex, ey] = [bx - ax, by - ay], s = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), dx = x - ax - ex * s, dy = y - ay - ey * s;
      near = Math.min(near, dx * dx + dy * dy); if (ay > y !== by > y && x < ax + (ex * (y - ay)) / ey) inside = !inside;
    }
    d[j * nx + i] = (inside ? 1 : -1) * Math.max(1e-6, Math.sqrt(near));
  }
  // The skin: bent evenly everywhere, and nothing at the outline, wherever that crosses the net.
  const gap = (i: number, k: number) => (d[k] > 0 ? 1 : Math.max(0.08, d[i] / (d[i] - d[k]))), inner: number[] = [];
  for (let i = 0; i < d.length; i++) if (d[i] > 0) inner.push(i);
  const arms = inner.map((i) => { const [e, w, n, s] = [gap(i, i + 1), gap(i, i - 1), gap(i, i + nx), gap(i, i - nx)]; return [2 / (e * (e + w)), 2 / (w * (e + w)), 2 / (n * (n + s)), 2 / (s * (n + s)), 2 / (e * w) + 2 / (n * s), e, w, n, s]; });
  const speed = 2 / (1 + Math.PI / Math.max(nx, ny)), push = 4 * g * g, up = (i: number) => (d[i] > 0 ? u[i] : 0);
  for (let go = 0; go < Math.max(nx, ny) * 3; go++) for (let k = 0; k < inner.length; k++) { const i = inner[k], a = arms[k]; u[i] += speed * ((a[0] * up(i + 1) + a[1] * up(i - 1) + a[2] * up(i + nx) + a[3] * up(i - nx) + push) / a[4] - u[i]); }
  inner.forEach((i, k) => { const a = arms[k]; ux[i] = (up(i + 1) - up(i - 1)) / ((a[5] + a[6]) * g); uy[i] = (up(i + nx) - up(i - nx)) / ((a[7] + a[8]) * g); });
  return { nx, ny, g, x0, y0, d, u, ux, uy };
}
const rise = (q: number, round: number) => RIM + (1 - round) * 0.05 + 0.03 * Math.tanh(q / 0.05) + round * DEEP * Math.tanh(q / DEEP);
const lean = (q: number, round: number) => 0.6 / Math.cosh(Math.min(20, q / 0.05)) ** 2 + round / Math.cosh(q / DEEP) ** 2;

const fields = new WeakMap<object, Map<number, Field>>();
// The piece of it between two uprights, both sides and all round.
export function mould(o: Pick<Own, "line" | "round" | "holes">, lo = -99, hi = 99, cells = 96): Mould {
  let had = fields.get(o.line); if (!had) fields.set(o.line, (had = new Map()));
  let f = had.get(cells); if (!f) had.set(cells, (f = fieldOf(o.line as Pt[], cells, o.holes as Pt[][])));
  const { nx, ny, g, x0, y0, d, u, ux, uy } = f, out: Mould = { position: [], normal: [], uv: [], cut: [], index: [] }, w = Math.max(...o.line.map((p) => Math.abs(p[0]))), h = Math.max(...o.line.map((p) => p[1]));
  const put = (x: number, y: number, z: number, n: number[], cut = 0) => { const l = Math.hypot(n[0], n[1], n[2]) || 1; out.position.push(x, y, z); out.normal.push(n[0] / l, n[1] / l, n[2] / l); out.uv.push((x + w) / (2 * w), y / h); out.cut.push(cut); return out.position.length / 3 - 1; };
  const F = (i: number) => Math.min(d[i], x0 + (i % nx) * g - lo, hi - x0 - (i % nx) * g), faces = new Map<number, [number, number]>();
  type Spot = { key: number; x: number; y: number; q: number; out: Pt; sawn: boolean; sx: number; sy: number };
  const face = (s: Spot) => { // the point on the front, and the one behind it
    let two = faces.get(s.key);
    if (!two) {
      const z = rise(s.q, o.round), k = lean(s.q, o.round), n = s.q > 1e-3 ? [(-k * s.sx) / (2 * s.q), (-k * s.sy) / (2 * s.q), 1] : [s.out[0], s.out[1], 0.25];
      faces.set(s.key, (two = [put(s.x, s.y, z, n), put(s.x, s.y, -z, [n[0], n[1], -n[2]])]));
    }
    return two;
  };
  const whole = (i: number): Spot => ({ key: i * 3, x: x0 + (i % nx) * g, y: y0 + Math.floor(i / nx) * g, q: Math.sqrt(Math.max(0, u[i])), out: [0, 0], sawn: false, sx: ux[i], sy: uy[i] });
  const between = (a: number, b: number): Spot => { // where the outline or the saw crosses the net, from a (inside) to b
    const [p, q] = [F(a), F(b)], t = Math.max(0, Math.min(1, p / (p - q))), sawn = q < d[b] - 1e-7, A = whole(a), B = whole(b), mix = (m: number, n: number) => m + (n - m) * t, across = Math.abs(a - b) === 1;
    const n: Pt = [d[Math.min(a, b)] - d[Math.min(a, b) + 1], d[Math.min(a, b)] - d[Math.min(a, b) + nx]], l = Math.hypot(...n) || 1;
    return { key: Math.min(a, b) * 3 + (across ? 1 : 2), x: mix(A.x, B.x), y: mix(A.y, B.y), q: sawn ? Math.sqrt(Math.max(0, mix(u[a], d[b] > 0 ? u[b] : 0))) : 0, out: [n[0] / l, n[1] / l], sawn, sx: d[b] > 0 ? mix(ux[a], ux[b]) : ux[a], sy: d[b] > 0 ? mix(uy[a], uy[b]) : uy[a] };
  };
  for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    const c = [j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i], on = c.map((k) => F(k) > 0);
    if (!on.some(Boolean)) continue;
    const ring: Spot[] = [], walls: [Spot, Spot][] = []; let left: Spot | null = null, first: Spot | null = null;
    for (let k = 0; k < 4; k++) {
      const [a, b] = [k, (k + 1) % 4];
      if (on[a]) ring.push(whole(c[a]));
      if (on[a] !== on[b]) { const s = on[a] ? between(c[a], c[b]) : between(c[b], c[a]); ring.push(s); if (on[a]) left = s; else if (left) { walls.push([left, s]); left = null; } else first = s; }
    }
    if (left && first) walls.push([left, first]);
    const at = ring.map(face);
    for (let k = 1; k + 1 < at.length; k++) out.index.push(at[0][0], at[k][0], at[k + 1][0], at[0][1], at[k + 1][1], at[k][1]);
    for (const [a, b] of walls) {
      if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-6) continue;
      const cut = a.sawn && b.sawn ? 1 : 0, flat = [b.y - a.y, a.x - b.x, 0], [za, zb] = [rise(a.q, o.round), rise(b.q, o.round)], side = (s: Spot) => (cut || s.sawn ? flat : [s.out[0], s.out[1], 0]);
      const v = [put(a.x, a.y, za, side(a), cut), put(b.x, b.y, zb, side(b), cut), put(b.x, b.y, -zb, side(b), cut), put(a.x, a.y, -za, side(a), cut)];
      out.index.push(v[0], v[3], v[2], v[0], v[2], v[1]);
    }
  }
  return out;
}

/* Light: what was photographed in the dark is brought up, and pale prints get their blacks back. */

export function brighten(px: Uint8ClampedArray): Uint8ClampedArray {
  const n = new Uint32Array(256); let all = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 127) { n[Math.round(px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11)]++; all++; }
  if (all < 20) return px;
  const at = (part: number) => { let s = 0; for (let v = 0; v < 256; v++) { s += n[v]; if (s >= all * part) return v; } return 255; }, lo = Math.min(48, at(0.01)) * 0.8, hi = Math.max(150, at(0.99)), mid = Math.min(0.95, Math.max(0.02, (at(0.5) - lo) / (hi - lo))), bend = Math.min(1.05, Math.max(0.74, Math.log(0.36) / Math.log(mid))), out = new Uint8ClampedArray(px);
  for (let i = 0; i < px.length; i += 4) { const y = Math.max(1, px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11), to = 244 * Math.max(0, Math.min(1, (y - lo) / (hi - lo))) ** bend + 4, k = to / y; for (let c = 0; c < 3; c++) out[i + c] = to + (px[i + c] - y) * Math.min(k, 1.5) * 1.04; }
  return out;
}

// The colour round its edge, for the sides.
export function edgeColor(px: Uint8ClampedArray, w: number, h: number): string {
  const s = [0, 0, 0]; let n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (px[i * 4 + 3] < 128) continue; const near = [i - 3, i + 3, i - 3 * w, i + 3 * w].some((k) => k < 0 || k >= w * h || px[k * 4 + 3] < 128) || x < 3 || y < 3 || x > w - 4 || y > h - 4; if (near) { n++; for (let k = 0; k < 3; k++) s[k] += px[i * 4 + k]; } }
  return n ? "#" + s.map((v) => Math.round(v / n).toString(16).padStart(2, "0")).join("") : "#C98F4E";
}

/* Edits. A scene carries what stands in it, so that it can be moved, kept and sent as it is. */

type Holder = { thing: string; parts: { thing?: string }[]; own: Own[] };
const inUse = (s: Holder) => new Set([s.thing, ...s.parts.map((p) => p.thing)]);
// Puts a thing of any kind into a scene, or at one of its parts, and lets go of what no longer stands there.
export function withThing<S extends Holder>(s: S, id: string | undefined, part?: number, o?: Own): S {
  const next = { ...s, ...(part === undefined ? { thing: id ?? "coin" } : { parts: s.parts.map((p, i) => (i === part ? { ...p, thing: id } : p)) }) }, used = inUse(next), own = [...(o && !s.own.some((x) => x.id === o.id) ? [o] : []), ...s.own].filter((x) => used.has(x.id)).slice(0, MOST);
  return { ...next, own };
}
// A change to one of them is a change to it everywhere in the film.
export const changeOwn = <T extends { scenes: object[] }>(sb: T, id: string, patch: Partial<Own>): T => ({ ...sb, scenes: sb.scenes.map((s) => ("own" in s && (s.own as Own[]).some((o) => o.id === id) ? { ...s, own: (s.own as Own[]).map((o) => (o.id === id ? { ...o, ...patch } : o)) } : s)) });
export const ownIn = (sb: { scenes: object[] }): Own[] => { const all = new Map<string, Own>(); for (const s of sb.scenes) if ("own" in s) for (const o of s.own as Own[]) if (!all.has(o.id)) all.set(o.id, o); return [...all.values()]; };
