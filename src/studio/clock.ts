// The one clock of a map. Whatever has a date (land, its changes, pins,
// routes, fronts) happens when that date comes round, and the year on screen
// is always the year of what is happening. Pure, in seconds.
import { partsOf, precision, roughly } from "./dates.ts";
import type { Scene, SceneOf } from "./schema.ts";

type MapScene = SceneOf<"map">;
// When something lands: at the moment chosen for it, always before the scene
// is over, or else at its usual one. 120 means "not yet", while tapping along.
export const HIDDEN = 120;
export const land = (at: number | undefined, d: number, usual: number) => (at === undefined ? usual : at >= HIDDEN ? 1e5 : Math.min(at, Math.max(0, d - 0.4)));
export const mapArrival = (s: Scene) => (s.type === "map" && s.camera === "still" ? 0.5 : Math.min(s.durationInSeconds * 0.45, 2.6));

// Moments nobody chose share the time between those somebody did.
function fill(known: (number | undefined)[], first: number, end: number, d: number): number[] {
  const t = [...known], set = (i: number) => t[i] !== undefined;
  if (t.length && !set(0)) {
    const j = t.findIndex((x) => x !== undefined);
    t[0] = j < 0 ? first : Math.min(first, t[j]! * 0.5);
  }
  for (let i = 0; i < t.length; i++) {
    if (set(i)) continue;
    let j = i;
    while (j < t.length && !set(j)) j++;
    const from = t[i - 1]!, n = j - i;
    if (j < t.length) for (let k = 0; k < n; k++) t[i + k] = from + ((t[j]! - from) * (k + 1)) / (n + 1);
    else {
      const a = Math.min(d, from + Math.min(1.8, d * 0.18)), b = Math.max(a, end - 1.8);
      for (let k = 0; k < n; k++) t[i + k] = n > 1 ? a + ((b - a) * k) / (n - 1) : (a + b) / 2;
    }
  }
  return t as number[];
}

type Dated = { year?: number; at?: number };
const datedIn = (s: MapScene): Dated[] => [...s.areas.flatMap((a) => [a, ...a.steps]), ...s.fronts.flatMap((a) => [a, ...a.steps]), ...s.pins, ...s.routes];
const kept = new WeakMap<MapScene, Map<number, number>>();
// Every date on the map, and when it comes round.
function dates(s: MapScene): Map<number, number> {
  const had = kept.get(s);
  if (had) return had;
  const d = s.durationInSeconds, all = datedIn(s).filter((x) => x.year !== undefined && !(x.at !== undefined && x.at >= HIDDEN));
  const years = [...new Set(all.map((x) => x.year!))].sort((a, b) => a - b), set = new Map<number, number>();
  for (const x of all) if (x.at !== undefined) set.set(x.year!, Math.min(set.get(x.year!) ?? Infinity, land(x.at, d, 0)));
  const owners = s.areas.filter((a) => a.year !== undefined || a.steps.some((x) => x.year !== undefined)), alone = owners.length === 1 && all.length === [owners[0], ...owners[0].steps].filter((x) => x.year !== undefined).length;
  const times = fill(years.map((y) => set.get(y)), mapArrival(s) * 0.6, Math.min(d, (alone && owners[0].until) || d), d);
  const out = new Map(years.map((y, i) => [y, times[i]]));
  kept.set(s, out);
  return out;
}
// Several things on one date land one after another, in one breath.
const breath = (i: number, list: Dated[], gap: number) => {
  const x = list[i];
  return Math.min(1, list.slice(0, i).filter((o) => o.year === x.year && o.at === undefined).length * gap);
};
const dayOf = (s: MapScene, year: number | undefined) => (year === undefined ? undefined : dates(s).get(year));
const when = (s: MapScene, list: Dated[], i: number, gap: number, usual: number) => {
  const x = list[i], day = dayOf(s, x.year);
  return land(x.at, s.durationInSeconds, day === undefined ? usual : day + breath(i, list, gap));
};
export const pinAt = (s: MapScene, i: number) => when(s, s.pins, i, 0.2, mapArrival(s) * 0.75 + i * 0.2);
export const routeAt = (s: MapScene, i: number) => when(s, s.routes, i, 0.35, mapArrival(s) * 0.85 + i * 0.35);
// How long a journey takes, left alone: longer with every stop, never past the end.
export const routeSpan = (s: MapScene, i: number) => {
  const r = s.routes[i], d = s.durationInSeconds;
  return Math.max(0.2, Math.min(r.takes ?? Math.min(1.4, d * 0.28) * (1 + r.via.length * 0.45), Math.max(0.6, d - routeAt(s, i) - 0.4)));
};
export const highlightAt = (s: MapScene, i: number) => land(s.highlights[i].at, s.durationInSeconds, mapArrival(s) * 0.6 + i * 0.23);
export const areaAt = (s: MapScene, i: number) => when(s, s.areas, i, 0.5, mapArrival(s) * 0.6 + i * 0.5);
export const figuresAt = (s: MapScene) => land(s.figures?.at, s.durationInSeconds, mapArrival(s) * 0.6);
// When a territory changes. Left alone, its steps share the time that is left.
const changes = (s: MapScene, x: { steps: Dated[]; until?: number }, start: number, wait: (year: number) => number) => {
  const d = s.durationInSeconds, known = x.steps.map((k) => (k.at !== undefined ? land(k.at, d, 0) : k.year === undefined ? undefined : dates(s).get(k.year)! + wait(k.year)));
  let before = 0;
  return fill([start, ...known], 0, Math.min(d, x.until ?? d), d).slice(1).map((t) => (before = Math.max(before, t)));
};
// Cause before effect: borders wait for the armies that march on the same date.
function march(s: MapScene, year: number): number {
  const on = dates(s).get(year)!, next = Math.min(s.durationInSeconds, ...[...dates(s).values()].filter((t) => t > on));
  return Math.min((next - on) * 0.5, Math.max(0, ...s.routes.map((r, i) => (r.year === year && r.at === undefined ? routeAt(s, i) - on + routeSpan(s, i) * 0.85 : 0))));
}
export const stepTimes = (s: MapScene, i: number) => changes(s, s.areas[i], areaAt(s, i), (y) => march(s, y));
export const frontAt = (s: MapScene, i: number) => when(s, s.fronts, i, 0.4, mapArrival(s) * 0.8 + i * 0.4);
export const frontTimes = (s: MapScene, i: number) => changes(s, s.fronts[i], frontAt(s, i), () => 0);
// When it moves: a line dated 14 September stands there on 14 September, so it
// sets out before. A move without a date starts at its moment.
export function frontMoves(s: MapScene, i: number): [from: number, to: number][] {
  const times = frontTimes(s, i), first = frontAt(s, i);
  return s.fronts[i].steps.map((x, k) => {
    const at = times[k], before = k ? times[k - 1] : first + 0.5;
    return x.year === undefined || at - before < 0.2 ? [at, at + stepSpan(times, k)] : [at - Math.min(2.4, (at - before) * 0.9), at];
  });
}
// How long the change takes: never so long that the next one catches it.
export const stepSpan = (times: number[], k: number) => Math.min(1.7, Math.max(0.35, ((times[k + 1] ?? Infinity) - times[k]) * 0.85));

