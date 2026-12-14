// Rift Runner Long Haul: the Mesa Interstate route, the rig, the trailer, jobs, docking, cargo damage and fines.
import test from "node:test";
import assert from "node:assert/strict";
import { STEP, HAUL, RIG, BODIES, bodySpec } from "../rift/config.mjs";
import { ROUTES, TRACKS, LAYOUTS, trackDef } from "../rift/tracks.mjs";
import { buildTrack, pointAt } from "../rift/track.mjs";
import { makeRace, stepRace, getTrack } from "../rift/race.mjs";
import { makeCar, stepCar } from "../rift/car.mjs";
import { makeDriver, drive } from "../rift/ai.mjs";
const driveSteer = (d, c, progress, track) => drive(d, c, progress, track, [], 0).steer;
import { MODES } from "../rift/modes.mjs";
import { routeStops, routeCams, makeJobs, maxPay, haulPilot, haulSummary, trailerBox, inBay, timeLeft, limitAt, rehitch, stepHaul, haulAids, haulNav, CARGO } from "../rift/haul.mjs";
import { resetCar } from "../rift/car.mjs";

const wrap = (d, L) => ((((d + L / 2) % L) + L) % L) - L / 2;

test("Mesa Interstate: a clean long loop that is not a race track, with lay-by pads at every stop", () => {
  assert.ok(!TRACKS.interstate && !LAYOUTS.some((l) => l.startsWith("interstate")), "not in the race track list");
  assert.equal(trackDef("interstate").id, "interstate");
  assert.equal(trackDef("interstate:m").id, "interstate", "routes have no mirrored or reversed layouts");
  const def = ROUTES.interstate,
    t = buildTrack(def);
  assert.ok(t.length > 7000 && t.length < 9500, "length " + t.length);
  assert.equal(def.canyon.length, def.points.length);
  let worst = Infinity;
  for (let i = 0; i < t.count; i += 5)
    for (let j = 0; j < t.count; j += 5) {
      let ds = Math.abs(i - j);
      ds = Math.min(ds, t.count - ds);
      if (ds < 150) continue;
      const a = t.samples[i],
        b = t.samples[j];
      worst = Math.min(worst, Math.hypot(a.x - b.x, a.z - b.z) - (a.w + a.r + b.w + b.r));
    }
  assert.ok(worst > 20, "stretches too close: " + worst);
  assert.ok(t.samples.every((o) => o.r >= 0.5), "run-off never closes");
  const T = getTrack("interstate"),
    stops = routeStops(T);
  assert.equal(stops.length, 5);
  assert.equal(stops.filter((s) => s.kind === "depot").length, 1);
  for (const st of stops) {
    for (const a of [-25, 0, 25]) {
      const o = T.samples[Math.round((st.s + a + T.length) % T.length)];
      assert.ok(o.r >= 9, `${st.id}: the pad is open at ${a} m (r ${o.r})`);
      assert.ok(Math.abs(o.k) < 0.002, `${st.id}: the pad is on a straight`);
    }
  }
  for (let k = 1; k < stops.length; k++) assert.ok(stops[k].s - stops[k - 1].s > 900, "stops are well spread");
  const cams = routeCams(T);
  assert.equal(cams.length, 3);
  for (const c of cams) {
    const o = T.samples[Math.round(c.s) % T.count];
    assert.equal(c.limit, limitAt(o), "a camera enforces the posted limit where it stands");
  }
  // town streets are slow, everywhere else is open road
  assert.ok(T.samples.some((o) => limitAt(o) === HAUL.limitTown) && T.samples.filter((o) => limitAt(o) === HAUL.limitRoad).length > T.count * 0.7);
});

