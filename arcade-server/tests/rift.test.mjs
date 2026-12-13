import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildTrack, project, pointAt } from "../rift/track.mjs";
import { makeCar, stepCar } from "../rift/car.mjs";
import { makeDriver, drive } from "../rift/ai.mjs";
import { makeRace, stepRace, ghostAt, getTrack } from "../rift/race.mjs";
import { TRACKS } from "../rift/tracks.mjs";
import { STEP, RIVALS } from "../rift/config.mjs";

const dir = path.join(path.dirname(new URL(import.meta.url).pathname), "../rift");
const run = (car, track, seconds, input) => {
  const ev = [];
  for (let t = 0; t < seconds; t += STEP) ev.push(...stepCar(car, typeof input === "function" ? input(t, car) : input, track, STEP));
  return ev;
};
// A huge flat ring for handling tests (no walls in reach).
const pad = buildTrack({ points: Array.from({ length: 24 }, (_, i) => [Math.sin((i / 24) * 2 * Math.PI) * 900, 900 - Math.cos((i / 24) * 2 * Math.PI) * 900, 0]), width: 200, runoff: 50 });

test("engine is pure: no wall clock or unseeded randomness", () => {
  for (const f of fs.readdirSync(dir)) {
    const src = fs.readFileSync(path.join(dir, f), "utf8");
    assert.ok(!/Date\.now|Math\.random|performance\.now/.test(src), f);
  }
});

test("every track is a clean loop: no overlapping stretches, sane length, kerbs in corners", () => {
  for (const def of Object.values(TRACKS)) {
    const t = buildTrack(def);
    assert.ok(t.length > 2500 && t.length < 7000, def.id + " length " + t.length);
    let worst = Infinity;
    for (let i = 0; i < t.count; i += 4)
      for (let j = 0; j < t.count; j += 4) {
        let ds = Math.abs(i - j);
        ds = Math.min(ds, t.count - ds);
        if (ds < 150) continue;
        const a = t.samples[i],
          b = t.samples[j];
        worst = Math.min(worst, Math.hypot(a.x - b.x, a.z - b.z) - (a.w + a.r + b.w + b.r));
      }
    assert.ok(worst > 20, def.id + " stretches too close: " + worst);
    assert.ok(t.samples.some((s) => s.kerb) && t.samples.some((s) => !s.kerb));
    assert.equal(def.canyon.length, def.points.length);
  }
});

test("projection round-trips a point on the track", () => {
  const t = getTrack("canyon");
  for (const s of [0, 500, 1700, 3000]) {
    const p = pointAt(t, s, 3);
    const q = project(t, p.x, p.z, p.i);
    assert.ok(Math.abs(q.d - 3) < 0.05, "d " + q.d);
    assert.ok(Math.abs(q.s - s) < 1.5, "s " + q.s);
  }
});

// Holds the ring's centre line with full throttle (the ring is wide enough that its speed limit is never reached).
const cruise = (extra = {}) => {
  const d = makeDriver({ pace: 1, lane: 0 });
  return (t, car) => ({ ...drive(d, car, 0, pad, [], 0), throttle: 1, brake: 0, ...extra });
};

test("launch: 0-100 km/h in a sporty 3.5-5 s, top speed 250-300 km/h", () => {
  const car = makeCar(pad, 0, 0);
  const steer = cruise();
  let t100 = null,
    t = 0;
  for (; t < 60; t += STEP) {
    stepCar(car, steer(t, car), pad, STEP);
    if (t100 === null && car.u * 3.6 >= 100) t100 = t;
  }
  assert.ok(t100 > 3.5 && t100 < 5, "0-100 " + t100);
  assert.ok(car.u * 3.6 > 250 && car.u * 3.6 < 300, "top " + car.u * 3.6);
});

test("full lock at speed grips or slides but never spins; brakes stop the car", () => {
  for (const script of [
    (t) => ({ throttle: 1, brake: 0, steer: t > 4 ? 1 : 0 }),
    (t) => ({ throttle: t < 4 ? 1 : 0, brake: t > 4 && t < 5 ? 1 : 0, steer: t > 4.3 ? 1 : 0 }),
    (t) => ({ throttle: 1, brake: 0, steer: t > 3 ? Math.sign(Math.sin(t * 3)) : 0 }),
  ]) {
    const car = makeCar(pad, 0, 0);
    let worst = 0;
    run(car, pad, 10, (t, c) => {
      worst = Math.max(worst, Math.abs(Math.atan2(c.v, Math.abs(c.u))));
      return script(t);
    });
    assert.ok(worst < 1.2, "slip " + worst);
  }
  const car = makeCar(pad, 0, 0);
  run(car, pad, 5, { throttle: 1, brake: 0, steer: 0 });
  let stop = 0;
  while (car.u > 0.5 && stop < 10) (stop += STEP), stepCar(car, { throttle: 0, brake: 1, steer: 0 }, pad, STEP);
  assert.ok(stop < 4.5, "stopping time " + stop); // ~1.1 g from 130+ km/h
});

