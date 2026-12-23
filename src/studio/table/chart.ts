// The map that lies on the table: a board with the sea painted on it and the
// land sawn out and glued down. It finds the way from stop to stop so that a
// ship keeps to the water and a caravan to the land. Pure: the coastlines are
// handed in, and the same stops always give the same board.
import { placeNamed, type CountryInfo } from "../places.ts";
import type { ThingId } from "./things.ts";

export type LonLat = [number, number];
type Pt = [number, number];
export type Ride = "ship" | "land";
export const boats = ["sailship", "junk", "steamship", "ship"] as const satisfies readonly ThingId[];
export const wayOf = (ride: "auto" | ThingId): "auto" | Ride => (ride === "auto" ? "auto" : (boats as readonly string[]).includes(ride) ? "ship" : "land");
export type Leg = { points: Pt[]; along: number[]; wet: boolean[]; long: number }; // `along`: how far each point is from the start
export type Isle = { outline: Pt[]; holes: Pt[][] };
export type Chart = { key: string; w: number; d: number; stops: { at: Pt; port: Pt }[]; legs: Leg[]; land: Isle[]; waves: Pt[]; rose: Pt | null; wetAt: (x: number, z: number) => boolean };

const RAD = Math.PI / 180, north = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-72, Math.min(80, lat)) * RAD) / 2)) / RAD;
// The board suits the journey: long and low for a crossing, deep for a way south.
function boardFor(aspect: number, across: number, down: number): Pt {
  const [most, least, deep, thin] = aspect < 0.9 ? [4.7, 4.7, 5.2, 3.6] : aspect > 1.2 ? [8.4, 7.4, 4.6, 4.1] : [6.2, 5, 4.9, 4], want = (across / 0.72 / Math.max(1e-6, down / 0.6)); // width to depth
  return want > most / deep ? [most, Math.max(thin, most / want)] : [Math.max(least, deep * want), deep];
}
// A coast that runs over the date line stays in one piece, and one that goes all the way round is closed under the pole.
function whole(ring: number[][]): number[][] {
  const out: number[][] = []; let was = ring[0][0];
  for (const [lon, lat] of ring) { let x = lon; while (x - was > 180) x -= 360; while (was - x > 180) x += 360; was = x; out.push([x, lat]); }
  const [a, b] = [out[0], out[out.length - 1]];
  if (Math.abs(a[0] - b[0]) > 300) { const pole = a[1] < 0 ? -85 : 85; out.push([b[0], pole], [a[0], pole]); } else out.pop();
  return out;
}
const tidy = new WeakMap<number[][][][], number[][][][]>();
const tidied = (land: number[][][][]) => { let t = tidy.get(land); if (!t) tidy.set(land, (t = land.map((p) => p.map(whole)))); return t; };

// Narrow water that a coarse board would close. Suez and Panama stay shut
// unless the story stops there: ships went round for most of history.
const straits: [LonLat, LonLat][] = [
  [[-7, 35.9], [-4.4, 36]], [[25.8, 39.8], [27.6, 40.7]], [[27.4, 40.7], [29, 40.9]], [[28.95, 40.8], [29.3, 41.6]], [[10.6, 57.8], [12.7, 55.6]], [[12.7, 55.7], [12.6, 54.8]], [[10.7, 57.6], [10.9, 54.7]], [[1, 50.7], [2.2, 51.4]], [[42.6, 13.3], [44, 11.9]], [[55.3, 26], [57.2, 25.3]],
  [[99, 5.5], [101.6, 2.6]], [[101.4, 2.8], [104.6, 1.2]], [[104.8, -5.8], [106.6, -5.6]], [[118.2, 24.6], [121, 26.2]], [[128.8, 34.2], [130.6, 35]], [[141, -10.4], [143.5, -10.4]], [[-75, -52.6], [-68, -52.4]], [[-6.2, 53.6], [-5.4, 55.4]], [[15.5, 37.8], [15.7, 38.4]], [[-85.6, 21.6], [-84.6, 22.2]], [[-74.4, 20], [-73.4, 20.4]], [[-68, 18], [-67.6, 18.8]],
];
const canals: [RegExp, [LonLat, LonLat]][] = [[/suez/i, [[32.3, 31.6], [32.6, 29.2]]], [/panama/i, [[-80, 9.7], [-79.3, 8.4]]]];

