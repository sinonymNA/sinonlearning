import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeRace, stepRace } from "../rift/race.mjs";
import { stepMode, driftZones, dailyRun, modePlace, MODES } from "../rift/modes.mjs";
import { makeDriver, drive } from "../rift/ai.mjs";
import { STEP, BOMB, DRIFTX, GETAWAY, ELIM } from "../rift/config.mjs";

/** Run a race with the player driven by an AI at `pace` (or idle), in small steps, until over or maxS. */
function run(race, maxS, pace = 0.95) {
  const bot = pace ? makeDriver({ pace, lane: 0 }) : null;
  const ev = [];
  for (let t = 0; t < maxS && !race.mode?.over; t += 0.1) {
    const p = race.player;
    const inp = bot && race.phase !== "countdown" ? drive(bot, p.car, p.progress, race.track, [], 0) : { throttle: 0, brake: 0, steer: 0 };
    ev.push(...stepRace(race, inp, 0.1));
  }
  return ev;
}

test("modes are pure: no clocks or randomness in modes.mjs", () => {
  const src = readFileSync(new URL("../rift/modes.mjs", import.meta.url), "utf8");
  assert.ok(!/Date\.now|Math\.random|performance\.now/.test(src));
  for (const k of ["bomb", "elimination", "drift", "getaway"]) assert.ok(MODES[k].name && MODES[k].blurb);
});

test("Bomb: armed on the leader after the start, passed on by a touch, the pass-back is blocked, the fuse knocks the holder out", () => {
  const race = makeRace({ mode: "bomb", rivals: 5, laps: 99 });
  run(race, 3 + BOMB.arm + 0.5);
  const m = race.mode;
  assert.notEqual(m.holder, null, "armed");
  m.immune.clear();
  const h = m.holder, other = race.racers.find((r) => r.id !== h && r.out === null).id;
  race.touches = [[h, other]];
  const ev = [];
  stepMode(race, ev, 0);
  assert.equal(m.holder, other);
  assert.ok(ev.some((e) => e.type === "bomb" && e.from === h));
  race.touches = [[other, h]];
  stepMode(race, [], 0);
  assert.equal(m.holder, other, "the last holder is immune for a moment");
  // Let the fuse run out with nobody touching anybody.
  m.fuse = STEP / 2;
  race.touches = [];
  const ev2 = [];
  stepMode(race, ev2, 0);
  assert.ok(ev2.some((e) => e.type === "boom" && e.racer === other));
  assert.notEqual(race.racers[other].out, null);
  assert.equal(m.holder, null);
  assert.ok(m.fuseMax < BOMB.fuse, "fuses get shorter");
});

test("Bomb plays out to one survivor, deterministically", () => {
  const a = makeRace({ mode: "bomb", rivals: 5, laps: 99 }), b = makeRace({ mode: "bomb", rivals: 5, laps: 99 });
  run(a, 260);
  run(b, 260);
  assert.ok(a.mode.over, "the game ends");
  const alive = a.racers.filter((r) => r.out === null);
  assert.ok(alive.length >= 1);
  if (a.mode.win) assert.equal(alive.length, 1);
  else assert.notEqual(a.player.out, null);
  assert.deepEqual(a.racers.map((r) => r.out), b.racers.map((r) => r.out));
  assert.equal(a.phase, "finished");
  assert.ok(modePlace(a) >= 1 && modePlace(a) <= 6);
});

test("Elimination: the last car is knocked out each half lap of the leader; knocked-out cars rank last", () => {
  const race = makeRace({ mode: "elimination", rivals: 5, laps: 99 });
  const ev = run(race, 400, 0.99);
  const outs = ev.filter((e) => e.type === "out");
  assert.ok(outs.length >= 1);
  assert.ok(race.mode.over);
  for (const r of race.racers.filter((r) => r.out !== null)) assert.ok(race.order.indexOf(r.id) >= race.racers.filter((x) => x.out === null).length);
  if (race.mode.win) {
    assert.equal(outs.length, 5);
    assert.equal(modePlace(race), 1);
  } else assert.equal(outs[outs.length - 1].player, true);
  assert.ok(race.mode.gate > ELIM.first);
  // a knocked-out car never moves again
  const parked = race.racers.find((r) => r.out !== null && !r.player);
  if (parked) {
    const x = parked.car.x;
    run(race, 2);
    assert.equal(parked.car.x, x);
  }
});

