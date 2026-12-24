import assert from "node:assert/strict"; import test from "node:test";
import { FLIGHTS, FT, MPH, best, fly, fromAir, fromTime, noAir, speedFor } from "../../lib/throwlab/flight.mjs";
import { ARM, RING, measure, oval } from "../../lib/throwlab/measure.mjs";
import { gains, goal, readFeet, sayFeet, tidy, timed, usualTime } from "../../lib/throwlab/plan.mjs";
const near = (a, b, by, say) => assert.ok(Math.abs(a - b) <= by, `${say ?? ""} ${a} should be within ${by} of ${b}`);

test("the best still-air throw at 25 m/s goes as far as the published one", () => near(best({ speed: 25, disc: "men", height: 1.8 }).far, 69.39, 0.4));
test("a measured 42.08 m throw (19.89 m/s, 38.5 degrees, 1.69 m) comes out right for a disc flown the ordinary way", () => near(fly({ speed: 19.89, angle: 38.5, height: 1.69, tilt: FLIGHTS.usual, disc: "men" }).far, 42.08, 0.6));
test("the three official throws from London 2017: the no-air sums match the report, and one headwind explains all three", () => {
  for (const [far, speed, angle, height, air] of [[69.21, 24.07, 38.08, 1.73, 14.1], [69.19, 23.97, 38.9, 1.65, 14.4], [65.83, 23.4, 37.17, 1.68, 15.1]]) {
    near(100 * fromAir(far, speed, angle, height), air, 0.15, "air");
    near(Math.max(...[14, 18, 22, 26, 30, 34].map((tilt) => fly({ speed, angle, height, tilt, disc: "men", wind: -5 }).far)), far, 0.9, "far");
  }
});
test("no air at all is the school formula", () => { const n = noAir(20, 45, 0); near(n.far, 400 / 9.81, 1e-6); near(n.time, 2 * 20 * Math.SQRT1_2 / 9.81, 1e-6); });
test("120 feet to 170 asks for about eight miles an hour more", () => { const at = (f) => speedFor(f * FT, { tilt: FLIGHTS.usual }) * MPH; near(at(120), 41.3, 0.4); near(at(170) - at(120), 7.9, 0.4); near(goal({ feet: 170, now: at(120) / MPH }).more, 7.9, 0.4); });

test("tape and stopwatch give the release back exactly when nothing is off", () => {
  for (const disc of ["women", "boys", "men"]) for (const speed of [14, 19, 24]) for (const angle of [28, 36, 44]) {
    const f = fly({ speed, angle, tilt: FLIGHTS.usual, disc }), r = fromTime({ far: f.far, time: f.time, disc }); near(r.speed, speed, 0.02); near(r.angle, angle, 0.1);
  }
});
test("a slow thumb and an unseen wobble stay inside the give it states", () => {
  for (const feet of [90, 120, 150, 180]) for (const tilt of [26, 36, 46]) for (const slip of [-0.12, 0, 0.12]) for (const angle of [31, 36, 41]) {
    const speed = speedFor(feet * FT, { tilt, angle }), r = timed({ feet, time: fly({ speed, tilt, angle }).time + slip });
    near(r.speed, speed, r.give + 0.01, `${feet} ft tilt ${tilt}`);
  }
  const usual = timed({ feet: 120, time: usualTime(120) }); assert.ok(usual.give * MPH < 1.8, `an ordinary 120 ft throw is known to ${usual.give * MPH} mph`);
});
test("a time and a distance that cannot belong together are refused", () => { assert.equal(timed({ feet: 120, time: 0.9 }), null); assert.equal(timed({ feet: 120, time: 5.5 }), null); near(usualTime(120), 2.74, 0.06); });

