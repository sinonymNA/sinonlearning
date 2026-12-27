// Measuring a throw by walking it: hold the button where it landed, walk to the circle, let go at the edge. Pure: it is handed readings and never asks for them.
//
// A phone has two ways to tell how far it went, and both are poor. GPS knows where it is to about 16 feet under an open sky, but most of that error is a slow
// drift that both ends share. Counting steps misses almost nothing, but nobody knows how long a step is. Together they do better than either, and every walk
// teaches it this person's step: a little from GPS, and a lot from a throw that was taped as well.
import { clamp } from "./flight.mjs";

/** A step nobody has measured yet: metres, and how far off that may be. `n` is how many walks it has learned from. */
export const STRIDE = { m: 0.75, sd: 0.09, n: 0 };
const EVEN = 0.025; // the same person's steps differ this much from one walk to the next. Studies that fit a step to each person land 2.5 to 5 in 100 off
const DRIFT = 2.2; // metres the GPS wanders between one end of a walk and the other, however good it says it is

/** Counts steps from the pull a phone feels, gravity and all, so it does not matter how it is held. */
export class Steps {
  constructor() { this.at = []; this.slow = null; this.fast = 0; this.t = null; this.high = 1.2; this.top = 0; this.up = false; }
  push(t, x, y, z) {
    const a = Math.hypot(x ?? 0, y ?? 0, z ?? 0); if (!(a > 0)) return; if (this.t === null) { this.t = t; this.slow = a; return; }
    const dt = clamp(t - this.t, 0.001, 0.2); this.t = t; this.slow += (a - this.slow) * Math.min(1, dt / 0.9); this.fast += (a - this.slow - this.fast) * Math.min(1, dt / 0.07);
    const line = Math.max(0.45, 0.4 * this.high); if (this.fast > line) { if (!this.up && t - (this.at[this.at.length - 1] ?? -9) > 0.3) { this.at.push(t); this.top = 0; } this.up = true; } if (this.up) this.top = Math.max(this.top, this.fast); if (this.fast < 0 && this.up) { this.up = false; this.high += (this.top - this.high) * 0.25; }
  }
  /** When each step fell, with any that was plainly missed put back: a gap of two or three steps in an even walk. */
  between(from, to) {
    const l = this.at.filter((t) => t >= from - 0.1 && t <= to + 0.1); if (l.length < 4) return l; const gaps = l.slice(1).map((t, i) => t - l[i]).sort((a, b) => a - b), usual = gaps[gaps.length >> 1], out = [l[0]];
    for (let i = 1; i < l.length; i++) { const n = Math.round((l[i] - l[i - 1]) / usual); if (n === 2 || n === 3) for (let k = 1; k < n; k++) out.push(l[i - 1] + ((l[i] - l[i - 1]) * k) / n); out.push(l[i]); } return out;
  }
  /** The fixes that belong to this walk: the ones on the way, and the ones from standing still at either end. Strolling up to the mark, or off again after, does not count. */
  mine(fixes, from, to) {
    const before = Math.max(from - 10, ...this.at.filter((t) => t < from - 0.4).map((t) => t + 1.5)), after = Math.min(to + 10, ...this.at.filter((t) => t > to + 0.6));
    return fixes.filter((f) => (f.t >= from || f.t >= before) && f.t <= after);
  }
}

/** Fixes as metres east and north of the first. */
const flat = (fixes) => { const [o] = fixes, k = Math.cos((o.lat * Math.PI) / 180); return fixes.map((f) => ({ ...f, x: (f.lon - o.lon) * 111320 * k, y: (f.lat - o.lat) * 110574 })); };

/**
 * `from` and `to` are when the button went down and was let go, in seconds. `fixes` run from a little before to a little after, because standing still at each
 * end is worth a lot. `steps` are the moments each step fell, and `stride` is what is known of this person's step.
 * @param {{ from: number, to: number, fixes?: { t: number, lat: number, lon: number, acc: number }[], steps?: number[], stride?: { m: number, sd: number, n: number } }} walk
 * @returns {{ metres: number, give: number, steps: number, by: string, gps: number | null, walked: number | null, stride: { m: number, sd: number, n: number } } | null}
 *   the distance with nine walks in ten inside `give`, and `stride` a little wiser. Null when there is nothing to go on
 */
export function measure({ from, to, fixes = [], steps = [], stride = STRIDE }) {
  const good = fixes.filter((f) => Number.isFinite(f.lat) && Number.isFinite(f.lon) && f.acc <= 25), n = steps.length;
  // How far along the walk each moment was: by steps when there are enough, by the clock when there are not.
  const along = (t) => (t <= from ? 0 : t >= to ? 1 : n >= 8 ? steps.filter((s) => s <= t).length / n : (t - from) / (to - from));
  let gps = null; if (good.length >= 4 && to > from) {
    const p = flat(good); let w = 0, s = 0, ss = 0, x = 0, y = 0, sx = 0, sy = 0; for (const f of p) { const a = along(f.t), k = 1 / Math.max(3, f.acc) ** 2; w += k; s += k * a; ss += k * a * a; x += k * f.x; y += k * f.y; sx += k * a * f.x; sy += k * a * f.y; }
    const det = w * ss - s * s; if (det > 1e-9 * w * w) { const vx = (w * sx - s * x) / det, vy = (w * sy - s * y) / det, far = Math.hypot(vx, vy), acc = p.map((f) => f.acc).sort((a, b) => a - b)[p.length >> 1]; gps = { far, sd: Math.hypot(DRIFT, Math.max(0, acc - 4) * 0.35, 0.5) }; }
  }
  const walked = n >= 8 ? { far: n * stride.m, sd: Math.hypot(n * stride.sd, n * stride.m * EVEN, 0.35) } : null; if (!gps && !walked) return null;
  const both = gps && walked, a = gps && 1 / gps.sd ** 2, b = walked && 1 / walked.sd ** 2, metres = both ? (gps.far * a + walked.far * b) / (a + b) : (gps ?? walked).far, sd = both ? Math.sqrt(1 / (a + b)) : (gps ?? walked).sd;
  // When the two do not agree, one of them is having a bad day. Say so with a wider range.
  const apart = both ? Math.abs(gps.far - walked.far) / Math.hypot(gps.sd, walked.sd) : 0;
  return { metres, give: 1.75 * sd * Math.max(1, apart / 1.65), steps: n, by: both ? "both" : gps ? "gps" : "steps", gps: gps?.far ?? null, walked: walked?.far ?? null, stride: both ? learn(stride, n, gps.far, gps.sd) : stride };
}

/** This person's step, after a walk of `n` steps that is known to have been `metres` long, give or take `sd`. A tape is good to a few inches. */
export function learn(stride, n, metres, sd = 0.1) {
  if (!(n >= 8)) return stride; const seen = metres / n, off = Math.hypot(sd / n, stride.m * EVEN); if (seen < 0.3 || seen > 1.3) return stride; const k = stride.sd ** 2 / (stride.sd ** 2 + off ** 2);
  return { m: stride.m + k * (seen - stride.m), sd: Math.max(0.008, stride.sd * Math.sqrt(1 - k)), n: stride.n + 1 };
}
