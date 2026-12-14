// Car handling: a dynamic bicycle model with slip-angle tyres, load transfer, a friction circle on the driven rear axle,
// handbrake, boost and arcade assists (auto countersteer, spin guard, traction control). Pure and deterministic.
// Body frame: u = forward speed, v = lateral speed toward local +x, r = yaw rate (positive turns toward local +x).
import { CAR, SURFACES, DRIFT, BOOST, WALL, G, DRAFT, bodySpec } from "./config.mjs";
import { project, surfaceAt, pointAt } from "./track.mjs";

/** opts: { boost, body ("gt" | "rally" | "muscle", see BODIES in config.mjs) } */
export function makeCar(track, s = 0, lane = 0, opts = {}) {
  const p = pointAt(track, s, lane);
  const spec = bodySpec(opts.body);
  return {
    body: spec.id,
    spec,
    x: p.x,
    z: p.z,
    y: p.y,
    vy: 0,
    yaw: p.yaw,
    u: 0,
    v: 0,
    vx: 0,
    vz: 0,
    r: 0,
    steer: 0,
    rpm: spec.idleRpm,
    gear: 1,
    hint: p.i,
    surface: "asphalt",
    boost: opts.boost ?? BOOST.start,
    boosting: false,
    drift: { on: false, slip: 0, combo: 0, grace: 0, time: 0 },
    draft: 0, // 0..1 slipstream strength, set by the race each step
    ax: 0,
    ay: 0,
    pitch: 0,
    roll: 0,
    spin: 0, // wheel rotation angle (rad) for rendering
    slipR: 0, // rear tyre slide amount 0..1 (smoke, skid marks)
    slipF: 0,
    throttle: 0,
    braking: false,
    track: null,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Lateral tyre force shape: rises to a peak at CAR.peakSlip, then eases off (sliding still holds ~85%).
// Cornering stiffness follows the static load (real tyres are much less load-sensitive in the linear range than at the peak),
// so weight transfer changes how much grip there is, not how twitchy the car is.
function tyre(C, alpha, load, mu, rest) {
  const B = (Math.tan(Math.PI / (2 * C.shape)) / C.peakSlip) * Math.max(0.6, Math.min(1.7, rest / Math.max(load, 1)));
  return -mu * load * Math.sin(C.shape * Math.atan(B * alpha));
}

/** input: { throttle 0..1, brake 0..1, steer -1..1 (+ = toward local +x), handbrake, boost }. Returns events. */
export function stepCar(car, input, track, dt) {
  const ev = [];
  const C = car.spec ?? CAR;
  const L = C.a + C.b,
    m = C.mass;
  const p = project(track, car.x, car.z, car.hint);
  car.hint = p.i;
  car.track = p;
  const surf = C.surfaces?.[surfaceAt(p)] ?? SURFACES[surfaceAt(p)];
  car.surface = surfaceAt(p);
  const mu = C.grip * surf.grip;
  const speed = Math.hypot(car.u, car.v);

  // Steering: speed-sensitive lock, rate-limited, plus countersteer assist when the body slides.
  const beta = Math.abs(car.u) > 2 ? Math.atan2(car.v, Math.abs(car.u)) : 0;
  const lock = C.maxSteer / (1 + Math.abs(car.u) / C.steerFade);
  let target = clamp(input.steer, -1, 1) * lock;
  if (car.u > 4) target += beta * C.countersteer; // point the front wheels along the slide
  target = clamp(target, -C.maxSteer, C.maxSteer);
  car.steer += clamp(target - car.steer, -C.steerRate * dt, C.steerRate * dt);

  // Longitudinal forces.
  let drive = 0,
    brakeF = 0;
  car.boosting = !!input.boost && car.boost > 0.01 && car.u > 1;
  if (car.boosting) {
    car.boost = Math.max(0, car.boost - BOOST.burn * dt);
    input = { ...input, throttle: 1 };
  }
  const power = car.boosting ? C.boostPower : C.power;
  if (input.throttle > 0) drive = input.throttle * Math.min(C.maxDrive * (car.boosting ? 1.35 : 1), power / Math.max(Math.abs(car.u), 1));
  if (input.brake > 0) {
    if (car.u > 0.5) brakeF = input.brake * C.brake;
    else if (input.throttle <= 0 && car.u > -C.maxReverse) drive = -input.brake * C.reverse;
  }
  car.throttle = input.throttle;
  car.braking = brakeF > 0;

  // Load transfer from last step's longitudinal acceleration, plus a little downforce so it is planted at speed.
  const down = C.downforce * car.u * car.u;
  const Fzf = m * G * (C.b / L) - (m * car.ax * C.cgHeight) / L + down * 0.45,
    Fzr = m * G * (C.a / L) + (m * car.ax * C.cgHeight) / L + down * 0.55;

  // Slip angles (low-speed safe).
  const uu = Math.max(Math.abs(car.u), 3);
  const af = Math.atan2(car.v + car.r * C.a, uu) - car.steer * Math.sign(car.u || 1),
    ar = Math.atan2(car.v - car.r * C.b, uu);
  const restF = m * G * (C.b / L) + down * 0.45,
    restR = m * G * (C.a / L) + down * 0.55;
  let Fyf = tyre(C, af, Fzf, mu, restF),
    Fyr = tyre(C, ar, Fzr, mu * C.rearGrip, restR);

  // Rear axle friction circle: drive/brake force eats lateral grip.
  const drifting = car.drift.on;
  const maxR = mu * C.rearGrip * Fzr;
  let Fxr = drive;
  const tc = (drifting ? C.driftTraction : C.traction) * maxR;
  if (Fxr > tc) Fxr = tc;
  // ABS-style: the rear brakes never take more than ~55% of the rear tyre's grip (no lock-up spins on corner entry).
  let rearBrake = Math.min(brakeF * 0.32, maxR * 0.55);
  const hand = input.handbrake && Math.abs(car.u) > 1;
  if (hand) {
    rearBrake += C.handbrakeForce;
    Fyr *= C.handbrakeGrip;
  }
  const rearLong = Fxr - rearBrake * Math.sign(car.u);
  const used = clamp(Math.abs(rearLong) / maxR, 0, 1);
  Fyr *= Math.sqrt(Math.max(0.12, 1 - used * used));
  const frontBrake = Math.min(brakeF * 0.68, mu * Fzf * 0.8) * Math.sign(car.u);
  const usedF = clamp(Math.abs(frontBrake) / (mu * Fzf), 0, 1);
  Fyf *= Math.sqrt(Math.max(0.2, 1 - usedF * usedF));

  const cs = Math.cos(car.steer),
    sn = Math.sin(car.steer);
  const dragK = (car.boosting ? C.boostDrag : C.drag) * (1 - DRAFT.drag * (car.draft || 0));
  const resist = dragK * car.u * Math.abs(car.u) + (C.rolling + surf.drag) * car.u;
  const slope = m * G * Math.sin(Math.atan(p.grade)) * (Math.sin(car.yaw) * p.tx + Math.cos(car.yaw) * p.tz); // uphill pulls back
  const thrust = car.boosting ? BOOST.thrust : 0; // nitrous-style push that does not go through the tyres
  const Fx = rearLong + thrust - frontBrake * cs - Fyf * sn - resist - slope;
  const Fy = Fyf * cs + Fyr - frontBrake * sn;
  let torque = C.a * (Fyf * cs - frontBrake * sn) - C.b * Fyr;

  // Stability assist: damp yaw beyond what the front wheels ask for. Weak while the player is drifting on purpose
  // (handbrake, or a drift already going), so slides are possible but never snap into a spin.
  if (car.u > 6) {
    const cap = (mu * G * 1.05) / car.u; // the yaw rate the tyres can actually hold at this speed
    const want = clamp((car.u * Math.tan(car.steer)) / L, -cap, cap);
    const excess = car.r - want;
    const k = hand ? 0 : drifting ? C.escDrift : C.esc;
    torque -= excess * k * C.inertia;
  }
  // Spin guard: past a large slip angle, push the nose back toward the direction of travel.
  if (Math.abs(beta) > C.spinGuard && car.u > 5) torque += Math.sign(beta) * (Math.abs(beta) - C.spinGuard) * 30000;

  // Integrate in world space (exact rotation; body-frame Euler would pump energy into spins).
  const axb = Fx / m,
    ayb = Fy / m;
  {
    const sy = Math.sin(car.yaw),
      cy = Math.cos(car.yaw);
    car.vx += (sy * axb + cy * ayb) * dt;
    car.vz += (cy * axb - sy * ayb) * dt;
  }
  car.r = clamp(car.r + (torque / C.inertia) * dt, -5, 5);
  car.yaw += car.r * dt;
  {
    const sy = Math.sin(car.yaw),
      cy = Math.cos(car.yaw);
    car.u = sy * car.vx + cy * car.vz;
    car.v = cy * car.vx - sy * car.vz;
  }
  // Low-speed settle: no creeping sideways or spinning in place.
  if (Math.abs(car.u) < 2) {
    const k = 1 - Math.min(1, dt * 6 * (1 - Math.abs(car.u) / 2));
    car.v *= k;
    car.r *= k;
    if (!input.throttle && !input.brake && Math.abs(car.u) < 0.3) car.u *= 1 - Math.min(1, dt * 4);
    const sy = Math.sin(car.yaw),
      cy = Math.cos(car.yaw);
    car.vx = sy * car.u + cy * car.v;
    car.vz = cy * car.u - sy * car.v;
  }
  car.ax += (axb - car.ax) * Math.min(1, dt * 10);
  car.ay += (ayb - car.ay) * Math.min(1, dt * 10);

  // Move.
  const sy = Math.sin(car.yaw),
    cy = Math.cos(car.yaw);
  const vx = car.vx,
    vz = car.vz;
  car.x += vx * dt;
  car.z += vz * dt;

  // Walls: slide along, never bounce backwards.
  const q = project(track, car.x, car.z, car.hint);
  const limit = q.w + q.r - C.halfWidth;
  if (Math.abs(q.d) > limit) {
    const side = Math.sign(q.d),
      over = Math.abs(q.d) - limit;
    car.x -= q.nx * side * over;
    car.z -= q.nz * side * over;
    const vn = (vx * q.nx + vz * q.nz) * side; // speed into the wall
    if (vn > 0) {
      let wx = vx - q.nx * side * vn * (1 + WALL.restitution),
        wz = vz - q.nz * side * vn * (1 + WALL.restitution);
      const keep = 1 - WALL.scrape * Math.min(1, vn / 18);
      wx *= keep;
      wz *= keep;
      car.vx = wx;
      car.vz = wz;
      car.r *= 0.6;
      // Ease the nose along the wall so the car keeps going.
      const along = Math.sign(sy * q.tx + cy * q.tz) || 1,
        want = Math.atan2(q.tx * along, q.tz * along);
      let dy = want - car.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      car.yaw += dy * Math.min(1, vn / 30) * 0.35;
      const s2 = Math.sin(car.yaw),
        c2 = Math.cos(car.yaw);
      car.u = s2 * wx + c2 * wz;
      car.v = c2 * wx - s2 * wz;
      if (vn > WALL.spark) ev.push({ type: "wall", speed: vn, x: car.x - q.nx * side * C.halfWidth, z: car.z - q.nz * side * C.halfWidth, y: q.y });
      if (car.drift.on && vn > 6) {
        car.drift.combo = 0;
        car.drift.on = false;
        ev.push({ type: "driftLost" });
      }
    }
  }

  // Height: spring to the road surface (visual suspension feel; tracks crests and dips).
  const ground = project(track, car.x, car.z, car.hint).y;
  car.vy += ((ground - car.y) * 160 - car.vy * 20) * dt;
  car.y += car.vy * dt;
  if (car.y < ground - 0.05) (car.y = ground - 0.05), (car.vy = Math.max(0, car.vy));
  car.pitch += (clamp(-car.ax * 0.006, -0.05, 0.05) - car.pitch) * Math.min(1, dt * 8);
  car.roll += (clamp(car.ay * 0.0055, -0.06, 0.06) - car.roll) * Math.min(1, dt * 8);

  // Wheels, engine, tyre slide amounts.
  car.spin += (car.u / C.wheelRadius) * dt;
  const kmh = Math.abs(car.u) * 3.6;
  const gear = car.u < -0.5 ? 0 : clamp(1 + Math.floor(kmh / (C.shift ?? 48)), 1, C.gears.length - 1);
  car.gear = gear;
  const ratio = gear ? C.gears[gear] : C.gears[1];
  let rpm = (Math.abs(car.u) / C.wheelRadius) * ratio * C.final * (60 / (2 * Math.PI));
  if (drifting || (input.throttle > 0 && used > 0.9)) rpm += 1400;
  car.rpm += (clamp(rpm, C.idleRpm, C.redline) - car.rpm) * Math.min(1, dt * 9);
  const slideR = clamp((Math.abs(ar) - C.peakSlip * 0.9) * 4 + (input.handbrake && speed > 4 ? 0.6 : 0) + (used > 0.95 && speed < 20 ? 0.5 : 0), 0, 1);
  const slideF = clamp((Math.abs(af) - C.peakSlip) * 4 + (usedF > 0.95 ? 0.6 : 0), 0, 1);
  car.slipR = speed > 2 ? slideR : 0;
  car.slipF = speed > 2 ? slideF : 0;

  // Drift scoring: banked when the slide ends cleanly; feeds the boost meter.
  const d = car.drift,
    slip = Math.abs(Math.atan2(car.v, Math.max(1, Math.abs(car.u))));
  d.slip = slip;
  if (car.u > DRIFT.minSpeed && slip > DRIFT.minSlip && car.surface !== "dirt") {
    if (!d.on) ev.push({ type: "driftStart" });
    d.on = true;
    d.grace = 0;
    d.time += dt;
    const pts = DRIFT.points * car.u * slip * dt;
    d.combo += pts;
    car.boost = Math.min(BOOST.max, car.boost + pts * DRIFT.boostGain);
  } else if (d.on) {
    if (slip < DRIFT.endSlip || car.u < DRIFT.minSpeed * 0.7) d.grace += dt;
    if (d.grace > DRIFT.grace || car.surface === "dirt") {
      if (d.combo > 0) ev.push({ type: "driftEnd", points: Math.round(d.combo), time: d.time });
      d.on = false;
      d.combo = 0;
      d.time = 0;
    }
  }
  return ev;
}

/** Put a car back on the centre line where it is, pointing the right way (the R key). */
export function resetCar(car, track) {
  const p = project(track, car.x, car.z, car.hint);
  const c = pointAt(track, p.s, Math.max(-p.w + 2, Math.min(p.w - 2, p.d)));
  Object.assign(car, { x: c.x, z: c.z, y: c.y, vy: 0, yaw: c.yaw, u: 0, v: 0, vx: 0, vz: 0, r: 0, steer: 0, hint: c.i, ax: 0, ay: 0 });
  car.drift.on = false;
  car.drift.combo = 0;
}

export const kmh = (car) => Math.round(Math.hypot(car.u, car.v) * 3.6);
