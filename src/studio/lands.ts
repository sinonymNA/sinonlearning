// Real land to build territories from: every province on Earth (Natural Earth,
// public domain). A territory is a list of names, "Virginia, United States of
// America" or a whole "France", so a storyboard stays readable and the shapes
// follow real coasts, rivers and ridges. Pure.
import type { MultiPolygon, Position } from "geojson";
import { geoDistance } from "d3-geo";
import { feature, merge, mesh } from "topojson-client";
import type { GeometryCollection, GeometryObject, Topology } from "topojson-specification";
import { prepareLand, prepareLines, type Strand } from "./lod.ts";

export type LonLat = [number, number];
type Props = { n: string; c: string; u: string; was?: string[] }; // `was`: the land it was cut from
export type Land = { i: number; name: string; country: string; full: string; center: LonLat; box: [number, number, number, number]; shape: Position[][][] };
export type Shape = {
  fill: Strand[][];
  edge: Strand[]; // where it meets other land
  shore: Strand[]; // where it meets the sea
  hearts: LonLat[]; // the best places for its name, the largest land first
  points: LonLat[]; // enough of its outline to frame it
};
export type Lands = { all: Land[]; tokens: Map<string, number[]>; whole: Map<string, number[]>; shapeOf: (ids: number[]) => Shape };

export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const also: Record<string, string> = { usa: "United States of America", us: "United States of America", "united states": "United States of America", uk: "United Kingdom", "great britain": "United Kingdom", britain: "United Kingdom", "czech republic": "Czechia", drc: "Dem. Rep. Congo", "democratic republic of the congo": "Dem. Rep. Congo", "ivory coast": "Côte d'Ivoire", burma: "Myanmar", "north macedonia": "Macedonia", "bosnia and herzegovina": "Bosnia and Herz.", bosnia: "Bosnia and Herz.", "dominican republic": "Dominican Rep.", persia: "Iran", holland: "Netherlands" };

const flat = (ring: Position[]) => ring.reduce((n, p, i) => { const q = ring[(i + 1) % ring.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
function middle(ring: Position[]): LonLat {
  const a = flat(ring);
  if (Math.abs(a) < 1e-9) return ring[0] as LonLat;
  let x = 0, y = 0;
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], c = p[0] * q[1] - q[0] * p[1]; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; });
  return [x / (6 * a), y / (6 * a)];
}
export function within([x, y]: Position, ring: Position[]): boolean {
  let on = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
  }
  return on;
}

// How far a shape reaches either side at this height: where its name can go.
export function roomIn(shape: [number, number][], y: number): [number, number] | null {
  const xs = shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length];
    return a[1] > y !== b[1] > y ? [a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])] : [];
  }).sort((a, b) => a - b);
  let best: [number, number] | null = null;
  for (let i = 0; i + 1 < xs.length; i += 2) if (!best || xs[i + 1] - xs[i] > best[1] - best[0]) best = [xs[i], xs[i + 1]];
  return best;
}
// The room for a line of words this tall, not just for its middle.
export function bandIn(shape: [number, number][], y: number, tall: number): [number, number] | null {
  const rows = [roomIn(shape, y - tall / 2), roomIn(shape, y), roomIn(shape, y + tall / 2)];
  if (rows.some((r) => !r)) return null;
  const l = Math.max(...rows.map((r) => r![0])), r = Math.min(...rows.map((x) => x![1]));
  return r > l ? [l, r] : null;
}
// The widest place near the middle, measured as a flat map shows it.
const RAD = Math.PI / 180, up = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (Math.min(84, Math.max(-84, lat)) * RAD) / 2)) / RAD, down = (y: number) => (2 * Math.atan(Math.exp(y * RAD)) - Math.PI / 2) / RAD;
export function heartOf(polygons: Position[][][]): LonLat {
  const tall = polygons.map((p) => p[0].map(([x, y]): [number, number] => [x, up(y)]));
  const main = tall.reduce((a, b) => (Math.abs(flat(b)) > Math.abs(flat(a)) ? b : a)), ys = main.map((p) => p[1]);
  const lo = Math.min(...ys), hi = Math.max(...ys), [, cy] = middle(main);
  let best: [number, LonLat] = [-1, [main[0][0], down(main[0][1])]];
  for (let k = 1; k < 24; k++) {
    const y = lo + ((hi - lo) * k) / 24, room = bandIn(main, y, (hi - lo) * 0.14);
    if (!room) continue;
    const score = (room[1] - room[0]) * (1 - 1.5 * (Math.abs(y - cy) / (hi - lo || 1)));
    if (score > best[0]) best = [score, [(room[0] + room[1]) / 2, down(y)]];
  }
  return best[1];
}

