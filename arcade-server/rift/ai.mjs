// Rival drivers: pure pursuit toward a point ahead on their lane, throttle/brake against the track's speed profile.
// Lanes shift to pass a car that is slower ahead. Mild catch-up keeps the pack racing near the player.
import { AI, CAR } from "./config.mjs";
import { pointAt } from "./track.mjs";

export function makeDriver(spec) {
  return { pace: spec.pace, lane: spec.lane, home: spec.lane, laneT: 0 };
}

/** others: [{ car, progress }] for every other car; gap = player progress - this car's progress (m). */
export function drive(driver, car, progress, track, others, gap = 0) {
  const p = car.track;
  if (!p) return { throttle: 1, brake: 0, steer: 0 };
  const u = Math.max(0, car.u);
  // Traffic: if someone is close ahead in our lane, move over.
  let blocked = null;
  for (const o of others) {
    const ahead = o.progress - progress;
    if (ahead > 2 && ahead < 26 && Math.abs((o.car.track?.d ?? 0) - driver.lane) < 2.4) blocked = o;
  }
  if (blocked) {
    const od = blocked.car.track?.d ?? 0;
    driver.lane = od > 0 ? Math.max(-p.w + 1.6, od - 3.6) : Math.min(p.w - 1.6, od + 3.6);
    driver.laneT = 2.5;
  } else if (driver.laneT > 0) driver.laneT -= 1 / 60;
  else driver.lane += (driver.home - driver.lane) * 0.01;
  const look = AI.lookahead + u * AI.lookSpeed;
  const t = pointAt(track, p.s + look, driver.lane);
  const dx = t.x - car.x,
    dz = t.z - car.z;
  const sy = Math.sin(car.yaw),
    cy = Math.cos(car.yaw);
  const fwd = dx * sy + dz * cy,
    lat = dx * cy - dz * sy;
  const alpha = Math.atan2(lat, Math.max(0.1, fwd));
  const lock = CAR.maxSteer / (1 + u / CAR.steerFade);
  const steer = Math.max(-1, Math.min(1, Math.atan((2 * (CAR.a + CAR.b) * Math.sin(alpha)) / look) / lock));
  // Speed target: look a little ahead in the profile (braking zones are already baked in).
  const n = track.count,
    i = Math.round(p.s / track.step);
  let vmax = Infinity;
  for (let k = 0; k <= 6; k++) vmax = Math.min(vmax, track.speed[(i + k * 3) % n]);
  const catchup = 1 + Math.max(-1, Math.min(1, gap / AI.gapRange)) * AI.catchup;
  const want = vmax * driver.pace * catchup;
  let throttle = 0,
    brake = 0;
  if (u < want - 0.5) throttle = Math.min(1, (want - u) / 4 + 0.35);
  else if (u > want + 1.5) brake = Math.min(1, (u - want) / 6);
  if (car.surface === "dirt") throttle *= 0.8;
  return { throttle, brake, steer, handbrake: false, boost: false };
}
