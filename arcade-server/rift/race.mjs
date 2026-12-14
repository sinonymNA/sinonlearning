// A race: player + rivals on one track. Countdown, laps, positions, car-to-car contact, ghost recording, events.
// Pure and deterministic: time only moves through stepRace(race, input, dt).
import { STEP, RACE, RIVALS, CAR, AI, DRAFT, NEAR, LAUNCH, BOOST, RIFT } from "./config.mjs";
import { buildTrack, project } from "./track.mjs";
import { makeCar, stepCar, resetCar } from "./car.mjs";
import { makeDriver, drive } from "./ai.mjs";
import { trackDef } from "./tracks.mjs";
import { setupMode, stepMode, modeGrid, PURSUERS } from "./modes.mjs";
import { haulGrid } from "./haul.mjs";
import { makeTraffic, stepTraffic, trafficContacts, trafficOthers } from "./traffic.mjs";

const trackCache = new Map();
export function getTrack(id = "canyon") {
  if (!trackCache.has(id)) {
    const def = trackDef(id) ?? trackDef("canyon");
    trackCache.set(id, Object.assign(buildTrack(def), { id: def.id, world: def.world ?? "mesa", rifts: def.rifts ?? [], def }));
  }
  return trackCache.get(id);
}

/** opts: { track, laps, rivals (count), ghost (a saved lap: { t: [..], x, z, yaw } arrays), lane (player on the start line, Grand Prix),
 *  mode ("bomb" | "elimination" | "drift" | "getaway", see modes.mjs), rivalPace (multiplier, Daily Run),
 *  body (the player's car body, see BODIES), rifts (false = no rift gates), traffic (false = no civilian cars on a
 *  city track), seed (traffic) } */
export function makeRace(opts = {}) {
  const track = getTrack(opts.track ?? "canyon");
  const haul = opts.mode === "haul";
  const laps = opts.laps ?? RACE.laps,
    nRivals = haul ? 0 : Math.min(RIVALS.length, opts.rivals ?? RACE.rivals);
  // Grid behind the line in pairs, player at the back of the pack (something to chase).
  const grid = (k) => ({ s: track.length - 14 - Math.floor(k / 2) * 9, d: k % 2 ? 2.6 : -2.6 });
  const racers = [];
  for (let k = 0; k <= nRivals; k++) {
    const isPlayer = k === nRivals,
      g = isPlayer && haul ? haulGrid(track) ?? grid(k) : isPlayer && opts.lane != null ? { s: track.length - 14, d: opts.lane } : modeGrid(opts.mode, k, nRivals, track.length, !!track.def?.traffic && opts.traffic !== false) ?? grid(k); // Grand Prix: everyone on one line
    const base = opts.mode === "getaway" ? PURSUERS[k % PURSUERS.length] : RIVALS[k];
    const spec = isPlayer ? { name: "You", color: opts.color ?? 0xd8261c } : { ...base, pace: base.pace * (opts.rivalPace ?? 1) };
    const car = makeCar(track, g.s, g.d, isPlayer ? { body: haul ? "rig" : opts.body, boost: haul ? 0 : undefined } : {});
    stepCar(car, { throttle: 0, brake: 0, steer: 0 }, track, STEP); // settle and project
    racers.push({
      id: k,
      name: spec.name,
      color: spec.color,
      player: isPlayer,
      car,
      driver: isPlayer ? null : makeDriver(spec),
      progress: g.s > track.length / 2 ? g.s - track.length : g.s, // metres from the start line (negative on the grid)
      lastS: car.track.s,
      lap: 0,
      lapStart: 0,
      laps: [],
      best: null,
      finished: null,
      slow: 0,
      wrong: 0,
      touched: -9, // race clock of the last car-to-car contact
      out: null, // knockout modes: race clock when this car was eliminated
      chase: null, // modes: id of the car this AI is hunting (it won't dodge it)
    });
  }
  const out = {
    track,
    laps,
    racers,
    player: racers[racers.length - 1],
    t: 0, // race clock (starts at -countdown)
    clock: -RACE.countdown,
    acc: 0,
    phase: "countdown", // countdown -> racing -> finished
    order: racers.map((r) => r.id),
    ghost: opts.ghost ?? null,
    rec: { t: [], x: [], z: [], yaw: [], next: 0 },
    lastBeep: Math.ceil(RACE.countdown) + 1,
    newBest: null, // fastest lap of this race (ghost data), set as laps complete
    revAt: null, // countdown: clock when the player started holding the gas (launch timing)
    passSide: new Map(), // near misses: rival id -> which side of the player it was on last step (ahead/behind)
    drafting: false,
    nearMisses: 0,
    touches: [], // car pairs [id, id] in contact during the last step
    mode: null,
    // Rift gates (metres along the lap). world: 0 = the track's home world, 1 = the other side of the rift.
    rifts: opts.rifts === false ? [] : track.rifts.map((f) => f * track.length),
    world: 0,
    riftCount: 0, // gates passed (net), for the world and the unlocks
  };
  if (opts.mode && opts.mode !== "race") out.mode = setupMode(out, opts.mode, { seed: opts.seed, jobs: opts.jobs });
  out.traffic = opts.traffic === false ? null : makeTraffic(track, track.def, out, opts.seed ?? 7);
  return out;
}

const IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };

/** Advance by dt seconds (fixed internal steps). input = the player's controls. Returns events for sound/effects/HUD. */
export function stepRace(race, input, dt) {
  const ev = [];
  race.acc += Math.min(dt, 0.25);
  while (race.acc >= STEP) {
    race.acc -= STEP;
    tick(race, input, ev);
  }
  return ev;
}

function tick(race, input, ev) {
  const T = race.track;
  const from = ev.length;
  race.touches.length = 0;
  race.clock += STEP;
  if (race.phase === "countdown") {
    const beep = Math.ceil(-race.clock);
    if (beep < race.lastBeep && beep > 0) ev.push({ type: "beep", n: beep });
    race.lastBeep = beep;
    race.revAt = input.throttle > 0.5 ? race.revAt ?? race.clock : null;
    if (race.clock >= 0) {
      race.phase = "racing";
      ev.push({ type: "go" });
      launch(race, ev);
    }
  }
  const live = race.phase !== "countdown";
  const pp = race.player.progress;
  if (live) slipstream(race, ev);
  for (const r of race.racers) {
    if (r.out !== null) continue; // knocked out: parked where it stopped
    let inp = IDLE;
    if (live && !r.finished) {
      if (r.player) inp = race.mode?.kind === "haul" ? { ...input, boost: false } : input;
      else {
        const others = race.racers.filter((o) => o !== r && o.out === null && o.id !== r.chase).map((o) => ({ car: o.car, progress: o.progress }));
        if (race.traffic) others.push(...trafficOthers(race, r));
        inp = drive(r.driver, r.car, r.progress, T, others, pp - r.progress);
      }
    } else if (r.finished && !r.player) inp = drive(r.driver, r.car, r.progress, T, [], 0);
    else if (r.finished && r.player) inp = { ...IDLE, brake: r.car.u > 0.5 ? 0.4 : 0 }; // coast to a stop, never into reverse
    if (r.player && !live) inp = { ...IDLE, throttle: input.throttle }; // rev on the line
    const before = r.car;
    const cev = stepCar(before, r.player && !live ? IDLE : inp, T, STEP);
    if (!live) {
      before.vx = before.vz = before.u = before.v = before.r = 0; // held on the brakes until GO
      if (r.player) before.rpm = Math.max(before.rpm, 950 + input.throttle * 6000);
    }
    for (const e of cev) ev.push({ ...e, racer: r.id, player: r.player });
    // Progress (unwrapped distance along the lap).
    let ds = r.car.track.s - r.lastS;
    if (ds < -T.length / 2) ds += T.length;
    if (ds > T.length / 2) ds -= T.length;
    r.progress += ds;
    r.lastS = r.car.track.s;
    if (live && !r.finished && r.progress >= (r.lap + 1) * T.length) {
      const time = race.clock - r.lapStart;
      r.laps.push(time);
      r.lapStart = race.clock;
      r.lap++;
      const best = r.best === null || time < r.best;
      if (best) r.best = time;
      ev.push({ type: "lap", racer: r.id, player: r.player, lap: r.lap, time, best });
      if (r.player) finishGhostLap(race, time);
      if (r.lap >= race.laps) {
        r.finished = race.clock;
        ev.push({ type: "finish", racer: r.id, player: r.player, time: race.clock, place: placeOf(race, r) });
      }
    }
    // Wrong way and stuck rivals.
    const fwd = Math.sin(r.car.yaw) * r.car.track.tx + Math.cos(r.car.yaw) * r.car.track.tz;
    if (live && r.player) {
      r.wrong = fwd < -0.2 && Math.hypot(r.car.u, r.car.v) > 3 ? r.wrong + STEP : 0;
      if (Math.abs(r.wrong - RACE.wrongWay) < STEP / 2) ev.push({ type: "wrongWay" });
    }
    if (live && !r.player) {
      r.slow = Math.hypot(r.car.u, r.car.v) < 4 || fwd < 0 ? r.slow + STEP : 0;
      if (r.slow > AI.stuck) {
        resetCar(r.car, T);
        r.slow = 0;
      }
    }
  }
  if (race.traffic) stepTraffic(race, ev);
  contacts(race, ev);
  if (race.traffic) trafficContacts(race, ev);
  if (live) nearMisses(race, ev);
  // Order: finished first by time, then by progress.
  race.order = [...race.racers]
    .sort((a, b) =>
      a.out !== null || b.out !== null
        ? a.out === null ? -1 : b.out === null ? 1 : b.out - a.out // knocked out: later is better
        : a.finished !== null && b.finished !== null ? a.finished - b.finished : a.finished !== null ? -1 : b.finished !== null ? 1 : b.progress - a.progress,
    )
    .map((r) => r.id);
  if (race.mode) stepMode(race, ev, from);
  if (race.phase === "racing" && race.player.finished !== null) {
    race.phase = "finished";
    ev.push({ type: "done", place: placeOf(race, race.player) });
  }
  if (live) {
    rifts(race, ev);
    recordGhost(race);
  }
}