test("the rig: a separate heavy body (not in the garage), truck-like speed, heavier with cargo", () => {
  assert.ok(!BODIES.rig, "the garage never lists the rig");
  assert.equal(bodySpec("rig").mass, RIG.mass);
  assert.equal(bodySpec("nope").id, "gt");
  const straight = [0, 1000, 2000, 3000, 4000, 5000].map((z) => [0, z]);
  const ring = buildTrack({ id: "o", name: "o", width: 12, runoff: 10, points: [...straight, [1500, 5000], [1500, 0]], canyon: [0, 0, 0, 0, 0, 0, 0, 0] });
  const c = makeCar(ring, 900, 0, { body: "rig" });
  const hold = makeDriver({ pace: 1, lane: 0 });
  let t80 = null;
  for (let t = 0; t < 90; t += STEP) {
    stepCar(c, { ...drive(hold, c, 0, ring, [], 0), throttle: 1, brake: 0 }, ring, STEP);
    if (t80 === null && c.u * 3.6 >= 80) t80 = t;
  }
  const kmh = c.u * 3.6;
  assert.ok(kmh > 98 && kmh < 112, "top speed " + kmh);
  assert.ok(t80 > 9 && t80 < 25, "0-80 km/h " + t80);
  // stopping from 90 km/h takes much longer than a GT (a heavy truck)
  const stop = (body) => {
    const k = makeCar(ring, 900, 0, { body });
    k.u = k.vz = 25;
    let x = 0;
    for (let t = 0; t < 20 && k.u > 0.3; t += STEP) {
      stepCar(k, { throttle: 0, brake: 1, steer: 0 }, ring, STEP);
      x += k.u * STEP;
    }
    return x;
  };
  assert.ok(stop("rig") > stop("gt") * 1.25, `rig ${stop("rig")} m vs gt ${stop("gt")} m`);
  const race = makeRace({ track: "interstate", mode: "haul", seed: 3 });
  assert.equal(race.player.car.body, "rig");
  assert.equal(race.racers.length, 1, "no rivals on a shift");
  assert.equal(race.player.car.spec.mass, RIG.mass + CARGO[race.mode.jobs[0].cargo].tons * HAUL.cargoMass, "the first load is on");
  assert.equal(MODES.haul.name, "Long Haul");
});

test("jobs: a seeded chain from the depot, one or two stops at a time, with deadlines and pay", () => {
  const T = getTrack("interstate"),
    stops = routeStops(T);
  const a = makeJobs(T, 11),
    b = makeJobs(T, 11),
    sheets = new Set();
  assert.deepEqual(a, b, "same seed, same sheet");
  for (let seed = 1; seed <= 30; seed++) {
    const jobs = makeJobs(T, seed);
    sheets.add(JSON.stringify(jobs.map((j) => [j.to, j.cargo])));
    assert.equal(jobs.length, HAUL.jobs);
    assert.equal(stops[jobs[0].from].kind, "depot");
    jobs.forEach((j, k) => {
      if (k) assert.equal(j.from, jobs[k - 1].to, "each job starts where the last one ended");
      const hop = (j.to - j.from + stops.length) % stops.length;
      assert.ok(hop === 1 || hop === 2);
      assert.ok(j.dist > 900 && j.dist < 5000, "distance " + j.dist);
      assert.ok(j.time > j.dist / 30 && j.time < j.dist / 8, "deadline " + j.time);
      assert.ok(j.base > 0 && CARGO[j.cargo]);
    });
    assert.ok(maxPay(jobs) > jobs.reduce((s, j) => s + j.base, 0));
  }
  assert.ok(sheets.size >= 8, "seeds give different sheets: " + sheets.size);
});

// A full shift with the careful test driver.
function shift(seed, limit = 900) { // the pilot drives at 60 Hz, like a frame
  const race = makeRace({ track: "interstate", mode: "haul", seed });
  const d = makeDriver({ pace: 1, lane: 0 });
  const seen = [];
  for (let t = 0; t < limit && !race.mode.over; t += 1 / 60) for (const e of stepRace(race, haulPilot(race, d), 1 / 60)) seen.push(e);
  return { race, m: race.mode, seen };
}

test("a careful legal driver finishes a shift on time with the cargo intact (three stars)", () => {
  for (const seed of [1, 9]) {
    const { m, seen } = shift(seed);
    const sum = haulSummary(m);
    assert.ok(m.over && m.win, `seed ${seed}: shift finished`);
    assert.equal(sum.delivered, 3);
    assert.equal(sum.fines, 0, `seed ${seed}: no fines ${JSON.stringify(m.fines)}`);
    assert.equal(sum.onTime, 3, `seed ${seed}: on time ${JSON.stringify(sum.log)}`);
    assert.ok(sum.avgCond >= 85, `seed ${seed}: condition ${sum.avgCond}`);
    assert.equal(sum.stars, 3, `seed ${seed}: ${sum.score}/${sum.best}`);
    assert.equal(sum.jackknifes, 0);
    assert.equal(seen.filter((e) => e.type === "haulDelivered").length, 3);
    assert.equal(seen.filter((e) => e.type === "haulLoaded").length, 2);
    assert.ok(sum.km > 3, "distance hauled " + sum.km);
    assert.equal(timeLeft({ mode: m, clock: 0 }), 0, "no clock once the shift is over");
  }
});

