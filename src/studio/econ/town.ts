// A small town seen from a corner, made of a few plain solids: where every lot,
// street and building is, and which way a payment walks. Everything is in lots
// and heights here; the drawing only lays it on the page. Pure.
import type { PlaceKind, TownPlace } from "./schema.ts";

export type XY = [number, number];
export type XYZ = [number, number, number];
// How the ground lies on the page: a step east or south, and a step up.
export type Slant = { a: number; b: number; h: number; x0: number; y0: number };
export const flat = (s: Slant, x: number, y: number, z = 0): XY => [s.x0 + (x - y) * s.a, s.y0 + (x + y) * s.b - z * s.h];

export const LOT = 2, MOST = 16; // a lot is two steps wide with half a street round it
export const sideFor = (n: number) => (n <= 4 ? 2 : n <= 9 ? 3 : 4);
export type Lot = { id: string; x: number; y: number; col: number; row: number };
export type Plan = { lots: Lot[]; x0: number; y0: number; x1: number; y1: number };
// Each place takes the lot nearest to where it was put, and the next free one if that is taken.
export function planOf(places: Pick<TownPlace, "id" | "px" | "py" | "tallAt">[], tall: boolean): Plan {
  const SIDE = sideFor(places.length), taken = new Set<string>(), lots = places.slice(0, MOST).map((p): Lot => {
    const [px, py] = tall && p.tallAt ? p.tallAt : [p.px, p.py], want = [px * (SIDE - 1), py * (SIDE - 1)];
    let best: [number, number] = [0, 0], far = Infinity;
    for (let row = 0; row < SIDE; row++) for (let col = 0; col < SIDE; col++) { const d = (col - want[0]) ** 2 + (row - want[1]) ** 2; if (!taken.has(`${col} ${row}`) && d < far - 1e-9) { far = d; best = [col, row]; } }
    taken.add(best.join(" "));
    return { id: p.id, col: best[0], row: best[1], x: best[0] * LOT + 1, y: best[1] * LOT + 1 };
  });
  const cols = lots.map((l) => l.col), rows = lots.map((l) => l.row), c0 = Math.min(...(cols.length ? cols : [0])), c1 = Math.max(...(cols.length ? cols : [1])), r0 = Math.min(...(rows.length ? rows : [0])), r1 = Math.max(...(rows.length ? rows : [1]));
  return { lots, x0: c0 * LOT, x1: (c1 + 1) * LOT, y0: r0 * LOT, y1: (r1 + 1) * LOT };
}
export const TOPS: Record<PlaceKind, number> = { home: 1.3, employer: 1.85, shop: 1.05, bank: 1.45, government: 2.05, factory: 1.8, port: 1.65, farm: 1.4, warehouse: 1, investor: 1.9, abroad: 1.2 };
export const EDGE = 0.42, DEEP = 0.16; // the kerb round the town, and how thick its ground is
export function slantOf(plan: Plan, tops: Map<string, number>, W: number, H: number, tall: boolean): Slant {
  const b = tall ? Math.min(0.92, Math.max(0.6, (H / W) * 0.72)) : 0.52, h = tall ? 1.15 : 0.95, wide = plan.x1 - plan.x0 + plan.y1 - plan.y0 + EDGE * 4;
  const high = Math.min((plan.x0 + plan.y0 - EDGE * 2) * b, ...plan.lots.map((l) => (l.x + l.y) * b - (tops.get(l.id) ?? 1.5) * h)), low = (plan.x1 + plan.y1 + EDGE * 2) * b + DEEP * h, a = Math.min(W / wide, H / (low - high));
  return { a, b: a * b, h: a * h, x0: W / 2 - ((plan.x0 + plan.x1 - plan.y0 - plan.y1) / 2) * a, y0: H / 2 - ((low + high) / 2) * a };
}
// From door to door along the streets: out to the kerb, along, round the corner, in.
export function walk(from: Lot, to: Lot, lane = 0): XY[] {
  const e = 0.12 * lane, y0 = from.y + 1 + e, y1 = to.y + 1 + e, side = to.x > from.x ? -1 : 1, x = to.x + side + e;
  const pts: XY[] = from.row === to.row ? [[from.x, from.y + 0.55], [from.x, y0], [to.x, y0], [to.x, to.y + 0.55]]
    : from.col === to.col ? [[from.x, from.y + 0.55], [from.x, y0], [from.x + 1 + e, y0], [from.x + 1 + e, y1], [to.x, y1], [to.x, to.y + 0.55]] : [[from.x, from.y + 0.55], [from.x, y0], [x, y0], [x, y1], [to.x, y1], [to.x, to.y + 0.55]];
  return pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-6);
}
export const lengthOf = (pts: XY[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
export function onWalk(pts: XY[], u: number): { x: number; y: number; dx: number; dy: number; i: number } {
  let left = Math.min(1, Math.max(0, u)) * lengthOf(pts);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay);
    if (left <= d || i === pts.length - 1) { const k = d ? Math.min(1, left / d) : 0; return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, dx: Math.sign(bx - ax), dy: Math.sign(by - ay), i }; }
    left -= d;
  }
  return { x: pts[0][0], y: pts[0][1], dx: 1, dy: 0, i: 1 };
}

