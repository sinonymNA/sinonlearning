// Cutting real land along a line: a treaty, a parallel, a partition. The map
// of provinces is a web of shared borders, so the cut is made in the web
// itself: both halves and every neighbour go on meeting exactly. Pure.
import type { GeometryCollection, MultiPolygon as TopoMulti, Polygon as TopoPolygon, Topology } from "topojson-specification";
import { plain, within } from "./lands.ts";

type P = [number, number];
type Ring = number[]; // arcs, ~i for one walked backwards
export type Cut = { line: P[]; lands?: string[] }; // which land: left out, all it runs through
type Props = { n: string; c: string; u: string; was?: string[] };
type Web = { arcs: P[][]; lands: { props: Props; polys: Ring[][] }[] };

// Plain coordinates, one list of polygons for each land.
export function webOf(topo: Topology): Web {
  const { scale: [kx, ky], translate: [dx, dy] } = topo.transform ?? { scale: [1, 1], translate: [0, 0] };
  const arcs = topo.arcs.map((a) => { let x = 0, y = 0; return a.map(([u, v]): P => (topo.transform ? [(x += u) * kx + dx, (y += v) * ky + dy] : [u, v])); });
  const lands = (topo.objects.lands as GeometryCollection<Props>).geometries.map((g) => ({ props: g.properties as Props, polys: g.type === "Polygon" ? [(g as TopoPolygon).arcs] : g.type === "MultiPolygon" ? (g as TopoMulti).arcs : [] }));
  return { arcs, lands };
}
export const topoOf = (w: Web): Topology => ({ type: "Topology", arcs: w.arcs, objects: { lands: { type: "GeometryCollection", geometries: w.lands.map((l) => ({ type: "MultiPolygon", arcs: l.polys, properties: l.props })) } } }) as unknown as Topology;

const walk = (arcs: P[][], ring: Ring): P[] => ring.flatMap((a, i) => { const pts = a < 0 ? [...arcs[~a]].reverse() : arcs[a]; return i ? pts.slice(1) : pts; });
const crossing = (a: P, b: P, c: P, d: P): [number, number] | null => {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx;
  if (Math.abs(k) < 1e-12) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k;
  return t >= 0 && t < 1 && u >= 0 && u < 1 ? [t, u] : null;
};
const area = (r: P[]) => r.reduce((n, p, i) => { const q = r[(i + 1) % r.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
function middle(polys: P[][]): P {
  const r = polys.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a)), k = area(r);
  let x = 0, y = 0;
  r.forEach((p, i) => { const q = r[(i + 1) % r.length], c = p[0] * q[1] - q[0] * p[1]; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; });
  return Math.abs(k) < 1e-9 ? r[0] : [x / (6 * k), y / (6 * k)];
}
// Left of the line, seen along it.
function leftOf(line: P[], p: P): boolean {
  let best = Infinity, left = false;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
    if (d < best - 1e-12) [best, left] = [d, dx * (p[1] - a[1]) - dy * (p[0] - a[0]) > 0];
  }
  return left;
}
const same = (a: P, b: P) => a[0] === b[0] && a[1] === b[1];
const named = (p: Props) => `${p.n}, ${p.c}`;