// Rift gates: the player's net gate count decides the world; crossing a gate forwards tops up the nitro.
function rifts(race, ev) {
  const G = race.rifts;
  if (!G.length || race.player.out !== null) return;
  const L = race.track.length,
    p = race.player.progress,
    lap = Math.floor(p / L),
    into = p - lap * L;
  const k = lap * G.length + G.filter((g) => g <= into).length;
  const was = race.gateK ?? k;
  race.gateK = k;
  if (k === was) return;
  const world = ((k % 2) + 2) % 2;
  if (k > was && race.player.finished === null) {
    race.riftCount++;
    const c = race.player.car;
    c.boost = Math.min(BOOST.max, c.boost + RIFT.boost);
    ev.push({ type: "rift", player: true, world, gate: ((k - 1) % G.length + G.length) % G.length });
  } else if (k < was) ev.push({ type: "rift", player: true, world, back: true });
  race.world = world;
}

export function placeOf(race, r) {
  return race.order.indexOf(r.id) + 1;
}

// Car-to-car: each car is two circles (front/back). Push apart, exchange the closing speed with a little bounce.
function contacts(race, ev) {
  const R = 1.05,
    off = 1.15,
    rs = race.racers;
  for (let i = 0; i < rs.length; i++)
    for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i].car,
        b = rs[j].car;
      if (rs[i].out !== null || rs[j].out !== null || (a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 36) continue;
      let touched = false;
      for (const fa of [-off, off])
        for (const fb of [-off, off]) {
          const ax = a.x + Math.sin(a.yaw) * fa,
            az = a.z + Math.cos(a.yaw) * fa,
            bx = b.x + Math.sin(b.yaw) * fb,
            bz = b.z + Math.cos(b.yaw) * fb;
          const dx = bx - ax,
            dz = bz - az,
            d = Math.hypot(dx, dz);
          if (d >= 2 * R || d < 1e-4) continue;
          if (!touched) race.touches.push([rs[i].id, rs[j].id]);
          touched = true;
          const nx = dx / d,
            nz = dz / d,
            push = (2 * R - d) / 2;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
          const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
          if (rel < 0) {
            const j2 = -rel * 0.65;
            a.vx -= nx * j2;
            a.vz -= nz * j2;
            b.vx += nx * j2;
            b.vz += nz * j2;
            for (const c of [a, b]) {
              const sy = Math.sin(c.yaw),
                cy = Math.cos(c.yaw);
              c.u = sy * c.vx + cy * c.vz;
              c.v = cy * c.vx - sy * c.vz;
            }
            a.r += fa * j2 * 0.02;
            b.r -= fb * j2 * 0.02;
            rs[i].touched = rs[j].touched = race.clock;
            if (-rel > 2) ev.push({ type: "bump", speed: -rel, x: (ax + bx) / 2, z: (az + bz) / 2, y: a.y, player: rs[i].player || rs[j].player });
            if (a.drift.on && rs[i].player && -rel > 5) (a.drift.on = false), (a.drift.combo = 0), ev.push({ type: "driftLost" });
          }
        }
    }
}