test("the trailer follows the hitch: straight in line, cuts inside a turn, and a jackknife is caught", () => {
  const race = makeRace({ track: "interstate", mode: "haul", seed: 1 });
  const m = race.mode,
    c = race.player.car;
  for (let t = 0; t < 3.5; t += 1 / 60) stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 1 / 60);
  for (let t = 0; t < 4; t += 1 / 60) stepRace(race, { throttle: 0.6, brake: 0, steer: 0 }, 1 / 60);
  assert.ok(Math.abs(m.angle) < 0.05, "straight line: in line " + m.angle);
  // the kingpin stays exactly trailerAxle from the axle (rigid trailer)
  const tr = m.trailer;
  assert.ok(Math.abs(Math.hypot(tr.hx - tr.ax, tr.hz - tr.az) - HAUL.trailerAxle) < 1e-6);
  // steer hard right at low speed: the cab turns, the trailer lags behind (articulation)
  for (let t = 0; t < 2; t += 1 / 60) stepRace(race, { throttle: 0.3, brake: 0, steer: -1 }, 1 / 60);
  assert.ok(Math.abs(m.angle) > 0.2, "articulates in a turn " + m.angle);
  const box = trailerBox(tr);
  assert.ok(box.len > 13 && box.len < 14.5);
  assert.ok(c.trailer && Number.isFinite(c.trailer.s) && c.trailer.span >= c.trailer.wid, "traffic sees the trailer");
  // reversing while steering folds the rig: a jackknife (damage, once)
  const before = m.cond;
  let jk = 0;
  for (let t = 0; t < 2; t += 1 / 60) stepRace(race, { throttle: 0, brake: 1, steer: 0 }, 1 / 60); // stop
  for (let t = 0; t < 14; t += 1 / 60) for (const e of stepRace(race, { throttle: 0, brake: 1, steer: 1 }, 1 / 60)) if (e.type === "jackknife") jk++;
  assert.ok(Math.abs(m.angle) <= HAUL.maxAngle + 1e-9, "the cab never folds through the trailer");
  if (jk) assert.ok(m.cond < before, "a jackknife damages the cargo");
});

test("docking: rolling through a pad does nothing; parked on it unloads, loads the next job, and leaving early resets", () => {
  const race = makeRace({ track: "interstate", mode: "haul", seed: 1 });
  const m = race.mode;
  // the rig starts on the depot pad; job 0 is already loaded and heads away from it
  assert.equal(m.phase, "drive");
  assert.ok(inBay(race, m, m.jobs[0].from), "starts parked on the depot pad");
  assert.ok(!inBay(race, m, m.jobs[0].to));
  // put the rig on the target pad, rolling at speed: not docked
  const T = race.track,
    to = m.stops[m.jobs[0].to],
    w = T.samples[Math.round(to.s)].w;
  const place = (u) => {
    const p = pointAt(T, to.s, -(w + 4.6)),
      c = race.player.car;
    Object.assign(c, { x: p.x, z: p.z, yaw: p.yaw, u, v: 0, r: 0, vx: Math.sin(p.yaw) * u, vz: Math.cos(p.yaw) * u, hint: p.i });
    const k = m.trailer;
    k.ax = p.x - Math.sin(p.yaw) * (HAUL.hitch + HAUL.trailerAxle);
    k.az = p.z - Math.cos(p.yaw) * (HAUL.hitch + HAUL.trailerAxle);
    m.lastS = null;
  };
  for (let t = 0; t < 3.2; t += 1 / 60) stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 1 / 60);
  place(14);
  stepRace(race, { throttle: 1, brake: 0, steer: 0 }, 1 / 60);
  assert.equal(m.phase, "drive", "rolling through at speed does not dock");
  place(0);
  for (let t = 0; t < 2; t += 1 / 60) stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 1 / 60);
  assert.equal(m.phase, "dock");
  assert.ok(m.dock > 1.5 && m.dock < HAUL.dockTime);
  // pull away early: the paperwork starts again next time
  let undock = false;
  for (let t = 0; t < 6 && !undock; t += 1 / 60) for (const e of stepRace(race, { throttle: 1, brake: 0, steer: 0.6 }, 1 / 60)) if (e.type === "haulUndock") undock = true;
  assert.ok(undock && m.phase === "drive" && m.dock === 0);
  place(0);
  const evs = [];
  for (let t = 0; t < HAUL.dockTime + 1; t += 1 / 60) evs.push(...stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 1 / 60));
  const del = evs.find((e) => e.type === "haulDelivered");
  assert.ok(del && del.pay > 0, "delivered");
  assert.equal(m.job, 1);
  assert.equal(m.cond, 100, "fresh cargo");
  assert.equal(race.player.car.spec.mass, RIG.mass + CARGO[m.jobs[1].cargo].tons * HAUL.cargoMass, "the new load's weight");
});

