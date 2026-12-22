// The lie of the land under a battle, drawn as old plans draw it: hachures
// for hills, rows of little trees, blocks for a town. In field pixels.
import { useMemo } from "react";
import { FIELD, type Battle } from "../battle";
import { inked, penned } from "../land";
import { within } from "../lands";
import { mix } from "../palette";
import { dice } from "./shared";

type P = [number, number];
const px = (points: P[]): P[] => points.map(([x, y]) => [x * FIELD[0], y * FIELD[1]]);
const line = (p: P[], closed = false) => "M" + p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L") + (closed ? "Z" : "");
// The pen works in degrees; a field is about ten across.
const K = 160, pen = (p: P[], closed: boolean): P[] => (closed ? (inked(p.map(([x, y]) => [x / K, y / K])) as P[]) : penned(p.map(([x, y]) => [x / K, y / K]))).map(([x, y]) => [x * K, y * K]);
// A road does not end at the edge of the paper.
function onward(p: P[]): P[] {
  const out = [...p], off = ([x, y]: P) => x < 60 || y < 60 || x > FIELD[0] - 60 || y > FIELD[1] - 60;
  const go = (a: P, b: P): P => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + ((a[0] - b[0]) / d) * 1500, a[1] + ((a[1] - b[1]) / d) * 1500]; };
  if (off(p[0])) out.unshift(go(p[0], p[1]));
  if (off(p[p.length - 1])) out.push(go(p[p.length - 1], p[p.length - 2]));
  return out;
}
function scatter(ring: P[], step: number, seed: number): P[] {
  const roll = dice(seed), xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), out: P[] = [];
  const [x0, x1, y0, y1] = [Math.max(-800, Math.min(...xs)), Math.min(2400, Math.max(...xs)), Math.max(-450, Math.min(...ys)), Math.min(1350, Math.max(...ys))];
  for (let y = y0 + step * 0.4, r = 0; y < y1; y += step * 0.8, r++) for (let x = x0 + (r % 2 ? step : step * 0.5); x < x1; x += step) { const p: P = [x + (roll() - 0.5) * step * 0.5, y + (roll() - 0.5) * step * 0.4]; if (within(p, ring)) out.push(p); }
  return out;
}
// Strokes running down a slope, all the way round.
function hachures(ring: P[], seed: number): string {
  const roll = dice(seed), c: P = [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length];
  let d = "";
  for (const [from, to, gap] of [[1, 0.8, 11], [0.72, 0.54, 12], [0.44, 0.3, 13]] as const) {
    const at = (p: P, k: number): P => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k];
    let run = 0;
    for (let i = 1; i < ring.length; i++) {
      const a = at(ring[i - 1], from), b = at(ring[i], from), long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = gap - run; t <= long; t += gap) {
        const u = t / long, p: P = [ring[i - 1][0] + (ring[i][0] - ring[i - 1][0]) * u, ring[i - 1][1] + (ring[i][1] - ring[i - 1][1]) * u], e = to + (roll() - 0.5) * 0.08;
        d += line([at(p, from), at(p, e)]);
      }
      run = (run + long) % gap;
    }
  }
  return d;
}
export type Look = { land: string; sea: string; shore: string; ink: string };
export function BattleGround({ ground, look }: { ground: Battle["ground"]; look: Look }) {
  const drawn = useMemo(() => ground.map((g, i) => {
    const area = g.kind === "hill" || g.kind === "wood" || g.kind === "town" || g.kind === "marsh" || g.kind === "sea" || g.kind === "island", pts = px(g.points as P[]);
    if (area && pts.length < 3) return null;
    if (!area) { const p = pen(onward(pts), false); return { g, d: line(g.kind === "chain" ? pts : p), marks: g.kind === "wall" ? p.filter((_, k) => k % 3 === 0) : [] }; }
    // Water drawn to the edge of the field goes on past it.
    const out = (v: number, long: number) => (v < long * 0.04 ? -long * 2 : v > long * 0.96 ? long * 3 : v);
    const ring = pen(g.kind === "sea" ? pts.map(([x, y]): P => [out(x, FIELD[0]), out(y, FIELD[1])]) : pts, true), d = line(ring, true);
    if (g.kind === "hill") return { g, d, extra: hachures([...ring, ring[0]], i + 5), marks: [] };
    if (g.kind === "wood") return { g, d, extra: scatter(ring, 34, i + 9).map(([x, y]) => `M${(x - 10).toFixed(0)} ${y.toFixed(0)}a10 11 0 1 1 20 0a10 7 0 1 1 -20 0ZM${x.toFixed(0)} ${(y + 6).toFixed(0)}v7`).join(""), marks: [] };
    if (g.kind === "town") { const roll = dice(i + 3); return { g, d, extra: scatter(ring, 36, i + 3).map(([x, y]) => { const w = 14 + roll() * 12, h = 10 + roll() * 9; return `M${(x - w / 2).toFixed(0)} ${(y - h / 2).toFixed(0)}h${w.toFixed(0)}v${h.toFixed(0)}h-${w.toFixed(0)}Z`; }).join(""), marks: [] }; }
    if (g.kind === "marsh") return { g, d, extra: scatter(ring, 58, i + 7).map(([x, y]) => `M${(x - 16).toFixed(0)} ${y.toFixed(0)}h32M${x.toFixed(0)} ${(y - 5).toFixed(0)}v-13M${(x - 8).toFixed(0)} ${(y - 5).toFixed(0)}l-5 -10M${(x + 8).toFixed(0)} ${(y - 5).toFixed(0)}l5 -10`).join(""), marks: [] };
    return { g, d, marks: [] };
  }), [ground]);
  // Tufts of grass, so an open field is a field and not blank paper.
  const wet = useMemo(() => ground.filter((g) => (g.kind === "sea" || g.kind === "town" || g.kind === "wood") && g.points.length > 2).map((g) => px(g.points as P[])), [ground]);
  const grass = useMemo(() => scatter([[-500, -400], [2100, -400], [2100, 1300], [-500, 1300]], 78, 21).filter((p) => !wet.some((r) => within(p, r))).map(([x, y], i) => (i % 3 ? `M${(x - 5).toFixed(0)} ${y.toFixed(0)}l-3 -9M${x.toFixed(0)} ${y.toFixed(0)}v-12M${(x + 5).toFixed(0)} ${y.toFixed(0)}l3 -9` : `M${(x - 9).toFixed(0)} ${y.toFixed(0)}h18`)).join(""), [wet]);
  const { land, sea, shore, ink } = look, green = mix(land, "#3F7A44", 0.34), leaf = mix(land, "#2F6236", 0.6);
  // Water first, then what grows and stands on the land.
  const order = ["sea", "island", "marsh", "wood", "hill", "river", "road", "chain", "town", "wall"];
  return [<path key="grass" d={grass} fill="none" stroke={mix(ink, green, 0.4)} strokeOpacity={0.3} strokeWidth={2.4} strokeLinecap="round" />, ...[...drawn].filter((x) => !!x).sort((a, b) => order.indexOf(a.g.kind) - order.indexOf(b.g.kind)).map(({ g, d, extra, marks }, i) => {
    const soft = { fill: "none", strokeLinejoin: "round", strokeLinecap: "round" } as const;
    if (g.kind === "sea") return <g key={i}><path d={d} fill={sea} stroke={shore} strokeOpacity={0.35} strokeWidth={34} strokeLinejoin="round" /><path d={d} fill={sea} stroke={ink} strokeWidth={3.5} strokeLinejoin="round" /></g>;
    if (g.kind === "island") return <g key={i}><path d={d} fill="none" stroke={shore} strokeOpacity={0.35} strokeWidth={34} strokeLinejoin="round" /><path d={d} fill={land} stroke={ink} strokeWidth={3.5} strokeLinejoin="round" /></g>;
    if (g.kind === "marsh") return <g key={i}><path d={d} fill={mix(land, sea, 0.35)} /><path d={extra} {...soft} stroke={shore} strokeWidth={3} /></g>;
    if (g.kind === "wood") return <g key={i}><path d={d} fill={green} /><path d={extra} fill={leaf} stroke={ink} strokeOpacity={0.55} strokeWidth={2} /></g>;
    if (g.kind === "hill") return <g key={i}><path d={d} fill={ink} fillOpacity={0.06} /><path d={extra} {...soft} stroke={ink} strokeOpacity={0.5} strokeWidth={2.4} /></g>;
    if (g.kind === "river") return <g key={i}><path d={d} {...soft} stroke={ink} strokeOpacity={0.7} strokeWidth={24} /><path d={d} {...soft} stroke={mix(sea, shore, 0.25)} strokeWidth={18} /></g>;
    if (g.kind === "road") return <g key={i}><path d={d} {...soft} stroke={ink} strokeOpacity={0.55} strokeWidth={10} /><path d={d} {...soft} stroke={mix(land, "#C9A56B", 0.5)} strokeWidth={5.5} /></g>;
    if (g.kind === "chain") return <g key={i}><path d={d} {...soft} stroke={ink} strokeWidth={13} strokeDasharray="13 15" /><path d={d} {...soft} stroke={mix(land, ink, 0.35)} strokeWidth={4} /></g>;
    if (g.kind === "town") return <path key={i} d={extra} fill={ink} fillOpacity={0.72} />;
    return <g key={i}><path d={d} {...soft} stroke={ink} strokeWidth={13} />{marks.map(([x, y], k) => <rect key={k} x={x - 11} y={y - 11} width={22} height={22} fill={land} stroke={ink} strokeWidth={5} />)}</g>;
  })];
}
// Where its name can go: along a line, or in the middle of an area.
export const middlesOf = (g: Battle["ground"][number]): P[] => {
  const p = g.points as P[];
  if (g.kind === "river" || g.kind === "road" || g.kind === "wall" || g.kind === "chain") return [0.5, 0.35, 0.65, 0.2, 0.8].map((u) => { const k = u * (p.length - 1), i = Math.min(p.length - 2, Math.floor(k)); return [p[i][0] + (p[i + 1][0] - p[i][0]) * (k - i), p[i][1] + (p[i + 1][1] - p[i][1]) * (k - i)]; });
  return [[p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]];
};