// A real pinhole camera on a tripod, so the reading is never checked against its own shortcuts.
const shoot = ({ speed, angle, away = 15, tall = 1.5, fps = 60, n = 6, side = 0, off = 0, roll = 0, W = 1920, wide = 9, pan = 0 }) => {
  const R = (d) => (d * Math.PI) / 180, f = (W * away) / wide, e = Math.atan2(tall - 1, away);
  const cam = ([x, y, z], i = 0) => { const X = x * Math.cos(R(off)) + y * Math.sin(R(off)), Y = -x * Math.sin(R(off)) + y * Math.cos(R(off)), d = away - Y, h = z - tall, deep = d * Math.cos(e) - h * Math.sin(e), up = h * Math.cos(e) + d * Math.sin(e), u = (f * X) / deep, v = (-f * up) / deep; return [W / 2 + u * Math.cos(R(roll)) - v * Math.sin(R(roll)) - pan * i, 500 + u * Math.sin(R(roll)) + v * Math.cos(R(roll)) + pan * 0.4 * i]; };
  const r = RING / 2, path = fly({ speed, angle, path: true, dt: 0.0005 }).path;
  const ring = [[-r, 0, 0], [r, 0, 0], [0, -r, 0], [0, r, 0]].map((p) => cam(p));
  const marks = Array.from({ length: n }, (_, i) => { const t = 0.004 + i / fps, [, x, z] = path[Math.round(t / 0.0005)], [px, py] = cam([0.5 + x * Math.cos(R(side)), ARM + x * Math.sin(R(side)), z], i); return { t, x: px, y: py, ...(pan ? { still: cam([3, -4, 0.3], i) } : {}) }; });
  return { ring, marks, away };
};
test("a film gives the speed and angle back", () => {
  for (const speed of [15, 19, 24]) for (const angle of [30, 38]) for (const fps of [30, 60, 240]) { const m = measure(shoot({ speed, angle, fps, n: fps > 100 ? 14 : 5 })); near(m.speed, speed, speed * 0.022, `${fps} fps`); near(m.angle, angle, 1.2); assert.equal(m.way, 1); }
});
test("a tilted phone, a high camera and a panning camera change nothing much", () => {
  for (const o of [{ roll: 6 }, { tall: 5 }, { pan: 7 }, { roll: -4, pan: 5 }]) { const m = measure(shoot({ speed: 19, angle: 36, ...o })); near(m.speed, 19, 0.5, JSON.stringify(o)); near(m.angle, 36, 1.8, JSON.stringify(o)); }
});
test("throws to the edge of the sector, seen from a camera that is not quite square, stay inside the stated give", () => {
  const seen = []; for (const side of [-15, 0, 15]) for (const off of [-6, 0, 6]) { const m = measure(shoot({ speed: 19, angle: 36, side, off })); seen.push(Math.abs(m.speed - 19) / m.give); }
  assert.ok(seen.filter((x) => x <= 1).length >= 8, String(seen)); assert.ok(Math.max(...seen) < 1.6, String(seen)); // nine in ten, and the tenth is close
});
test("forgetting that the arm is nearer than the circle costs a close camera more than ten in a hundred", () => { const s = shoot({ speed: 19, angle: 36, away: 6 }), m = measure({ ...s, away: 1e6 }); assert.ok(m.speed > 19 * 1.1); assert.ok(measure(s).give > measure(shoot({ speed: 19, angle: 36 })).give * 1.4); });
test("a film that cannot be read says why", () => {
  const s = shoot({ speed: 19, angle: 36 }); assert.equal(measure({ ...s, ring: [[1, 1], [2, 1], [1, 0], [1, 2]] }).error, "ring"); assert.equal(measure({ ...s, marks: s.marks.slice(0, 1) }).error, "marks");
  assert.equal(measure({ ...s, ring: [[0, 100], [200, 100], [100, 0], [100, 200]] }).error, "above"); near(oval([[0, 0], [30, 40], [15, 10], [15, 30]]).a, 25, 1e-9);
});
test("a world-class throw read off an old clip: 69.40 m, two pictures, 1/30 s apart", () => {
  // Points read by hand from a 320 x 240 clip. A throw that long leaves at about 24 to 25 m/s. The camera's distance is a guess.
  const a = (-2.8 * Math.PI) / 180, at = (x, y) => [115 + x * Math.cos(a) - y * Math.sin(a), 220 + x * Math.sin(a) + y * Math.cos(a)];
  const m = measure({ ring: [at(-76.5, 0), at(76.5, 0), at(0, -19.5), at(0, 19.5)], away: 40, tap: 1, marks: [{ t: 0, x: 205.2, y: 107.5, still: [0, 0] }, { t: 1.001 / 30, x: 246.1, y: 80.8, still: [-2.08, 0.63] }] });
  near(m.speed, 24.5, 0.8); assert.ok(m.give > 1.2);
});

test("speed is worth more feet than anything else, and a rough angle is never called", () => {
  const speed = speedFor(120 * FT, { tilt: FLIGHTS.usual }), g = gains({ speed, angle: 36, angleGive: 4 }); assert.equal(g[0].id, "speed"); near(g[0].feet, 5.8, 0.5);
  assert.equal(g.find((x) => x.id === "angle").unsure, true); const low = gains({ speed, angle: 24, angleGive: 4 }).find((x) => x.id === "angle"); assert.equal(low.unsure, false); assert.equal(low.way, 1); assert.ok(low.feet > 5);
});
test("distances are read the way people write them", () => { for (const [t, f] of [["120", 120], ["118 6", 118.5], ["118' 6\"", 118.5], ["118-06", 118.5], ["118.5", 118.5], ["99ft 3in", 99.25]]) near(readFeet(t), f, 1e-9, t); for (const t of ["", "abc", "12", "118 13", "900"]) assert.equal(readFeet(t), null, t); assert.equal(sayFeet(118.5), "118 ft 6 in"); assert.equal(sayFeet(119.99), "120 ft"); });
test("a spoiled store is made safe and keeps no names", () => { const t = tidy({ disc: "x", goal: "far", throws: [null, { when: 1, speed: 18, name: "Somebody", feet: "no" }, { speed: 3 }] }); assert.deepEqual([t.disc, t.goal, t.throws.length, "name" in t.throws[0], t.throws[0].feet], ["boys", 170, 1, false, null]); assert.equal(tidy(null).throws.length, 0); });