test("cargo: fragile loads suffer more from the same rough driving; walls and hard cornering cost condition", () => {
  const run = (cargo) => {
    const race = makeRace({ track: "interstate", mode: "haul", seed: 1 });
    race.mode.jobs[0].cargo = cargo;
    for (let t = 0; t < 3.2; t += 1 / 60) stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 1 / 60);
    let shifted = 0;
    // flat out off the pad, then yank the wheel both ways and slam the brakes
    for (let t = 0; t < 12; t += 1 / 60) for (const e of stepRace(race, { throttle: 1, brake: 0, steer: t > 8 ? Math.sin(t * 3) : 0.15 }, 1 / 60)) if (e.type === "haulShift") shifted++;
    for (let t = 0; t < 3; t += 1 / 60) stepRace(race, { throttle: 0, brake: 1, steer: 0 }, 1 / 60);
    return { cond: race.mode.cond, shifted, lost: race.mode.lost };
  };
  const glass = run("glass"),
    steel = run("steel");
  assert.ok(glass.cond < 100 && glass.shifted > 0, "rough driving hurts glass: " + JSON.stringify(glass));
  assert.ok(100 - glass.cond > (100 - steel.cond) * 2, `glass ${glass.cond} vs steel ${steel.cond}`);
});

test("fines: a speed camera flashes over the limit (with a tolerance), red lights cost too; fines come off the score", () => {
  const race = makeRace({ track: "interstate", mode: "haul", seed: 1 });
  const m = race.mode,
    T = race.track,
    cam = m.cams.find((c) => c.limit === HAUL.limitRoad);
  for (let t = 0; t < 3.2; t += 1 / 60) stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 1 / 60);
  const pass = (kmh) => {
    const p = pointAt(T, cam.s - 12, -3),
      c = race.player.car,
      u = kmh / 3.6;
    Object.assign(c, { x: p.x, z: p.z, yaw: p.yaw, u, v: 0, r: 0, vx: Math.sin(p.yaw) * u, vz: Math.cos(p.yaw) * u, hint: p.i });
    m.trailer.ax = p.x - Math.sin(p.yaw) * (HAUL.hitch + HAUL.trailerAxle);
    m.trailer.az = p.z - Math.cos(p.yaw) * (HAUL.hitch + HAUL.trailerAxle);
    m.lastS = null;
    const out = [];
    for (let t = 0; t < 1.2; t += 1 / 60) out.push(...stepRace(race, { throttle: 0.75, brake: 0, steer: 0 }, 1 / 60).filter((e) => e.type === "speedCam"));
    return out;
  };
  const ok = pass(cam.limit - 4);
  assert.equal(ok.length, 1);
  assert.equal(ok[0].ok, true);
  assert.equal(m.fined, 0);
  const caught = pass(cam.limit + HAUL.camTolerance + 12);
  assert.equal(caught.length, 1);
  assert.equal(caught[0].ok, false);
  assert.equal(m.fined, HAUL.camFine);
  assert.equal(m.score, -HAUL.camFine);
});

test("running a red light in town is a fine", () => {
  let runs = 0;
  for (const wait of [0, 9, 17]) {
    const race = makeRace({ track: "interstate", mode: "haul", seed: 2 });
    const m = race.mode,
      d = makeDriver({ pace: 1, lane: -1.9 });
    for (let t = 0; t < 3 + wait; t += 1 / 30) stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 1 / 30);
    // ignore the lights: off the pad and through town at 45 km/h
    for (let t = 0; t < 70; t += 1 / 30) {
      const c = race.player.car,
        p = c.track;
      d.lane = d.home = p.s < 200 ? -(p.w + 4.6) + Math.min(1, (p.s - 126) / 60) * (p.w + 4.6 - 5.6) : -5.6;
      const steer = makeSteer(race, d);
      for (const e of stepRace(race, { throttle: c.u < 12.5 ? 0.7 : 0, brake: 0, steer }, 1 / 30))
        if (e.type === "redLight") {
          runs++;
          assert.ok(m.fines.some((f) => f.kind === "red"), "fined");
        }
    }
    assert.equal(m.fined, m.fines.reduce((a, f) => a + f.amount, 0));
    assert.equal(m.fines.filter((f) => f.kind === "red").length * HAUL.redFine, m.fines.filter((f) => f.kind === "red").reduce((a, f) => a + f.amount, 0));
  }
  assert.ok(runs > 0, "at least one red light run");
});
const makeSteer = (race, d) => {
  const c = race.player.car;
  return driveSteer(d, c, race.player.progress, race.track);
};

