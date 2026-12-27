// How a discus flies. Pure: no clock, no randomness, no page.
// Gravity, drag and lift act on a spinning disc that keeps its tilt, in one upright plane.
// Units inside are metres, seconds, degrees and metres a second. The page turns them into feet and miles an hour.
//
// LIFT is the one number set by hand. It is chosen so that the best still-air throw of a 2 kg disc at 25 m/s
// goes 69.4 m, the figure published by Hubbard and Cheng, "Optimal discus trajectories" (J. Biomechanics, 2007).
export const FT = 0.3048, MPH = 2.23694, G = 9.81, AIR = 1.2, LIFT = 1.16;
export const DISCS = {
  women: { label: "1 kg", who: "girls and women", kg: 1, r: 0.0905 },
  boys: { label: "1.6 kg", who: "high school boys", kg: 1.6, r: 0.105 },
  junior: { label: "1.75 kg", who: "junior men", kg: 1.75, r: 0.1065 },
  men: { label: "2 kg", who: "college and men", kg: 2, r: 0.11 },
};
export const USUAL = { angle: 36, tilt: 30, height: 1.6 };
// Three ways the same release can fly: flat and clean, ordinary, and nose up with the brakes on.
export const FLIGHTS = { clean: 26, usual: 36, poor: 46 };

const rad = (d) => (d * Math.PI) / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function lift(deg) {
  const d = Math.abs(deg), c = d <= 28 ? 0.0325 * d : 0.91 * Math.max(0, 1 - (d - 28) / 45);
  return Math.sign(deg) * c * LIFT;
}
export const drag = (deg) => 0.06 + 1.04 * Math.sin(rad(Math.min(Math.abs(deg), 90))) ** 1.6;

/** What gravity and the air do to a disc at one moment, in the upright plane it flies in. */
function pusher(disc, tilt, wind) {
  const { kg, r } = DISCS[disc], k = (0.5 * AIR * Math.PI * r * r) / kg, th = rad(tilt);
  return (vx, vy) => {
    const rx = vx - wind, s = Math.hypot(rx, vy) || 1e-9, a = ((th - Math.atan2(vy, rx)) * 180) / Math.PI, D = k * s * drag(a), L = k * s * lift(a);
    return [-D * rx - L * vy, -G - D * vy + L * rx];
  };
}

/** One throw. `wind` is a tailwind when above zero and a headwind when below. */
export function fly({ speed, angle = USUAL.angle, tilt = USUAL.tilt, height = USUAL.height, wind = 0, disc = "boys", path = false, dt = 0.005 }) {
  const push = pusher(disc, tilt, wind);
  let x = 0, y = height, vx = speed * Math.cos(rad(angle)), vy = speed * Math.sin(rad(angle)), t = 0, top = y;
  const points = path ? [[0, 0, y]] : null;
  while (t < 12) {
    const [ax, ay] = push(vx, vy), [bx, by] = push(vx + (ax * dt) / 2, vy + (ay * dt) / 2); // midpoint steps
    const nx = x + (vx + (ax * dt) / 2) * dt, ny = y + (vy + (ay * dt) / 2) * dt;
    if (ny <= 0) { const u = y / (y - ny); x += (nx - x) * u; t += dt * u; if (points) points.push([t, x, 0]); break; }
    x = nx; y = ny; vx += bx * dt; vy += by * dt; t += dt; top = Math.max(top, y);
    if (points) points.push([t, x, y]);
  }
  return { far: x, time: t, top, path: points };
}

/** Where the disc is, along and up from where it started, at each of some rising times. */
export function track({ speed, angle, tilt = USUAL.tilt, wind = 0, disc = "boys" }, times) {
  const push = pusher(disc, tilt, wind), out = []; let x = 0, y = 0, vx = speed * Math.cos(rad(angle)), vy = speed * Math.sin(rad(angle)), t = 0;
  for (const to of times) {
    const n = Math.ceil((to - t) / 0.02 - 1e-9), dt = n > 0 ? (to - t) / n : 0;
    for (let i = 0; i < n; i++) { const [ax, ay] = push(vx, vy), [bx, by] = push(vx + (ax * dt) / 2, vy + (ay * dt) / 2); x += (vx + (ax * dt) / 2) * dt; y += (vy + (ay * dt) / 2) * dt; vx += bx * dt; vy += by * dt; }
    t = Math.max(t, to); out.push([x, y]);
  }
  return out;
}

/** How far the same release would go with no air at all. */
export function noAir(speed, angle, height) {
  const vx = speed * Math.cos(rad(angle)), vy = speed * Math.sin(rad(angle)), time = (vy + Math.sqrt(vy * vy + 2 * G * height)) / G;
  return { far: vx * time, time };
}
/** The part of the distance that came from the air: above zero it carried, below zero it was slowed. */
export const fromAir = (far, speed, angle, height) => 1 - noAir(speed, angle, height).far / far;

/** The speed that reaches a distance, everything else held. */
export function speedFor(far, how = {}) {
  let lo = 5, hi = 45;
  for (let i = 0; i < 34; i++) { const mid = (lo + hi) / 2; if (fly({ ...how, speed: mid }).far < far) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
/** The angle and tilt that send a given speed furthest. */
export function best(how) {
  let top = null; const look = (a0, a1, t0, t1, s) => { for (let a = a0; a <= a1; a += s) for (let t = t0; t <= t1; t += s) { const far = fly({ ...how, angle: a, tilt: t, dt: 0.01 }).far; if (!top || far > top.far) top = { far, angle: a, tilt: t }; } };
  look(26, 46, 10, 46, 4); const { angle: a, tilt: t } = top; look(a - 3, a + 3, t - 3, t + 3, 1); return top;
}

/** Tape and stopwatch: the one release that goes that far and stays up that long. Null when no throw does both. */
export function fromTime({ far, time, height = USUAL.height, tilt = FLIGHTS.usual, disc = "boys", wind = 0 }) {
  let vx = far / time, vy = (G * time) / 2 - height / time;
  const at = (a, b) => { const f = fly({ speed: Math.hypot(a, b), angle: (Math.atan2(b, a) * 180) / Math.PI, tilt, height, disc, wind }); return [f.far - far, f.time - time]; };
  for (let i = 0; i < 30; i++) {
    const [e, f] = at(vx, vy); if (Math.abs(e) < 1e-4 && Math.abs(f) < 1e-5) break;
    const h = 0.02, [e1, f1] = at(vx + h, vy), [e2, f2] = at(vx, vy + h), a = (e1 - e) / h, b = (e2 - e) / h, c = (f1 - f) / h, d = (f2 - f) / h, q = a * d - b * c;
    if (Math.abs(q) < 1e-9) return null;
    vx -= clamp((e * d - b * f) / q, -3, 3); vy -= clamp((a * f - e * c) / q, -3, 3);
    if (!(vx > 0.5) || !Number.isFinite(vy)) return null;
  }
  const [e, f] = at(vx, vy), speed = Math.hypot(vx, vy), angle = (Math.atan2(vy, vx) * 180) / Math.PI;
  return Math.abs(e) < 0.02 && Math.abs(f) < 0.003 && angle > 5 && angle < 75 ? { speed, angle } : null;
}