const inBox = (p: Pt, w: number, d: number) => Math.abs(p[0]) <= w / 2 && Math.abs(p[1]) <= d / 2;
// A coast cut off at the edge of the board.
function clip(ring: Pt[], w: number, d: number): Pt[] {
  let out = ring;
  for (const [k, side] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
    const lim = (k ? d : w) / 2, now = out; out = [];
    for (let i = 0; i < now.length; i++) {
      const a = now[i], b = now[(i + 1) % now.length], ia = a[k] * side <= lim, ib = b[k] * side <= lim;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (lim * side - a[k]) / (b[k] - a[k]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    if (out.length < 3) return [];
  }
  return out;
}
const areaOf = (r: Pt[]) => { let n = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; n += a[0] * b[1] - b[0] * a[1]; } return n / 2; };
// A saw does not follow every bay.
function sawn(ring: Pt[], by: number): Pt[] {
  if (ring.length < 8) return ring;
  const keep = new Uint8Array(ring.length), far = ring.reduce((m, p, i) => (Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]) > Math.hypot(ring[m][0] - ring[0][0], ring[m][1] - ring[0][1]) ? i : m), 0), todo: [number, number][] = [[0, far], [far, ring.length]];
  keep[0] = keep[far] = 1;
  while (todo.length) {
    const [i, j] = todo.pop()!, a = ring[i], b = ring[j % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9; let most = 0, at = -1;
    for (let k = i + 1; k < j; k++) { const p = ring[k], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l))), e = Math.hypot(p[0] - a[0] - (b[0] - a[0]) * t, p[1] - a[1] - (b[1] - a[1]) * t); if (e > most) { most = e; at = k; } }
    if (most > by && at > 0) { keep[at] = 1; todo.push([i, at], [at, j]); }
  }
  return ring.filter((_, i) => keep[i]);
}

// Each stop as near to the one before it as the round world allows, so that a
// crossing of the Pacific stays a crossing of the Pacific.
export function unrolled(stops: LonLat[]): LonLat[] {
  let was = stops[0]?.[0] ?? 0;
  return stops.map(([lon, lat]) => { let x = lon; while (x - was > 180) x -= 360; while (was - x > 180) x += 360; was = x; return [x, lat]; });
}
export function spanOf(stops: LonLat[]): number { const s = unrolled(stops), x = s.map((p) => p[0]), y = s.map((p) => north(p[1])); return Math.max(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)); }

