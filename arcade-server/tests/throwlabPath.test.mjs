import assert from "node:assert/strict"; import test from "node:test";
import { FLIGHTS, FT, MPH, speedFor } from "../../lib/throwlab/flight.mjs"; import { LIFTS, STAND, asSquat, path, readLift, sayPath, strong } from "../../lib/throwlab/path.mjs"; import { tidy } from "../../lib/throwlab/plan.mjs";
const thrown = (feet, o = {}) => ({ feet, speed: speedFor(feet * FT, { disc: o.disc ?? "boys", tilt: FLIGHTS.usual }), angle: 36, disc: "boys", goal: 170, ...o }), ids = (w) => w.steps.map((s) => s.id).join(" ");

test("the steps climb from the throw to the goal, in distance and in speed", () => {
  for (const disc of ["women", "boys", "junior", "men"]) for (const feet of [45, 90, 121, 137.5, 150, 167]) for (const goal of [125, 170, 200]) {
    const w = path(thrown(feet, { goal, disc })); if (goal - feet <= 2) { assert.ok(w.there); continue; }
    let last = feet, mph = 0; assert.ok(w.steps.length >= 1 && w.steps.length <= 4); for (const s of w.steps) { assert.ok(s.to > last && s.mph > mph, `${feet} to ${goal}: ${s.to}`); assert.ok(s.stand < s.to, "a standing throw is never asked to beat the full one"); assert.equal(s.from, last); last = s.to; mph = s.mph; }
    assert.equal(last, goal); assert.equal(new Set(w.steps.map((s) => s.id)).size, w.steps.length, "no step twice");
  }
});
test("90 to 170 is thirteen miles an hour in four steps", () => { const w = path(thrown(90)); assert.deepEqual(w.steps.map((s) => s.to), [110, 130, 150, 170]); assert.ok(Math.abs(w.more - 13.6) < 0.5, `${w.more}`); assert.equal(Math.round(w.need), 49); });
test("the standing throw decides what comes first, and only when it is well out of the ordinary", () => {
  assert.equal(path(thrown(120)).why, "guess"); assert.equal(path(thrown(120, { stand: 100 })).why, "even"); assert.equal(ids(path(thrown(120, { stand: 100 }))), "finish turn speed");
  const idle = path(thrown(120, { stand: 115 })); assert.equal(ids(idle), "turn finish speed"); assert.match(idle.steps[0].why, /115 feet, and the whole turn adds only 5 feet/);
  const costs = path(thrown(120, { stand: 124 })); assert.equal(costs.steps[0].id, "turn"); assert.match(costs.steps[0].why, /costing feet/); assert.ok(!/-\d/.test(JSON.stringify(costs.steps.map((s) => [s.why, s.done])))); 
  const weak = path(thrown(120, { stand: 80 })); assert.equal(weak.steps[0].id, "finish"); assert.match(weak.steps[0].why, /turn adds 40 feet/); assert.ok(STAND.finishWeak < STAND.good && STAND.good < STAND.turnIdle);
});
test("an angle is only called when it is further off than the reading could be wrong", () => {
  assert.equal(path(thrown(120, { angle: 24, angleGive: 14 })).quick, null); assert.equal(path(thrown(120, { angle: 34, angleGive: 2 })).quick, null);
  const q = path(thrown(120, { angle: 22, angleGive: 4 })).quick; assert.equal(q.way, 1); assert.ok(q.feet > 8 && q.feet < 22, `${q.feet}`);
});
test("a lift is read the way people write it, and a set counts for what it is worth", () => {
  for (const [t, lb] of [["185", 185], ["185 lb", 185], ["225lbs", 225], ["84 kg", 185], ["155 x 5", 181], ["155x5", 181], ["135 for 10", 180]]) assert.equal(readLift(t)?.lb, lb, t); for (const t of ["", "lots", "20", "1850", "155 x 30", "-185", "155 x 0"]) assert.equal(readLift(t), null, t);
});
test("a 185 bench and a 225 squat are enough for 170, because they were enough for 180", () => {
  const s = strong({ bench: 185, squat: 225, goal: 170 }); assert.equal(s.says, "yes"); assert.equal(s.from, "did"); assert.equal(LIFTS.boys.did.feet, 180);
  const near = strong({ bench: 155, squat: 205, goal: 170 }); assert.equal(near.says, "near"); assert.deepEqual(near.short, [{ lift: "bench", by: 30 }, { lift: "squat", by: 20 }]); assert.equal(strong({ bench: 95, squat: 135, goal: 170 }).says, "build"); assert.equal(strong({ goal: 170 }), null);
});
test("past what is known, and for discs nobody has told us about, it gives no number", () => {
  assert.equal(strong({ bench: 300, squat: 400, goal: 190 }).says, "none"); assert.equal(strong({ bench: 200, squat: 300, goal: 150, disc: "men" }).says, "none"); assert.equal(strong({ clean: 250, goal: 170 }).says, "none"); assert.equal(strong({ bench: 140, squat: 170, goal: 115, disc: "women" }).says, "yes"); assert.equal(strong({ bench: 140, squat: 170, goal: 150, disc: "women" }).says, "none");
});
test("the energy in the disc, as a squat: worked out by hand for 170 feet", () => { const v = speedFor(170 * FT, { disc: "boys", tilt: FLIGHTS.usual }), lb = (0.5 * 1.6 * v * v) / (9.81 * 0.6) * 2.20462; assert.ok(Math.abs(v * MPH - 49.2) < 0.3); assert.ok(Math.abs(asSquat(170) - lb) <= 2.5); assert.equal(asSquat(170), 145); });
test("the text to send says it all, plainly, with no names, and the words keep the house manner", () => {
  for (const stand of [null, 85, 118, 125, 95]) for (const feet of [90, 120, 155]) {
    const w = path(thrown(feet, { stand, angle: 24, angleGive: 4 })), t = sayPath({ feet, goal: 170, way: w, lifts: strong({ bench: 185, squat: 225, goal: 170 }) }); for (const s of w.steps) assert.ok(t.includes(`${s.to} feet: ${s.title}`)); assert.match(t, /Strong enough for 170 feet already/); assert.ok(!/undefined|NaN|null|—/.test(t + w.steps.map((s) => Object.values(s).join(" ")).join(" ")));
  }
  assert.match(sayPath({ feet: 171, goal: 170, way: path(thrown(171)) }), /new goal/);
});
test("answers in the store are made safe, and nothing else is let in", () => {
  assert.deepEqual(tidy({ told: { stand: 100, bench: "185", squat: 225, clean: 9999, name: "Somebody" } }).told, { stand: 100, bench: null, squat: 225, clean: null }); assert.equal(tidy({ told: { bench: 2 } }).told, null); assert.equal(tidy(null).told, null);
});