// ---- Solids --------------------------------------------------------------------------
// A face, lit or in shade, with its corners in lots. `ink` says whether it has an outline.
export type Tone = "top" | "left" | "right" | "flat";
export type Face = { p: XYZ[]; fill: string; tone: Tone; ink?: boolean; line?: boolean };
const box = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, fill: string, roof = fill): Face[] => [
  { p: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], fill, tone: "left" }, { p: [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], fill, tone: "right" }, { p: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], fill: roof, tone: "top" },
];
// Something flat on a wall: `s` faces south (bottom left), `e` faces east (bottom right).
const onS = (x0: number, x1: number, z0: number, z1: number, y: number, fill: string): Face => ({ p: [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], fill, tone: "left", ink: false });
const onE = (y0: number, y1: number, z0: number, z1: number, x: number, fill: string): Face => ({ p: [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], fill, tone: "right", ink: false });
// A roof with its ridge running east.
const gable = (x0: number, y0: number, x1: number, y1: number, z: number, rise: number, roof: string, wall: string): Face[] => { const m = (y0 + y1) / 2; return [{ p: [[x1, y0, z], [x1, y1, z], [x1, m, z + rise]], fill: wall, tone: "right" }, { p: [[x0, y0, z], [x1, y0, z], [x1, m, z + rise], [x0, m, z + rise]], fill: roof, tone: "top" }, { p: [[x0, y1, z], [x1, y1, z], [x1, m, z + rise], [x0, m, z + rise]], fill: roof, tone: "left" }]; };
const row = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));
export type Paints = { red: string; blue: string; gold: string; mint: string; wall: string; brick: string; stone: string; glass: string; wood: string; ink: string; shut: string };