const heartsOf = (polygons: Position[][][], fill: Strand[][]) => polygons.map((p, i) => ({ p, size: Math.abs(fill[i][0].area) })).sort((a, b) => b.size - a.size).filter((x, _, all) => x.size > all[0].size * 0.12).slice(0, 5).map((x) => heartOf([x.p]));
// The places for its name, home first: an empire is named where it began, not
// on its largest colony.
const homes = new WeakMap<Shape, Map<string, LonLat[]>>();
export function heartsFrom(s: Shape, home: LonLat | null): LonLat[] {
  if (!home || s.hearts.length < 1) return s.hearts;
  const key = home.join(), all = homes.get(s) ?? new Map<string, LonLat[]>(), had = all.get(key);
  if (had) return had;
  const mine = s.fill.find((p) => within(home, p[0].pts));
  let out: LonLat[];
  if (mine) {
    const first = s.hearts.find((h) => within(h, mine[0].pts)) ?? heartOf([mine.map((r) => r.pts)]);
    out = [first, ...s.hearts.filter((h) => h !== first)];
  } else out = [...s.hearts].sort((a, b) => geoDistance(a, home) - geoDistance(b, home));
  homes.set(s, all.set(key, out));
  return out;
}
const outlines = (fill: Strand[][]) => {
  if (!fill.length) return [];
  const main = fill.reduce((a, b) => (Math.abs(b[0].area) > Math.abs(a[0].area) ? b : a))[0], big = Math.abs(main.area);
  // A far island, or French Guiana, does not drag the camera away.
  const far = (s: Strand) => Math.acos(Math.min(1, s.cap[0] * main.cap[0] + s.cap[1] * main.cap[1] + s.cap[2] * main.cap[2])) > 4 * (main.radius + s.radius);
  return fill.filter(([s]) => Math.abs(s.area) > big * 0.03 && !(Math.abs(s.area) < big * 0.3 && far(s))).flatMap(([s]) => s.pts.filter((_, i) => i % Math.ceil(s.pts.length / 90) === 0) as LonLat[]);
};

export function readLands(topo: Topology): Lands {
  const set = topo.objects.lands as GeometryCollection<Props>, geoms = set.geometries;
  const shapes = feature(topo, set).features, tokens = new Map<string, number[]>(), whole = new Map<string, number[]>();
  const put = (m: Map<string, number[]>, k: string, i: number) => { const had = m.get(k); if (had) { if (!had.includes(i)) had.push(i); } else m.set(k, [i]); };
  const all = geoms.map((g, i): Land => {
    const { n, c, u, was } = g.properties as Props, geo = shapes[i].geometry, shape = geo.type === "Polygon" ? [geo.coordinates] : geo.type === "MultiPolygon" ? geo.coordinates : [];
    const box: Land["box"] = [180, 90, -180, -90];
    for (const p of shape) for (const [x, y] of p[0]) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }
    const main = shape.length ? shape.reduce((a, b) => (Math.abs(flat(b[0])) > Math.abs(flat(a[0])) ? b : a))[0] : [[0, 0]];
    put(whole, c, i);
    put(tokens, plain(c), i);
    if (u) put(tokens, plain(u), i); // Scotland, Wales, Puerto Rico
    put(tokens, plain(`${n}, ${c}`), i);
    for (const whole of was ?? []) put(tokens, plain(whole), i); // still found by its old name
    return { i, name: n, country: c, full: `${n}, ${c}`, center: middle(main), box, shape };
  });
  const made = new Map<string, Shape>();
  return {
    all, tokens, whole,
    shapeOf(ids) {
      const key = ids.join();
      let s = made.get(key);
      if (!s) {
        const mine = new Set<GeometryObject>(ids.map((i) => geoms[i]));
        const joined = merge(topo, ids.map((i) => geoms[i]) as Parameters<typeof merge>[1]) as MultiPolygon;
        const fill = prepareLand(joined), line = (keep: (a: GeometryObject, b: GeometryObject) => boolean) => prepareLines(mesh(topo, set as GeometryCollection, keep));
        s = { fill, edge: line((a, b) => a !== b && mine.has(a) !== mine.has(b)), shore: line((a, b) => a === b && mine.has(a)), hearts: heartsOf(joined.coordinates, fill), points: outlines(fill) };
        if (made.size > 160) made.delete(made.keys().next().value!);
        made.set(key, s);
      }
      return s;
    },
  };
}