// Perfect start: gas pressed in the last LAUNCH.window s of the countdown. Held from too early = a bogged start.
function launch(race, ev) {
  const c = race.player.car,
    at = race.revAt;
  if (at === null || race.mode?.kind === "haul") return; // a loaded truck has no launch control
  const early = -at; // seconds before GO the gas went down
  if (early <= LAUNCH.window) {
    c.boost = Math.min(BOOST.max, c.boost + LAUNCH.boost);
    c.vx += Math.sin(c.yaw) * LAUNCH.kick;
    c.vz += Math.cos(c.yaw) * LAUNCH.kick;
    c.u += LAUNCH.kick;
    ev.push({ type: "launch", grade: "perfect", player: true });
  } else if (early >= LAUNCH.early) ev.push({ type: "launch", grade: "bogged", player: true });
  else ev.push({ type: "launch", grade: "good", player: true });
}

// Slipstream for every car: the strongest tow from any car ahead, close to its line.
function slipstream(race, ev) {
  for (const r of race.racers) {
    const c = r.car,
      fx = Math.sin(c.yaw),
      fz = Math.cos(c.yaw);
    let best = 0;
    if (c.u > 15 && r.out === null)
      for (const o of race.racers) {
        if (o === r || o.out !== null) continue;
        const dx = o.car.x - c.x,
          dz = o.car.z - c.z;
        const ahead = dx * fx + dz * fz,
          side = Math.abs(dx * fz - dz * fx);
        if (ahead < DRAFT.min || ahead > DRAFT.range || side > DRAFT.lane) continue;
        best = Math.max(best, (1 - (ahead - DRAFT.min) / (DRAFT.range - DRAFT.min)) * (1 - side / DRAFT.lane / 2));
      }
    c.draft = best;
    if (best > 0.15) c.boost = Math.min(BOOST.max, c.boost + DRAFT.charge * best * STEP);
    if (r.player) {
      const on = best > 0.2;
      if (on !== race.drafting) ev.push({ type: "draft", on, player: true });
      race.drafting = on;
    }
  }
}

