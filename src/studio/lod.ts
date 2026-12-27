// Level of detail for the map. The 1:50m world has about 100,000 points, far
// too many to project on every frame, and a camera shot needs few of them.
// `simplifyFor` keeps what the shot can show: outlines away from the view are
// dropped or thinned, and points closer together than half a pixel are skipped.
import type { MultiLineString, MultiPolygon, Position } from "geojson";

// One ring or line, with each point also stored as a unit vector.
export type Strand = { pts: Position[]; xyz: Float64Array; cap: [number, number, number]; radius: number; area: number };
export type Prepared = { polygons: Strand[][]; lines: Strand[] };
export type View = {
  center: [number, number]; // what the middle of the screen looks at
  radius: number; // radians from there to the farthest visible point
  pixel: number; // radians covered by one pixel at the centre
  flat: boolean; // flat projections stretch towards the poles
};

const RAD = Math.PI / 180;
const MAX_STEP = 0.06; // radians; the coarsest outline, used off screen

const unit = ([lon, lat]: Position): [number, number, number] => {
  const c = Math.cos(lat * RAD);
  return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)];
};

// Signed area on the sphere; only its sign and rough size are used.
function area(pts: Position[]): number {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    let d = pts[i][0] - pts[i - 1][0];
    if (d > 180) d -= 360;
    else if (d < -180) d += 360;
    sum += d * RAD * (2 + Math.sin(pts[i][1] * RAD) + Math.sin(pts[i - 1][1] * RAD));
  }
  return sum / 2;
}

function strand(pts: Position[]): Strand {
  const xyz = new Float64Array(pts.length * 3);
  let x = 0, y = 0, z = 0;
  pts.forEach((p, i) => {
    const u = unit(p);
    xyz.set(u, i * 3);
    x += u[0];
    y += u[1];
    z += u[2];
  });
  const n = Math.hypot(x, y, z) || 1;
  const cap: Strand["cap"] = [x / n, y / n, z / n];
  let nearest = 1;
  for (let i = 0; i < xyz.length; i += 3) nearest = Math.min(nearest, xyz[i] * cap[0] + xyz[i + 1] * cap[1] + xyz[i + 2] * cap[2]);
  return { pts, xyz, cap, radius: Math.acos(Math.max(-1, nearest)), area: area(pts) };
}

export const prepareLand = (land: MultiPolygon): Strand[][] => land.coordinates.map((rings) => rings.map(strand));
export const prepareLines = (l: MultiLineString): Strand[] => l.coordinates.filter((p) => p.length > 1).map(strand);
export const prepare = (land: MultiPolygon, borders: MultiLineString): Prepared => ({
  polygons: prepareLand(land),
  lines: borders.coordinates.map(strand),
});

function thin(s: Strand, c: [number, number, number], view: View): Position[] {
  const { pts, xyz } = s;
  const out = [pts[0]];
  let kx = xyz[0], ky = xyz[1], kz = xyz[2];
  const last = pts.length - 1;
  const edge = Math.cos(view.radius);
  for (let i = 1; i < last; i++) {
    const x = xyz[i * 3], y = xyz[i * 3 + 1], z = xyz[i * 3 + 2];
    let step = view.pixel * 0.5;
    if (view.flat) step *= Math.max(0.05, Math.sqrt(1 - z * z));
    // Off screen the step grows with the distance to the view, so a shortcut
    // between two kept points can never cut across the picture.
    const near = x * c[0] + y * c[1] + z * c[2];
    if (near < edge) step = Math.max(step, Math.min(MAX_STEP, (Math.acos(Math.max(-1, near)) - view.radius) * 0.5));
    const dx = x - kx, dy = y - ky, dz = z - kz;
    if (dx * dx + dy * dy + dz * dz < step * step) continue;
    out.push(pts[i]);
    kx = x;
    ky = y;
    kz = z;
  }
  out.push(pts[last]);
  return out;
}

const visible = (s: Strand, c: [number, number, number], view: View) =>
  Math.acos(Math.min(1, Math.max(-1, s.cap[0] * c[0] + s.cap[1] * c[1] + s.cap[2] * c[2]))) <= view.radius + s.radius;

export function thinLand(polygons: Strand[][], view: View): MultiPolygon {
  const c = unit(view.center);
  const land: Position[][][] = [];
  for (const rings of polygons) {
    if (!visible(rings[0], c, view) || rings[0].radius < view.pixel * 0.5) continue;
    const kept: Position[][] = [];
    for (const [i, ring] of rings.entries()) {
      const pts = thin(ring, c, view);
      // A sliver thinned until it turns inside out would fill the whole globe.
      const ok = pts.length >= 4 && area(pts) / ring.area > 0.25;
      if (ok) kept.push(pts);
      else if (i === 0) break;
    }
    if (kept.length) land.push(kept);
  }
  return { type: "MultiPolygon", coordinates: land };
}

export function thinLines(lines: Strand[], view: View): MultiLineString {
  const c = unit(view.center);
  return { type: "MultiLineString", coordinates: lines.filter((s) => visible(s, c, view)).map((s) => thin(s, c, view)) };
}

export function simplifyFor(world: Prepared, view: View): { land: MultiPolygon; borders: MultiLineString } {
  return {
    land: thinLand(world.polygons, view),
    borders: thinLines(world.lines, view),
  };
}