// Every building in lots round its own middle. `shut` is only ever what the author said.
export function buildingOf(kind: PlaceKind, c: Paints, shut = false): Face[] {
  const glass = shut ? c.shut : c.glass, door = shut ? c.shut : c.blue, warm = shut ? c.shut : c.gold;
  switch (kind) {
    case "home": return [...box(-0.5, -0.45, 0.5, 0.45, 0, 0.62, c.wall), onS(-0.12, 0.12, 0, 0.42, 0.45, door), onS(-0.4, -0.2, 0.2, 0.44, 0.45, glass), onS(0.2, 0.4, 0.2, 0.44, 0.45, glass), onE(-0.28, -0.05, 0.2, 0.44, 0.5, warm), onE(0.08, 0.3, 0.2, 0.44, 0.5, glass), ...box(-0.34, -0.3, -0.2, -0.16, 0.7, 1.22, c.brick), ...gable(-0.56, -0.52, 0.56, 0.52, 0.62, 0.48, c.red, c.wall)];
    case "employer": return [...box(-0.52, -0.48, 0.52, 0.48, 0, 1.5, c.blue), ...row(4, (r) => row(3, (k) => onS(-0.44 + k * 0.31, -0.2 + k * 0.31, 0.38 + r * 0.28, 0.56 + r * 0.28, 0.48, (r + k) % 3 === 1 ? warm : glass))).flat(), ...row(4, (r) => row(3, (k) => onE(-0.4 + k * 0.29, -0.18 + k * 0.29, 0.38 + r * 0.28, 0.56 + r * 0.28, 0.52, (r + k) % 4 === 2 ? warm : glass))).flat(), onS(-0.16, 0.16, 0, 0.28, 0.48, door === c.shut ? c.shut : c.wall), ...box(-0.56, -0.52, 0.56, 0.52, 1.5, 1.58, c.wall), ...box(-0.3, -0.3, 0.05, 0.0, 1.58, 1.76, c.stone)];
    case "shop": return [...box(-0.58, -0.45, 0.58, 0.4, 0, 0.78, c.wall), onS(-0.5, 0.08, 0.14, 0.46, 0.4, glass), onS(0.2, 0.44, 0, 0.46, 0.4, door), onE(-0.3, 0.22, 0.16, 0.48, 0.58, glass), ...row(6, (i): Face => ({ p: [[-0.6 + i * 0.2, 0.4, 0.66], [-0.4 + i * 0.2, 0.4, 0.66], [-0.4 + i * 0.2, 0.62, 0.48], [-0.6 + i * 0.2, 0.62, 0.48]], fill: i % 2 ? c.wall : shut ? c.shut : c.red, tone: "flat" })), ...box(-0.62, -0.49, 0.62, 0.44, 0.78, 0.96, c.blue, c.stone), onS(-0.34, 0.34, 0.82, 0.92, 0.44, c.wall)];
    case "bank": return [...box(-0.62, -0.56, 0.62, 0.6, 0, 0.1, c.stone), ...box(-0.52, -0.48, 0.52, 0.4, 0.1, 0.92, c.wall), onS(-0.12, 0.12, 0.1, 0.6, 0.4, door), onE(-0.34, -0.12, 0.3, 0.66, 0.52, glass), onE(0.04, 0.26, 0.3, 0.66, 0.52, glass), ...row(4, (i) => box(-0.5 + i * 0.29, 0.46, -0.38 + i * 0.29, 0.56, 0.1, 0.92, c.wall)).flat(), ...box(-0.58, -0.52, 0.58, 0.6, 0.92, 1.04, c.stone), { p: [[-0.58, 0.6, 1.04], [0.58, 0.6, 1.04], [0, 0.6, 1.38]], fill: c.wall, tone: "left" }, { p: [[0.58, 0.6, 1.04], [0.58, -0.52, 1.04], [0, -0.52, 1.38], [0, 0.6, 1.38]], fill: c.stone, tone: "right" }, onS(-0.09, 0.09, 1.1, 1.24, 0.61, c.gold)];
    case "government": return [...box(-0.66, -0.5, 0.66, 0.56, 0, 0.1, c.stone), ...box(-0.6, -0.42, 0.6, 0.42, 0.1, 0.74, c.wall), ...row(5, (i) => onS(-0.52 + i * 0.23, -0.4 + i * 0.23, 0.26, 0.6, 0.42, i === 2 ? door : glass)), ...row(3, (i) => onE(-0.32 + i * 0.24, -0.2 + i * 0.24, 0.26, 0.6, 0.6, glass)), ...box(-0.64, -0.46, 0.64, 0.46, 0.74, 0.84, c.stone), ...box(-0.26, -0.26, 0.26, 0.26, 0.84, 1.14, c.wall), ...row(3, (i) => onS(-0.2 + i * 0.16, -0.12 + i * 0.16, 0.9, 1.08, 0.26, glass)), { p: [[-0.3, 0.26, 1.14], [0.26, 0.3, 1.14], [0, 0, 1.6]], fill: c.blue, tone: "left" }, { p: [[0.26, 0.3, 1.14], [0.3, -0.26, 1.14], [0, 0, 1.6]], fill: c.blue, tone: "right" }, { p: [[0, 0, 1.56], [0, 0, 2]], fill: c.ink, tone: "flat", line: true }, { p: [[0, 0, 2], [0.3, 0, 1.92], [0, 0, 1.8]], fill: c.red, tone: "flat" }];
    case "factory": return [...box(-0.46, -0.62, -0.26, -0.42, 0, 1.75, c.brick), ...box(-0.47, -0.63, -0.25, -0.41, 1.5, 1.62, c.red), ...box(-0.05, -0.62, 0.13, -0.44, 0, 1.45, c.brick), ...box(-0.64, -0.4, 0.64, 0.5, 0, 0.66, c.blue), onS(-0.54, -0.28, 0.24, 0.48, 0.5, glass), onS(-0.18, 0.08, 0.24, 0.48, 0.5, warm), onS(0.2, 0.54, 0, 0.48, 0.5, shut ? c.shut : c.stone), onE(-0.28, -0.04, 0.24, 0.48, 0.64, glass), onE(0.1, 0.34, 0.24, 0.48, 0.64, glass),
      ...row(3, (i): Face[] => { const x = -0.64 + i * 0.427; return [{ p: [[x, -0.4, 0.66], [x, 0.5, 0.66], [x, 0.5, 1.02], [x, -0.4, 1.02]], fill: glass, tone: "left" }, { p: [[x, 0.5, 0.66], [x + 0.427, 0.5, 0.66], [x, 0.5, 1.02]], fill: c.blue, tone: "left" }, { p: [[x, -0.4, 1.02], [x, 0.5, 1.02], [x + 0.427, 0.5, 0.66], [x + 0.427, -0.4, 0.66]], fill: c.stone, tone: "top" }]; }).flat()];
    case "port": return [{ p: [[-0.95, 0.2, 0.01], [0.95, 0.2, 0.01], [0.95, 0.95, 0.01], [-0.95, 0.95, 0.01]], fill: c.glass, tone: "flat" }, ...box(-0.8, -0.6, 0.8, 0.22, 0, 0.1, c.stone), ...box(-0.72, -0.5, -0.3, -0.2, 0.1, 0.36, c.red), ...box(-0.72, -0.5, -0.3, -0.2, 0.36, 0.62, c.gold), ...box(-0.72, -0.14, -0.3, 0.14, 0.1, 0.36, c.blue), ...box(0.24, -0.5, 0.68, -0.2, 0.1, 0.36, c.mint),
      ...box(-0.02, -0.12, 0.08, -0.02, 0.1, 1.5, c.red), ...box(-0.04, -0.4, 0.1, 0.78, 1.42, 1.54, c.red), { p: [[0.03, 0.62, 1.42], [0.03, 0.62, 0.92]], fill: c.ink, tone: "flat", line: true }, ...box(-0.12, 0.5, 0.18, 0.74, 0.7, 0.92, c.gold), ...box(-0.7, 0.42, 0.72, 0.82, 0.02, 0.26, c.ink), ...box(-0.62, 0.46, -0.3, 0.78, 0.26, 0.62, c.wall), ...box(0.3, 0.46, 0.66, 0.78, 0.26, 0.48, c.red)];
    case "farm": return [...row(4, (i): Face => ({ p: [[-0.85, -0.75 + i * 0.16, 0.01], [0.1, -0.75 + i * 0.16, 0.01], [0.1, -0.66 + i * 0.16, 0.01], [-0.85, -0.66 + i * 0.16, 0.01]], fill: i % 2 ? c.gold : c.mint, tone: "flat", ink: false })), ...box(0.42, -0.62, 0.66, -0.38, 0, 1.2, c.stone), ...box(0.4, -0.64, 0.68, -0.36, 1.2, 1.3, c.red), ...box(-0.42, -0.1, 0.42, 0.56, 0, 0.6, c.red), onS(-0.16, 0.16, 0, 0.44, 0.56, shut ? c.shut : c.wall), onE(0.1, 0.34, 0.22, 0.44, 0.42, c.wall), ...gable(-0.48, -0.17, 0.48, 0.63, 0.6, 0.46, c.stone, c.red)];
    case "warehouse": return [...box(-0.7, -0.5, 0.7, 0.5, 0, 0.66, c.stone), ...row(3, (i) => onS(-0.6 + i * 0.42, -0.26 + i * 0.42, 0, 0.44, 0.5, shut ? c.shut : i === 1 ? c.gold : c.wall)), onE(-0.34, 0.3, 0.34, 0.5, 0.7, glass), ...gable(-0.74, -0.55, 0.74, 0.55, 0.66, 0.22, c.blue, c.stone)];
    case "investor": return [...box(-0.4, -0.4, 0.4, 0.4, 0, 1.25, c.wall), ...row(5, (r) => onS(-0.32, 0.32, 0.3 + r * 0.18, 0.4 + r * 0.18, 0.4, r === 3 ? warm : glass)), ...row(5, (r) => onE(-0.32, 0.32, 0.3 + r * 0.18, 0.4 + r * 0.18, 0.4, glass)), onS(-0.12, 0.12, 0, 0.22, 0.4, door), ...box(-0.3, -0.3, 0.3, 0.3, 1.25, 1.55, c.mint), ...box(-0.18, -0.18, 0.18, 0.18, 1.55, 1.8, c.wall)];
    case "abroad": return [{ p: [[-0.95, -0.95, 0.01], [0.95, -0.95, 0.01], [0.95, 0.95, 0.01], [-0.95, 0.95, 0.01]], fill: c.glass, tone: "flat" }, ...box(-0.62, -0.62, 0.62, 0.5, 0, 0.14, c.mint), ...box(-0.5, -0.5, -0.1, -0.1, 0.14, 1.1, c.brick), ...row(3, (i) => onS(-0.44, -0.16, 0.36 + i * 0.24, 0.5 + i * 0.24, -0.1, glass)), ...box(0.05, -0.46, 0.45, -0.06, 0.14, 0.72, c.gold), onS(0.12, 0.38, 0.3, 0.5, -0.06, glass), ...box(-0.3, 0.05, 0.2, 0.4, 0.14, 0.5, c.wall), onS(-0.16, 0.04, 0.14, 0.38, 0.4, door), ...gable(-0.34, 0.0, 0.24, 0.45, 0.5, 0.28, c.red, c.wall)];
  }
}
// A lorry heading along a street, and a person on the kerb.
export const lorry = (dx: number, dy: number, load: string, cab: string, c: Paints): Face[] => {
  const w = 0.13, L = 0.3, along = dx !== 0, f = (a0: number, a1: number, z0: number, z1: number, fill: string) => (along ? box(Math.min(a0 * dx, a1 * dx), -w, Math.max(a0 * dx, a1 * dx), w, z0, z1, fill) : box(-w, Math.min(a0 * dy, a1 * dy), w, Math.max(a0 * dy, a1 * dy), z0, z1, fill));
  const parts = [f(-L, 0.1, 0.07, 0.4, load), f(0.12, L, 0.07, 0.3, cab)], ahead = along ? dx > 0 : dy > 0;
  return [...f(-L, L, 0.02, 0.07, c.ink), ...(ahead ? parts : parts.reverse()).flat()];
};
export const crate = (c: Paints): Face[] => [...box(-0.14, -0.14, 0.14, 0.14, 0, 0.24, c.wood), onS(-0.14, 0.14, 0.09, 0.14, 0.14, c.red), onE(-0.14, 0.14, 0.09, 0.14, 0.14, c.red)];
export const tree = (c: Paints): Face[] => [...box(-0.03, -0.03, 0.03, 0.03, 0, 0.16, c.wood), ...box(-0.13, -0.13, 0.13, 0.13, 0.14, 0.42, c.mint)];
// Empty lots keep a few trees: always the same ones.
export const treesOf = (plan: Plan): XY[] => { const out: XY[] = [], used = new Set(plan.lots.map((l) => `${l.x} ${l.y}`)); for (let y = plan.y0 + 1; y < plan.y1; y += LOT) for (let x = plan.x0 + 1; x < plan.x1; x += LOT) if (!used.has(`${x} ${y}`)) out.push([x - 0.4, y - 0.35], [x + 0.35, y - 0.1], [x - 0.15, y + 0.4]); return out; };
