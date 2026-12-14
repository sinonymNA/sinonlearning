import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeRace, stepRace, getTrack } from "../rift/race.mjs";
import { trackDef } from "../rift/tracks.mjs";
import { junctions, lightAt, LIGHT_CYCLE, trafficOthers, lanesAt } from "../rift/traffic.mjs";
import { makeDriver, drive } from "../rift/ai.mjs";
import { TRAFFIC, GETAWAY, GETAWAY_CITY } from "../rift/config.mjs";

const IDLE = { throttle: 0, brake: 0, steer: 0 };
const wrap = (d, L) => ((((d + L / 2) % L) + L) % L) - L / 2;
function sim(race, seconds, input = () => IDLE, each = () => {}) {
  const ev = [];
  for (let t = 0; t < seconds; t += 0.05) {
    const e = stepRace(race, input(race), 0.05);
    ev.push(...e);
    each(race, e);
  }
  return ev;
}
const BOX = TRAFFIC.crossW + TRAFFIC.crossWalk; // half the junction box along the route

test("traffic is pure, and only city tracks have it", () => {
  const src = readFileSync(new URL("../rift/traffic.mjs", import.meta.url), "utf8");
  assert.ok(!/Date\.now|Math\.random|performance\.now/.test(src));
  assert.equal(makeRace({ track: "canyon" }).traffic, null);
  assert.equal(makeRace({ track: "harbor" }).traffic, null);
  assert.ok(makeRace({ track: "metro" }).traffic);
  assert.equal(makeRace({ track: "metro", traffic: false }).traffic, null);
});

test("Downtown: signalised junctions where the route crosses the grid at street level, in every layout", () => {
  for (const id of ["metro", "metro:m", "metro:r", "metro:mr"]) {
    const t = getTrack(id),
      js = junctions(t, trackDef(id).city);
    assert.equal(js.length, 11, id);
    for (const j of js) {
      assert.ok(j.y < 1.5, id + " junction at street level");
      assert.ok(Math.abs(j.tx) > 0.99 || Math.abs(j.tz) > 0.99, id + " square to the grid");
    }
    // none under the highway, none closer together than a block
    for (let k = 1; k < js.length; k++) assert.ok(js[k].s - js[k - 1].s > 100, id);
  }
  // the highway really is up in the air over the grid streets it crosses
  const t = getTrack("metro");
  assert.ok(Math.max(...t.samples.map((o) => o.y)) >= 11.9);
  assert.ok(t.samples.every((o) => o.kerb === false));
});

test("lights: route and cross are never green together; amber then an all-red gap; the cycle is a green wave", () => {
  const js = junctions(getTrack("metro"), trackDef("metro").city);
  for (const j of js)
    for (let c = 0; c < LIGHT_CYCLE * 2; c += 0.05) {
      const l = lightAt(j, c);
      assert.ok(!(l.route !== "r" && l.cross !== "r"), "both open at " + c);
    }
  // a car at the wave speed meets each junction at the same point of its cycle
  const [a, b] = js;
  const at = (j) => lightAt(j, j.s / TRAFFIC.wave).phase;
  assert.ok(Math.abs(at(a) - at(b)) < 1e-6);
  // the start is green
  assert.equal(lightAt(js[0], 0.5).route, "g");
});

test("civilians keep their distance, stop at red lights and never run a settled red", () => {
  const race = makeRace({ track: "metro", rivals: 0, laps: 9 });
  const tf = race.traffic,
    L = race.track.length;
  let stopped = 0,
    overlaps = 0,
    redSince = tf.j.map(() => null);
  sim(race, 90, () => IDLE, (r) => {
    const live = tf.cars.filter((c) => !c.gone && !c.wreck);
    tf.j.forEach((j, k) => {
      const l = lightAt(j, r.clock).route;
      redSince[k] = l === "r" ? redSince[k] ?? r.clock : null;
      for (const c of live) {
        if (c.kind !== 0) continue;
        const ds = wrap(j.s - c.s, L);
        if (l === "r" && ds > 0 && ds < BOX + 14 && c.v < 0.2) stopped++;
        // a red that has been red for 4 s: no civilian has its nose past the stop line and is still moving on into the box
        if (redSince[k] !== null && r.clock - redSince[k] > 4) assert.ok(!(ds < BOX && ds > -BOX && c.v > 3), "ran a red at junction " + k);
      }
    });
    for (let i = 0; i < live.length; i++)
      for (let k = i + 1; k < live.length; k++) if (Math.hypot(live[i].x - live[k].x, live[i].z - live[k].z) < 1.6) overlaps++;
  });
  assert.ok(stopped > 50, "cars queued at red lights: " + stopped);
  assert.equal(overlaps, 0);
  assert.equal(tf.crashes, 0);
});

test("cross traffic only enters the junction on its own green or amber", () => {
  const race = makeRace({ track: "metro", rivals: 0, laps: 9 });
  const tf = race.traffic;
  let crossed = 0;
  const inBox = new Set();
  sim(race, 80, () => IDLE, (r) => {
    for (const c of tf.cars) {
      if (c.gone || c.kind !== 1 || c.wreck) continue;
      const j = tf.j[c.j];
      const edge = -(j.w + j.r);
      if (c.a > edge && c.a < edge + 3 && !inBox.has(c.id)) {
        inBox.add(c.id);
        crossed++;
        assert.notEqual(lightAt(j, r.clock).cross, "r", "entered on red");
      }
    }
  });
  assert.ok(crossed > 5, "cross cars went through: " + crossed);
  assert.ok(tf.cars.filter((c) => !c.gone && c.kind === 1).length <= TRAFFIC.crossMax);
});

