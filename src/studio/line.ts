// The line of a journey or a front on screen, and how far along it we are. Pure.
import type { LonLat } from "./lands.ts";
import type { Route } from "./schema.ts";

export type P = [number, number];
export const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export const ease = (t: number) => t * t * (3 - 2 * t);

// A journey on screen, as points an even step apart, with its stops.
export type Line = { pts: P[]; long: number[]; stops: number[] };
export function lineOf(r: Pick<Route, "from" | "to" | "via" | "bend" | "smooth">, at: (p: LonLat) => P | null): Line | null {
  const marks = [r.from, ...r.via, r.to].map(at), pts: P[] = [], stops: number[] = [], bend = r.bend * (r.via.length ? 0.5 : 1);
  if (marks.some((m) => !m)) return null; // part of it is behind the globe
  const smooth = r.smooth && r.via.length > 0;
  if (smooth) {
    const m = marks as P[];
    for (let k = 1; k < m.length; k++) {
      const a = m[k - 1], b = m[k], p = m[k - 2] ?? a, q = m[k + 1] ?? b;
      for (let i = k > 1 ? 1 : 0; i <= 20; i++) {
        const u = i / 20, curve = (n: 0 | 1) => 0.5 * (2 * a[n] + (b[n] - p[n]) * u + (2 * p[n] - 5 * a[n] + 4 * b[n] - q[n]) * u * u + (3 * a[n] - p[n] - 3 * b[n] + q[n]) * u ** 3);
        pts.push([curve(0), curve(1)]);
      }
    }
    stops.push(pts.length - 1);
  }
  for (let k = 1; k < marks.length && !smooth; k++) {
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
