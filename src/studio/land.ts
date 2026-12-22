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

// A ring as d3 wants it, whichever way round it was clicked.
export function ringOf(points: P[]) {
  const shape = { type: "Polygon" as const, coordinates: [[...points, points[0]]] };
  return geoArea(shape) > 2 * Math.PI ? { type: "Polygon" as const, coordinates: [[...points, points[0]].reverse()] } : shape;
}
