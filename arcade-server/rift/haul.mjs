// Long Haul: a delivery shift in the RIG on a route with lay-by stops (tracks.mjs ROUTES). Pick up at one stop, drive to
// the next one on your sheet, park on its pad, unload and load the next job. Cargo condition drops with hard cornering,
// harsh braking, hits, trailer scrapes and jackknifes; speed cameras and red lights cost fines. The trailer follows the
// fifth wheel kinematically (a tractrix: its axle only ever moves along its own heading).
// Pure and deterministic like race.mjs: stepHaul runs inside every fixed race step; jobs come from a seeded generator.
import { STEP, HAUL, RIG } from "./config.mjs";
import { project, pointAt } from "./track.mjs";
import { drive } from "./ai.mjs";
import { lightAt } from "./traffic.mjs";
const TRAFFIC_FN = { lightAt };

/** Cargo types: tonnes (adds weight), fragility (damage multiplier), pay rate, rush (deadline multiplier, < 1 = tight). */
export const CARGO = {
  parcels: { id: "parcels", name: "Parcels", tons: 3, frag: 1, pay: 1, rush: 1 },
  produce: { id: "produce", name: "Fresh produce", tons: 5, frag: 1.2, pay: 1.15, rush: 0.85 },
  glass: { id: "glass", name: "Glassware", tons: 2, frag: 2.4, pay: 1.6, rush: 1 },
  furniture: { id: "furniture", name: "Furniture", tons: 4, frag: 1.3, pay: 1.2, rush: 1 },
  medical: { id: "medical", name: "Medical supplies", tons: 2, frag: 1.5, pay: 1.5, rush: 0.8 },
  steel: { id: "steel", name: "Steel beams", tons: 8, frag: 0.35, pay: 1.1, rush: 1.1 },
  feed: { id: "feed", name: "Hay and feed", tons: 6, frag: 0.5, pay: 0.9, rush: 1.1 },
  stone: { id: "stone", name: "Cut stone", tons: 8, frag: 0.6, pay: 1.15, rush: 1.1 },
};
// What each kind of stop sends out.
const SENDS = {
  depot: ["parcels", "furniture", "medical", "glass"],
  stop: ["parcels", "produce", "glass"],
  ranch: ["feed", "produce"],
  quarry: ["stone", "steel"],
  diner: ["produce", "parcels"],
};

export const MODE = {
  name: "Long Haul",
  blurb: "Drive a big rig on the interstate. Pick up, deliver, park on the pad. Corner gently: the cargo can shift. Speed cameras and red lights cost you.",
  rivals: 0,
  laps: 99,
};

