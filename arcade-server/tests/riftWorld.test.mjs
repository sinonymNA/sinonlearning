// Rift Runner Phase 4: car bodies, track layouts (second track, mirror, reverse), rift gates and garage unlocks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { STEP, BODIES, bodySpec, RIFT } from "../rift/config.mjs";
import { buildTrack, pointAt } from "../rift/track.mjs";
import { makeCar, stepCar, resetCar } from "../rift/car.mjs";
import { makeDriver, drive } from "../rift/ai.mjs";
import { makeRace, stepRace, getTrack } from "../rift/race.mjs";
import { TRACKS, LAYOUTS, trackDef } from "../rift/tracks.mjs";
import { UNLOCKS, LIVERIES, emptyStats, addRun, isOpen, openIds, newlyOpen, layoutOpen, nextUp, progressOf } from "../rift/unlocks.mjs";

// A huge flat ring (as in rift.test.mjs) to measure acceleration on.
const pad = buildTrack({ points: Array.from({ length: 24 }, (_, i) => [Math.sin((i / 24) * 2 * Math.PI) * 900, 900 - Math.cos((i / 24) * 2 * Math.PI) * 900, 0]), width: 200, runoff: 50 });

function accel(body) {
  const car = makeCar(pad, 0, 0, { body }),
    d = makeDriver({ pace: 1, lane: 0 });
  let t = 0,
    t100 = null;
  for (; t < 60; t += STEP) {
    stepCar(car, { ...drive(d, car, 0, pad, [], 0), throttle: 1, brake: 0 }, pad, STEP);
    if (t100 === null && car.u * 3.6 >= 100) t100 = t;
  }
  return { t100, top: car.u * 3.6 };
}
function aiLap(trackId, body = "gt") {
  const T = getTrack(trackId);
  const car = makeCar(T, T.length - 14, 0, { body }),
    d = makeDriver({ pace: 1, lane: 0 });
  stepCar(car, { throttle: 0, brake: 0, steer: 0 }, T, STEP);
  let prog = -14,
    last = car.track.s,
    t = 0,
    resets = 0,
    slow = 0,
    walls = 0;
  while (prog < T.length && t < 400) {
    const ev = stepCar(car, drive(d, car, prog, T, [], 0), T, STEP);
    walls += ev.filter((e) => e.type === "wall").length;
    t += STEP;
    let ds = car.track.s - last;
    if (ds < -T.length / 2) ds += T.length;
    if (ds > T.length / 2) ds -= T.length;
    prog += ds;
    last = car.track.s;
    slow = car.u < 4 ? slow + STEP : 0;
    if (slow > 2.2) resetCar(car, T), resets++, (slow = 0);
  }
  return { t, resets, walls };
}

test("bodies: three distinct cars; unknown ids fall back to the GT", () => {
  assert.deepEqual(Object.keys(BODIES), ["gt", "rally", "muscle"]);
  assert.equal(bodySpec("nope").id, "gt");
  assert.equal(makeCar(pad, 0, 0, { body: "rally" }).spec.mass, BODIES.rally.mass);
  const gt = accel("gt"),
    rally = accel("rally"),
    muscle = accel("muscle");
  for (const [k, r] of Object.entries({ gt, rally, muscle })) assert.ok(r.t100 > 3.5 && r.t100 < 6 && r.top > 220 && r.top < 300, k + " " + JSON.stringify(r));
  assert.ok(muscle.top > gt.top && gt.top > rally.top, "top speed order muscle > gt > rally");
  assert.ok(bodySpec("rally").surfaces.dirt.grip > 0.7 && bodySpec("rally").steerRate > bodySpec("gt").steerRate, "rally: dirt grip, quick steering");
});

test("rally keeps its speed on dirt better than the GT", () => {
  const dirt = buildTrack({ id: "d", name: "d", width: 2, runoff: 60, points: [[0, 0], [0, 4000], [600, 4000], [600, 0]], canyon: [0, 0, 0, 0] });
  const v = (body) => {
    const c = makeCar(dirt, 0, 20, { body });
    for (let t = 0; t < 15; t += STEP) stepCar(c, { throttle: 1, brake: 0, steer: 0 }, dirt, STEP);
    assert.equal(c.surface, "dirt");
    return c.u;
  };
  assert.ok(v("rally") > v("gt") + 5, "rally " + v("rally") + " gt " + v("gt"));
});

test("every body can be driven round every base track by the AI without getting stuck", () => {
  for (const id of Object.keys(TRACKS))
    for (const body of Object.keys(BODIES)) {
      const r = aiLap(id, body);
      assert.ok(r.t < 200 && r.resets === 0, `${id}/${body} ${JSON.stringify(r)}`);
    }
});

