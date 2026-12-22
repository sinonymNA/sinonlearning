// The camera that follows a territory: it frames what is held at the start,
// then moves to each new shape as it comes. Same input, same shot.
import { geoDistance } from "d3-geo";
import { makeProjection, type Camera } from "../geo";
import { held, type Lands, type LonLat } from "../lands";
import type { MapScene } from "../schema";
import { areaAt, mapArrival, stepSpan, stepTimes } from "../sound";
import { inked } from "../land";

type Cut = { at: number; glide: number; cam: Camera };
const kept = new WeakMap<MapScene, Map<string, Cut[]>>();

function frameOf(points: LonLat[], kind: MapScene["projection"], w: number, h: number, titled: boolean): Camera {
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
    const zoom = Math.min(11, Math.max(0.85, cam.zoom * Math.min((w * 0.76) / Math.max(1, box[2] - box[0]), (h * (titled ? 0.56 : 0.64)) / Math.max(1, box[3] - box[1]))));
    cam = mid && mid.every(Number.isFinite) ? { lon: mid[0], lat: Math.max(-70, Math.min(72, mid[1])), zoom } : { ...cam, zoom };
  }
  return cam;
}

function cutsOf(s: MapScene, lands: Lands, w: number, h: number): Cut[] {
  const key = `${w}x${h}`, had = kept.get(s)?.get(key);
  if (had) return had;
  const sets = s.areas.map((a) => (a.lands.length || a.steps.length ? held(lands, a) : null)), times = s.areas.map((_, i) => [areaAt(s, i), ...stepTimes(s, i)]);
  const moments = times.flatMap((t, i) => t.map((at, k) => ({ at, i, k, glide: k ? stepSpan(t.slice(1), k - 1) + 0.5 : 1.6 }))).filter((m) => m.at < 120).sort((a, b) => a.at - b.at);
  const now = s.areas.map(() => -1), cuts: Cut[] = [];
  moments.forEach((m, n) => {
    now[m.i] = m.k;
    // Things that change together are one move.
    if (moments[n + 1] && moments[n + 1].at - m.at < 0.4) return;
    const points = s.areas.flatMap((a, i) => {
      if (now[i] < 0 || (a.until !== undefined && a.until <= m.at)) return [];
      const ids = sets[i]?.[now[i]] ?? [];
      return ids.length ? lands.shapeOf(ids).points : a.points.length > 2 ? inked(a.points) : [];
    });
    if (points.length) cuts.push({ at: m.at, glide: m.glide, cam: frameOf(points, s.projection, w, h, !!(s.headline || s.subtitle)) });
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
