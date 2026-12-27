// The camera that follows the story: it frames everything on the map at the
// start (land, pins, routes), then moves as more of it comes. It stays where
// it is when what is new is in view already. Same input, same shot.
import { geoDistance } from "d3-geo";
import { makeProjection, type Camera } from "../geo";
import { holdings } from "../holders";
import type { Lands, LonLat } from "../lands";
import type { MapScene } from "../schema";
import { areaAt, frontAt, frontMoves, mapArrival, pinAt, routeAt, routeSpan } from "../clock";
import { inked } from "../land";

type Cut = { at: number; glide: number; cam: Camera };
const kept = new WeakMap<MapScene, Map<string, Cut[]>>();

// Where on the picture the story may be: under the title, over the date and the captions.
export const isDated = (s: MapScene) => s.clock && [...s.areas, ...s.pins, ...s.routes, ...s.fronts].some((x) => x.year !== undefined);
export const stand = (s: MapScene, tall: boolean): [middle: number, share: number] => { const titled = !!(s.headline || s.subtitle); return tall ? (titled ? (isDated(s) ? [0.465, 0.42] : [0.505, 0.5]) : isDated(s) ? [0.4, 0.54] : [0.43, 0.6]) : [titled ? 0.56 : 0.5, titled ? 0.56 : 0.64]; };
function frameOf(points: LonLat[], kind: MapScene["projection"], w: number, h: number, titled: boolean, share: number, cap: number, named: LonLat[] = [], dated = false, long = true): Camera {
  // The middle, as the middle of the box on this very projection.
  const mean = points.reduce((n, [lon, lat]) => { const c = Math.cos((lat * Math.PI) / 180); return [n[0] + c * Math.cos((lon * Math.PI) / 180), n[1] + c * Math.sin((lon * Math.PI) / 180), n[2] + Math.sin((lat * Math.PI) / 180)]; }, [0, 0, 0]);
  let cam: Camera = { lon: (Math.atan2(mean[1], mean[0]) * 180) / Math.PI, lat: (Math.atan2(mean[2], Math.hypot(mean[0], mean[1])) * 180) / Math.PI, zoom: 1 };
  for (let k = 0; k < 4; k++) {
    const proj = makeProjection(kind, cam, w, h), box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of points) {
      if (kind === "orthographic" && geoDistance(p, [cam.lon, cam.lat]) > 1.45) continue;
      const q = proj(p);
      if (!q) continue;
      box[0] = Math.min(box[0], q[0]); box[1] = Math.min(box[1], q[1]); box[2] = Math.max(box[2], q[0]); box[3] = Math.max(box[3], q[1]);
    }
    if (!Number.isFinite(box[0])) return cam;
    const mid = proj.invert?.([(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]);
    const zoom = Math.min(cap, Math.max(0.85, cam.zoom * Math.min((w * 0.76) / Math.max(1, box[2] - box[0]), (h * share) / Math.max(1, box[3] - box[1]))));
    cam = mid && mid.every(Number.isFinite) ? { lon: mid[0], lat: Math.max(-70, Math.min(72, mid[1])), zoom } : { ...cam, zoom };
  }
  // A city that the title would lie on: a wider shot brings it out from under.
  // On a square the title is wider, and the date stands under it.
  const square = w <= h * 1.1, across = square ? 0.68 : 0.44, down = square ? (dated ? 0.47 : 0.33) - (long ? 0 : 0.1) : 0.36;
  if (titled && w >= h) for (let k = 0; k < 7; k++) {
    const proj = makeProjection(kind, cam, w, h, [0.5, 0.56]);
    const at = named.flatMap((p) => { const q = proj(p); return q ? [q] : []; }), under = at.some((q) => q[0] < w * across && q[1] < h * down), low = square && at.some((q) => q[1] > h * 0.8);
    if (!under && !low) break;
    // Too low on a square is under the captions: only the wider shot helps.
    if (!under) { cam = { ...cam, zoom: Math.max(0.85, cam.zoom * 0.93) }; continue; }
    // Up and to the side, so that everything moves down and to the right.
    const mid = proj.invert?.(square ? [w * 0.49, h * (dated ? 0.45 : 0.47)] : [w * 0.455, h * 0.5]);
    cam = { lon: mid?.[0] ?? cam.lon, lat: Math.min(72, mid?.[1] ?? cam.lat), zoom: Math.max(0.85, cam.zoom * 0.955) };
  }
  return cam;
}