test("layouts: mirror and reverse are clean loops of the same length; reverse drives the other way", () => {
  assert.equal(LAYOUTS.length, Object.keys(TRACKS).length * 4);
  for (const id of LAYOUTS) {
    const def = trackDef(id);
    assert.equal(def.points.length, def.canyon.length, id);
    if (def.traffic) {
      assert.equal(def.rifts.length, 0, id + ": the city has no rift gates (traffic instead)");
      continue;
    }
    assert.equal(def.rifts.length, 2, id);
    assert.ok(def.rifts[0] > 0.1 && def.rifts[1] < 0.9 && def.rifts[0] < def.rifts[1], id);
  }
  for (const base of Object.keys(TRACKS)) {
    const a = getTrack(base),
      m = getTrack(base + ":m"),
      r = getTrack(base + ":r");
    assert.ok(Math.abs(a.length - m.length) < 2 && Math.abs(a.length - r.length) < 2, base + " lengths");
    assert.ok(Math.abs(m.samples[100].x + a.samples[100].x) < 0.5 && Math.abs(m.samples[100].z - a.samples[100].z) < 0.5, base + " mirrored");
    // reversed: start at the same spot, heading the opposite way
    assert.ok(Math.hypot(a.samples[0].x - r.samples[0].x, a.samples[0].z - r.samples[0].z) < 0.5);
    assert.ok(a.samples[0].tz * r.samples[0].tz + a.samples[0].tx * r.samples[0].tx < -0.9, base + " reversed heading");
    assert.ok(aiLap(base + ":mr").resets === 0, base + ":mr drivable");
  }
  assert.equal(trackDef("nope"), null);
  assert.equal(getTrack("nope").id, "canyon");
});

test("rift gates: through gate 1 into the other world, gate 2 back home, a nitro top-up each, net count", () => {
  const race = makeRace({ track: "canyon", rivals: 0, laps: 2 });
  const L = race.track.length;
  assert.deepEqual(race.rifts.map((g) => Math.round(g / L * 100)), [30, 68]);
  const d = makeDriver({ pace: 1, lane: 0 });
  const p = race.player;
  const seen = [];
  let boostAt = null;
  for (let t = 0; t < 400 && p.lap < 2; t += 0.05) {
    const b = p.car.boost;
    for (const e of stepRace(race, { ...drive(d, p.car, p.progress, race.track, [], 0), boost: false }, 0.05))
      if (e.type === "rift") seen.push(e.world), (boostAt ??= p.car.boost - b);
  }
  assert.deepEqual(seen, [1, 0, 1, 0]);
  assert.equal(race.riftCount, 4);
  assert.equal(race.world, 0);
  assert.ok(boostAt > RIFT.boost * 0.9, "boost top-up " + boostAt);
  assert.deepEqual(makeRace({ rivals: 0, rifts: false }).rifts, []);
});

test("rift gates: backing through a gate flips the world back without a reward", () => {
  const race = makeRace({ track: "harbor", rivals: 0 });
  const p = race.player;
  const g = race.rifts[0];
  // put the car just past the gate, then just before it
  const place = (s) => {
    const q = pointAt(race.track, s, 0);
    Object.assign(p.car, { x: q.x, z: q.z, yaw: q.yaw, hint: q.i });
  };
  race.clock = 1;
  race.phase = "racing";
  place(g - 3);
  stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 0.05);
  place(g + 3);
  const ev1 = stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 0.05).filter((e) => e.type === "rift");
  place(g - 3);
  const ev2 = stepRace(race, { throttle: 0, brake: 0, steer: 0 }, 0.05).filter((e) => e.type === "rift");
  assert.equal(ev1.length, 1);
  assert.equal(ev1[0].world, 1);
  assert.equal(ev2[0].back, true);
  assert.equal(race.world, 0);
  assert.equal(race.riftCount, 1);
});

test("unlocks: earned by play only, all reachable, nothing open at the start", () => {
  const s0 = emptyStats();
  assert.deepEqual(openIds(s0), []);
  assert.ok(isOpen("paint:anything-not-listed", s0));
  assert.ok(layoutOpen("canyon", s0) && !layoutOpen("harbor", s0) && !layoutOpen("canyon:m", s0));
  assert.equal(new Set(UNLOCKS.map((u) => u.id)).size, UNLOCKS.length);
  assert.equal(new Set(LIVERIES.map((u) => u.livery)).size, LIVERIES.length);
  // no randomness, no shop: every item names a career stat and a positive goal
  for (const u of UNLOCKS) assert.ok(u.need[1] > 0 && Object.keys(s0).includes(u.need[0]), u.id);
  // a first race opens the second track
  let s = addRun(s0, { kind: "race", place: 4, laps: 2, drift: 900, near: 2, rifts: 4 });
  assert.deepEqual(newlyOpen(s0, s).map((u) => u.id), ["track:harbor"]);
  assert.ok(layoutOpen("harbor", s));
  assert.equal(s.races, 1);
  assert.equal(s.wins, 0);
  // a season of play opens everything
  let all = s;
  for (let i = 0; i < 12; i++) all = addRun(all, { kind: "race", place: 1, laps: 2, drift: 4000, near: 5, rifts: 4 });
  for (let i = 0; i < 3; i++) all = addRun(addRun(all, { kind: "trial", laps: 3 }), { kind: "getaway", win: true });
  assert.equal(openIds(all).length, UNLOCKS.length);
  assert.ok(layoutOpen("harbor:mr", all));
  assert.deepEqual(nextUp(all), []);
  assert.equal(nextUp(s0).length, 3);
  assert.deepEqual(progressOf(UNLOCKS[0], s), { have: 1, need: 3 });
  // junk input never goes negative or NaN
  const junk = addRun(s0, { kind: "race", place: 9, laps: -5, drift: "x", near: null });
  assert.ok(Object.values(junk).every((v) => Number.isFinite(v) && v >= 0));
});