test("Drift Attack: zones exist on real corners, chained and zoned drifts multiply, the clock ends it at 60 s", () => {
  const race = makeRace({ mode: "drift", rivals: 0, laps: 99 });
  const zones = driftZones(race.track);
  assert.ok(zones.length >= 3, `${zones.length} drift zones`);
  assert.ok(zones.every((z) => z.s1 - z.s0 >= DRIFTX.minZone));
  run(race, 3.2, 0); // through the countdown
  const m = race.mode;
  // A drift fully in a zone, then a chained one outside it.
  m.ticks = 10; m.zoneTicks = 10;
  let ev = [{ type: "driftEnd", player: true, points: 100 }];
  stepMode(race, ev, 0);
  assert.equal(ev[1].points, 100 * DRIFTX.zone);
  m.ticks = 10; m.zoneTicks = 0;
  ev = [{ type: "driftEnd", player: true, points: 100 }];
  stepMode(race, ev, 0);
  assert.equal(ev[1].mult, 2, "chained within the gap");
  assert.equal(m.score, 200 + 200);
  ev = [{ type: "wall", player: true }];
  stepMode(race, ev, 0);
  assert.equal(m.chain, 1, "a wall breaks the chain");
  run(race, DRIFTX.time + 2, 0);
  assert.ok(m.over && m.win);
  assert.ok(Math.abs(race.player.finished - DRIFTX.time) < 0.05);
});

test("Getaway: pursuers start behind; sit still and you get busted; keep the heat off for 90 s and you escape", () => {
  const race = makeRace({ mode: "getaway", rivals: GETAWAY.pursuers, laps: 99 });
  assert.equal(race.racers.length, GETAWAY.pursuers + 1);
  for (const r of race.racers) if (!r.player) assert.ok(r.progress < race.player.progress - 30);
  const ev = run(race, 80, 0);
  assert.ok(ev.some((e) => e.type === "busted"));
  assert.equal(race.mode.win, false);

  const free = makeRace({ mode: "getaway", rivals: GETAWAY.pursuers, laps: 99 });
  const out = [];
  for (let t = 0; t < GETAWAY.time + 6 && !free.mode.over; t += 0.1) {
    for (let k = 0; k < 12 && !free.mode.over; k++) {
      out.push(...stepRace(free, { throttle: 0, brake: 0, steer: 0 }, STEP));
      free.mode.heat = 0; // as if always clear
    }
  }
  assert.ok(out.some((e) => e.type === "escaped"));
  assert.ok(free.mode.win && free.mode.score >= 1000);
});

test("Daily Run: the same challenge for everyone on a day, varied across days", () => {
  assert.deepEqual(dailyRun("2026-12-14"), dailyRun("2026-12-14"));
  const days = Array.from({ length: 28 }, (_, i) => dailyRun(`2026-12-${String(i + 1).padStart(2, "0")}`));
  const kinds = new Set(days.map((d) => d.kind));
  assert.ok(kinds.size >= 4, [...kinds].join(","));
  for (const d of days) {
    assert.ok(["drift", "getaway", "bomb", "elimination", "trial"].includes(d.kind));
    assert.ok(d.rivalPace >= 0.97 && d.rivalPace <= 1.03);
  }
  const quick = makeRace({ mode: "bomb", rivals: 5, rivalPace: 1.03 });
  assert.ok(quick.racers[0].driver.pace > 0.95 * 1.02);
});