function cutsOf(s: MapScene, lands: Lands, w: number, h: number): Cut[] {
  const key = `${w}x${h}`, had = kept.get(s)?.get(key);
  if (had) return had;
  type Beat = { at: number; glide: number; points: LonLat[]; area: number; until?: number; named?: LonLat[] };
  const own = holdings(s, lands), titled = !!(s.headline || s.subtitle), lone = s.pins.length === 1 && !s.areas.length && !s.routes.length && !s.fronts.length ? 5 : 1, round = ([x, y]: LonLat): LonLat[] => [[x - 0.75 * lone, y - 0.6 * lone], [x + 0.75 * lone, y + 0.6 * lone]].map(([a, b]) => [a, Math.max(-85, Math.min(85, b))]);
  const beats: Beat[] = [
    ...s.areas.flatMap((a, i): Beat[] => (own[i].length ? own[i].map((h, k) => ({ at: h.at, glide: k ? h.span + 0.5 : 1.6, points: h.ids.length ? lands.shapeOf(h.ids).points : [], area: i, until: a.until })) : [{ at: areaAt(s, i), glide: 1.6, points: a.points.length > 2 ? inked(a.points) : [], area: i, until: a.until }])),
    ...s.pins.map((p, i): Beat => ({ at: pinAt(s, i), glide: 1.4, points: round(p.coords), area: -1, named: [p.coords] })),
    ...s.routes.map((r, i): Beat => ({ at: routeAt(s, i), glide: Math.max(1.2, Math.min(2, routeSpan(s, i))), points: [r.from, ...r.via, r.to].flatMap(round), area: -1 })),
    ...s.fronts.flatMap((x, i): Beat[] => { const t = frontMoves(s, i).map((m) => m[0]); return [x.points, ...x.steps.map((k) => k.points)].map((points, k) => ({ at: k ? t[k - 1] : frontAt(s, i), glide: 1.6, points: points.flatMap(round), area: 1000 + i, until: x.until })); }),
  ].filter((b) => b.at < 120).sort((a, b) => a.at - b.at);
  const cuts: Cut[] = [];
  beats.forEach((m, n) => {
    // Things that change together are one move.
    if (beats[n + 1] && beats[n + 1].at - m.at < 0.4) return;
    // What comes in the next moment is taken in already, so that nothing arrives outside the picture.
    const soon = beats.slice(n + 1).filter((b) => b.at - m.at < 1.7 && !beats.slice(0, n + 1).some((o) => o.area >= 0 && o.area === b.area)), past = [...beats.slice(0, n + 1), ...soon.filter((b, k) => b.area < 0 || soon.findIndex((o) => o.area === b.area) === k)], shown = past.filter((b, k) => (b.area < 0 || !past.slice(k + 1).some((o) => o.area === b.area)) && !(b.until !== undefined && b.until <= m.at));
    const points = shown.flatMap((b) => b.points);
    if (!points.length) return;
    const cam = frameOf(points, s.projection, w, h, titled, stand(s, h > w * 1.1)[1], w >= h ? 34 : 60, shown.flatMap((b) => b.named ?? []), isDated(s), (s.headline ?? "").length > 18 || !!s.subtitle), last = cuts.at(-1)?.cam;
    if (last) {
      const p = makeProjection(s.projection, last, w, h)([cam.lon, cam.lat]);
      if (p && Math.hypot((p[0] - w / 2) / w, (p[1] - h / 2) / h) < 0.07 && Math.abs(Math.log(cam.zoom / last.zoom)) < 0.2) return;
    }
    cuts.push({ at: m.at, glide: m.glide, cam });
  });
  const all = kept.get(s) ?? new Map<string, Cut[]>();
  kept.set(s, all.set(key, cuts));
  return cuts;
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
function between(a: Camera, b: Camera, t: number): Camera {
  const d = ((((b.lon - a.lon) % 360) + 540) % 360) - 180;
  return { lon: a.lon + d * t, lat: a.lat + (b.lat - a.lat) * t, zoom: Math.exp(Math.log(a.zoom) + (Math.log(b.zoom) - Math.log(a.zoom)) * t) };
}
// Null until there is land to follow. The first shot is where the map flies in to.
export function followed(s: MapScene, lands: Lands | null, seconds: number, w: number, h: number): Camera | null {
  const cuts = lands && s.camera === "follow" ? cutsOf(s, lands, w, h) : [];
  if (!cuts.length) return null;
  const arrive = mapArrival(s), wide = cuts[0].cam;
  const start: Camera = { lon: wide.lon - 14, lat: wide.lat * 0.8, zoom: Math.max(0.85, wide.zoom * 0.55) };
  let cam = between(start, wide, ease(Math.min(1, seconds / Math.max(0.1, arrive))));
  for (const c of cuts.slice(1)) if (seconds > c.at) cam = between(cam, c.cam, ease(Math.min(1, (seconds - c.at) / c.glide)));
  // Never quite still.
  return { ...cam, zoom: cam.zoom * (1 + 0.035 * (seconds / s.durationInSeconds)) };
}
// When it moves on, for whatever has to be laid out again there.
export const cutTimes = (s: MapScene, lands: Lands | null, w: number, h: number) => (lands && s.camera === "follow" ? cutsOf(s, lands, w, h).slice(1).map((c) => c.at) : []);