// Near miss: a rival crosses from ahead of the player to behind (or back) while close beside it, untouched.
function nearMisses(race, ev) {
  const p = race.player,
    c = p.car,
    fx = Math.sin(c.yaw),
    fz = Math.cos(c.yaw);
  for (const r of race.racers) {
    if (r === p || r.out !== null) continue;
    const dx = r.car.x - c.x,
      dz = r.car.z - c.z;
    const along = dx * fx + dz * fz,
      side = Math.abs(dx * fz - dz * fx);
    const sign = along >= 0 ? 1 : -1,
      was = race.passSide.get(r.id);
    race.passSide.set(r.id, sign);
    if (was === undefined || was === sign || side > NEAR.lateral || Math.abs(along) > 4) continue;
    const rel = Math.abs((r.car.vx - c.vx) * fx + (r.car.vz - c.vz) * fz);
    if (rel < NEAR.minRel || race.clock - p.touched < NEAR.clean || race.clock - r.touched < NEAR.clean) continue;
    c.boost = Math.min(BOOST.max, c.boost + NEAR.boost);
    race.nearMisses++;
    ev.push({ type: "nearMiss", player: true, racer: r.id, pass: sign < 0, points: NEAR.points });
  }
  // Threading through city traffic counts too.
  if (!race.traffic) return;
  for (const t of race.traffic.cars) {
    if (t.gone || t.wreck) continue;
    const dx = t.x - c.x,
      dz = t.z - c.z;
    if (dx * dx + dz * dz > 100) {
      race.passSide.delete("t" + t.id);
      continue;
    }
    const along = dx * fx + dz * fz,
      side = Math.abs(dx * fz - dz * fx);
    const sign = along >= 0 ? 1 : -1,
      key = "t" + t.id,
      was = race.passSide.get(key);
    race.passSide.set(key, sign);
    if (was === undefined || was === sign || side > NEAR.lateral + 0.3 || Math.abs(along) > 4) continue;
    const rel = Math.abs((t.vx - c.vx) * fx + (t.vz - c.vz) * fz);
    if (rel < NEAR.minRel * 2 || race.clock - p.touched < NEAR.clean) continue;
    c.boost = Math.min(BOOST.max, c.boost + NEAR.boost);
    race.nearMisses++;
    ev.push({ type: "nearMiss", player: true, traffic: true, pass: sign < 0, points: NEAR.points });
  }
}

// Ghost: the player's car pose at RACE.ghostHz, kept per lap; the best lap becomes the ghost.
function recordGhost(race) {
  const p = race.player;
  if (p.finished !== null) return;
  const lapT = race.clock - p.lapStart;
  if (lapT < race.rec.next) return;
  race.rec.next = lapT + 1 / RACE.ghostHz;
  race.rec.t.push(+lapT.toFixed(3));
  race.rec.x.push(+p.car.x.toFixed(2));
  race.rec.z.push(+p.car.z.toFixed(2));
  race.rec.yaw.push(+p.car.yaw.toFixed(3));
}
function finishGhostLap(race, time) {
  const lap = { ...race.rec, time, track: race.track.name };
  delete lap.next;
  if (race.rec.t.length > 10 && (!race.newBest || time < race.newBest.time)) race.newBest = lap;
  race.rec = { t: [], x: [], z: [], yaw: [], next: 0 };
}

/** Ghost pose at lap time t (linear interpolation), or null when the ghost lap is over. */
export function ghostAt(ghost, t) {
  if (!ghost || !ghost.t?.length || t < 0 || t > ghost.t[ghost.t.length - 1]) return null;
  let lo = 0,
    hi = ghost.t.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ghost.t[mid] <= t) lo = mid;
    else hi = mid;
  }
  const f = (t - ghost.t[lo]) / Math.max(1e-6, ghost.t[hi] - ghost.t[lo]);
  let dy = ghost.yaw[hi] - ghost.yaw[lo];
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  return { x: ghost.x[lo] + (ghost.x[hi] - ghost.x[lo]) * f, z: ghost.z[lo] + (ghost.z[hi] - ghost.z[lo]) * f, yaw: ghost.yaw[lo] + dy * f };
}

/** Player lap clock (time into the current lap). */
export const lapClock = (race) => Math.max(0, race.clock - race.player.lapStart);
export { project, CAR };