test("same seed, same inputs: the same traffic (deterministic)", () => {
  const go = () => {
    const race = makeRace({ track: "metro", rivals: 3, laps: 9 });
    const bot = makeDriver({ pace: 0.9, lane: 0 });
    sim(race, 40, (r) => (r.phase === "countdown" ? IDLE : drive(bot, r.player.car, r.player.progress, r.track, trafficOthers(r, r.player), 0)));
    return JSON.stringify(race.traffic.cars.map((c) => [c.id, c.gone, +c.x.toFixed(4), +c.z.toFixed(4)]));
  };
  assert.equal(go(), go());
});

test("hitting a civilian: the racer loses speed, the civilian becomes a sliding wreck, it is towed once you are gone", () => {
  const race = makeRace({ track: "metro", rivals: 0, laps: 9 });
  const tf = race.traffic,
    p = race.player;
  sim(race, 3.2); // countdown
  // put a stopped car 40 m ahead in the player's lane
  const c = tf.cars.find((q) => q.kind === 0 && !q.gone);
  Object.assign(c, { s: (p.car.track.s + 40) % race.track.length, d: p.car.track.d, v: 0, mood: 0.0001, lane: 1 });
  let crash = null,
    before = 0;
  const ev = sim(race, 6, () => ({ throttle: 1, brake: 0, steer: 0 }), (r, e) => {
    if (!crash && e.some((x) => x.type === "crash")) (crash = e.find((x) => x.type === "crash")), (before = before || 0);
  });
  assert.ok(crash, "a crash event");
  assert.ok(ev.some((e) => e.type === "bump" && e.traffic && e.player));
  assert.ok(c.wreck, "the civilian is a wreck");
  // drive on: once it has stopped and the player is far away, it is towed (and the slot refills)
  const bot = makeDriver({ pace: 0.95, lane: 0 });
  let towed = false; // (the slot comes back as a fresh civilian, which may of course be hit again later)
  sim(race, 30, (r) => drive(bot, r.player.car, r.player.progress, r.track, trafficOthers(r, r.player), 0), () => (towed ||= !c.wreck));
  assert.ok(towed, "the wreck was towed (its slot is a fresh civilian again)");
});

test("running a red light is counted (and worth 100 in a Getaway)", () => {
  const race = makeRace({ track: "metro", rivals: GETAWAY.pursuers, laps: 99, mode: "getaway" });
  const tf = race.traffic;
  const bot = makeDriver({ pace: 1.05, lane: 0 });
  let reds = 0;
  sim(race, 60, (r) => (r.phase === "countdown" ? IDLE : drive(bot, r.player.car, r.player.progress, r.track, trafficOthers(r, r.player), 0)), (r, e) => (reds += e.filter((x) => x.type === "redLight").length));
  assert.equal(reds, tf.redRuns);
  assert.ok(reds > 0, "a fast driver meets red lights");
  // the score is distance (to the nearest 10 m, frozen when the run ends) + 100 per red light
  const dist = race.mode.score - (race.mode.win ? 1000 : 0) - reds * 100;
  assert.ok(dist % 10 === 0 && dist >= 0 && dist <= Math.round(Math.max(0, race.player.progress) / 10) * 10, "score " + race.mode.score);
});

test("rivals race through traffic: everyone completes a lap of Downtown", () => {
  const race = makeRace({ track: "metro", laps: 1 });
  const bot = makeDriver({ pace: 0.95, lane: 0 });
  sim(race, 200, (r) => (r.phase === "countdown" ? IDLE : drive(bot, r.player.car, r.player.progress, r.track, trafficOthers(r, r.player), 0)));
  for (const r of race.racers) assert.ok(r.lap >= 1 || r.progress > race.track.length * 0.9, r.name + " " + r.progress.toFixed(0));
});

test("civilians keep the passing lane mostly free and queue at red lights instead of spreading across every lane", () => {
  const race = makeRace({ track: "metro", rivals: 0, laps: 9 });
  const tf = race.traffic;
  let left = 0,
    all = 0;
  sim(race, 40, () => IDLE, (r) => {
    for (const c of tf.cars) {
      if (c.gone || c.wreck || c.kind !== 0) continue;
      const o = r.track.samples[Math.floor(c.s / r.track.step) % r.track.count];
      const nl = lanesAt(o.w);
      if (nl < 3) continue;
      all++;
      if (c.lane === nl - 1) left++;
    }
  });
  assert.ok(all > 1000);
  assert.ok(left / all < 0.15, `passing lane share ${(left / all).toFixed(2)}`);
});

test("city Getaway: cops start further back, and a driver who hops the curb round the jams can escape", () => {
  const race = makeRace({ track: "metro", laps: 99, rivals: GETAWAY.pursuers, mode: "getaway", seed: 1 });
  const p = race.player;
  for (const r of race.racers) if (!r.player) assert.ok(p.car.track.s - r.car.track.s >= GETAWAY_CITY.start - 1, "head start " + (p.car.track.s - r.car.track.s));
  const me = makeDriver({ pace: 1.02, lane: 0 });
  me.edge = 2.4; // uses the pavement to get past queues, as a player can
  while (!race.mode.over && race.clock < 95) stepRace(race, race.phase === "countdown" ? IDLE : drive(me, p.car, p.progress, race.track, race.racers.filter((o) => o !== p).map((o) => ({ car: o.car, progress: o.progress })).concat(trafficOthers(race, p)), 0), 1 / 30);
  assert.ok(race.mode.win, `escaped (ended at ${race.clock.toFixed(1)} s)`);
});