test("traffic respects the trailer: civilians behind the rig never drive into it", () => {
  const race = makeRace({ track: "interstate", mode: "haul", seed: 4 });
  const d = makeDriver({ pace: 1, lane: 0 });
  let worst = Infinity;
  for (let t = 0; t < 240; t += 1 / 60) {
    stepRace(race, haulPilot(race, d), 1 / 60);
    const tr = race.player.car.trailer;
    if (!tr) continue;
    const L = race.track.length;
    for (const q of race.traffic.cars) {
      if (q.gone || q.wreck || q.kind !== 0) continue;
      const behind = wrap(tr.s - q.s, L);
      if (behind < 0 || behind > 30 || Math.abs(q.d - tr.d) > 1) continue;
      worst = Math.min(worst, behind - (tr.len + q.len) / 2);
    }
  }
  assert.ok(worst > -0.5, "a civilian drove into the trailer: gap " + worst);
});

test("reset (R) puts the trailer straight behind the cab again", () => {
  const race = makeRace({ track: "interstate", laps: 99, rivals: 0, mode: "haul", seed: 4, traffic: false });
  for (let t = 0; t < 8; t += STEP) stepRace(race, { throttle: 1, brake: 0, steer: t > 4 ? 1 : 0, handbrake: false, boost: false }, STEP);
  const c = race.player.car;
  resetCar(c, race.track);
  rehitch(race);
  const tr = race.mode.trailer;
  assert.ok(Math.abs(wrap(c.yaw - tr.yaw, Math.PI * 2)) < 1e-9, "trailer in line");
  assert.ok(Math.abs(Math.hypot(tr.hx - c.x, tr.hz - c.z) - HAUL.hitch) < 1e-6, "kingpin on the fifth wheel");
  assert.equal(tr.jk, false);
});

test("a civilian that drives into the trailer costs far less than the rig swinging into it", () => {
  const lost = (theirs) => {
    const race = makeRace({ track: "interstate", laps: 99, rivals: 0, mode: "haul", seed: 2, traffic: false });
    for (let t = 0; t < 4; t += STEP) stepRace(race, { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }, STEP); // past the countdown
    race.mode.cond = 100;
    stepHaul(race, [{ type: "bump", player: true, speed: 4, traffic: true, trailer: true, theirs }], 0);
    return 100 - race.mode.cond;
  };
  const ours = lost(false),
    theirs = lost(true);
  assert.ok(ours > 0 && theirs > 0, `${ours} ${theirs}`);
  assert.ok(Math.abs(theirs - ours * HAUL.theirFault) < 1e-9, `${ours} vs ${theirs}`);
});

// A phone player with the aids on: no steering at all except onto the pads, brakes only for red lights and the stops.
function thumbShift(seed, steerHelp = "strong") {
  const race = makeRace({ track: "interstate", mode: "haul", seed });
  const mem = {},
    T = race.track,
    m = race.mode,
    seen = [];
  let over = 0,
    keys = [];
  for (let t = 0; t < 1500 && !m.over; t += 1 / 60) {
    const c = race.player.car,
      p = c.track,
      o = p && T.samples[p.i];
    const n = haulNav(race);
    if (keys.at(-1) !== n.key) keys.push(n.key);
    let steer = 0,
      brake = 0;
    if (n.kind === "light" && (n.light === "r" || (n.light === "y" && n.dist > (c.u * c.u) / 6 + 4)) && n.dist < (c.u * c.u) / 2.4 + 12) brake = n.dist < 4 ? 1 : 0.5;
    if (n.kind === "stop" && n.dist < 140 && c.u > 8) brake = 0.4;
    if (n.kind === "stop" && n.dist < 70 && p && p.d > -(o.w + 2.6)) steer = -0.4;
    if ((n.kind === "stop" && n.dist === 0) || m.phase === "dock") brake = c.u > 0.3 ? 0.6 : 0;
    const inp = haulAids(race, { throttle: brake ? 0 : 1, brake, steer, cruise: !brake }, { steer: steerHelp, cruise: true }, mem);
    seen.push(...stepRace(race, inp, 1 / 60));
    if (p && c.u * 3.6 > limitAt(o) + HAUL.camTolerance) over++;
  }
  return { m, seen, over, keys };
}

