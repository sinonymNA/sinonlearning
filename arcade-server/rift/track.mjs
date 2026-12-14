// Track geometry: a closed centripetal Catmull-Rom spline resampled every STEP_M metres.
// Each sample: position (x, z, y), unit tangent (tx, tz), left normal (nx, nz) = a car's local +x when it faces the tangent,
// half width w, run-off r (asphalt edge -> wall), bank (rad), signed curvature k, distance s.
// Cars face +z at yaw 0; forward = (sin yaw, cos yaw); local +x = (cos yaw, -sin yaw).
import { KERB, KERB_CURVE, AI, G, CAR } from "./config.mjs";

export const STEP_M = 1;

function catmull(p0, p1, p2, p3, t, alpha = 0.5) {
  // Centripetal Catmull-Rom (no cusps or self-loops on uneven spacing).
  const d = (a, b) => Math.max(1e-4, Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), alpha));
  const t0 = 0,
    t1 = t0 + d(p0, p1),
    t2 = t1 + d(p1, p2),
    t3 = t2 + d(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const out = [];
  for (let k = 0; k < p1.length; k++) {
    const a1 = ((t1 - u) / (t1 - t0)) * p0[k] + ((u - t0) / (t1 - t0)) * p1[k];
    const a2 = ((t2 - u) / (t2 - t1)) * p1[k] + ((u - t1) / (t2 - t1)) * p2[k];
    const a3 = ((t3 - u) / (t3 - t2)) * p2[k] + ((u - t2) / (t3 - t2)) * p3[k];
    const b1 = ((t2 - u) / (t2 - t0)) * a1 + ((u - t0) / (t2 - t0)) * a2;
    const b2 = ((t3 - u) / (t3 - t1)) * a2 + ((u - t1) / (t3 - t1)) * a3;
    out.push(((t2 - u) / (t2 - t1)) * b1 + ((u - t1) / (t2 - t1)) * b2);
  }
  return out;
}

/** def.points: [x, z, y, halfWidth, runoff, bank] (closed loop, first point = start line). */
export function buildTrack(def) {
  const sc = def.scale ?? 1;
  const P = def.points.map((p) => [p[0] * sc, p[1] * sc, p[2] ?? 0, p[3] ?? def.width ?? 7, p[4] ?? def.runoff ?? 6, p[5] ?? 0]);
  const n = P.length,
    dense = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n],
      p1 = P[i],
      p2 = P[(i + 1) % n],
      p3 = P[(i + 2) % n];
    for (let j = 0; j < 80; j++) dense.push(catmull(p0, p1, p2, p3, j / 80));
  }
  // Cumulative length of the dense polyline, then resample uniformly.
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1],
      b = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[dense.length],
    count = Math.round(length / STEP_M),
    step = length / count;
  const S = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const s = i * step;
    while (cum[j + 1] < s) j++;
    const a = dense[j],
      b = dense[(j + 1) % dense.length],
      f = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    const v = a.map((x, k) => x + (b[k] - x) * f);
    S.push({ s, x: v[0], z: v[1], y: v[2], w: v[3], r: Math.max(0.5, v[4]), bank: v[5] }); // spline overshoot never closes the run-off
  }
  for (let i = 0; i < count; i++) {
    const a = S[(i - 1 + count) % count],
      b = S[(i + 1) % count],
      l = Math.hypot(b.x - a.x, b.z - a.z);
    const o = S[i];
    o.tx = (b.x - a.x) / l;
    o.tz = (b.z - a.z) / l;
    o.nx = o.tz;
    o.nz = -o.tx;
    o.grade = (b.y - a.y) / l;
  }
  // Signed curvature over +-6 m (positive = bends toward +n).
  for (let i = 0; i < count; i++) {
    const a = S[(i - 6 + count) % count],
      b = S[(i + 6) % count];
    let da = Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz);
    da = Math.atan2(Math.sin(da), Math.cos(da));
    S[i].k = da / (12 * step);
  }
  // Kerbs where the corner is real (smoothed so short wiggles do not flicker).
  for (let i = 0; i < count; i++) {
    let m = 0;
    for (let d = -8; d <= 8; d++) m = Math.max(m, Math.abs(S[(i + d + count) % count].k));
    S[i].kerb = def.kerbs !== false && m > KERB_CURVE;
  }
  const track = { name: def.name, samples: S, length, step, count, grid: null, speed: null, start: def.start ?? 0, off: def.offroad ?? "dirt" };
  track.grid = gridOf(S);
  track.speed = speedProfile(track);
  return track;
}

// Spatial hash of samples (40 m cells) for global nearest-sample queries.
function gridOf(S) {
  const cell = 40,
    map = new Map();
  S.forEach((o, i) => {
    const k = Math.floor(o.x / cell) + "," + Math.floor(o.z / cell);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(i);
  });
  return { cell, map };
}

