// The words on a map, laid out once for every shot in it. A shot is a stretch
// between two changes of the land or the camera; at its end everything that
// shows by then gets its place, and keeps it, so that nothing hops about.
import { pinAt, routeAt } from "../clock";
import type { LonLat } from "../lands";
import type { View } from "../lod";
import { aroundPoint, place, type Box, type Item, type Places } from "../place";
import type { MapScene, Pin, Route } from "../schema";
import type { FontPair } from "../themes";
import { widthOf } from "../type";
import { spotOf, territoryAt, type Domain, type Spot } from "./Territories";

export type P = [number, number];
export type Frame = { x: number; y: number; w: number; h: number };
export const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// A journey on screen, as points an even step apart, with its stops.
export type Line = { pts: P[]; long: number[]; stops: number[] };
export function lineOf(r: Pick<Route, "from" | "to" | "via" | "bend">, at: (p: LonLat) => P | null): Line | null {
  const marks = [r.from, ...r.via, r.to].map(at), pts: P[] = [], stops: number[] = [], bend = r.bend * (r.via.length ? 0.5 : 1);
  if (marks.some((m) => !m)) return null; // part of it is behind the globe
  for (let k = 1; k < marks.length; k++) {
    const a = marks[k - 1]!, b = marks[k]!, mid = lerp(a, b, 0.5);
    const c: P = [mid[0] + (b[1] - a[1]) * bend, mid[1] - Math.abs(b[0] - a[0]) * bend * 0.9 - Math.abs(b[1] - a[1]) * (r.via.length ? 0 : 0.05)];
    for (let i = k > 1 ? 1 : 0; i <= 20; i++) pts.push(lerp(lerp(a, c, i / 20), lerp(c, b, i / 20), i / 20));
    stops.push(pts.length - 1);
  }
  const long = [0];
  for (let i = 1; i < pts.length; i++) long.push(long[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, long, stops };
}
export function lineThrough(points: (P | null)[]): Line | null {
  const pts = points.filter((p): p is P => !!p), long = [0];
  for (let i = 1; i < pts.length; i++) long.push(long[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return pts.length > 1 ? { pts, long, stops: [pts.length - 1] } : null;
}
// The point this far along it (0 to 1), and which way it is heading there.
export function along(l: Line, u: number): { p: P; dir: P; i: number } {
  const want = Math.min(1, Math.max(0, u)) * l.long[l.long.length - 1];
  let i = 1;
  while (i < l.pts.length - 1 && l.long[i] < want) i++;
  const [a, b] = [l.pts[i - 1], l.pts[i]], d = l.long[i] - l.long[i - 1] || 1;
  return { p: lerp(a, b, (want - l.long[i - 1]) / d), dir: [(b[0] - a[0]) / d, (b[1] - a[1]) / d], i };
}

export const markerOf = (pin: Pin, [x, y]: P): Box => (pin.style === "flag" ? { l: x - 15, r: x + 76, t: y - 94, b: y + 10 } : pin.style === "burst" ? { l: x - 42, r: x + 42, t: y - 42, b: y + 42 } : { l: x - 24, r: x + 24, t: y - 24, b: y + 24 });
export type NameBox = { size: number; wide: number; x: number; y: number; over: boolean };
// As large as its land allows, as a mapmaker letters it.
export function nameBox(label: string, spot: Spot, f: FontPair, m: Frame, tall: boolean): NameBox {
  const [l, r] = spot.room.map((v) => Math.min(m.x + m.w, Math.max(m.x, v))), unit = widthOf(label, f, 1.02) + label.length * 0.04;
  const size = Math.min(Math.max(tall ? 42 : 38, Math.min(96, ((r - l) * 0.84) / unit)), (m.w - 48) / unit), wide = unit * size;
  return { size, wide, x: Math.min(m.x + m.w - wide - 20, Math.max(m.x + 20, (l + r - wide) / 2)), y: Math.min(m.y + m.h - 90, Math.max(m.y + 20, spot.mid[1] - size * 0.67)), over: wide > (r - l) * 0.86 };
}
export const tagWide = (text: string, f: FontPair, size: number) => widthOf(text, f, size) + 48;
export function routeTag(text: string, f: FontPair, tall: boolean) {
  const size = Math.min(tall ? 40 : 32, 760 / Math.max(1, widthOf(text, f, 1)));
  return { size, w: widthOf(text, f, size) + 40, h: tall ? 64 : 54 };
}
// A tag near the edge of the map is pulled inside it; one whose place has left the map fades.
export function keepIn([x, y]: P, w: number, h: number, m: { x: number; y: number; w: number; h: number }): { at: P; seen: number } {
  const over = Math.max(m.x - x, x - m.x - m.w, m.y - y, y - m.y - m.h);
  return { at: [Math.min(m.x + m.w - w / 2 - 12, Math.max(m.x + w / 2 + 12, x)), Math.min(m.y + m.h - h / 2 - 12, Math.max(m.y + h / 2 + 12, y))], seen: 1 - Math.min(1, Math.max(0, over / 60)) };
}

const shifts: P[] = [[0, 0], [0, 1.7], [0, -1.7], [0, 2.8], [0, -2.8], [0, 4], [0, -4], [0.6, 1.4], [-0.6, 1.4], [0.6, -1.4], [-0.6, -1.4], [1.1, 0], [-1.1, 0], [0.8, 3], [-0.8, 3], [0.8, -3], [-0.8, -3]];
const sides = [0.5, 0.38, 0.62, 0.26, 0.74].flatMap((u) => [[u, -1], [u, 1]] as P[]).concat([0.5, 0.3, 0.7].flatMap((u) => [[u, -2.2], [u, 2.2]] as P[]));
export type Shot = {
  from: number;
  pins: Map<number, { by: P; far: boolean }>; // from the pin to the middle of its tag
  names: Map<number, P>; // in widths across and type sizes down
  routes: Map<number, P>; // how far along it, and on which side
  countries: Map<number, number>;
  fronts: Map<number, P>;
};
type Lens = { at: (p: LonLat) => P | null; view: View };

// The middle of a route's label beside the line.
export function besideLine(l: Line, [u, side]: P, w: number, h: number, thick: number): P {
  const { p, dir } = along(l, u), n: P = [dir[1], -dir[0]], far = Math.abs(side), s = ((n[1] > 0 ? -1 : 1) * -side) / (far || 1), away = Math.abs(n[0]) * (w / 2) + Math.abs(n[1]) * (h / 2) + thick + Math.max(0, far - 1) * 50;
  return [p[0] + n[0] * s * away, p[1] + n[1] * s * away];
}

export function shotsOf(o: { scene: MapScene; domains: Domain[]; fronts: { i: number; at: number[]; places: LonLat[][] }[]; centres: (LonLat | null)[]; f: FontPair; frame: Frame; tall: boolean; letters: number; fixed: Box[]; breaks: number[]; arrive: number; lens: (t: number) => Lens }): Shot[] {
  const { scene, domains, f, frame: m, tall } = o, d = scene.durationInSeconds, shots: Shot[] = [];
  const starts = [0, ...[...o.breaks].sort((a, b) => a - b)].filter((t, i, all) => !i || (t < d - 0.4 && t - all[i - 1] > 0.05)).reduce<number[]>((l, t) => (l.length && t - l[l.length - 1] < 0.6 ? l : [...l, t]), []);
  const edge: Box = { l: m.x + 14, t: m.y + 14, r: m.x + m.w - 14, b: m.y + m.h - 14 }, inside = ([a, b]: P) => a > m.x + 90 && a < m.x + m.w - 90 && b > m.y + 60 && b < m.y + m.h - 60;
  let before: Places | undefined;
  starts.forEach((from, k) => {
    const to = starts[k + 1] ?? d, ref = Math.max(from, Math.min(to - 0.05, Math.max(from + 1.9, o.arrive + 0.1))), { at, view } = o.lens(ref);
    const pins = scene.pins.map((pin, i) => ({ pin, i, p: pinAt(scene, i) < to ? at(pin.coords) : null })).filter((x): x is { pin: Pin; i: number; p: P } => !!x.p);
    const mean = pins.reduce((n, x) => n + x.p[0], 0) / (pins.length || 1), items: Item[] = [], fixed = [...o.fixed, ...pins.map((x) => markerOf(x.pin, x.p))];
    const lines = scene.routes.map((r, i) => (routeAt(scene, i) < to ? lineOf(r, at) : null));
    for (const l of lines) if (l) for (let i = 1; i < 12; i++) { const { p } = along(l, i / 12); fixed.push({ l: p[0] - 5, r: p[0] + 5, t: p[1] - 5, b: p[1] + 5 }); }
    const tags = new Map<number, Box[]>(), beside = new Map<number, Box[]>(), size = { w: 0, h: o.letters * 1.62 };
    for (const { pin, i, p } of pins) {
      if (!pin.label) continue;
      const list = aroundPoint(markerOf(pin, p), tagWide(pin.label, f, o.letters), size.h, pins.length > 1 && p[0] < mean);
      tags.set(i, list);
      items.push({ key: `p${i}`, choices: list });
    }
    scene.highlights.forEach((h, i) => {
      const c = o.centres[i], p = c && h.label ? at(c) : null, w = widthOf(h.label ?? "", f, 52) + 20;
      if (p) items.push({ key: `h${i}`, choices: [0, 1, -1, 2, -2].map((n) => ({ l: p[0] - w / 2, r: p[0] + w / 2, t: p[1] - 34 + n * 60, b: p[1] + 34 + n * 60 })) });
    });
    for (const x of domains) {
      const now = territoryAt(x, to - 0.01), spot = x.area.label && now.on > 0 ? spotOf(x.stages[now.now], { view, toScreen: at }, inside) : null;
      if (!spot) continue;
      const n = nameBox(x.area.label, spot, f, m, tall), pad = n.over || x.area.style !== "held" ? n.size * 0.2 : 0;
      items.push({ key: `n${x.i}`, choices: shifts.map(([a, b]) => ({ l: n.x + a * n.wide - pad, r: n.x + (1 + a) * n.wide + pad, t: n.y + b * n.size - pad, b: n.y + (b + 1.35) * n.size + pad })) });
    }
    scene.routes.forEach((r, i) => {
      const l = lines[i];
      if (!l || !r.label) return;
      const { w, h } = routeTag(r.label, f, tall), list = sides.map((s) => { const [x, y] = besideLine(l, s, w, h, r.style === "army" ? 34 : 16); return { l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 }; });
      beside.set(i, list);
      items.push({ key: `r${i}`, choices: list });
    });
    for (const x of o.fronts) {
      const label = scene.fronts[x.i].label, k = x.at.findLastIndex((t) => t < to - 0.01), l = k < 0 ? null : lineThrough(x.places[k].map(at));
      if (!l) continue;
      for (let i = 0; i <= 16; i++) { const { p } = along(l, i / 16); fixed.push({ l: p[0] - 14, r: p[0] + 14, t: p[1] - 14, b: p[1] + 14 }); }
      if (!label) continue;
      const { w, h } = routeTag(label, f, tall);
      items.push({ key: `f${x.i}`, choices: sides.map((s) => { const [a, b] = besideLine(l, s, w, h, 34); return { l: a - w / 2, r: a + w / 2, t: b - h / 2, b: b + h / 2 }; }) });
    }
    const got = place(items, fixed, edge, before), shot: Shot = { from, pins: new Map(), names: new Map(), routes: new Map(), countries: new Map(), fronts: new Map() };
    for (const { i, p } of pins) { const b = tags.get(i)?.[got.get(`p${i}`)!]; if (b) shot.pins.set(i, { by: [(b.l + b.r) / 2 - p[0], (b.t + b.b) / 2 - p[1]], far: got.get(`p${i}`)! > 7 }); }
    for (const x of domains) if (got.has(`n${x.i}`)) shot.names.set(x.i, shifts[got.get(`n${x.i}`)!]);
    scene.routes.forEach((_, i) => { if (got.has(`r${i}`)) shot.routes.set(i, sides[got.get(`r${i}`)!]); });
    scene.highlights.forEach((_, i) => { if (got.has(`h${i}`)) shot.countries.set(i, [0, 1, -1, 2, -2][got.get(`h${i}`)!] * 60); });
    for (const x of o.fronts) if (got.has(`f${x.i}`)) shot.fronts.set(x.i, sides[got.get(`f${x.i}`)!]);
    before = got;
    shots.push(shot);
  });
  return shots;
}

const ease = (t: number) => t * t * (3 - 2 * t);
// The place of one label now: where this shot puts it, gliding there from the last.
export function nowAt<T, S extends { from: number } = Shot>(shots: S[], t: number, get: (s: S) => T | undefined, between: (a: T, b: T, u: number) => T): T | undefined {
  let k = 0;
  shots.forEach((s, i) => { if (t >= s.from) k = i; });
  const b = shots[k] && get(shots[k]), a = k ? get(shots[k - 1]) : undefined, u = k ? Math.min(1, (t - shots[k].from) / 0.7) : 1;
  return b === undefined ? a : a === undefined || u >= 1 ? b : between(a, b, ease(u));
}
// How far along it is at a share of its time: each leg eased, a halt at each stop.
export function travelled(l: Line, u: number): number {
  const all = l.long[l.long.length - 1] || 1, ends = l.stops.map((i) => l.long[i] / all), n = ends.length, halt = n > 1 ? Math.min(0.1, 0.35 / n) : 0;
  let t = u, from = 0;
  for (let k = 0; k < n; k++) {
    const share = (ends[k] - from) * (1 - halt * (n - 1));
    if (t <= share) return from + (ends[k] - from) * ease(Math.max(0, t / (share || 1)));
    t -= share;
    if (t <= halt) return ends[k];
    t -= halt;
    from = ends[k];
  }
  return 1;
}
// The points from its start to here.
export function drawnLine(l: Line, u: number): P[] {
  const { p, i } = along(l, u);
  return [...l.pts.slice(0, i), p];
}
// An army on the march. Left alone it is narrow where it sets out and broad
// where it strikes; told what is left of it, it starts whole and wastes away.
export function marchOf(l: Line, u: number, left?: number): string {
  const all = l.long[l.long.length - 1], size = Math.min(1.25, Math.max(0.55, all / 620)), head = 62 * size, go = Math.max(0.02, u - (head * 0.8) / Math.max(all, head));
  const n = Math.max(18, l.pts.length), a: P[] = [], b: P[] = [], half = (s: number) => (left === undefined ? (7 + 17 * (s / Math.max(0.02, go)) * Math.min(1, u * 1.6)) * size : 30 * size * (1 - (1 - left) * s));
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * go, { p: [x, y], dir: [dx, dy] } = along(l, s), w = half(s);
    a.push([x - dy * w, y + dx * w]);
    b.unshift([x + dy * w, y - dx * w]);
  }
  const { p: [x, y], dir: [dx, dy] } = along(l, go), k = Math.max(head * 0.42, left === undefined ? head * 0.82 : half(go) * 1.9), h = left === undefined ? head : Math.max(head * 0.5, half(go) * 2.3);
  return "M" + [...a, [x - dy * k, y + dx * k], [x + dx * h, y + dy * h], [x + dy * k, y - dx * k], ...b].map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L") + "Z";
}
