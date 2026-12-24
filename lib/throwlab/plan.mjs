// What a reading means: how sure it is, what would add feet, and what a goal asks for. Pure.
import { FLIGHTS, FT, MPH, USUAL, best, clamp, fly, fromTime, speedFor } from "./flight.mjs";
import { STRIDE } from "./walk.mjs";

const mph = (v) => v * MPH, ft = (m) => m / FT;

/** Tape and stopwatch, with an honest give: the clock may be off by `slip` and nobody saw how cleanly the disc flew. */
export function timed({ feet, time, disc = "boys", height = USUAL.height, slip = 0.12, feetGive = 0 }) {
  const how = { far: feet * FT, disc, height }, mid = fromTime({ ...how, time });
  if (!mid || mid.angle < 16 || mid.angle > 62) return null;
  const all = [mid]; for (const tilt of Object.values(FLIGHTS)) for (const s of [-slip, slip]) { const r = fromTime({ ...how, tilt, time: time + s }); if (r) all.push(r); }
  // A walked distance is only good to a few feet, and that doubt comes on top of the other two.
  const walked = feetGive ? [-1, 1].map((s) => fromTime({ ...how, far: (feet + s * feetGive) * FT, time })).filter(Boolean) : [];
  const wide = (k) => Math.hypot(...[all, walked].map((l) => Math.max(0, ...l.map((r) => Math.abs(r[k] - mid[k])))));
  return { ...mid, give: Math.max(wide("speed"), 0.3), angleGive: Math.max(wide("angle"), 2) };
}

/** The time in the air an ordinary throw of that length has, for catching a slip of the thumb. */
export const usualTime = (feet, disc = "boys") => fly({ speed: speedFor(feet * FT, { disc, tilt: FLIGHTS.usual }), disc, tilt: FLIGHTS.usual }).time;

/** What the goal asks for, in miles an hour, thrown the ordinary way. */
export function goal({ feet, now, disc = "boys" }) {
  const need = mph(speedFor(feet * FT, { disc, tilt: FLIGHTS.usual })); return { need, more: need - mph(now) };
}

/** Feet each change would add to this release, largest first. A change the reading is too rough to call says so with `unsure`. */
export function gains({ speed, angle, angleGive = 2, disc = "boys", height = 1.6 }) {
  const how = { disc, height, tilt: FLIGHTS.usual }, base = fly({ ...how, speed, angle }).far, add = (o) => ft(fly({ ...how, speed, angle, ...o }).far - base);
  let top = { far: base, angle }; for (let a = 28; a <= 46; a++) { const f = fly({ ...how, speed, angle: a }).far; if (f > top.far) top = { far: f, angle: a }; }
  const clean = best({ speed, disc, height });
  return [
    { id: "speed", feet: add({ speed: speed + 1 / MPH }) },
    { id: "angle", feet: Math.max(0, ft(top.far - base)), way: Math.sign(top.angle - angle), unsure: Math.abs(top.angle - angle) <= angleGive + 1 },
    { id: "tilt", feet: Math.max(0, ft(clean.far - top.far)), lose: ft(top.far - fly({ ...how, speed, angle: top.angle, tilt: FLIGHTS.poor }).far) },
    { id: "height", feet: add({ height: height + 0.1 }) },
  ].sort((a, b) => b.feet - a.feet);
}

/** "118 6", "118' 6\"", "118.5" or "118-06" as feet. Null when it is not a distance. */
export function readFeet(text) {
  const m = String(text).trim().match(/^(\d{1,3}(?:\.\d+)?)\s*(?:ft|feet|['’′-])?\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:in|inches|["”″])?)?$/i); if (!m) return null;
  const inches = m[2] ? +m[2] : 0, f = +m[1] + inches / 12; return inches < 12 && f >= 20 && f <= 260 ? f : null;
}
export const sayFeet = (f) => { const n = Math.round(f * 12), i = n % 12; return `${Math.floor(n / 12)} ft${i ? ` ${i} in` : ""}`; };

/** Anything read back from the browser's store, made safe. Nobody's name is ever kept. */
export function tidy(raw) {
  const o = raw && typeof raw === "object" ? raw : {}, num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d);
  const throws = (Array.isArray(o.throws) ? o.throws : []).filter((t) => t && Number.isFinite(t.speed) && Number.isFinite(t.when)).slice(-500)
    .map((t) => ({ id: String(t.id ?? t.when), when: t.when, speed: num(t.speed, 3, 40, 18), angle: num(t.angle, 0, 80, 36), give: num(t.give, 0, 10, 1), feet: Number.isFinite(t.feet) ? num(t.feet, 10, 300, null) : null, disc: ["women", "boys", "junior", "men"].includes(t.disc) ? t.disc : "boys", how: t.how === "film" ? "film" : "clock" }));
  return { disc: ["women", "boys", "junior", "men"].includes(o.disc) ? o.disc : "boys", goal: num(o.goal, 40, 250, 170), away: num(o.away, 5, 300, 50), stride: o.stride && Number.isFinite(o.stride.m) && Number.isFinite(o.stride.sd) ? { m: num(o.stride.m, 0.3, 1.3, 0.75), sd: num(o.stride.sd, 0.008, 0.2, 0.09), n: num(o.stride.n, 0, 1e4, 0) } : { ...STRIDE }, throws, told: tidyTold(o.told) };
}

/** The answers about lifts and the standing throw, made safe. Null when there are none. */
export function tidyTold(o) {
  if (!o || typeof o !== "object") return null; const num = (v, a, b) => (Number.isFinite(v) && v >= a && v <= b ? v : null), t = { stand: num(o.stand, 20, 260), bench: num(o.bench, 45, 900), squat: num(o.squat, 45, 900), clean: num(o.clean, 45, 900) };
  return Object.values(t).some(Boolean) ? t : null;
}