type Frame = { w: number; d: number; mid: Pt; scale: number };
function frameOf(points: Pt[], aspect: number): Frame {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), across = Math.max(6, Math.max(...xs) - Math.min(...xs)), down = Math.max(4, Math.max(...ys) - Math.min(...ys)), [w, d] = boardFor(aspect, across, down);
  // Room round the stops: more above, where the flags and their names stand.
  const scale = Math.min((w * 0.72) / across, (d * 0.62) / down, w / 5), mid: Pt = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], top = north(77), low = north(-60), half = d / 2 / scale;
  // The ice is not worth the room.
  mid[1] = half * 2 > top - low ? (top + low) / 2 : Math.max(low + half, Math.min(top - half, mid[1]));
  return { w, d, mid, scale };
}
// A ship that goes round the Cape needs the Cape on the board, so the way is
// first found on a map of the whole world, and then the board is cut to it.
export function chartOf(places: LonLat[], names: string[], land: number[][][][], aspect: number, ride: "auto" | Ride): Chart {
  const stops = unrolled(places), points = stops.map(([lon, lat]): Pt => [lon, north(lat)]); let room = points;
  if (ride !== "land" && spanOf(places) > 18) {
    const xs = points.map((p) => p[0]), mid: Pt = [(Math.min(...xs) + Math.max(...xs)) / 2, 8], wide = Math.max(360, Math.max(...xs) - Math.min(...xs) + 120), f: Frame = { w: 8, d: (8 * 150) / wide, mid, scale: 8 / wide }, first = lay(stops, names, land, f, ride, 240, aspect);
    room = [...points, ...first.legs.flatMap((l) => l.points.filter((_, i) => ride === "ship" || l.wet[i]).map(([x, z]): Pt => [x / f.scale + mid[0], -z / f.scale + mid[1]]))];
  }
  return lay(stops, names, land, frameOf(room, aspect), ride, 150, aspect);
}
function lay(stops: LonLat[], names: string[], coast: number[][][][], { w, d, mid, scale }: Frame, ride: "auto" | Ride, CELLS: number, aspect: number): Chart {
  const land = tidied(coast), lower = 0, put = ([lon, y]: Pt): Pt => [(lon - mid[0]) * scale, -(y - mid[1]) * scale + lower], at = ([lon, lat]: LonLat): Pt => put([lon, north(lat)]);
  const nx = w >= d ? CELLS : Math.round((CELLS * w) / d), nz = w >= d ? Math.round((CELLS * d) / w) : CELLS, cell = w / nx, dry = new Uint8Array(nx * nz), isles: Isle[] = [];
  const cx = (x: number) => Math.max(0, Math.min(nx - 1, Math.floor((x + w / 2) / cell))), cz = (z: number) => Math.max(0, Math.min(nz - 1, Math.floor((z + d / 2) / cell))), mx = (i: number) => (i + 0.5) * cell - w / 2, mz = (j: number) => (j + 0.5) * cell - d / 2;
  for (const turn of [-720, -360, 0, 360, 720]) {
    const lo = mid[0] - w / 2 / scale - turn, hi = mid[0] + w / 2 / scale - turn;
    if (lo > 361 || hi < -361) continue;
    for (const polygon of land) {
      let [a, b] = [Infinity, -Infinity]; for (const p of polygon[0]) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
      if (b < lo || a > hi) continue;
      const rings = polygon.map((r) => clip(r.map((p) => put([p[0] + turn, north(p[1])])), w, d)).filter((r, i) => r.length > 2 && (!i || Math.abs(areaOf(r)) > 0.05));
      if (!rings.length || rings.length < 1 || !polygon[0].length || Math.abs(areaOf(rings[0])) < 0.006) continue;
      const [outline, ...holes] = rings.map((r) => sawn(r, 0.017)).filter((r) => r.length > 2);
      if (!outline || Math.abs(areaOf(outline)) < 0.006) continue;
      isles.push({ outline, holes });
      // Which squares of the board are dry.
      for (let j = 0; j < nz; j++) {
        const z = mz(j), hit: number[] = [];
        for (const r of [outline, ...holes]) for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; if (p[1] > z !== q[1] > z) hit.push(p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1])); }
        hit.sort((m, n) => m - n);
        for (let k = 0; k + 1 < hit.length; k += 2) for (let i = Math.max(0, Math.ceil((hit[k] + w / 2) / cell - 0.5)); i < nx && mx(i) <= hit[k + 1]; i++) dry[j * nx + i] = 1;
      }
    }
  }
  const open = new Uint8Array(nx * nz); // water by name, whatever the saw did
  for (const [p, q] of [...straits, ...canals.filter(([re]) => names.some((n) => re.test(n))).map((c) => c[1])]) for (const turn of [-360, 0, 360]) {
    const [m, n] = [at([p[0] + turn, p[1]]), at([q[0] + turn, q[1]])]; if (!inBox(m, w, d) && !inBox(n, w, d)) continue;
    const steps = Math.ceil(Math.hypot(n[0] - m[0], n[1] - m[1]) / cell) * 2 + 1; let was = -1; for (let s = 0; s <= steps; s++) { const x = m[0] + ((n[0] - m[0]) * s) / steps, z = m[1] + ((n[1] - m[1]) * s) / steps; if (!inBox([x, z], w, d)) continue; const i = cx(x), j = cz(z); open[j * nx + i] = 1; if (was >= 0 && was % nx !== i && Math.floor(was / nx) !== j) open[j * nx + (was % nx)] = 1; was = j * nx + i; }
  }
  const wetCell = (i: number, j: number) => { const k = j * nx + i; return !dry[k] || !!open[k]; }, wetAt = (x: number, z: number) => wetCell(cx(x), cz(z));
  // How near the shore: a ship keeps off it where it can.
  const shore = new Uint8Array(nx * nz).fill(9);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const me = !dry[j * nx + i]; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const [a, b] = [i + u, j + v]; if (a >= 0 && b >= 0 && a < nx && b < nz && !dry[b * nx + a] !== me) shore[j * nx + i] = Math.min(shore[j * nx + i], Math.max(Math.abs(u), Math.abs(v))); } }

  // The nearest square of the right kind.
  const near = (p: Pt, wet: boolean): Pt | null => { const [i0, j0] = [cx(p[0]), cz(p[1])]; let best: Pt | null = null, far = Infinity; const r = 9; for (let j = Math.max(1, j0 - r); j <= Math.min(nz - 2, j0 + r); j++) for (let i = Math.max(1, i0 - r); i <= Math.min(nx - 2, i0 + r); i++) { if (wetCell(i, j) !== wet || (wet && shore[j * nx + i] < 2 && far < Infinity)) continue; const e = Math.hypot(i - i0, j - j0) + (wet && shore[j * nx + i] < 2 ? 1.5 : 0); if (e < far) { far = e; best = [mx(i), mz(j)]; } } return best; };
  const spots = stops.map((p) => at(p)), ports = spots.map((p) => near(p, true) ?? p);
  const wayBetween = (from: Pt, to: Pt, how: "auto" | Ride): Pt[] => {
    const best = new Float64Array(nx * nz).fill(Infinity), came = new Int32Array(nx * nz).fill(-1), start = cz(from[1]) * nx + cx(from[0]), end = cz(to[1]) * nx + cx(to[0]), heap: [number, number][] = [[0, start]], change = how === "auto" ? 1.5 + 0.08 * Math.hypot((to[0] - from[0]) / cell, (to[1] - from[1]) / cell) : 0;
    const cost = (k: number) => { const wet = !dry[k] || !!open[k], s = open[k] ? 9 : shore[k]; return how === "ship" ? (wet ? 1 + (s < 2 ? 1.6 : s < 3 ? 0.5 : 0) : 900) : how === "land" ? (wet ? 60 : 1 + (s < 2 ? 0.5 : 0)) : wet ? 1 + (s < 2 ? 0.35 : 0) : 1.5; };
    best[start] = 0;
    while (heap.length) {
      const [, k] = heap[0], last = heap.pop()!; // a small heap, by hand
      if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; }
      if (k === end) break;
      const [i, j] = [k % nx, Math.floor(k / nx)], me = best[k];
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        const [a, b] = [i + u, j + v]; if ((!u && !v) || a < 0 || b < 0 || a >= nx || b >= nz) continue;
        if (how === "ship" && u && v && !(wetCell(i + u, j) && wetCell(i, j + v))) continue; // not between two corners of land
        const n = b * nx + a, c = me + cost(n) * (u && v ? Math.SQRT2 : 1) + (change && wetCell(a, b) !== wetCell(i, j) ? change : 0);
        if (c < best[n] - 1e-9) { best[n] = c; came[n] = k; const e = c + Math.hypot(a - (end % nx), b - Math.floor(end / nx)); let q = heap.length; heap.push([e, n]); while (q > 0) { const up = (q - 1) >> 1; if (heap[up][0] <= e) break; heap[q] = heap[up]; q = up; } heap[q] = [e, n]; }
      }
    }
    const back: Pt[] = []; for (let k = end, n = 0; k >= 0 && n < nx * nz; k = came[k], n++) back.push([mx(k % nx), mz(Math.floor(k / nx))]);
    return [from, ...back.reverse().slice(1, -1), to];
  };
  // Straight where nothing is in the way, then with the corners taken off.
  const kindAt = (p: Pt) => wetAt(p[0], p[1]);
  const clear = (a: Pt, b: Pt, wet: boolean) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / cell) * 2; for (let i = 1; i < n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n, k = cz(z) * nx + cx(x); if (wetAt(x, z) !== wet || (wet && shore[k] < 2 && i > 3 && i < n - 3)) return false; } return true; };
  const legs = stops.slice(1).map((_, n): Leg => {
    const how = ride, a = how === "land" ? spots[n] : how === "ship" ? ports[n] : kindAt(spots[n]) ? spots[n] : ports[n], b = how === "land" ? spots[n + 1] : how === "ship" ? ports[n + 1] : kindAt(spots[n + 1]) ? spots[n + 1] : ports[n + 1];
    // On its own it may set out by land from the town or by sea from its port, whichever is shorter.
    const raw = how !== "auto" ? wayBetween(a, b, how) : wayBetween(spots[n], spots[n + 1], "auto");
    const pulled: Pt[] = [raw[0]]; let i = 0;
    while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 60); const wet = kindAt(raw[Math.min(i + 1, raw.length - 1)]); while (j > i + 1 && !(raw.slice(i + 1, j).every((p) => kindAt(p) === wet) && clear(raw[i], raw[j], wet))) j--; pulled.push(raw[j]); i = j; }
    let line = pulled;
    for (let r = 0; r < 3; r++) line = line.flatMap((p, k) => (k === 0 ? [p] : k === line.length - 1 ? [p] : [[p[0] * 0.75 + line[k - 1][0] * 0.25, p[1] * 0.75 + line[k - 1][1] * 0.25] as Pt, [p[0] * 0.75 + line[k + 1][0] * 0.25, p[1] * 0.75 + line[k + 1][1] * 0.25] as Pt]));
    const points: Pt[] = [line[0]]; for (let k = 1; k < line.length; k++) { const p = line[k - 1], q = line[k], m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05)); for (let s = 1; s <= m; s++) points.push([p[0] + ((q[0] - p[0]) * s) / m, p[1] + ((q[1] - p[1]) * s) / m]); }
    // Taking a corner off a cape would run it aground: those points are put back to sea, and the line eased again.
    if (how === "ship") for (let r = 0; r < 5; r++) {
      if (r) for (let k = 2; k < points.length - 2; k++) points[k] = [0, 1].map((q) => (points[k - 2][q] + points[k - 1][q] + points[k][q] + points[k + 1][q] + points[k + 2][q]) / 5) as Pt;
      let dryOnes = 0; points.forEach((p, k) => { if (k && k < points.length - 1 && !kindAt(p)) { const q = near(p, true); if (q) { points[k] = q; dryOnes++; } } }); if (!dryOnes) break;
    }
    // Two points at sea can still have the tip of a cape between them. There the line goes back to the way that was found, which never touches land.
    if (how === "ship") {
      const runs = (a: Pt, b: Pt) => { for (let i = 1; i < 10; i++) if (!kindAt([a[0] + ((b[0] - a[0]) * i) / 10, a[1] + ((b[1] - a[1]) * i) / 10])) return false; return true; }, nearest = (p: Pt) => { let best = 0, far = Infinity; raw.forEach((q, i) => { const e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < far) { far = e; best = i; } }); return best; };
      for (let k = points.length - 1; k > 0; k--) {
        if (runs(points[k - 1], points[k])) continue;
        // Wide enough that it joins the found way where both ends reach it over water.
        let [lo, hi] = [k - 1, k]; while ((lo > 0 && !runs(points[lo], raw[nearest(points[lo])])) || (hi < points.length - 1 && !runs(raw[nearest(points[hi])], points[hi]))) { if (lo > 0) lo--; if (hi < points.length - 1) hi++; if (hi - lo > 40) break; }
        points.splice(lo + 1, hi - lo - 1, ...raw.slice(nearest(points[lo]), nearest(points[hi]) + 1)); k = lo + 1;
      }
    }
    const along = [0]; for (let k = 1; k < points.length; k++) along.push(along[k - 1] + Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]));
    const wet = points.map((p) => (how === "ship" ? true : how === "land" ? false : kindAt(p)));
    // A creek is no reason to get off the camel, nor an islet to leave the ship.
    if (how === "auto") for (let k = 0; k < wet.length; ) { let e = k; while (e < wet.length && wet[e] === wet[k]) e++; if (along[Math.min(e, along.length - 1)] - along[k] < 0.3 && (k > 0 || e < wet.length)) { const as = k > 0 ? wet[k - 1] : wet[e]; for (let q = k; q < e; q++) wet[q] = as; } k = e; }
    return { points, along, wet, long: along[along.length - 1] };
  });
  // A stop on an island too small for the saw gets a little ground to stand on.
  if (CELLS < 200) spots.forEach((p) => { if (!near(p, false) || isles.every((l) => l.outline.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.22)) && wetAt(p[0], p[1])) isles.push({ outline: Array.from({ length: 11 }, (_, i): Pt => { const a = (i / 11) * Math.PI * 2, q = 0.1 + 0.022 * Math.sin(i * 2.7); return [p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q]; }), holes: [] }); });
  // Little waves where there is room for them, and a compass in an empty corner of the sea.
  const all = legs.flatMap((l) => l.points), calm = (x: number, z: number, r: number) => { for (let v = -r; v <= r; v += cell) for (let u = -r; u <= r; u += cell) if (Math.abs(x + u) > w / 2 - 0.12 || Math.abs(z + v) > d / 2 - 0.12 || dry[cz(z + v) * nx + cx(x + u)]) return false; return true; };
  let rose: Pt | null = null, room = 0.62; for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) for (const o of [0.62, 0.95]) { const p: Pt = [sx * (w / 2 - o), sz * (d / 2 - o)]; const gap = Math.min(...all.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1])), ...spots.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))); if (calm(p[0], p[1], 0.4) && gap > room) { room = gap; rose = p; } }
  const waves: Pt[] = []; for (let i = 0; i < 260 && waves.length < 34; i++) { const h = (n: number) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); }, p: Pt = [(h(1) - 0.5) * (w - 0.5), (h(2) - 0.5) * (d - 0.5)]; if (calm(p[0], p[1], 0.17) && (!rose || Math.hypot(p[0] - rose[0], p[1] - rose[1]) > 0.62) && !waves.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.55) && !all.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.14)) waves.push(p); }
  return { key: `${stops.map((p) => p.map((v) => v.toFixed(2)).join()).join(";")}:${aspect < 0.9 ? "t" : aspect > 1.2 ? "w" : "s"}:${ride}:${names.filter((n) => /suez|panama/i.test(n)).length}`, w, d, stops: spots.map((p, i) => ({ at: p, port: ports[i] })), legs, land: isles, waves, rose, wetAt };
}
// Where the traveller is, a part `u` of the way along a leg, and which way it faces.
export function onLeg(leg: Leg, u: number): { at: Pt; toward: Pt; wet: boolean } {
  const want = Math.max(0, Math.min(1, u)) * leg.long, spot = (s: number): Pt => { const x = Math.max(0, Math.min(leg.long, s)); let i = 1; while (i < leg.along.length - 1 && leg.along[i] < x) i++; if (leg.points.length < 2) return leg.points[0]; const t = (x - leg.along[i - 1]) / Math.max(1e-9, leg.along[i] - leg.along[i - 1]), a = leg.points[i - 1], b = leg.points[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  let i = 0; while (i < leg.along.length - 1 && leg.along[i] < want) i++;
  const [a, b] = [spot(want - 0.22), spot(want + 0.3)];
  return { at: spot(want), toward: [b[0] - a[0], b[1] - a[1]], wet: leg.wet[i] ?? false };
}

// Where a stop is: as it was picked, or by its name when that is a place the
// studio knows. A name it does not know is left off the board, never guessed.
export function stopAt(p: { label: string; coords?: LonLat }, countries: CountryInfo[] = []): LonLat | null {
  return p.coords ?? (p.label.trim() ? (placeNamed(p.label, countries)?.coords ?? null) : null);
}

// A scene with its map worked out. The same scene and map give the same object
// back, because the camera and the labels are worked out once for each.
type Voyage = { act: string; parts: { label: string; coords?: LonLat; at?: number }[]; ride: "auto" | ThingId };
export type Charted = { chart?: Chart };
const charts = new Map<string, Chart>(), laidOut = new WeakMap<object, Map<string, object>>();
export const detailOf = (s: Voyage, countries: CountryInfo[] = []): "110m" | "50m" => (spanOf(s.parts.map((p) => stopAt(p, countries)).filter((p): p is LonLat => !!p)) > 75 ? "110m" : "50m");
export function charted<T extends Voyage>(s: T, land: number[][][][], countries: CountryInfo[], detail: string, aspect: number): T & Charted {
  const found = s.parts.map((p) => ({ p, at: stopAt(p, countries) })).filter((x): x is { p: Voyage["parts"][number]; at: LonLat } => !!x.at);
  if (!found.length || !land.length) return s;
  const ride = wayOf(s.ride), names = found.map((x) => x.p.label), key = JSON.stringify([found.map((x) => x.at), names.filter((n) => /suez|panama/i.test(n)), ride, detail, Math.round(aspect * 100)]), had = laidOut.get(s)?.get(key);
  if (had) return had as T & Charted;
  let chart = charts.get(key);
  if (!chart) { chart = chartOf(found.map((x) => x.at), names, land, aspect, ride); if (charts.size > 16) charts.delete(charts.keys().next().value!); charts.set(key, chart); }
  const got = { ...s, parts: found.map((x) => x.p), chart }; // a stop nobody can find is not put just anywhere
  if (!laidOut.has(s)) laidOut.set(s, new Map());
  laidOut.get(s)!.set(key, got);
  return got;
}
