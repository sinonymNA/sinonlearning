// The shapes of drawn borders. Pure.
import { geoArea } from "d3-geo";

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

// A ring as d3 wants it, whichever way round it was clicked.
export function ringOf(points: [number, number][]) {
  const shape = { type: "Polygon" as const, coordinates: [[...points, points[0]]] };
  return geoArea(shape) > 2 * Math.PI ? { type: "Polygon" as const, coordinates: [[...points, points[0]].reverse()] } : shape;
}