// Names to land. Unknown names are skipped: `unknown` tells which.
const find = (lands: Lands, name: string) => lands.tokens.get(plain(name)) ?? lands.tokens.get(plain(also[plain(name)] ?? ""));
export const landIds = (lands: Lands, names: string[]): number[] => [...new Set(names.flatMap((n) => find(lands, n) ?? []))].sort((a, b) => a - b);
export const unknown = (lands: Lands, names: string[]) => names.filter((n) => !find(lands, n));
// Land to names, a whole country as one.
export function landNames(lands: Lands, ids: Iterable<number>): string[] {
  const left = new Set(ids), out: string[] = [];
  for (const [country, mine] of lands.whole) if (mine.length > 1 && mine.every((i) => left.has(i))) { out.push(country); mine.forEach((i) => left.delete(i)); }
  return [...out, ...[...left].map((i) => lands.all[i].full)];
}
export const landAt = (lands: Lands, [x, y]: LonLat): Land | undefined =>
  lands.all.find((l) => x >= l.box[0] && x <= l.box[2] && y >= l.box[1] && y <= l.box[3] && l.shape.some((p) => within([x, y], p[0]) && !p.slice(1).some((hole) => within([x, y], hole))));

// A rough ring drawn round some land means the land that is mostly inside it.
export function landInside(lands: Lands, ring: LonLat[]): number[] {
  const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), [w, s, e, n] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const inside = lands.all.filter((l) => {
    if (l.box[0] > e || l.box[2] < w || l.box[1] > n || l.box[3] < s) return false;
    const pts = l.shape.flatMap((p) => p[0]), some = pts.filter((_, i) => i % Math.ceil(pts.length / 40) === 0), share = some.filter((p) => within(p, ring)).length / some.length;
    return share > 0.5 || (share > 0.3 && within(l.center, ring));
  }).map((l) => l.i);
  if (inside.length) return inside;
  const one = landAt(lands, middle(ring));
  return one ? [one.i] : [];
}

export function searchLands(lands: Lands, text: string, limit = 7): { token: string; name: string; where: string }[] {
  const q = plain(text);
  if (q.length < 2) return [];
  const first = plain(also[q] ?? ""), rank = (name: string) => { const p = plain(name); return p === first ? -1 : p === q ? 0 : p.startsWith(q) ? 1 : p.split(" ").some((w) => w.startsWith(q)) ? 2 : 9; };
  return [
    ...[...lands.whole].map(([c, ids]) => ({ token: c, name: c, where: `${ids.length} land${ids.length > 1 ? "s" : ""}`, r: rank(c) - 0.5 })),
    ...lands.all.filter((l) => l.name !== l.country).map((l) => ({ token: l.full, name: l.name, where: l.country, r: rank(l.name) })),
  ].filter((x) => x.r < 5).sort((a, b) => a.r - b.r || a.name.length - b.name.length).slice(0, limit).map(({ token, name, where }) => ({ token, name, where }));
}

// What a territory holds after each of its steps, the first being how it starts.
export type Held = { lands: string[]; steps: { add: string[]; drop: string[] }[] };
export function held(lands: Lands, a: Held): number[][] {
  let now = landIds(lands, a.lands);
  return [now, ...a.steps.map((s) => {
    const gone = new Set(landIds(lands, s.drop));
    return (now = [...new Set([...now, ...landIds(lands, s.add)])].filter((i) => !gone.has(i)).sort((x, y) => x - y));
  })];
}
// Adds land to a territory, or takes it away, at one of its steps (-1: its start).
export function withLand<T extends Held>(lands: Lands, a: T, step: number, ids: number[], add: boolean): T {
  if (step < 0) {
    const now = new Set(landIds(lands, a.lands));
    ids.forEach((i) => (add ? now.add(i) : now.delete(i)));
    return { ...a, lands: landNames(lands, now) };
  }
  const before = new Set(held(lands, a)[step]), s = a.steps[step], plus = new Set(landIds(lands, s.add)), less = new Set(landIds(lands, s.drop));
  for (const i of ids) {
    plus.delete(i);
    less.delete(i);
    if (add && !before.has(i)) plus.add(i);
    if (!add && before.has(i)) less.add(i);
  }
  return { ...a, steps: a.steps.map((x, k) => (k === step ? { ...x, add: landNames(lands, plus), drop: landNames(lands, less) } : x)) };
}
