// Reading a release off a film. Pure: it is given points somebody tapped and never sees the picture.
// The throwing circle is the ruler. It is 2.5 m across everywhere, and how flat it looks says how high the camera was.
import { G, clamp } from "./flight.mjs";
export const RING = 2.5; // metres, inside edge to inside edge
// A right-hander lets go with the disc about this far to their right of the middle of the circle.
export const ARM = 0.8;
// ...and it is about this far off the ground over the pictures that get marked.
const HIGH = 2.2;
// Throws land anywhere in the sector and cameras are never quite square, so a side view sees a little less than the full speed.
const SEEN = 0.985;

/** Least squares for a small table of rows. */
function solve(rows, want) {
  const n = rows[0].length, m = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)), rows.reduce((s, r, k) => s + r[i] * want[k], 0)]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j;
    if (Math.abs(m[p][i]) < 1e-12) return null; [m[i], m[p]] = [m[p], m[i]];
    for (let j = 0; j < n; j++) if (j !== i) { const f = m[j][i] / m[i][i]; for (let k = i; k <= n; k++) m[j][k] -= f * m[i][k]; }
  }
  return m.map((r, i) => r[n] / r[i]);
}

/** The circle as it looks in the picture, from four taps: its left and right ends, and its far and near edges. */
export function oval([left, right, far, near]) {
  const w = Math.hypot(right[0] - left[0], right[1] - left[1]); if (w < 8) return null;
  const turn = Math.atan2(right[1] - left[1], right[0] - left[0]), h = Math.abs((near[1] - far[1]) * Math.cos(turn) - (near[0] - far[0]) * Math.sin(turn));
  return { x: (left[0] + right[0]) / 2, y: (left[1] + right[1]) / 2, a: w / 2, b: h / 2, turn };
}

/**
 * @param ring    four [x, y] taps on the circle: left end, right end, far edge, near edge
 * @param marks   [{ t, x, y, still? }] the middle of the disc in two or more pictures after it left the hand, t in real seconds.
 *                `still` is the same fixed thing in every picture, for a camera that moved.
 * @param away    metres from the camera to the middle of the circle
 * @param near    true when the throwing arm is on the camera's side
 * @param tap     how far off a tap can be, in picture dots
 */
export function measure({ ring, marks, away = 15, near = true, tap = 2 }) {
  const o = oval(ring); if (!o) return { error: "ring" };
  if (o.b / o.a > 0.75) return { error: "above" };
  const m = [...marks].sort((p, q) => p.t - q.t); if (m.length < 2 || m[m.length - 1].t - m[0].t < 1e-4) return { error: "marks" };
  const anchored = m.every((p) => p.still), s0 = m[0].still;
  // The disc is nearer the camera than the circle is: by the length of the arm, and by its height when the camera looks down.
  const up = Math.asin(clamp(o.b / o.a, 0, 1)), depth = away / (away - (near ? ARM : -ARM) * Math.cos(up) - HIGH * Math.sin(up)), scale = ((2 * o.a) / RING) * depth;
  const c = Math.cos(o.turn), s = Math.sin(o.turn), t0 = m[0].t, g = G * Math.cos(up);
  const xs = [], ys = [];
  for (const p of m) {
    const dx = p.x - m[0].x - (anchored ? p.still[0] - s0[0] : 0), dy = p.y - m[0].y - (anchored ? p.still[1] - s0[1] : 0), t = p.t - t0;
    xs.push((dx * c + dy * s) / scale); ys.push((-dy * c + dx * s) / scale + (g * t * t) / 2);
  }
  const rows = m.map((p) => [1, p.t - t0]), vx = solve(rows, xs)[1] / SEEN, vy = solve(rows, ys)[1] / Math.cos(up);
  const speed = Math.hypot(vx, vy), angle = (Math.atan2(vy, Math.abs(vx)) * 180) / Math.PI;
  // How sure: taps on the disc, taps on the circle, where the arm was, and how square the camera stood.
  const mid = rows.reduce((q, r) => q + r[1], 0) / rows.length, spread = Math.sqrt(rows.reduce((q, r) => q + (r[1] - mid) ** 2, 0)), one = (tap * (anchored ? 1.4 : 1)) / scale / spread;
  const parts = { disc: one / speed, ring: (tap * 1.41) / (2 * o.a), arm: 0.25 / away, line: 0.4 / away, square: 0.022 };
  const share = 1.65 * Math.hypot(...Object.values(parts)); // nine readings in ten land inside this
  return { speed, angle, give: speed * share, angleGive: Math.hypot((one / speed) * 95, 2), parts, scale, up: (up * 180) / Math.PI, way: Math.sign(vx) || 1, oval: o };
}
