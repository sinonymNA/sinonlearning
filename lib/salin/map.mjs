// Where everything on the road stands, in page pixels, for a window of any width. Pure, so the buttons, the flat drawing and the 3D board all agree.
import { LEGS, STOPS } from "./road.mjs";
export const HEAD = 250, STEP = 98, TAIL = 150;
/** Everything on the map: stops with a place, the legs with their islands, and the road as a list of points. */
export function chart(W) {
  const mid = W / 2, swing = Math.min(W * 0.27, 250), wide = Math.min(W * 0.955, 820), stops = [], legs = [], path = []; let y = 40;
  const lane = W - Math.max(34, (W - wide) / 2 + 26); // the ferry keeps to the right, clear of the words
  for (const l of LEGS) {
    const mine = STOPS.filter((s) => s.leg === l.n && !s.side), top = y + HEAD, turn = l.n % 2 ? 1 : -1; let i = 0, last = null;
    if (path.length) path.push({ x: lane, y: y + 70, sea: true }, { x: lane, y: top - 34, sea: true });
    for (const s of STOPS.filter((q) => q.leg === l.n)) {
      if (s.side) { const next = place(i), away = (last.x + next.x) / 2 > mid ? -1 : 1; stops.push({ ...s, x: Math.max(44, Math.min(W - 44, (last.x + next.x) / 2 + away * Math.min(132, W * 0.31))), y: (last.y + next.y) / 2, from: { x: (last.x + next.x) / 2, y: (last.y + next.y) / 2 } }); continue; }
      last = place(i++); stops.push({ ...s, ...last }); path.push({ ...last, id: s.id });
    }
    function place(k) { return { x: mid + turn * swing * Math.sin(0.35 + k * 0.82), y: top + 62 + k * STEP }; }
    const bottom = top + 62 + (mine.length - 1) * STEP + 92, spots = [];
    for (const k of mine.length > 6 ? [1.5, 5.3, 8.9] : [1.5, 4.6]) { const s = Math.sin(0.35 + k * 0.82); spots.push({ x: mid - turn * Math.sign(s) * Math.min(W * 0.25, 235), y: top + 62 + k * STEP }); } // the road swings away here, so there is room
    legs.push({ ...l, y, top, bottom, left: (W - wide) / 2, right: (W + wide) / 2, spots }); y = bottom + 30;
  }
  return { W, height: y + TAIL, stops, legs, path: smooth(path, W - 22) };
}
/** A curve through the points, with the length travelled so far at every step. */
function smooth(p, most) {
  const out = []; let far = 0, before = null;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < 12; k++) { const t = k / 12, f = (g) => 0.5 * (2 * b[g] + (c[g] - a[g]) * t + (2 * a[g] - 5 * b[g] + 4 * c[g] - d[g]) * t * t + (3 * b[g] - a[g] - 3 * c[g] + d[g]) * t ** 3), q = { x: Math.min(most, f("x")), y: f("y"), sea: !!(b.sea || c.sea), ...(k ? {} : { id: b.id }) }; if (before) far += Math.hypot(q.x - before.x, q.y - before.y); q.at = far; before = q; out.push(q); }
  }
  const e = p.at(-1); far += Math.hypot(e.x - before.x, e.y - before.y); out.push({ x: e.x, y: e.y, sea: false, id: e.id, at: far }); return out;
}
/** How far along the road a stop stands. */
export const farTo = (map, id) => map.path.find((p) => p.id === id)?.at ?? map.path.at(-1).at;
/** The place and heading at a distance along the road. */
export function along(map, at) {
  const p = map.path; let lo = 0, hi = p.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m].at <= at) lo = m; else hi = m; }
  const a = p[lo], b = p[hi], t = Math.max(0, Math.min(1, (at - a.at) / Math.max(1e-6, b.at - a.at))); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, turn: Math.atan2(b.y - a.y, b.x - a.x), sea: a.sea && b.sea };
}
/** The shore of an island: a soft closed shape round its stretch of road. */
export function shore(leg, grow = 0) {
  const cx = (leg.left + leg.right) / 2, cy = (leg.top + leg.bottom) / 2, a = (leg.right - leg.left) / 2 + grow, b = (leg.bottom - leg.top) / 2 + grow, out = [], N = 96;
  for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = 0.42, x = Math.sign(c) * Math.abs(c) ** k, y = Math.sign(s) * Math.abs(s) ** (k * 0.8), w = 1 - 0.028 - 0.028 * Math.sin(y * 7 + leg.n * 1.7) - (Math.abs(x) > 0.7 ? 0.02 * Math.sin(y * 15 + leg.n) : 0); out.push({ x: cx + x * a * w, y: cy + y * b }); }
  return out;
}
