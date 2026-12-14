// City traffic: civilian cars along the route (lanes, car following, lane changes, red lights) and cross traffic at
// signalised junctions, plus wrecks that slide when a racer hits one. Pure and deterministic like race.mjs: the
// state lives in race.traffic and moves only inside the fixed race step (seeded random numbers, race.clock for time).
import { TRAFFIC as TR, VEHICLES, STEP } from "./config.mjs";
import { pointAt, project } from "./track.mjs";

const CY = TR.cycle,
  CYCLE = CY.green + CY.yellow + CY.allRed + CY.cross + CY.crossYellow + CY.allRed;
const WEIGHT = VEHICLES.reduce((a, v) => a + v.w, 0);

function rand(tf) {
  tf.seed = (tf.seed + 0x6d2b79f5) >>> 0;
  let t = tf.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const wrap = (d, L) => ((((d + L / 2) % L) + L) % L) - L / 2; // signed distance along a loop of length L

/** Lanes on a carriageway of half width w, and the lateral offset of lane k (lane 0 is on the right edge). */
export const lanesAt = (w) => Math.max(1, Math.floor((2 * w) / TR.laneW + 0.05));
export const laneD = (w, k) => -w + TR.laneW * (k + 0.5);

/** Signalised junctions: where the route crosses a grid street square on, at ground level. Sorted by s. */
export function junctions(track, city) {
  if (!city) return [];
  const S = track.samples,
    n = track.count,
    out = [];
  const x0 = Math.min(...city.xs),
    x1 = Math.max(...city.xs),
    z0 = Math.min(...city.zs),
    z1 = Math.max(...city.zs);
  for (let i = 0; i < n; i++) {
    const a = S[i],
      b = S[(i + 1) % n];
    if (a.y > 1.5) continue;
    const hit = (va, vb, lines, along, lo, hi, tdir) => {
      if (Math.abs(tdir) < 0.85 || along < lo - 2 || along > hi + 2) return;
      for (const X of lines) if ((va - X) * (vb - X) < 0) out.push(a.s + ((X - va) / (vb - va)) * track.step);
    };
    hit(a.x, b.x, city.xs, a.z, z0, z1, a.tx);
    hit(a.z, b.z, city.zs, a.x, x0, x1, a.tz);
  }
  out.sort((p, q) => p - q);
  return out
    .filter((s, k) => k === 0 || s - out[k - 1] > 20)
    .map((s, id) => {
      const p = pointAt(track, s, 0),
        o = S[p.i];
      return { id, s, x: p.x, z: p.z, y: p.y, tx: p.tx, tz: p.tz, nx: p.nx, nz: p.nz, w: o.w, r: o.r, off: s / TR.wave };
    });
}

/** Light at junction j: { route, cross } each "g" | "y" | "r". The cycle is shifted along the route (a green wave). */
export function lightAt(j, clock) {
  const ph = (((clock - j.off + 2) % CYCLE) + CYCLE) % CYCLE;
  const G = CY.green,
    Y = G + CY.yellow,
    X0 = Y + CY.allRed,
    X1 = X0 + CY.cross,
    XY = X1 + CY.crossYellow;
  return { route: ph < G ? "g" : ph < Y ? "y" : "r", cross: ph >= X0 && ph < X1 ? "g" : ph >= X1 && ph < XY ? "y" : "r", phase: ph };
}
export const LIGHT_CYCLE = CYCLE;

function pickType(tf) {
  let k = rand(tf) * WEIGHT;
  for (let i = 0; i < VEHICLES.length; i++) if ((k -= VEHICLES[i].w) < 0) return i;
  return 0;
}
function newCar(tf, kind) {
  const type = pickType(tf),
    V = VEHICLES[type];
  return { id: tf.nextId++, kind, type, len: V.len, wid: V.wid, paint: rand(tf), mood: 0.86 + rand(tf) * 0.24, v: 0, s: 0, d: 0, lane: 0, lc: 0, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, brake: false, wreck: null, j: -1, dir: 1, lat: 0, a: 0 };
}

/** Traffic for a race on a city track (or null). seed makes every race on the same track start the same way. */
export function makeTraffic(track, def, race, seed = 7) {
  if (!def?.traffic) return null;
  const tf = { seed: seed >>> 0, cars: [], nextId: 0, j: junctions(track, def.city), crossAt: [], ps: null, redRuns: 0, crashes: 0, track };
  tf.crossAt = tf.j.map(() => [null, null, null, null]);
  const L = track.length,
    s0 = race.player.car.track.s;
  for (let k = 0; k < TR.flow; k++) {
    const c = newCar(tf, 0);
    for (let tries = 0; tries < 30; tries++) {
      const off = rand(tf) < 0.72 ? 40 + rand(tf) * (TR.ahead - 60) : -(150 + rand(tf) * (TR.behind - 150));
      if (placeFlow(tf, c, s0 + off, rand(tf))) break;
      c.gone = true;
    }
    c.v = speedLimit(track, c) * 0.8;
    pose(tf, c, 0);
    tf.cars.push(c);
  }
  return tf;
}

function speedLimit(track, c) {
  const o = track.samples[Math.floor(c.s / track.step) % track.count];
  return (o.w > 8.5 ? TR.highway : TR.street) * c.mood;
}
// The lane for a random u in [0, 1): with three or more lanes the leftmost is the passing lane, so few civilians start
// there (and they keep right afterwards). That leaves a way through the rolling walls that form when a light turns green.
function pickLane(nl, u) {
  if (nl < 3) return Math.min(nl - 1, Math.floor(u * nl));
  if (u < TR.passLane) return nl - 1;
  return Math.min(nl - 2, Math.floor(((u - TR.passLane) / (1 - TR.passLane)) * (nl - 1)));
}
// Put a flow car at s (mod L) in a lane picked by u if the spot is clear of other cars and junction boxes.
function placeFlow(tf, c, s, u) {
  const T = tf.track,
    L = T.length;
  s = ((s % L) + L) % L;
  const o = T.samples[Math.floor(s / T.step) % T.count];
  const lane = pickLane(lanesAt(o.w), u),
    d = laneD(o.w, lane);
  for (const j of tf.j) if (Math.abs(wrap(j.s - s, L)) < j.w + j.r + 8) return false;
  for (const q of tf.cars) if (q !== c && !q.gone && Math.abs(wrap(q.s - s, L)) < 14 && Math.abs(q.d - d) < 2.6) return false;
  Object.assign(c, { s, d, lane, lc: 0, wreck: null, gone: false });
  return true;
}

// World pose and velocity of a flow car from (s, d) and its lateral speed.
function pose(tf, c, dDot) {
  const p = pointAt(tf.track, c.s, c.d);
  const vx = c.v * p.tx + dDot * p.nx,
    vz = c.v * p.tz + dDot * p.nz;
  c.x = p.x;
  c.z = p.z;
  c.y = p.y;
  c.yaw = c.v > 0.5 ? Math.atan2(vx, vz) : p.yaw;
  c.vx = vx;
  c.vz = vz;
}

// Intelligent Driver Model acceleration toward speed v0 behind a leader `gap` metres ahead doing lv.
function idm(v, v0, gap, lv) {
  const free = 1 - Math.pow(v / Math.max(0.1, v0), 4);
  if (!(gap < 200)) return Math.min(TR.accel, TR.accel * free);
  const sStar = TR.gap0 + v * TR.gapT + (v * (v - lv)) / (2 * Math.sqrt(TR.accel * TR.decel));
  return Math.max(-TR.maxDecel, Math.min(TR.accel, TR.accel * (free - (Math.max(0, sStar) / Math.max(0.1, gap)) ** 2)));
}

// Every body a civilian has to respect, in route coordinates: other civilians (and wrecks) and the racers.
function bodies(race, tf) {
  const out = [];
  for (const q of tf.cars) if (!q.gone) out.push({ ref: q, s: q.s, d: q.d, len: q.len, wid: q.wid, v: q.wreck ? 0 : q.kind === 0 ? q.v : 0, x: q.x, z: q.z, vx: q.vx, vz: q.vz });
  for (const r of race.racers) {
    if (r.out !== null || !r.car.track) continue;
    const c = r.car,
      rig = c.body === "rig";
    out.push({ ref: r, s: c.track.s, d: c.track.d, len: rig ? 6.6 : 4.5, wid: rig ? 2.5 : 2, v: c.u, x: c.x, z: c.z, vx: c.vx, vz: c.vz });
    // Long Haul: the trailer is part of the rig (it moves at the cab's speed)
    if (c.trailer) out.push({ ref: c.trailer, s: c.trailer.s, d: c.trailer.d, len: c.trailer.len, wid: c.trailer.span ?? c.trailer.wid, v: c.u, x: c.trailer.x, z: c.trailer.z, vx: c.vx, vz: c.vz });
  }
  return out;
}

/** One fixed step of traffic (call inside the race tick, after the racers move). */
export function stepTraffic(race, ev) {
  const tf = race.traffic;
  if (!tf) return;
  const T = race.track,
    L = T.length,
    dt = STEP,
    clock = race.clock;
  const P = race.player,
    ps = P.car.track.s;
  const lights = tf.j.map((j) => lightAt(j, clock));
  const all = bodies(race, tf);

  // Red-light runs by the player (crossing a junction's centre on red).
  if (tf.ps !== null && P.out === null && P.finished === null)
    tf.j.forEach((j, k) => {
      const a = wrap(tf.ps - j.s, L),
        b = wrap(ps - j.s, L);
      if (a < 0 && b >= 0 && b - a < 20 && lights[k].route === "r") {
        tf.redRuns++;
        ev.push({ type: "redLight", player: true, junction: j.id });
      }
    });
  tf.ps = ps;

  for (const c of tf.cars) {
    if (c.gone) continue;
    if (c.wreck) {
      stepWreck(tf, c, race, dt);
      continue;
    }
    if (c.kind === 0) stepFlow(tf, c, all, lights, dt);
    else stepCross(tf, c, all, lights, dt);
  }
  wreckChains(tf);

  // Recycle: flow cars far from the player come back on the far side of the window; wrecks get towed once stopped.
  for (const c of tf.cars) {
    if (c.wreck && !c.gone && c.wreck.t > TR.wreckTime && Math.hypot(c.x - P.car.x, c.z - P.car.z) > 70) c.gone = true;
    if (c.kind !== 0 || (c.wreck && !c.gone)) continue;
    const rel = wrap(c.s - ps, L);
    if (!c.gone && rel >= -TR.behind && rel <= TR.ahead) continue;
    const ahead = c.gone ? rand(tf) < 0.7 : rel < 0;
    const fresh = newCar(tf, 0);
    fresh.gone = true;
    for (let tries = 0; tries < 12 && fresh.gone; tries++) {
      const off = ahead ? TR.ahead * (0.6 + rand(tf) * 0.38) : -(150 + rand(tf) * (TR.behind - 155));
      placeFlow(tf, fresh, ps + off, rand(tf));
    }
    Object.assign(c, fresh, { id: c.id });
    if (!c.gone) {
      c.v = speedLimit(T, c) * 0.85;
      pose(tf, c, 0);
    }
  }

  // Cross traffic: junctions near the player send cars across on their green.
  let crossing = 0;
  for (const c of tf.cars) if (!c.gone && c.kind === 1) crossing++;
  tf.j.forEach((j, k) => {
    const rel = wrap(j.s - ps, L);
    if (rel < -60 || rel > TR.crossNear) return;
    for (let lane = 0; lane < 4; lane++) {
      const at = tf.crossAt[k];
      if (at[lane] === null) at[lane] = clock + rand(tf) * 3;
      if (clock < at[lane]) continue;
      at[lane] = clock + TR.crossEvery[0] + rand(tf) * (TR.crossEvery[1] - TR.crossEvery[0]);
      const dir = lane < 2 ? 1 : -1,
        lat = dir * (lane % 2 ? TR.laneW * 1.5 : TR.laneW * 0.5);
      let queued = 0,
        clear = true;
      for (const q of tf.cars)
        if (!q.gone && q.kind === 1 && q.j === k && q.dir === dir && q.lat === lat && !q.wreck && q.a < 0) {
          queued++;
          if (q.a < -TR.crossReach + 10) clear = false;
        }
      if (!clear || queued >= TR.crossQueue || crossing >= TR.crossMax) continue;
      crossing++;
      const c = newCar(tf, 1);
      Object.assign(c, { j: k, dir, lat, a: -TR.crossReach, v: TR.crossSpeed * c.mood });
      crossPose(tf, c);
      const slot = tf.cars.findIndex((q) => q.gone && q.kind === 1);
      if (slot >= 0) tf.cars[slot] = c;
      else tf.cars.push(c);
    }
  });
}

function stepFlow(tf, c, all, lights, dt) {
  const T = tf.track,
    L = T.length;
  const o = T.samples[Math.floor(c.s / T.step) % T.count],
    nl = lanesAt(o.w);
  if (c.lane > nl - 1) c.lane = nl - 1;
  // Leader: the nearest body ahead in this lane.
  let gap = Infinity,
    lv = 0,
    stopLine = false,
    queue = false; // a red or amber light not far ahead: wait in line, don't swerve round the car in front
  for (const b of all) {
    if (b.ref === c) continue;
    const ds = wrap(b.s - c.s, L);
    if (ds <= 0 || ds > 90 || Math.abs(b.d - c.d) > (b.wid + c.wid) / 2 + 0.35) continue;
    const g = ds - (b.len + c.len) / 2;
    if (g < gap) (gap = g), (lv = Math.max(0, b.v));
  }
  // Red (or amber you can still stop for): the stop line is a standing leader.
  tf.j.forEach((j, k) => {
    const L2 = lights[k].route;
    if (L2 === "g") return;
    const ds = wrap(j.s - (TR.crossW + TR.crossWalk + 1.5) - c.s, L) - c.len / 2;
    if (ds >= -0.5 && ds < TR.queueLook) queue = true;
    if (ds < -0.5 || ds > 90) return;
    if (L2 === "y" && (c.v * c.v) / (2 * TR.decel) > ds - 1) return; // too late to stop: go
    if (ds < gap) (gap = Math.max(0.05, ds)), (lv = 0), (stopLine = true);
  });
  // Speed limit, slowed for corners ahead.
  let k = 0;
  for (let a = 0; a <= 40; a += 4) k = Math.max(k, Math.abs(T.samples[Math.floor(((c.s + a) % L) / T.step) % T.count].k));
  const v0 = Math.min(speedLimit(T, c), Math.sqrt(TR.latAcc / Math.max(k, 1e-4)));
  const acc = idm(c.v, v0, gap, lv);
  c.v = Math.max(0, c.v + acc * dt);
  c.brake = acc < -1 || c.v < 0.4;
  c.s = (c.s + c.v * dt + L) % L;
  // Lane change round a slow or stopped car (never to dodge a red light).
  c.lc -= dt;
  if (!stopLine && !queue && gap < 24 && lv < v0 * 0.6 && c.lc <= 0 && nl > 1) {
    const tryLanes = c.lane === 0 ? [1] : c.lane === nl - 1 ? [nl - 2] : rand(tf) < 0.5 ? [c.lane - 1, c.lane + 1] : [c.lane + 1, c.lane - 1];
    for (const ln of tryLanes) {
      const d = laneD(o.w, ln);
      if (all.every((b) => b.ref === c || Math.abs(b.d - d) > (b.wid + c.wid) / 2 + 0.4 || Math.abs(wrap(b.s - c.s, L)) > 12 + c.v * 0.6)) {
        c.lane = ln;
        c.lc = 4;
        break;
      }
    }
    if (c.lc <= 0) c.lc = 0.5;
  } else if (nl > 2 && c.lane === nl - 1 && c.lc <= 0 && !stopLine) {
    // Keep right: leave the passing lane once the lane to the right is clear.
    const d = laneD(o.w, nl - 2);
    if (all.every((b) => b.ref === c || Math.abs(b.d - d) > (b.wid + c.wid) / 2 + 0.4 || Math.abs(wrap(b.s - c.s, L)) > 12 + c.v * 0.6)) {
      c.lane = nl - 2;
      c.lc = 4;
    } else c.lc = 0.7;
  }
  const want = laneD(o.w, c.lane),
    dd = Math.max(-TR.laneMove * dt, Math.min(TR.laneMove * dt, want - c.d));
  c.d += dd;
  pose(tf, c, dd / dt);
}

// Cross cars move along the junction's cross street (the route normal), driving on the right.
function crossPose(tf, c) {
  const j = tf.j[c.j],
    hx = j.nx * c.dir,
    hz = j.nz * c.dir;
  // right of the heading h is -left = (-hz, hx)
  c.x = j.x + hx * c.a - hz * Math.abs(c.lat);
  c.z = j.z + hz * c.a + hx * Math.abs(c.lat);
  c.y = j.y;
  c.yaw = Math.atan2(hx, hz);
  c.vx = hx * c.v;
  c.vz = hz * c.v;
  const rx = c.x - j.x,
    rz = c.z - j.z;
  c.s = (j.s + rx * j.tx + rz * j.tz + tf.track.length) % tf.track.length;
  c.d = rx * j.nx + rz * j.nz;
}
function stepCross(tf, c, all, lights, dt) {
  const j = tf.j[c.j],
    hx = j.nx * c.dir,
    hz = j.nz * c.dir;
  const sx = -hz,
    sz = hx; // right
  let gap = Infinity,
    lv = 0;
  for (const b of all) {
    if (b.ref === c) continue;
    const rx = b.x - j.x,
      rz = b.z - j.z;
    const along = rx * hx + rz * hz,
      side = rx * sx + rz * sz - Math.abs(c.lat);
    if (along <= c.a || along - c.a > 80 || Math.abs(side) > (b.wid + c.wid) / 2 + 0.4) continue;
    const g = along - c.a - (b.len + c.len) / 2;
    if (g < gap) (gap = g), (lv = Math.max(0, b.vx * hx + b.vz * hz));
  }
  const li = lights[c.j].cross;
  if (li !== "g") {
    const ds = -(j.w + j.r + 1.5) - c.a - c.len / 2;
    if (ds > -0.5 && !(li === "y" && (c.v * c.v) / (2 * TR.decel) > ds - 1) && ds < gap) (gap = Math.max(0.05, ds)), (lv = 0);
  }
  const acc = idm(c.v, TR.crossSpeed * c.mood, gap, lv);
  c.v = Math.max(0, c.v + acc * dt);
  c.brake = acc < -1 || c.v < 0.4;
  c.a += c.v * dt;
  if (c.a > TR.crossGone) c.gone = true;
  else crossPose(tf, c);
}

// A wreck slides and spins to a stop. It stays inside the road: the route corridor or a junction's cross street.
function inside(tf, x, z, c) {
  const q = project(tf.track, x, z, c.hint ?? -1);
  c.hint = q.i;
  if (Math.abs(q.d) <= q.w + q.r - c.wid / 2) return q;
  for (const j of tf.j) {
    const rx = x - j.x,
      rz = z - j.z;
    if (Math.abs(rx * j.tx + rz * j.tz) <= TR.crossW + TR.crossWalk - c.wid / 2 && Math.abs(rx * j.nx + rz * j.nz) < TR.crossReach) return q;
  }
  return null;
}
function stepWreck(tf, c, race, dt) {
  const w = c.wreck;
  const sp = Math.hypot(c.vx, c.vz);
  const k = sp > 0 ? Math.max(0, sp - TR.wreckDrag * dt) / sp : 0;
  c.vx *= k;
  c.vz *= k;
  w.r *= Math.exp(-2.4 * dt);
  const nx = c.x + c.vx * dt,
    nz = c.z + c.vz * dt;
  const q = inside(tf, nx, nz, c);
  if (q) {
    c.x = nx;
    c.z = nz;
    c.y = q.y;
    c.s = q.s;
    c.d = q.d;
  } else {
    c.vx *= -0.3;
    c.vz *= -0.3;
    w.r *= 0.5;
  }
  c.yaw += w.r * dt;
  c.v = 0;
  c.brake = true;
  w.t = sp < 0.4 ? w.t + dt : 0;
}

// Circles along a body: [x, z, r] front and back.
function circles(x, z, yaw, len, wid) {
  const off = Math.max(0, len / 2 - wid / 2),
    fx = Math.sin(yaw),
    fz = Math.cos(yaw);
  return [
    [x + fx * off, z + fz * off, wid / 2 + 0.05, off],
    [x - fx * off, z - fz * off, wid / 2 + 0.05, -off],
  ];
}
function wreck(c, vx, vz, spin) {
  if (!c.wreck) c.wreck = { r: 0, t: 0 };
  c.vx = vx;
  c.vz = vz;
  c.wreck.r += spin;
  c.wreck.t = 0;
  c.v = 0;
  c.brake = true;
}
// A sliding wreck that hits another civilian car knocks it loose too (pile-ups).
function wreckChains(tf) {
  const cs = tf.cars;
  for (const a of cs) {
    if (a.gone || !a.wreck || a.vx * a.vx + a.vz * a.vz < 4) continue;
    for (const b of cs) {
      if (b === a || b.gone || (a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 49) continue;
      for (const pa of circles(a.x, a.z, a.yaw, a.len, a.wid))
        for (const pb of circles(b.x, b.z, b.yaw, b.len, b.wid)) {
          const dx = pb[0] - pa[0],
            dz = pb[1] - pa[1],
            d = Math.hypot(dx, dz);
          if (d >= pa[2] + pb[2] || d < 1e-4) continue;
          const nx = dx / d,
            nz = dz / d;
          const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
          if (rel >= 0) continue;
          const j = -rel * 0.6;
          wreck(b, b.vx + nx * j, b.vz + nz * j, Math.sign(pb[3] || 1) * j * 0.08);
          a.vx -= nx * j;
          a.vz -= nz * j;
          const push = (pa[2] + pb[2] - d) / 2;
          b.x += nx * push;
          b.z += nz * push;
          a.x -= nx * push;
          a.z -= nz * push;
        }
    }
  }
}

/** Racers against civilian cars. A hard hit turns the civilian into a sliding wreck; the racer loses some speed. */
export function trafficContacts(race, ev) {
  const tf = race.traffic;
  if (!tf) return;
  for (const r of race.racers) {
    if (r.out !== null) continue;
    const a = r.car,
      rig = a.body === "rig";
    if (a.trailer) trailerContacts(race, r, ev);
    for (const c of tf.cars) {
      if (c.gone || (a.x - c.x) ** 2 + (a.z - c.z) ** 2 > (rig ? 100 : 64)) continue;
      let hit = false;
      for (const pa of circles(a.x, a.z, a.yaw, rig ? 6.4 : 4.4, rig ? 2.5 : 2.1))
        for (const pb of circles(c.x, c.z, c.yaw, c.len, c.wid)) {
          const dx = pb[0] - pa[0],
            dz = pb[1] - pa[1],
            d = Math.hypot(dx, dz);
          if (d >= pa[2] + pb[2] || d < 1e-4) continue;
          const nx = dx / d,
            nz = dz / d,
            push = pa[2] + pb[2] - d;
          a.x -= nx * push * 0.35;
          a.z -= nz * push * 0.35;
          c.x += nx * push * 0.65;
          c.z += nz * push * 0.65;
          const rel = (c.vx - a.vx) * nx + (c.vz - a.vz) * nz;
          if (rel < 0) {
            const close = -rel;
            a.vx -= nx * close * TR.hitRacer;
            a.vz -= nz * close * TR.hitRacer;
            const sy = Math.sin(a.yaw),
              cy = Math.cos(a.yaw);
            a.u = sy * a.vx + cy * a.vz;
            a.v = cy * a.vx - sy * a.vz;
            a.r += pa[3] * close * 0.012;
            if (close > TR.hitWreck || c.wreck) wreck(c, c.vx + nx * close * TR.hitCar, c.vz + nz * close * TR.hitCar, Math.sign(pb[3] || 1) * close * 0.09);
            if (!hit) {
              r.touched = race.clock;
              if (close > 2) ev.push({ type: "bump", speed: close, x: (pa[0] + pb[0]) / 2, z: (pa[1] + pb[1]) / 2, y: a.y, player: r.player, traffic: true });
              if (r.player && close > 8) {
                tf.crashes++;
                ev.push({ type: "crash", player: true, speed: close });
                if (a.drift.on) (a.drift.on = false), (a.drift.combo = 0), ev.push({ type: "driftLost" });
              }
            }
          } else if (!c.wreck && c.kind === 0) {
            // a gentle shove moves the civilian over in its lane instead
            const p = pointAt(race.track, c.s, 0);
            c.d += (nx * p.nx + nz * p.nz) * push * 0.65;
          }
          hit = true;
        }
    }
  }
}

// Long Haul: the trailer is kinematic (it follows the cab), so a civilian car that touches it is pushed clear, and a
// hard touch turns it into a wreck. The rig itself is not slowed by it (a loaded trailer outweighs a car).
function trailerContacts(race, r, ev) {
  const tf = race.traffic,
    t = r.car.trailer,
    fx = Math.sin(t.yaw),
    fz = Math.cos(t.yaw),
    half = t.len / 2 - t.wid / 2,
    rad = t.wid / 2 + 0.05;
  const vx = r.car.vx,
    vz = r.car.vz; // the trailer moves (nearly) with the cab
  for (const c of tf.cars) {
    if (c.gone || (t.x - c.x) ** 2 + (t.z - c.z) ** 2 > (t.len / 2 + 5) ** 2) continue;
    let hit = false;
    for (let k = 0; k <= 4 && !hit; k++) {
      const along = -half + (2 * half * k) / 4,
        px = t.x + fx * along,
        pz = t.z + fz * along;
      for (const pb of circles(c.x, c.z, c.yaw, c.len, c.wid)) {
        const dx = pb[0] - px,
          dz = pb[1] - pz,
          d = Math.hypot(dx, dz);
        if (d >= rad + pb[2] || d < 1e-4) continue;
        const nx = dx / d,
          nz = dz / d,
          push = rad + pb[2] - d;
        c.x += nx * push;
        c.z += nz * push;
        const close = -((c.vx - vx) * nx + (c.vz - vz) * nz);
        if (close > TR.hitWreck || c.wreck) wreck(c, c.vx + nx * Math.max(close, 1) * TR.hitCar, c.vz + nz * Math.max(close, 1) * TR.hitCar, Math.sign(pb[3] || 1) * Math.max(close, 1) * 0.09);
        else if (c.kind === 0) {
          const p = pointAt(race.track, c.s, 0);
          c.d += (nx * p.nx + nz * p.nz) * push;
        }
        if (close > 2) {
          r.touched = race.clock;
          // who closed the gap: the rig swinging into the car, or the car driving into the trailer
          const theirs = -(c.vx * nx + c.vz * nz) > vx * nx + vz * nz;
          ev.push({ type: "bump", speed: close, x: (px + pb[0]) / 2, z: (pz + pb[1]) / 2, y: r.car.y, player: r.player, traffic: true, trailer: true, theirs });
        }
        hit = true;
        break;
      }
    }
  }
}

/** Civilians near racer r as "others" for the AI drivers (lane changes and braking for slow traffic). */
export function trafficOthers(race, r) {
  const tf = race.traffic;
  if (!tf || !r.car.track) return [];
  const L = race.track.length,
    s = r.car.track.s,
    out = [];
  for (const c of tf.cars) {
    if (c.gone) continue;
    const ds = wrap(c.s - s, L);
    if (ds > -6 && ds < 70 && Math.abs(c.d) < c.wid + 10) out.push({ car: { track: { d: c.d } }, progress: r.progress + ds, v: c.wreck ? 0 : c.kind === 0 ? c.v : 0 });
  }
  return out;
}