test("a handbrake flick starts a drift that scores points and fills the boost meter, then recovers", () => {
  const car = makeCar(pad, 0, 0);
  const b0 = car.boost;
  const ev = run(car, pad, 10, (t) => ({ throttle: 1, brake: 0, steer: t > 4 && t < 6 ? 1 : t >= 6 && t < 6.5 ? -0.4 : 0, handbrake: t > 4 && t < 4.5 }));
  const end = ev.find((e) => e.type === "driftEnd");
  assert.ok(ev.some((e) => e.type === "driftStart"));
  assert.ok(end && end.points > 20, JSON.stringify(end));
  assert.ok(car.boost > b0 + 0.1);
  assert.ok(Math.abs(Math.atan2(car.v, car.u)) < 0.1 && car.u > 30, "recovered");
});

test("boost spends the meter and adds speed", () => {
  const a = makeCar(pad, 0, 0),
    b = makeCar(pad, 0, 0);
  run(a, pad, 5, cruise());
  run(b, pad, 5, cruise());
  run(a, pad, 1.2, cruise());
  run(b, pad, 1.2, cruise({ boost: true }));
  assert.ok(b.u > a.u + 3, b.u + " vs " + a.u);
  assert.ok(b.boost < a.boost);
});

test("walls scrape: hitting a barrier at an angle keeps most of the speed and never bounces backwards", () => {
  const t = getTrack("canyon");
  const car = makeCar(t, 100, 0);
  run(car, t, 4, { throttle: 1, brake: 0, steer: 0 });
  const before = car.u;
  const ev = run(car, t, 3, { throttle: 1, brake: 0, steer: 1 });
  assert.ok(ev.some((e) => e.type === "wall"), "hit the wall");
  assert.ok(car.u > before * 0.55, car.u + " of " + before);
  assert.ok(car.u > 0);
});

test("rival drivers lap the canyon cleanly", () => {
  const t = getTrack("canyon");
  for (const spec of RIVALS.slice(0, 3)) {
    const car = makeCar(t, 0, spec.lane),
      d = makeDriver(spec);
    stepCar(car, { throttle: 0, brake: 0, steer: 0 }, t, STEP);
    let walls = 0,
      prog = 0,
      last = car.track.s,
      time = 0;
    while (prog < t.length && time < 200) {
      for (const e of stepCar(car, drive(d, car, prog, t, [], 0), t, STEP)) if (e.type === "wall") walls++;
      let ds = car.track.s - last;
      if (ds < -t.length / 2) ds += t.length;
      if (ds > t.length / 2) ds -= t.length;
      prog += ds;
      last = car.track.s;
      time += STEP;
    }
    assert.ok(prog >= t.length, spec.name + " finished the lap");
    assert.ok(time > 80 && time < 140, spec.name + " lap " + time);
    assert.ok(walls <= 2, spec.name + " walls " + walls);
  }
});

function botRace() {
  const race = makeRace({ laps: 1, rivals: 3 });
  const bot = makeDriver({ pace: 0.96, lane: 0 });
  const ev = [];
  for (let i = 0; i < 60 * 200 && race.phase !== "finished"; i++) {
    const p = race.player;
    ev.push(...stepRace(race, race.phase === "racing" ? drive(bot, p.car, p.progress, race.track, [], 0) : { throttle: 0, brake: 0, steer: 0 }, 1 / 60));
  }
  return { race, ev };
}

test("a race counts down, goes, laps, finishes and records a ghost; it is deterministic", () => {
  const a = botRace(),
    b = botRace();
  assert.equal(a.ev.filter((e) => e.type === "beep").length, 3);
  assert.ok(a.ev.some((e) => e.type === "go"));
  assert.equal(a.race.phase, "finished");
  const fin = a.ev.find((e) => e.type === "finish" && e.player);
  assert.ok(fin && fin.place >= 1 && fin.place <= 4);
  assert.ok(a.race.newBest && a.race.newBest.t.length > 500);
  assert.equal(a.race.player.finished, b.race.player.finished);
  assert.deepEqual(a.race.order, b.race.order);
});

test("cars on the grid hold still until GO", () => {
  const race = makeRace({ laps: 1 });
  const x = race.player.car.x,
    z = race.player.car.z;
  stepRace(race, { throttle: 1, brake: 0, steer: 1 }, 2);
  assert.equal(race.phase, "countdown");
  assert.ok(Math.hypot(race.player.car.x - x, race.player.car.z - z) < 0.2);
});

test("ghost interpolation", () => {
  const g = { t: [0, 1, 2], x: [0, 10, 20], z: [0, 0, 10], yaw: [0, 0, 1] };
  assert.deepEqual(ghostAt(g, 0.5), { x: 5, z: 0, yaw: 0 });
  assert.equal(ghostAt(g, 1.5).z, 5);
  assert.equal(ghostAt(g, 3), null);
});