// The date on the map at a moment. It rests on each date long enough to be
// read, then runs to the next, told only as exactly as the author told it.
export function dateAt(s: MapScene, at: number): number | null {
  const keys = [
    ...s.areas.flatMap((a, i) => { const t = stepTimes(s, i); return [[areaAt(s, i), a.year] as const, ...a.steps.map((x, k) => [t[k], x.year] as const)]; }),
    ...s.fronts.flatMap((a, i) => { const t = frontTimes(s, i); return [[frontAt(s, i), a.year] as const, ...a.steps.map((x, k) => [t[k], x.year] as const)]; }),
    ...s.pins.map((p, i) => [pinAt(s, i), p.year] as const), ...s.routes.map((r, i) => [routeAt(s, i), r.year] as const),
  ].filter((k): k is readonly [number, number] => k[1] !== undefined && k[0] < HIDDEN).sort((a, b) => a[0] - b[0]);
  // What lands on the same date, one after another, is one entry; it rests until the last of them.
  const list: { at: number; year: number; last: number }[] = [];
  for (const [t, year] of keys) { const was = list[list.length - 1]; if (was?.year === year) was.last = t; else list.push({ at: t, year, last: t }); }
  if (!list.length) return null;
  const next = list.findIndex((k) => k.at > at);
  if (next === 0) return list[0].year;
  if (next < 0) return list[list.length - 1].year;
  const { at: t0, year: y0, last } = list[next - 1], { at: t1, year: y1 } = list[next], gap = t1 - t0, rest = Math.min(gap * 0.7, last - t0 + Math.min(1.2, (t1 - last) * 0.35));
  if (at - t0 <= rest) return y0;
  const y = y0 + (y1 - y0) * ((at - t0 - rest) / Math.max(0.01, gap - rest)), span = Math.abs(y1 - y0), [p0, p1] = [precision(y0), precision(y1)];
  return roughly(y, p0 > 1 && p1 > 1 && span < 1.2 ? 2 : (p0 || p1) && span < 15 ? 1 : 0);
}
export const yearAt = (s: MapScene, at: number): number | null => { const v = dateAt(s, at); return v === null ? null : partsOf(v).year; };
