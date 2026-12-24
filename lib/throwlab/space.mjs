// Reading a release off a film taken from any side. Pure: it is given points and never sees the picture.
//
// One set of sums explains everything in the picture at once: where the camera stood, how the circle looks from there, and a disc that
// flies the way `flight.mjs` says. The solver moves all of them together until the drawn circle and the drawn flight sit on the marked
// ones. What it cannot see (the wind, how cleanly the disc flew, the exact lens) it carries as a range, and the answer widens to match.
//
// Two things pin a throw down: the circle, because its size is known, and the tape. Either is enough. The tape nearly settles the speed on its own
// (near the best angle, feet are almost all speed), so with a tape the film's own news is the angle, and the circle is only there to sharpen it.
//
// The world: x to the right, y up, z away from the camera, metres, the circle flat at height 0, the camera above the middle of nothing.
import { FT, clamp, fly, track } from "./flight.mjs";
export const RING = 2.5; // metres, inside edge to inside edge
// How long a phone's lens looks when it films, in picture lengths. The lenses are 23 to 28 mm by the usual measure, which would be 0.67 to 0.81, and
// filming then trims the picture to hold it steady: by about 1.18 in one side by side test, and people report from 1.1 to 1.28. Nothing in a film of
// one throw gives the lens away, so this is a guess with a wide give. Knowing it exactly hardly helps: the wind and the disc's own flight blur more.
export const LENS = 0.865, LENS_GIVE = 0.08;
const R = RING / 2, D = Math.PI / 180;
// The order of the unknowns.
const F = 0, PITCH = 1, ROLL = 2, TALL = 3, X = 4, Z = 5, PX = 6, PY = 7, PZ = 8, SPEED = 9, ANGLE = 10, HEAD = 11, TILT = 12, WIND = 13;
const STEP = [1e-4, 1e-4, 1e-4, 1e-3, 1e-3, 1e-3, 1e-3, 1e-3, 1e-3, 1e-2, 1e-2, 1e-2, 1e-1, 1e-2];

/** The circle as it looks in the picture, from four taps: its left and right ends, and its far and near edges. */
export function oval([left, right, far, near]) {
  const w = Math.hypot(right[0] - left[0], right[1] - left[1]); if (w < 8) return null;
  const turn = Math.atan2(right[1] - left[1], right[0] - left[0]), h = Math.abs((near[1] - far[1]) * Math.cos(turn) - (near[0] - far[0]) * Math.sin(turn));
  return { x: (left[0] + right[0]) / 2, y: (left[1] + right[1]) / 2, a: w / 2, b: h / 2, turn };
}

/** A camera made from the unknowns: world point in, picture point out. */
export function camera(q, [cx, cy]) {
  const f = Math.exp(q[F]), cp = Math.cos(q[PITCH]), sp = Math.sin(q[PITCH]), cr = Math.cos(q[ROLL]), sr = Math.sin(q[ROLL]), h = q[TALL];
  return (x, y, z) => { const v = y - h, deep = z * cp - v * sp, u = (f * x) / deep, w = (-f * (v * cp + z * sp)) / deep; return [cx + u * cr - w * sr, cy + u * sr + w * cr]; };
}
/** The oval a flat circle makes, worked out from five of its points moved by the camera (any five points fix an oval). */
function seen(see, x, z) {
  const pts = [0, 1, 2, 3, 4].map((i) => see(x + R * Math.sin(i * 1.2566), 0, z + R * Math.cos(i * 1.2566)));
  const mx = pts.reduce((s, p) => s + p[0], 0) / 5, my = pts.reduce((s, p) => s + p[1], 0) / 5, k = Math.max(...pts.map((p) => Math.hypot(p[0] - mx, p[1] - my))) || 1;
  const c = solve(pts.map(([u, v]) => { const a = (u - mx) / k, b = (v - my) / k; return [a * a, a * b, b * b, a, b]; }), [1, 1, 1, 1, 1]); if (!c) return null;
  const [A, B, C, E, G] = c, det = 4 * A * C - B * B; if (!(det > 1e-12)) return null;
  const x0 = (B * G - 2 * C * E) / det, y0 = (B * E - 2 * A * G) / det, w = 1 + A * x0 * x0 + B * x0 * y0 + C * y0 * y0, mid = (A + C) / 2, dif = Math.hypot((A - C) / 2, B / 2);
  if (!(w / (mid - dif) > 0 && w / (mid + dif) > 0)) return null;
  let turn = 0.5 * Math.atan2(-B, C - A); if (turn > Math.PI / 2) turn -= Math.PI; if (turn < -Math.PI / 2) turn += Math.PI;
  return { x: mx + x0 * k, y: my + y0 * k, a: k * Math.sqrt(w / (mid - dif)), b: k * Math.sqrt(w / (mid + dif)), turn };
}