export function cutWeb(web: Web, cut: Cut): Web {
  const line = cut.line, only = cut.lands && new Set(cut.lands.map(plain));
  if (line.length < 2) return web;
  const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  // Where the line meets the outer edge of each polygon, in order along it.
  type Meet = { at: number; p: P; arc: number; seg: number; t: number };
  type Job = { land: number; poly: number; chords: { from: P; to: P; pts: P[] }[] };
  const jobs: Job[] = [], splits = new Map<number, Map<string, { seg: number; t: number; p: P }>>();
  web.lands.forEach((l, land) => {
    if (only && !only.has(plain(named(l.props))) && !only.has(plain(l.props.c))) return;
    l.polys.forEach((rings, poly) => {
      const ring = walk(web.arcs, rings[0]);
      if (!ring.some((p) => p[0] >= box[0] - 9 && p[0] <= box[2] + 9 && p[1] >= box[1] - 9 && p[1] <= box[3] + 9)) return;
      const meets: Meet[] = [];
      for (const ref of rings[0]) {
        const arc = ref < 0 ? ~ref : ref, pts = web.arcs[arc];
        for (let s = 1; s < pts.length; s++) for (let k = 1; k < line.length; k++) {
          const hit = crossing(pts[s - 1], pts[s], line[k - 1], line[k]);
          if (hit) meets.push({ at: k - 1 + hit[1], p: [pts[s - 1][0] + (pts[s][0] - pts[s - 1][0]) * hit[0], pts[s - 1][1] + (pts[s][1] - pts[s - 1][1]) * hit[0]], arc, seg: s, t: hit[0] });
        }
      }
      meets.sort((a, b) => a.at - b.at);
      const chords: Job["chords"] = [], put = (m: Meet) => { const list = splits.get(m.arc) ?? new Map(); splits.set(m.arc, list.set(m.p.join(), m)); };
      for (let i = 1; i < meets.length; i++) {
        const [a, b] = [meets[i - 1], meets[i]];
        if (same(a.p, b.p)) continue;
        const pts = [a.p, ...line.filter((_, k) => k > a.at && k < b.at), b.p], k = Math.floor((pts.length - 1) / 2), mid: P = [(pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2];
        if (!within(mid, ring)) continue;
        // A nick in the corner is not a partition.
        put(a); put(b);
        chords.push({ from: a.p, to: b.p, pts });
      }
      if (chords.length) jobs.push({ land, poly, chords });
    });
  });
  if (!jobs.length) return web;
  // Every border that is met is itself divided there, for whoever shares it.
  const arcs = [...web.arcs], parts = new Map<number, number[]>();
  for (const [arc, at] of splits) {
    const pts = web.arcs[arc], cuts = [...at.values()].sort((a, b) => a.seg - b.seg || a.t - b.t), made: number[] = [];
    let now: P[] = [pts[0]], seg = 1;
    for (const c of cuts) {
      while (seg < c.seg) now.push(pts[seg++]);
      if (same(now[now.length - 1], c.p)) continue;
      now.push(c.p);
      made.push(arcs.length); arcs.push(now);
      now = [c.p];
    }
    while (seg < pts.length) { if (!same(now[now.length - 1], pts[seg]) || seg === pts.length - 1) now.push(pts[seg]); seg++; }
    if (now.length > 1) { made.push(arcs.length); arcs.push(now); }
    parts.set(arc, made);
  }
  const redo = (ring: Ring): Ring => ring.flatMap((a) => { const arc = a < 0 ? ~a : a, p = parts.get(arc); return !p ? [a] : a < 0 ? [...p].reverse().map((x) => ~x) : p; });
  const begin = (a: number): P => (a < 0 ? arcs[~a][arcs[~a].length - 1] : arcs[a][0]);
  const lands = web.lands.map((l) => ({ ...l, polys: l.polys.map((rings) => rings.map(redo)) })), out: Web["lands"] = [];
  const byLand = new Map<number, Job[]>();
  for (const j of jobs) byLand.set(j.land, [...(byLand.get(j.land) ?? []), j]);
  lands.forEach((l, i) => {
    const mine = byLand.get(i);
    if (!mine) return void out.push(l);
    const halves: [Ring[][], Ring[][]] = [[], []];
    l.polys.forEach((rings, poly) => {
      const job = mine.find((j) => j.poly === poly);
      let pieces: { ring: Ring; left?: boolean }[] = [{ ring: rings[0] }];
      for (const c of job?.chords ?? []) {
        const k = pieces.findIndex((x) => x.ring.some((a) => same(begin(a), c.from)) && x.ring.some((a) => same(begin(a), c.to)));
        if (k < 0) continue;
        const r = pieces[k].ring, s = r.findIndex((a) => same(begin(a), c.from)), turned = [...r.slice(s), ...r.slice(0, s)], e = turned.findIndex((a) => same(begin(a), c.to));
        if (e <= 0) continue;
        const chord = arcs.push(c.pts) - 1;
        const one: Ring = [...turned.slice(0, e), ~chord], two: Ring = [...turned.slice(e), chord];
        // Whoever walks the chord forwards has its own land on one side of it, always the same.
        const spin = area(walk(arcs, two)) > 0;
        pieces = [...pieces.slice(0, k), ...pieces.slice(k + 1), { ring: one, left: !spin }, { ring: two, left: spin }];
      }
      for (const x of pieces) {
        const edge = walk(arcs, x.ring), side = (x.left ?? leftOf(line, middle([edge]))) ? 0 : 1;
        halves[side].push([x.ring, ...rings.slice(1).filter((h) => pieces.length < 2 || within(begin(h[0]), edge))]);
      }
    });
    if (!halves[0].length || !halves[1].length) return void out.push(l);
    const [a, b] = halves.map((h) => middle(h.map((rings) => walk(arcs, rings[0])))), dx = (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), dy = b[1] - a[1];
    const names = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? ["west", "east"] : ["east", "west"]) : dy > 0 ? ["south", "north"] : ["north", "south"];
    halves.forEach((polys, h) => out.push({ props: { ...l.props, n: `${l.props.n} (${names[h]})`, was: [...(l.props.was ?? []), named(l.props)] }, polys }));
  });
  return { arcs, lands: out };
}