test("steering help + cruise: a phone driver who only brakes and pulls onto the pads earns three stars", () => {
  for (const seed of [1, 13]) {
    const { m, seen, over } = thumbShift(seed);
    const sum = haulSummary(m);
    assert.ok(m.over && m.win, `seed ${seed}: finished`);
    assert.equal(sum.delivered, 3);
    assert.equal(sum.onTime, 3, `seed ${seed}: ${JSON.stringify(sum.log)}`);
    assert.ok(sum.avgCond >= 80, `seed ${seed}: condition ${sum.avgCond} ${JSON.stringify(m.lost)}`);
    assert.equal(over, 0, "cruise never runs over the limit");
    assert.equal(seen.filter((e) => e.type === "speedCam" && !e.ok).length, 0);
    assert.equal(sum.jackknifes, 0);
  }
});

test("the driver always has the wheel: steering hands over at once, and the pedals switch cruise off", () => {
  const race = makeRace({ track: "interstate", mode: "haul", seed: 3 });
  const mem = {};
  for (let t = 0; t < 13; t += 1 / 60) stepRace(race, haulAids(race, { throttle: 1, brake: 0, steer: 0, cruise: true }, { steer: "strong", cruise: true }, mem), 1 / 60);
  const c = race.player.car;
  assert.ok(c.u > 5 && c.u * 3.6 <= limitAt(race.track.samples[c.track.i]) + 0.5, "cruise holds the limit " + c.u * 3.6);
  for (const s of [0.3, -0.5, 1, -1]) assert.equal(haulAids(race, { throttle: 0, brake: 0, steer: s, cruise: false }, { steer: "strong", cruise: true }, mem).steer, s, "a firm steer passes straight through");
  // let go: the lane hold waits a moment before it picks a lane again
  const a = haulAids(race, { throttle: 0, brake: 0, steer: 0, cruise: false }, { steer: "strong", cruise: true }, mem);
  assert.equal(a.steer, 0);
  const brake = haulAids(race, { throttle: 0, brake: 1, steer: 0, cruise: false }, { steer: "off", cruise: true }, mem);
  assert.deepEqual([brake.throttle, brake.brake], [0, 1], "BRAKE is the brake");
  const gas = haulAids(race, { throttle: 1, brake: 0, steer: 0, cruise: false }, { steer: "off", cruise: true }, mem);
  assert.equal(gas.throttle, 1, "GAS is full throttle");
  const none = haulAids(race, { throttle: 1, brake: 0, steer: 0.05, cruise: true }, { steer: "off", cruise: false }, mem);
  assert.deepEqual(none, { throttle: 1, brake: 0, steer: 0.05, cruise: true }, "aids off: the input is untouched");
  // outside Long Haul (or before the start) nothing changes
  const r2 = makeRace({ track: "canyon", laps: 1, rivals: 0 });
  const inp = { throttle: 1, brake: 0, steer: 0, cruise: true };
  assert.equal(haulAids(r2, inp, { steer: "strong", cruise: true }, {}), inp);
  const r3 = makeRace({ track: "interstate", mode: "haul", seed: 3 });
  assert.equal(haulAids(r3, inp, { steer: "strong", cruise: true }, {}), inp, "no aids during the countdown");
});

test("the dash phone: directions for the stop, lights, bends and cameras, each keeping its key as you approach", () => {
  const { keys } = thumbShift(1);
  const kinds = new Set(keys.map((k) => k.split(":")[0]));
  for (const k of ["stop", "near", "light", "turn", "cam", "town", "dock"]) assert.ok(kinds.has(k), `phone said ${k}: ${[...kinds]}`);
  // an approaching bend or camera is one instruction, not a new one every few metres
  const turns = keys.filter((k) => k.startsWith("turn:"));
  assert.ok(new Set(turns).size === turns.length || turns.length < 40, "turn keys stable");
  const counts = {};
  for (const k of keys) counts[k] = (counts[k] ?? 0) + 1;
  assert.ok(Math.max(...Object.values(counts)) <= 6, "no instruction flickers: " + JSON.stringify(Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3)));
  const race = makeRace({ track: "interstate", mode: "haul", seed: 2 });
  for (let t = 0; t < 3.5; t += 1 / 60) stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 1 / 60);
  const n = haulNav(race);
  assert.ok(n.text && typeof n.key === "string", JSON.stringify(n));
});