/** Straight elimination. */
function solve(a, want) {
  const n = a.length, m = a.map((r, i) => [...r, want[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j;
    if (Math.abs(m[p][i]) < 1e-14) return null; [m[i], m[p]] = [m[p], m[i]];
    for (let j = 0; j < n; j++) if (j !== i) { const f = m[j][i] / m[i][i]; if (f) for (let k = i; k <= n; k++) m[j][k] -= f * m[i][k]; }
  }
  return m.map((r, i) => r[n] / r[i]);
}

/**
 * @param marks  [{ t, x, y }] the middle of the disc after it left the hand, t in real seconds, all as seen from where the camera was for `ring`
 * @param size   [left, top, wide, high] of the film inside the picture (a screen recording has black bars round it)
 * @param tape   the measured distance in metres, or null
 * @param tapeGive how far off that usually is, in metres: a tape is good to about a foot, a walk to several feet
 * @param ring   four [x, y] taps on the circle (left end, right end, far edge, near edge), or null. One of `ring` and `tape` has to be there
 * @param zoom   true when the phone was zoomed in, by nobody knows how much
 * @param quick  true to give up early on places that do not fit, for sorting through many paths
 * @param away   metres from the camera to the middle of the circle, or null when nobody knows. Needed for a zoomed film with no tape
 * @param awayGive how far off that can be: 0.2 for a guess
 * @param tap    how far off a mark can be, in picture dots
 */
export function read(film) {
  let marks = [...film.marks].sort((p, q) => p.t - q.t), r = once({ ...film, marks }); if (r.error || marks.length < 5) return { ...r, marks };
  // A long gap means something hid the disc. What is found after it has to be flying the same throw as what came before.
  const gaps = marks.slice(1).map((m, i) => m.t - marks[i].t), usual = middle(gaps);
  for (let i = gaps.length - 1; i >= 7; i--) if (gaps[i] > 3.5 * usual) { const head = once({ ...film, marks: marks.slice(0, i + 1) }); if (!head.error && r.miss > 1.35 * head.miss) { r = head; marks = marks.slice(0, i + 1); } }
  // One mark that sits well off the flight all the others agree on is not the disc. Leave it out and look again.
  const off = r.draw(marks.map((p) => p.t)).map(([x, y], i) => Math.hypot(x - marks[i].x, y - marks[i].y)), kept = marks.filter((_, i) => off[i] <= Math.max(4 * r.tap, 5 * middle(off)));
  if (kept.length < marks.length && kept.length >= Math.max(6, marks.length * 0.75)) { const again = once({ ...film, marks: kept }); if (!again.error) { r = again; marks = kept; } }
  return { ...r, marks };
}
/** How many times slower than life a film runs, when nobody said: the throw only fits at the right one. `marks` are in the film's own seconds. */
export function pace(film, likely, others = []) {
  const at = (slow) => ({ slow, r: read({ ...film, marks: film.marks.map((m) => ({ ...m, t: m.t / slow })) }) }), first = at(likely); if (!film.tape && !film.ring) return first;
  // Most films run at life speed, and phones save slow motion four or eight times slower. Twice is rare, so it has to fit clearly better than those.
  const score = (o) => (o.r.error ? Infinity : o.r.cost + (o.slow === likely ? 0 : o.slow === 2 * likely && likely === 1 ? 14 : 8)); return others.map(at).reduce((a, b) => (score(b) < score(a) ? b : a), first);
}
const middle = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
function once(film) {
  // Somebody may forget to say that a film was zoomed. With a tape it often shows: the ordinary lens does not fit and a longer one does.
  const r = fit(film); if (!film.tape || film.zoom || film.quick || r.error) return r; const loose = r.cost > film.marks.length ? fit({ ...film, zoom: true }) : null; return loose && !loose.error && loose.cost < r.cost - 8 ? loose : r;
}
function fit({ ring = null, marks, size, away = null, awayGive = 0.2, tape = null, tapeGive = 0.4, disc = "boys", zoom = false, quick = false, tap = Math.max(1, Math.max(size[2], size[3]) / 1280) }) {
  const o = ring && oval(ring); if (ring && (!o || o.b < 1)) return { error: "ring" }; if (!ring && !tape) return { error: "scale" };
  if (o && o.b / o.a > 0.8) return { error: "above" };
  const m = [...marks].sort((p, q) => p.t - q.t); if (m.length < 2 || m[m.length - 1].t - m[0].t < 1e-4) return { error: "marks" };
  const long = Math.max(size[2], size[3]), mid = [size[0] + size[2] / 2, size[1] + size[3] / 2], t0 = m[0].t, times = m.map((p) => p.t - t0);
  // First guess: the circle's width gives the distance, its flatness gives the height of the camera. With no circle, somebody standing a little way off.
  const wide = o && (2 * o.a) / RING, up = o && Math.asin(clamp(o.b / o.a, 0.004, 0.99)), f0 = o && away ? wide * away : LENS * long * (zoom ? 2 : 1), z0 = o ? f0 / wide : zoom ? 16 : 9;
  const start = o ? [Math.log(f0), up - Math.atan2(o.y - mid[1], f0), clamp(o.turn, -0.3, 0.3), z0 * Math.sin(up), (o.x - mid[0]) / wide, z0 * Math.cos(up)] : [Math.log(f0), 0, 0, 1.4, 0, z0];

  const row = (q) => {
    const see = camera(q, mid), out = [], e = o && seen(see, q[X], q[Z]); if (o && !e) return null;
    const s = tap * Math.SQRT1_2; if (o) out.push((e.x - o.x) / s, (e.y - o.y) / s, (e.a - o.a) / s, (e.b - o.b) / s, ((e.turn - o.turn) * o.a) / s);
    const sh = Math.sin(q[HEAD] * D), ch = Math.cos(q[HEAD] * D), line = track({ speed: q[SPEED], angle: q[ANGLE], tilt: q[TILT], wind: q[WIND], disc }, times);
    m.forEach((p, i) => { const [a, b] = line[i], [u, v] = see(q[PX] + a * sh, q[PY] + b, q[PZ] + a * ch); out.push((u - p.x) / tap, (v - p.y) / tap); });
    // What is known before looking: lenses, people, and how a discus is thrown.
    const dx = q[PX] - q[X], dz = q[PZ] - q[Z], ahead = dx * sh + dz * ch, right = dx * ch - dz * sh;
    out.push((q[F] - start[F]) / (away ? 1.2 : zoom ? 0.5 : LENS_GIVE), away ? Math.log(Math.hypot(q[Z], q[X], q[TALL]) / away) / awayGive : 0, (q[TALL] - 1.4) / 1.5, q[ROLL] / (o ? 0.12 : 0.07));
    // The disc leaves about an arm's length out from the middle, on the side of the throwing hand. Nine throwers in ten use the right, so it leans that way,
    // loosely enough that a left hander still lands inside the stated give.
    out.push((ahead - 1.2) / 0.6, (right - 0.4) / 0.6, (q[PY] - 1.65) / 0.35, (q[SPEED] - 19) / 6, (q[ANGLE] - 36) / 8, (q[TILT] - 32) / 9, q[WIND] / 2);
    if (!o) out.push(q[PITCH] / 0.17, Math.log(q[Z] / (zoom ? 16 : 10)) / 0.6); // phones are held roughly level, and people film from about here
    if (tape) out.push((fly({ speed: q[SPEED], angle: q[ANGLE], tilt: q[TILT], wind: q[WIND], height: q[PY], disc, dt: 0.02 }).far + ahead - R - tape) / tapeGive);
    return out;
  };
  // A mark that is plainly wrong (a bird, a leaf) is allowed to be wrong: past three dots it stops pulling harder.
  const first = o ? 5 : 0, last = first + 2 * m.length, soft = (r) => r.map((v, i) => (i >= first && i < last && Math.abs(v) > 3 ? Math.sign(v) * Math.sqrt(6 * Math.abs(v) - 9) : v)), sum = (r) => r.reduce((s, v) => s + v * v, 0);
  const settle = (q0, most) => {
    let q = [...q0], r = row(q); if (!r) return null; r = soft(r); let cost = sum(r), damp = 0.01, JJ = null;
    const slope = () => { const J = q.map((v, i) => { const p = [...q]; p[i] = v + STEP[i]; const s = row(p); return s ? soft(s).map((w, k) => (w - r[k]) / STEP[i]) : r.map(() => 0); }); JJ = J.map((a) => J.map((b) => a.reduce((s, v, k) => s + v * b[k], 0))); return J.map((a) => -a.reduce((s, v, k) => s + v * r[k], 0)); };
    for (let n = 0; n < most; n++) {
      const g = slope(); let better = false;
      for (let k = 0; k < 8 && !better; k++) {
        const d = solve(JJ.map((a, i) => a.map((v, j) => (i === j ? v * (1 + damp) + 1e-12 : v))), g); if (!d) { damp *= 10; continue; }
        const p = q.map((v, i) => v + d[i]); if (p[Z] < 1.5 || p[TALL] < 0.05 || p[SPEED] < 3 || p[SPEED] > 40) { damp = Math.max(damp * 6, 0.1); continue; }
        const s = row(p), c = s ? sum(soft(s)) : Infinity; if (c < cost) { const gain = cost - c; q = p; r = soft(s); cost = c; damp = Math.max(1e-6, damp / 6); better = true; if (gain < 1e-5 * cost) { slope(); return { q, r, cost, JJ }; } } else damp *= 6;
      }
      if (!better) break;
    }
    slope(); return { q, r, cost, JJ };
  };
  // Which way it was thrown shows roughly in the picture: to the left, to the right, or mostly up it. Start from several ways, and finish the promising ones. If those fit
  // badly they were dead ends, so finish the rest as well.
  const some = m.slice(0, 8), dx = some[some.length - 1].x - m[0].x, dy = some[some.length - 1].y - m[0].y, way = dx < 0 ? -1 : 1, ways = [way * 12, way * 50, way * 90, way * 135].concat(Math.abs(dx) < 0.6 * Math.abs(dy) ? [way * -20, way * 170] : []);
  const tries = []; for (const h of ways) for (const speed of tape ? [20] : [17, 24]) { const s = settle([...start, start[X] + 1.2 * Math.sin(h * D), 1.65, start[Z] + 1.2 * Math.cos(h * D), speed, 36, h, 32, 0], 9); if (s) tries.push(s); }
  tries.sort((a, b) => a.cost - b.cost); let best = null; for (const [i, t] of tries.entries()) { if (i > 1 && best && (quick || best.cost < 2.5 * m.length)) break; const s = settle(t.q, 60); if (s && (!best || s.cost < best.cost)) best = s; }
  if (!best) return { error: "ring" };

  // How sure: how far each unknown can move before the picture stops fitting. Nine readings in ten land inside `give`.
  const { q, r, JJ } = best, n = q.length, off = r.slice(first, last), miss = Math.sqrt(sum(off) / off.length), loose = Math.max(1, miss);
  const cov = q.map((_, i) => solve(JJ, q.map((_, j) => +(i === j)))); if (cov.some((c) => !c)) return { error: "ring" };
  const wideOf = (g) => 1.65 * loose * Math.sqrt(Math.max(0, g.reduce((s, a, i) => s + a * g.reduce((t, b, j) => t + b * cov[i][j], 0), 0))), only = (i) => q.map((_, j) => +(i === j));
  const ahead = (v) => (v[PX] - v[X]) * Math.sin(v[HEAD] * D) + (v[PZ] - v[Z]) * Math.cos(v[HEAD] * D), far = (v) => fly({ speed: v[SPEED], angle: v[ANGLE], tilt: v[TILT], wind: v[WIND], height: v[PY], disc }).far + ahead(v) - R;
  const goes = far(q), dFar = q.map((v, i) => { const h = STEP[i] * 20, p = [...q]; p[i] = v + h; return (far(p) - goes) / h; });
  if (!Number.isFinite(goes) || n !== 14) return { error: "ring" };
  return {
    cost: best.cost, speed: q[SPEED], angle: q[ANGLE], give: Math.max(0.2, wideOf(only(SPEED))), angleGive: Math.max(1, wideOf(only(ANGLE))), far: goes, farGive: Math.hypot(wideOf(dFar), 0.5),
    zoomed: zoom, heading: q[HEAD], away: q[Z], tall: q[TALL], height: q[PY], lens: Math.exp(q[F]) / long, miss: miss * tap, tilt: q[TILT], wind: q[WIND], oval: o, tap,
    // The flight as it would look in the picture, for drawing over the film.
    draw: (ts) => { const see = camera(q, mid), line = track({ speed: q[SPEED], angle: q[ANGLE], tilt: q[TILT], wind: q[WIND], disc }, ts.map((t) => t - t0)); return line.map(([a, b]) => see(q[PX] + a * Math.sin(q[HEAD] * D), q[PY] + b, q[PZ] + a * Math.cos(q[HEAD] * D))); },
  };
}
export const feet = (m) => m / FT;