/** Index of the nearest sample. With a hint, only a window around it is searched (keeps cars on their own stretch at crossings). */
export function nearestIndex(track, x, z, hint = -1, window = 40) {
  const S = track.samples,
    n = track.count;
  let best = -1,
    bd = Infinity;
  if (hint >= 0) {
    for (let d = -window; d <= window; d++) {
      const i = (hint + d + n) % n,
        o = S[i],
        q = (o.x - x) ** 2 + (o.z - z) ** 2;
      if (q < bd) (bd = q), (best = i);
    }
    return best;
  }
  const { cell, map } = track.grid,
    cx = Math.floor(x / cell),
    cz = Math.floor(z / cell);
  for (let r = 1; r < 60 && best < 0; r++) {
    for (let a = -r; a <= r; a++)
      for (let b = -r; b <= r; b++) {
        const list = map.get(cx + a + "," + (cz + b));
        if (list)
          for (const i of list) {
            const o = S[i],
              q = (o.x - x) ** 2 + (o.z - z) ** 2;
            if (q < bd) (bd = q), (best = i);
          }
      }
  }
  return best;
}

/** Where (x, z) is relative to the track: s (distance along), d (signed lateral, + = left normal), height, frame. */
export function project(track, x, z, hint = -1) {
  const S = track.samples,
    n = track.count,
    i = nearestIndex(track, x, z, hint);
  const o = S[i];
  // Refine between neighbours along the tangent.
  let along = (x - o.x) * o.tx + (z - o.z) * o.tz;
  const j = along >= 0 ? (i + 1) % n : (i - 1 + n) % n,
    p = S[j],
    f = Math.min(1, Math.abs(along) / track.step);
  const lerp = (a, b) => a + (b - a) * f;
  const tx = lerp(o.tx, p.tx),
    tz = lerp(o.tz, p.tz),
    tl = Math.hypot(tx, tz);
  const cx = lerp(o.x, p.x),
    cz = lerp(o.z, p.z);
  const nx = tz / tl,
    nz = -tx / tl;
  const d = (x - cx) * nx + (z - cz) * nz;
  let s = o.s + along;
  if (s < 0) s += track.length;
  if (s >= track.length) s -= track.length;
  const w = lerp(o.w, p.w),
    bank = lerp(o.bank, p.bank);
  const edge = Math.max(-w - 2, Math.min(w + 2, d));
  return {
    i,
    s,
    d,
    w,
    r: lerp(o.r, p.r),
    bank,
    y: lerp(o.y, p.y) + edge * Math.sin(bank),
    grade: lerp(o.grade, p.grade),
    k: lerp(o.k, p.k),
    kerb: o.kerb,
    off: track.off,
    tx: tx / tl,
    tz: tz / tl,
    nx,
    nz,
  };
}

/** Point on the centre line at distance s (wraps), offset laterally by d. */
export function pointAt(track, s, d = 0) {
  const L = track.length;
  s = ((s % L) + L) % L;
  const f = s / track.step,
    i = Math.floor(f) % track.count,
    j = (i + 1) % track.count,
    t = f - Math.floor(f);
  const a = track.samples[i],
    b = track.samples[j];
  const tx = a.tx + (b.tx - a.tx) * t,
    tz = a.tz + (b.tz - a.tz) * t,
    l = Math.hypot(tx, tz);
  const nx = tz / l,
    nz = -tx / l;
  return {
    x: a.x + (b.x - a.x) * t + nx * d,
    z: a.z + (b.z - a.z) * t + nz * d,
    y: a.y + (b.y - a.y) * t,
    tx: tx / l,
    tz: tz / l,
    nx,
    nz,
    yaw: Math.atan2(tx, tz),
    i,
  };
}

/** Surface band at lateral offset d: asphalt, kerb (only in corners), then the run-off (dirt, or a city pavement). */
export function surfaceAt(p) {
  const e = Math.abs(p.d) - p.w;
  if (e <= 0) return "asphalt";
  if (e <= KERB && p.kerb) return "kerb";
  return p.off ?? "dirt";
}

/** Maximum comfortable speed at every sample (for AI), with braking zones from a backward pass. */
export function speedProfile(track) {
  const n = track.count,
    v = new Float64Array(n);
  const mu = CAR.grip * AI.gripUse;
  for (let i = 0; i < n; i++) {
    let k = 0;
    for (let d = -10; d <= 10; d++) k = Math.max(k, Math.abs(track.samples[(i + d + n) % n].k));
    v[i] = Math.min(82, Math.sqrt((mu * G) / Math.max(k, 1e-4)));
  }
  for (let pass = 0; pass < 3; pass++)
    for (let i = n - 1; i >= 0; i--) {
      const nx = v[(i + 1) % n];
      v[i] = Math.min(v[i], Math.sqrt(nx * nx + 2 * AI.brakeDecel * track.step));
    }
  return v;
}
