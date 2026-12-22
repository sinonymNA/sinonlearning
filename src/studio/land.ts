// Borders drawn by hand, for land no province matches. A pen line, not a ruler:
// corners are rounded and long sides wander a little, always the same way. Pure.
import { geoArea } from "d3-geo";

type P = [number, number];
const dice = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
function wander(a: P, b: P, depth: number, out: P[]) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!depth || long < 0.25) return void out.push(b);
  const by = dice(a[0] + b[0], a[1] - b[1]) * long * 0.09, mid: P = [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / long) * by, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / long) * by];
  wander(a, mid, depth - 1, out);
  wander(mid, b, depth - 1, out);
}
export function inked(points: P[]): P[] {
  const cut = points.flatMap((p, i): P[] => {
    const a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length];
    return [[p[0] + (a[0] - p[0]) * 0.16, p[1] + (a[1] - p[1]) * 0.16], [p[0] + (b[0] - p[0]) * 0.16, p[1] + (b[1] - p[1]) * 0.16]];
  });
  const out: P[] = [];
  cut.forEach((p, i) => wander(p, cut[(i + 1) % cut.length], 5, out));
  return out;
}

// The same pen, for a line with two ends.
export function penned(points: P[]): P[] {
  const cut = points.flatMap((p, i): P[] => {
    const a = points[i - 1], b = points[i + 1];
    return a && b ? [[p[0] + (a[0] - p[0]) * 0.22, p[1] + (a[1] - p[1]) * 0.22], [p[0] + (b[0] - p[0]) * 0.22, p[1] + (b[1] - p[1]) * 0.22]] : [p];
  });
  const out: P[] = [cut[0]];
  for (let i = 1; i < cut.length; i++) wander(cut[i - 1], cut[i], 4, out);
  return out;
}
// A line as n points an even step apart, so that one line can turn into another.
export function evenly(points: P[], n: number): P[] {
  const k = Math.cos((points[0][1] * Math.PI) / 180), long = [0];
  for (let i = 1; i < points.length; i++) long.push(long[i - 1] + Math.hypot((points[i][0] - points[i - 1][0]) * k, points[i][1] - points[i - 1][1]));
  const all = long[long.length - 1] || 1;
  let i = 1;
  return Array.from({ length: n }, (_, j): P => {
    const want = (j / (n - 1)) * all;
    while (i < points.length - 1 && long[i] < want) i++;
    const u = Math.min(1, Math.max(0, (want - long[i - 1]) / (long[i] - long[i - 1] || 1)));
    return [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * u, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * u];
  });
}

// A ring as d3 wants it, whichever way round it was clicked.
export function ringOf(points: P[]) {
  const shape = { type: "Polygon" as const, coordinates: [[...points, points[0]]] };
  return geoArea(shape) > 2 * Math.PI ? { type: "Polygon" as const, coordinates: [[...points, points[0]].reverse()] } : shape;
}