function rand(st) {
  st.seed = (st.seed + 0x6d2b79f5) >>> 0;
  let t = st.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const wrap = (d, L) => ((((d + L / 2) % L) + L) % L) - L / 2;
const fwd = (a, b, L) => (((b - a) % L) + L) % L; // distance driving forward from a to b

/** Stops of a route, in driving order (s along the lap). */
export function routeStops(track) {
  return (track.def?.stops ?? []).map((st) => ({ ...st, s: project(track, st.x, st.z).s })).sort((a, b) => a.s - b.s);
}
/** Speed cameras of a route: s along the lap and the limit (km/h). */
export function routeCams(track) {
  return (track.def?.cams ?? []).map((c) => ({ ...c, s: project(track, c.x, c.z).s })).sort((a, b) => a.s - b.s);
}
/** Posted limit (km/h) at a track sample: town streets are slow, the rest is open road. */
export const limitAt = (o) => (o.w < 8.5 && o.y < 0.6 ? HAUL.limitTown : HAUL.limitRoad);

// Reference driving time from s for dist metres: town streets at refTown, the open road at refSpeed.
function driveTime(track, s0, dist) {
  let t = 0;
  for (let a = 0; a < dist; a += 10) {
    const o = track.samples[Math.floor(((s0 + a) % track.length) / track.step) % track.count];
    t += Math.min(10, dist - a) / (limitAt(o) === HAUL.limitTown ? HAUL.refTown : HAUL.refSpeed);
  }
  return t;
}

/** The shift's jobs: a chain from the depot, each one to a stop one or two ahead. Same seed = same sheet. */
export function makeJobs(track, seed = 1, count = HAUL.jobs) {
  const stops = routeStops(track),
    L = track.length,
    st = { seed: seed >>> 0 };
  if (stops.length < 2) return [];
  let at = Math.max(0, stops.findIndex((s) => s.kind === "depot"));
  const jobs = [];
  for (let k = 0; k < count; k++) {
    const hop = stops.length > 2 && rand(st) < 0.45 ? 2 : 1,
      to = (at + hop) % stops.length;
    const list = SENDS[stops[at].kind] ?? SENDS.stop,
      cargo = CARGO[list[Math.floor(rand(st) * list.length)]];
    const dist = fwd(stops[at].s, stops[to].s, L) || L;
    const time = Math.round(driveTime(track, stops[at].s, dist) * cargo.rush + HAUL.grace);
    jobs.push({ from: at, to, cargo: cargo.id, dist, time, base: Math.round((dist / 1000) * HAUL.payKm * cargo.pay) });
    at = to;
  }
  return jobs;
}
/** Best possible pay for a sheet (every job on time, untouched cargo): the yardstick for the shift's stars. */
export const maxPay = (jobs) => jobs.reduce((a, j) => a + Math.round(j.base * (1 + HAUL.onTime)), 0);
/** Stars for a finished shift: 1 = every job delivered, 2 = 60% of the best pay, 3 = 85%. */
export function shiftStars(m) {
  if (!m || m.delivered < m.jobs.length) return 0;
  const best = maxPay(m.jobs);
  return m.score >= best * 0.85 ? 3 : m.score >= best * 0.6 ? 2 : 1;
}

/** Where the rig starts: parked on the depot's pad, facing along the road. */
export function haulGrid(track) {
  const stops = routeStops(track),
    dep = stops.find((s) => s.kind === "depot") ?? stops[0];
  if (!dep) return null;
  const o = track.samples[Math.round(dep.s / track.step) % track.count];
  return { s: dep.s + 6, d: -(o.w + 4.6) };
}

/** Mode state for makeRace (race.mode). opts: { seed, jobs } */
export function setupHaul(race, opts = {}) {
  const T = race.track;
  const m = {
    kind: "haul",
    over: false,
    win: null,
    score: 0,
    time: 0,
    seed: opts.seed ?? 1,
    stops: routeStops(T),
    cams: routeCams(T),
    jobs: makeJobs(T, opts.seed ?? 1, opts.jobs ?? HAUL.jobs),
    job: 0,
    phase: "drive", // drive -> dock -> (next job) drive ... -> done
    started: 0, // race clock when the current job's cargo was loaded
    arrived: null, // race clock when the rig first stopped on the target pad
    dock: 0, // seconds parked on the pad
    cond: 100, // cargo condition %
    log: [], // finished jobs: { cargo, pay, cond, late, base }
    fines: [], // { kind: "camera" | "red", amount, kmh?, limit? }
    fined: 0,
    delivered: 0,
    onTime: 0,
    distance: 0, // metres driven with cargo aboard
    jackknifes: 0,
    scrapes: 0,
    lost: { driving: 0, wall: 0, hit: 0, scrape: 0, jackknife: 0 }, // condition % lost to each cause (whole shift)
    shifting: false, // the cargo is being thrown about right now (HUD warning)
    scraping: false,
    angle: 0, // articulation angle (rad), + = cab turned toward its +x
    near: Infinity, // metres to the target pad (forward)
    docked: false,
    lastS: null,
    trailer: null,
  };
  const c = race.player.car;
  // the cab starts straight in front of its trailer
  const hx = c.x - Math.sin(c.yaw) * HAUL.hitch,
    hz = c.z - Math.cos(c.yaw) * HAUL.hitch;
  m.trailer = { hx, hz, ax: hx - Math.sin(c.yaw) * HAUL.trailerAxle, az: hz - Math.cos(c.yaw) * HAUL.trailerAxle, yaw: c.yaw, scrapeT: 0, jk: false };
  load(race, m);
  return m;
}

const job = (m) => m.jobs[m.job];
function load(race, m) {
  const j = job(m),
    c = race.player.car;
  m.cond = 100;
  m.started = race.clock < 0 ? 0 : race.clock;
  m.arrived = null;
  m.dock = 0;
  m.phase = "drive";
  // the load's weight goes on the rig
  const extra = j ? CARGO[j.cargo].tons * HAUL.cargoMass : 0;
  c.spec = { ...c.spec, mass: RIG.mass + extra, inertia: RIG.inertia * (1 + extra / RIG.mass) };
}

/** Trailer pose: the fifth wheel is pulled by the cab, the axle follows it (no sideways slip). */
function stepTrailer(c, tr) {
  const hx = c.x - Math.sin(c.yaw) * HAUL.hitch,
    hz = c.z - Math.cos(c.yaw) * HAUL.hitch;
  let dx = hx - tr.ax,
    dz = hz - tr.az;
  let yaw = Math.atan2(dx, dz);
  // the cab can only fold so far round the trailer
  let ang = Math.atan2(Math.sin(c.yaw - yaw), Math.cos(c.yaw - yaw));
  if (Math.abs(ang) > HAUL.maxAngle) {
    yaw = c.yaw - Math.sign(ang) * HAUL.maxAngle;
    ang = Math.sign(ang) * HAUL.maxAngle;
  }
  tr.yaw = yaw;
  tr.hx = hx;
  tr.hz = hz;
  tr.ax = hx - Math.sin(yaw) * HAUL.trailerAxle;
  tr.az = hz - Math.cos(yaw) * HAUL.trailerAxle;
  return ang;
}

/** After a reset (R): the trailer is put straight behind the cab again. */
export function rehitch(race) {
  const m = race.mode,
    c = race.player.car;
  if (m?.kind !== "haul") return;
  const hx = c.x - Math.sin(c.yaw) * HAUL.hitch,
    hz = c.z - Math.cos(c.yaw) * HAUL.hitch;
  Object.assign(m.trailer, { hx, hz, ax: hx - Math.sin(c.yaw) * HAUL.trailerAxle, az: hz - Math.cos(c.yaw) * HAUL.trailerAxle, yaw: c.yaw, jk: false });
}

/** Trailer box: centre, length, width (for traffic contact and the renderer). */
export function trailerBox(tr) {
  const fx = Math.sin(tr.yaw),
    fz = Math.cos(tr.yaw);
  const front = HAUL.trailerFront,
    back = HAUL.trailerAxle + HAUL.trailerRear,
    len = front + back,
    mid = (front - back) / 2; // from the kingpin, along the trailer
  return { x: tr.hx + fx * mid, z: tr.hz + fz * mid, yaw: tr.yaw, len, wid: HAUL.trailerHalfW * 2 };
}

/** Is the rig parked on stop k's pad? */
export function inBay(race, m, k) {
  const c = race.player.car,
    p = c.track,
    bay = m.stops[k];
  if (!p || !bay) return false;
  const along = wrap(p.s - bay.s, race.track.length);
  return along > -HAUL.bayBack && along < HAUL.bayFwd && p.d < -(p.w + HAUL.bayIn);
}

/** One fixed step of the shift. `from` = index in ev where this step's events start. */
export function stepHaul(race, ev, from) {
  const m = race.mode,
    P = race.player,
    c = P.car,
    T = race.track,
    L = T.length;
  if (!c.track) return;
  // the trailer always follows (also on the line and after the shift)
  const ang = stepTrailer(c, m.trailer);
  m.angle = ang;
  const tb = trailerBox(m.trailer);
  const tq = project(T, tb.x, tb.z, c.hint);
  // traffic treats it as part of the player's rig; a trailer at an angle blocks more of the road than its own width
  const rel = Math.abs(Math.sin(tb.yaw) * tq.nx + Math.cos(tb.yaw) * tq.nz);
  c.trailer = { ...tb, s: tq.s, d: tq.d, span: Math.min(tb.len, rel * tb.len + tb.wid) };
  c.boost = 0; // no nitro on a truck
  if (m.over || race.phase === "countdown") {
    m.lastS = c.track.s;
    return;
  }
  m.time = race.clock;
  const j = job(m),
    cargo = j ? CARGO[j.cargo] : null,
    frag = cargo?.frag ?? 1,
    speed = Math.hypot(c.u, c.v),
    carrying = m.phase === "drive" || m.phase === "dock";
  const hurt = (pct, why) => {
    if (!carrying || m.cond <= 0 || pct <= 0) return;
    const was = m.cond;
    m.cond = Math.max(0, m.cond - pct * frag);
    m.lost[why] += was - m.cond;
    if (was > 0 && m.cond === 0) ev.push({ type: "haulRuined", player: true, cargo: cargo.id, why });
  };

  // Hits and fines from this step's events.
  for (let i = from; i < ev.length; i++) {
    const e = ev[i];
    if (!e.player) continue;
    if (e.type === "wall") hurt(HAUL.wallDmg * Math.max(0, e.speed - 1.5), "wall");
    else if (e.type === "bump") hurt(HAUL.hitDmg * e.speed * (e.theirs ? HAUL.theirFault : 1), "hit");
    else if (e.type === "redLight") fine(m, ev, { kind: "red", amount: HAUL.redFine });
  }
  // Driving style: the load shifts in hard corners and under harsh braking.
  const lat = Math.abs(c.ay),
    brk = -c.ax;
  const over = Math.max(0, lat - HAUL.latOk) * HAUL.latDmg + Math.max(0, brk - HAUL.brakeOk) * HAUL.brakeDmg;
  hurt(over * STEP, "driving");
  const shifting = carrying && over > 0.4 && speed > 3;
  if (shifting && !m.shifting) ev.push({ type: "haulShift", player: true });
  m.shifting = shifting;
  // Jackknife: folding the rig past the limit at speed.
  const tr = m.trailer;
  if (!tr.jk && Math.abs(ang) > HAUL.jackknife && speed > 2.5) {
    tr.jk = true;
    m.jackknifes++;
    hurt(HAUL.jackknifeDmg, "jackknife");
    ev.push({ type: "jackknife", player: true });
  } else if (tr.jk && Math.abs(ang) < 0.6) tr.jk = false;
  // Trailer against the walls (checked at 30 Hz: both rear corners and the middle of each side).
  if (Math.round(race.clock / STEP) % 4 === 0) {
    const fx = Math.sin(tr.yaw),
      fz = Math.cos(tr.yaw),
      nx = fz,
      nz = -fx;
    let scrape = false;
    for (const along of [-(HAUL.trailerAxle + HAUL.trailerRear), -HAUL.trailerAxle * 0.5])
      for (const side of [-1, 1]) {
        const x = tr.hx + fx * along + nx * side * HAUL.trailerHalfW,
          z = tr.hz + fz * along + nz * side * HAUL.trailerHalfW;
        const q = project(T, x, z, c.hint);
        if (Math.abs(q.d) > q.w + q.r - 0.05) scrape = true;
      }
    if (scrape && !m.scraping) {
      m.scrapes++;
      ev.push({ type: "trailerScrape", player: true, x: tb.x, z: tb.z, y: c.y });
    }
    if (scrape) hurt(HAUL.scrapeDmg * STEP * 4, "scrape");
    m.scraping = scrape;
  }
  // Speed cameras: flash when the cab passes one over the limit.
  const s = c.track.s;
  if (m.lastS !== null && Math.abs(s - m.lastS) < 30)
    for (const cam of m.cams) {
      const a = wrap(m.lastS - cam.s, L),
        b = wrap(s - cam.s, L);
      if (a < 0 && b >= 0) {
        const kmh = Math.round(speed * 3.6);
        if (kmh > cam.limit + HAUL.camTolerance) fine(m, ev, { kind: "camera", amount: HAUL.camFine, kmh, limit: cam.limit });
        else ev.push({ type: "speedCam", player: true, ok: true, kmh, limit: cam.limit });
      }
    }
  if (carrying && m.lastS !== null) m.distance += Math.max(0, wrap(s - m.lastS, L));
  m.lastS = s;
  if (!j) return;

  // The target pad: how far, are we on it, are we stopped.
  const bay = m.stops[j.to];
  m.near = fwd(s, bay.s, L);
  if (m.near > L - HAUL.bayBack - 5) m.near = 0; // just past its centre: still on the pad
  const on = inBay(race, m, j.to),
    trailerIn = Math.abs(wrap(c.trailer.s - bay.s, L)) < 60 && c.trailer.d < -(T.samples[tq.i].w - 0.3);
  m.docked = on && trailerIn && speed < HAUL.stopSpeed;
  if (m.phase === "drive" && m.docked) {
    m.phase = "dock";
    m.arrived = race.clock;
    ev.push({ type: "haulDock", player: true, stop: bay.id });
  }
  if (m.phase === "dock") {
    if (m.docked) m.dock += STEP;
    else if (!on) {
      // drove off the pad before the paperwork was done: carry on to it again
      m.phase = "drive";
      m.dock = 0;
      ev.push({ type: "haulUndock", player: true });
    }
    if (m.dock >= HAUL.dockTime) deliver(race, m, ev);
  }
}

function fine(m, ev, f) {
  m.fines.push(f);
  m.fined += f.amount;
  m.score -= f.amount;
  ev.push({ type: f.kind === "camera" ? "speedCam" : "haulFine", player: true, ok: false, ...f });
}

function deliver(race, m, ev) {
  const j = job(m),
    took = m.arrived - m.started,
    late = Math.max(0, took - j.time);
  const condF = m.cond <= 0 ? 0 : 0.25 + 0.75 * (m.cond / 100);
  const timeF = late > 0 ? Math.max(HAUL.lateFloor, 1 - late * HAUL.latePer) : 1 + HAUL.onTime;
  const pay = Math.round(j.base * condF * timeF);
  m.score += pay;
  m.delivered++;
  if (late === 0) m.onTime++;
  m.log.push({ cargo: j.cargo, to: m.stops[j.to].name, pay, base: j.base, cond: Math.round(m.cond), late: Math.round(late), took: Math.round(took) });
  ev.push({ type: "haulDelivered", player: true, pay, cond: Math.round(m.cond), late: Math.round(late), stop: m.stops[j.to].id, job: m.job });
  m.job++;
  if (m.job >= m.jobs.length) {
    m.phase = "done";
    m.over = true;
    m.win = true;
    m.score = Math.max(0, m.score);
    const p = race.player;
    if (p.finished === null) p.finished = race.clock;
    ev.push({ type: "modeEnd", player: true, kind: "haul", win: true, score: m.score });
    return;
  }
  load(race, m);
  ev.push({ type: "haulLoaded", player: true, cargo: job(m).cargo, job: m.job });
}

/** Seconds left on the current job's deadline (negative = late). */
export const timeLeft = (race) => {
  const m = race.mode,
    j = m && job(m);
  if (!j || m.phase === "done") return 0;
  return j.time - ((m.arrived ?? race.clock) - m.started);
};

/** A test/dev driver for the rig (a calm professional): holds a lane, follows traffic, stops for red lights, keeps under
 *  the limit, eases round corners, pulls onto each pad and stops there. driver = makeDriver({ pace: 1, lane: 0 }). */
export function haulPilot(race, driver) {
  const m = race.mode,
    P = race.player,
    c = P.car,
    T = race.track,
    L = T.length;
  if (!c.track) return { throttle: 0, brake: 0, steer: 0 };
  const j = m && !m.over ? job(m) : null;
  const p = c.track,
    o = T.samples[p.i];
  let lane = -(o.w - 1.9 - (o.w > 8.5 ? 3.75 : 0)), // second lane from the right on the open road, the right lane in town
    stopAt = Infinity;
  if (j) {
    const bay = m.stops[j.to],
      ahead = fwd(p.s, bay.s, L),
      ow = T.samples[Math.round(bay.s / T.step) % T.count].w;
    const onPad = m.phase === "dock" || ahead > L - HAUL.bayBack;
    if (onPad || ahead < 260) stopAt = onPad ? 0 : ahead + 6;
    if (onPad || ahead < 70) {
      // onto the pad only where it has opened up (never into the barrier before the lay-by)
      const q = T.samples[Math.round((p.s + 10) / T.step) % T.count];
      lane = Math.max(-(ow + 4.6), -(q.w + q.r - 2));
    }
  }
  // a stopped car or wreck ahead in our lane: pick the lane with the longest clear run (go round it)
  if (race.traffic && stopAt === Infinity) {
    const clear = (d) => {
      let run = 200;
      for (const q of race.traffic.cars) {
        if (q.gone) continue;
        const ah = wrap(q.s - p.s, L);
        if (ah > -8 && ah < run && Math.abs(q.d - d) < 2.6 && (q.wreck || q.v < 3)) run = Math.max(0, ah);
      }
      return run;
    };
    if (clear(lane) < 60) {
      let best = lane,
        bestRun = clear(lane);
      for (let k = 0; k < Math.floor((2 * o.w) / 3.75 + 0.05); k++) {
        const d = -o.w + 3.75 * (k + 0.5),
          run = clear(d) - Math.abs(d - lane) * 2;
        if (run > bestRun + 10) (best = d), (bestRun = run);
      }
      driver.around = { lane: best, until: race.clock + 4 };
    }
    if (driver.around && race.clock < driver.around.until) lane = driver.around.lane;
  }
  // ease across to the wanted lane (a lane change, not a swerve)
  driver.lat ??= p.d;
  driver.lat += Math.max(-1.2 * STEP * 2, Math.min(1.2 * STEP * 2, lane - driver.lat));
  driver.lane = driver.home = driver.lat;
  driver.laneT = 0;
  const inp = drive(driver, c, P.progress, T, [], 0);
  // speed: the limit, slower for curves ahead, and a stopping curve for the pad, red lights and the car in front
  let want = limitAt(o) / 3.6 - 1.5;
  for (let a = 0; a <= 160; a += 10) {
    const k = Math.abs(T.samples[Math.round((p.s + a) / T.step) % T.count].k);
    want = Math.min(want, Math.sqrt((HAUL.latOk * 0.75) / Math.max(k, 1e-4)) + a * 0.05);
  }
  const stopCurve = (dist) => Math.sqrt(2 * 1.6 * Math.max(0, dist));
  if (race.traffic) {
    const { lightAt } = TRAFFIC_FN;
    for (const jn of race.traffic.j) {
      const ahead = fwd(p.s, jn.s - 13, L);
      if (ahead > 120 || ahead < 0.5) continue;
      const li = lightAt(jn, race.clock).route;
      if (li === "r" || (li === "y" && ahead > (c.u * c.u) / 6 + 4)) want = Math.min(want, stopCurve(ahead - 6));
    }
    for (const q of race.traffic.cars) {
      if (q.gone) continue;
      const ahead = wrap(q.s - p.s, L);
      if (ahead < 2 || ahead > 70 || Math.abs(q.d - driver.lat) > 2.6) continue;
      want = Math.min(want, (q.wreck ? 0 : q.v) + Math.max(0, ahead - 14) * 0.35);
    }
  }
  if (stopAt < Infinity) want = Math.min(want, stopCurve(stopAt - 2), stopAt < 90 ? 9 : Infinity);
  const u = c.u;
  let throttle = 0,
    brake = 0;
  if (m?.phase === "dock" || stopAt < 2.5) brake = u > 0.4 ? 1 : 0; // hold still (the brake pedal reverses once stopped)
  else if (u < want - 0.5) throttle = Math.min(1, (want - u) / 3 + 0.3);
  else if (u > want + 0.8) brake = Math.min(0.8, (u - want) / 5);
  return { throttle, brake, steer: inp.steer, handbrake: false, boost: false };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sampleAt = (T, s) => T.samples[Math.round((((s % T.length) + T.length) % T.length) / T.step) % T.count];
// Lanes count from the right edge, so a lane held on the open road is still a lane where the road narrows into town.
function laneFromEdge(o, d) {
  const n = Math.max(1, Math.floor((2 * o.w) / 3.75 + 0.05)),
    k = clamp(Math.floor((d + o.w) / 3.75), 0, n - 1);
  return 3.75 * (k + 0.5);
}

/**
 * Driving aids for Long Haul, applied to the player's input before stepRace. Pure: `mem` (a plain object owned by the
 * caller) only remembers the lane being held.
 *  aid.steer "strong": hold the lane (pure pursuit on the lane centre); "light": only feed in the bend's curvature;
 *    "off": nothing. Either hands the wheel straight back the moment the driver steers (HAUL.assistLetGo).
 *  aid.cruise: while input.cruise is set (touch auto-gas with no pedal pressed), hold the limit, slow for bends, lower
 *    limits and slower traffic ahead, instead of flooring it. Red lights and the pad stay the driver's job.
 */
export function haulAids(race, input, aid, mem) {
  const m = race.mode,
    c = race.player.car,
    T = race.track,
    p = c.track;
  if (m?.kind !== "haul" || m.over || !p || race.phase !== "racing") return input;
  const out = { ...input },
    u = c.u,
    o = T.samples[p.i],
    user = Math.abs(input.steer);
  if (user > HAUL.assistLetGo || u < 1.5 || m.phase === "dock") {
    mem.hold = null;
    mem.free = race.clock;
  }
  const lock = RIG.maxSteer / (1 + Math.abs(u) / RIG.steerFade),
    L = RIG.a + RIG.b;
  if (aid.steer === "strong" && user <= HAUL.assistLetGo && u >= 1.5 && m.phase !== "dock") {
    if (mem.hold == null && race.clock - (mem.free ?? -1e9) >= HAUL.assistRest) {
      // off the lanes: stay on the line only while pulling in to the stop; anywhere else, merge into the right lane
      const toBay = fwd(p.s, m.stops[job(m).to].s, T.length),
        pulling = toBay < 200 || toBay > T.length - HAUL.bayBack;
      mem.hold = Math.abs(p.d) < o.w - 0.4 ? laneFromEdge(o, p.d) : pulling && p.d < 0 ? p.d + o.w : laneFromEdge(o, clamp(p.d, -o.w, o.w));
    }
    if (mem.hold != null) {
      // a held line off the lanes (a pad, the shoulder) folds back in where the run-off ends
      const s = p.s + HAUL.assistLook + u * HAUL.assistLookV,
        a = sampleAt(T, s),
        q = pointAt(T, s, Math.max(-a.w + mem.hold, -(a.w + a.r) + 2));
      const fx = Math.sin(c.yaw),
        fz = Math.cos(c.yaw),
        dx = q.x - c.x,
        dz = q.z - c.z,
        left = dx * fz - dz * fx,
        ld2 = dx * dx + dz * dz;
      if (dx * fx + dz * fz > 1) out.steer = clamp(input.steer + Math.atan((2 * L * left) / ld2) / lock, -1, 1);
    }
  } else if (aid.steer === "light" && u >= 1.5 && m.phase !== "dock") {
    // the bend a little ahead (the wheel turns in as the cab reaches it), faded out while the driver steers
    const k = sampleAt(T, p.s + 4 + u * 0.3).k,
      w = clamp(1 - user / 0.5, 0, 1);
    out.steer = clamp(input.steer + w * (Math.atan(L * k) / lock), -1, 1);
  }
  if (aid.cruise && input.cruise && !input.brake) {
    let want = limitAt(o) / 3.6 - HAUL.cruiseUnder;
    for (let a = 0; a <= HAUL.cruiseLook; a += 10) {
      const q = sampleAt(T, p.s + a);
      want = Math.min(want, Math.sqrt((HAUL.latOk * HAUL.cruiseLat) / Math.max(Math.abs(q.k), 1e-4)) + a * 0.05); // bends
      want = Math.min(want, Math.sqrt((limitAt(q) / 3.6 - HAUL.cruiseUnder) ** 2 + 2 * 0.8 * a)); // a lower limit ahead
    }
    if (race.traffic)
      for (const q of race.traffic.cars) {
        if (q.gone) continue;
        const ahead = wrap(q.s - p.s, T.length);
        if (ahead < 2 || ahead > 70 || Math.abs(q.d - p.d) > 2.6) continue;
        want = Math.min(want, (q.wreck ? 0 : q.v) + Math.max(0, ahead - 16) * 0.3);
      }
    want = Math.max(0, want);
    out.throttle = u < want - 0.3 ? clamp((want - u) * 0.6, 0.15, 1) : 0;
    out.brake = u > want + 1.5 ? clamp((u - want - 1.5) * 0.12, 0, 0.35) : 0;
    out.cruiseAt = want;
  }
  return out;
}

const NAV_SAY = { left: "left", right: "right" };
/**
 * The dash phone's next direction (pure, for the GPS screen and the spoken directions).
 * Returns { kind, text, dist (m, or null), side, key } where key changes only when the instruction itself changes.
 *  kind: "dock" | "stop" | "turn" | "bend" | "light" | "cam" | "town" | "road" | "done"
 */
export function haulNav(race) {
  const m = race.mode,
    c = race.player.car,
    T = race.track,
    p = c.track,
    L = T.length;
  if (m?.kind !== "haul" || !p) return { kind: "road", text: "Follow the road", dist: null, key: "road" };
  if (m.over || m.phase === "done") return { kind: "done", text: "Shift over", dist: null, key: "done" };
  const j = job(m),
    bay = m.stops[j.to];
  if (m.phase === "dock") return { kind: "dock", text: "Stopped on the pad · unloading", dist: null, key: "dock" };
  const toBay = fwd(p.s, bay.s, L),
    onPad = toBay > L - HAUL.bayBack;
  if (onPad || toBay < 160) return { kind: "stop", side: "right", text: onPad ? "Pull onto the pad and stop" : "Stop on the right · slow down", dist: onPad ? 0 : toBay, key: "stop:" + j.to + (onPad ? ":pad" : "") };
  const cands = [];
  // bends: the first stretch ahead tighter than a 120 m radius, sized by how far it turns
  const g0 = (s0) => s0 - (p.s % s0); // scan on a fixed grid along the road, so a bend keeps its key as we approach
  for (let a = g0(10); a < 520; a += 10) {
    const k = sampleAt(T, p.s + a).k;
    if (Math.abs(k) < 1 / 120) continue;
    let turn = 0,
      b = a;
    for (; b < a + 220; b += 5) {
      const q = sampleAt(T, p.s + b).k;
      if (Math.abs(q) < 1 / 200 || Math.sign(q) !== Math.sign(k)) break;
      turn += q * 5;
    }
    const side = k > 0 ? "left" : "right",
      deg = Math.abs(turn) * (180 / Math.PI);
    if (deg < 20) {
      a = b;
      continue;
    }
    const sharp = Math.abs(k) > 1 / 45;
    cands.push(
      deg > 65 && b - a < 90
        ? { kind: "turn", side, dist: a, text: `Turn ${NAV_SAY[side]}`, key: "turn:" + Math.round((p.s + a) / 20) }
        : { kind: "bend", side, dist: a, text: `${sharp ? "Sharp bend" : "Bend"} ${NAV_SAY[side]}`, key: "bend:" + Math.round((p.s + a) / 20) },
    );
    break;
  }
  // a lower limit ahead (the road into town)
  const here = limitAt(T.samples[p.i]);
  for (let a = g0(20); a < 500; a += 20)
    if (limitAt(sampleAt(T, p.s + a)) < here) {
      cands.push({ kind: "town", dist: a, limit: limitAt(sampleAt(T, p.s + a)), text: "Town ahead · slow down", key: "town:" + Math.round((p.s + a) / 100) });
      break;
    }
  for (const cam of m.cams ?? []) {
    const a = fwd(p.s, cam.s, L);
    if (a < 400) cands.push({ kind: "cam", dist: a, limit: cam.limit, text: "Speed camera", key: "cam:" + Math.round(cam.s) });
  }
  if (race.traffic)
    for (const jn of race.traffic.j) {
      const a = fwd(p.s, jn.s - 13, L);
      if (a > 220 || a < 1) continue;
      const li = lightAt(jn, race.clock).route;
      cands.push({ kind: "light", dist: a, light: li, text: li === "r" ? "Red light · stop" : li === "y" ? "Light changing" : "Traffic light", key: "light:" + Math.round(jn.s) + ":" + li });
    }
  if (toBay < 900) cands.push({ kind: "stop", side: "right", dist: toBay, text: `${bay.name} on the right`, key: "near:" + j.to });
  cands.sort((x, y) => x.dist - y.dist);
  if (cands.length) return cands[0];
  return { kind: "road", text: "Follow the road", dist: toBay, key: "road:" + j.to };
}

/** Plain-JSON results of a finished (or abandoned) shift for the results screen and the save. */
export function haulSummary(m) {
  return {
    delivered: m.delivered,
    jobs: m.jobs.length,
    score: Math.max(0, m.score),
    best: maxPay(m.jobs),
    onTime: m.onTime,
    fined: m.fined,
    fines: m.fines.length,
    km: +(m.distance / 1000).toFixed(1),
    jackknifes: m.jackknifes,
    scrapes: m.scrapes,
    lost: Object.fromEntries(Object.entries(m.lost).map(([k, v]) => [k, Math.round(v)])),
    avgCond: m.log.length ? Math.round(m.log.reduce((a, l) => a + l.cond, 0) / m.log.length) : 0,
    stars: shiftStars(m),
    log: m.log,
  };
}
