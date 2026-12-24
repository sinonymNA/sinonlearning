import assert from "node:assert/strict"; import test from "node:test";
import { FLIGHTS, FT, MPH, best, fly, fromAir, fromTime, noAir, speedFor } from "../../lib/throwlab/flight.mjs";
import { apart, doubled, follow, greys, inside } from "../../lib/throwlab/follow.mjs";
import { gains, goal, readFeet, sayFeet, tidy, timed, usualTime } from "../../lib/throwlab/plan.mjs";
import { LENS, RING, oval, read } from "../../lib/throwlab/space.mjs";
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

// A pinhole camera written out separately from the solver's own, so the reading is never checked against its own shortcuts.
// `way` is which way the throw goes: 0 to the right across the picture, -90 straight away from the camera, 90 straight at it.
let seed = 5; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }, wob = () => (rnd() + rnd() + rnd() - 1.5) * 2; // about one, either way
const shoot = ({ speed, angle, away = 8, tall = 1.4, fps = 30, secs = 0.8, way = 0, roll = 0, W = 1920, H = 1080, lens = LENS, rough = 0, tilt = 32, wind = 0 }) => {
  const R = (d) => (d * Math.PI) / 180, f = W * lens, e = Math.atan2(tall - 1.6, away), c = Math.cos(R(way)), s = Math.sin(R(way));
  const cam = ([x, y, z]) => { const d = away - y, h = z - tall, deep = d * Math.cos(e) - h * Math.sin(e), up = h * Math.cos(e) + d * Math.sin(e), u = (f * x) / deep, v = (-f * up) / deep; return [W / 2 + u * Math.cos(R(roll)) - v * Math.sin(R(roll)) + wob() * rough, H / 2 + u * Math.sin(R(roll)) + v * Math.cos(R(roll)) + wob() * rough]; };
  const r = RING / 2, path = fly({ speed, angle, tilt, wind, path: true, dt: 0.0005 }).path, at = (a, b, z) => cam([a * c - b * s, a * s + b * c, z]);
  const marks = Array.from({ length: Math.round(secs * fps) }, (_, i) => { const t = 0.004 + i / fps, [, x, z] = path[Math.round(t / 0.0005)], [px, py] = at(1.15 + x, 0.5, z); return { t, x: px, y: py }; }).filter((m) => m.x > 0 && m.x < W && m.y > 0 && m.y < H);
  return { ring: [[-r, 0, 0], [r, 0, 0], [0, -r, 0], [0, r, 0]].map(cam), front: at(r, 0, 0), marks, size: [0, 0, W, H] };
};

test("a film gives the speed and angle back from any side", () => {
  for (const way of [0, -45, -65, -80, 180, 35]) for (const speed of [16, 21]) { const m = read(shoot({ speed, angle: 36, way })), say = `${way} degrees, ${speed} m/s`; near(m.speed, speed, speed * 0.045, say); near(m.angle, 36, 2.5, say); near(m.away, 8, 0.3, say); }
});
test("a tilted phone, a seat in the stands and a fast camera change nothing much", () => { for (const o of [{ roll: 6 }, { tall: 5, away: 14 }, { fps: 120 }, { roll: -4, way: -60 }]) { const m = read(shoot({ speed: 19, angle: 36, ...o })); near(m.speed, 19, 0.9, JSON.stringify(o)); near(m.angle, 36, 2.5, JSON.stringify(o)); } });
test("with shaky taps, an unknown lens, wind and a disc that flies its own way, nine throws in ten stay inside the stated give", () => {
  let speed = 0, far = 0, n = 0; for (const way of [0, -30, -55, -75]) for (let i = 0; i < 10; i++) { const o = { speed: 15 + 8 * rnd(), angle: 36 + 4 * wob(), tilt: 32 + 7 * wob(), wind: 1.5 * wob() }, m = read(shoot({ ...o, way: way + 6 * wob(), lens: LENS * (1 + 0.06 * wob()), rough: 1.2 })); speed += Math.abs(m.speed - o.speed) <= m.give; far += Math.abs(m.far - fly(o).far) <= m.farGive; n++; }
  assert.ok(speed >= n * 0.9, `speed ${speed} of ${n}`); assert.ok(far >= n * 0.9, `distance ${far} of ${n}`);
});
test("a known distance to the circle gives the phone's lens away, and a taped throw sharpens the speed", () => {
  const s = shoot({ speed: 20, angle: 36, way: -65, lens: 0.95 }), blind = read(s), told = read({ ...s, away: Math.hypot(8, 1.4), awayGive: 0.03 }); near(told.lens, 0.95, 0.03); assert.ok(Math.abs(told.speed - 20) < Math.abs(blind.speed - 20)); near(told.speed, 20, 0.6);
  const taped = read({ ...s, tape: fly({ speed: 20, angle: 36, tilt: 32 }).far }); assert.ok(taped.give < blind.give / 2); near(taped.speed, 20, 0.8);
});
test("one mark on a passing bird does not move the answer", () => { const s = shoot({ speed: 20, angle: 36, way: -60 }), marks = s.marks.map((m, i) => (i === 9 ? { ...m, x: m.x - 60, y: m.y + 40 } : m)), m = read({ ...s, marks }); near(m.speed, read(s).speed, 0.3); assert.equal(m.marks.length, marks.length - 1); });
test("a film that cannot be read says why", () => {
  const s = shoot({ speed: 19, angle: 36 }); assert.equal(read({ ...s, ring: [[1, 1], [2, 1], [1, 0], [1, 2]] }).error, "ring"); assert.equal(read({ ...s, marks: s.marks.slice(0, 1) }).error, "marks");
  assert.equal(read({ ...s, ring: [[0, 100], [200, 100], [100, 0], [100, 200]] }).error, "above"); near(oval([[0, 0], [30, 40], [15, 10], [15, 30]]).a, 25, 1e-9);
});
test("a world-class throw read off an old clip: 69.40 m, two pictures, 1/30 s apart", () => {
  // Points read by hand from a 320 x 240 clip. A throw that long leaves at about 24 to 25 m/s. The camera's distance is a guess, and two pictures cannot say more than this.
  const a = (-2.8 * Math.PI) / 180, at = (x, y) => [115 + x * Math.cos(a) - y * Math.sin(a), 220 + x * Math.sin(a) + y * Math.cos(a)];
  const m = read({ ring: [at(-76.5, 0), at(76.5, 0), at(0, -19.5), at(0, 19.5)], front: at(76, 3), size: [0, 0, 320, 240], away: 40, tap: 1, disc: "men", marks: [{ t: 0, x: 205.2, y: 107.5 }, { t: 1.001 / 30, x: 248.2, y: 80.2 }] });
  near(m.speed, 24.4, m.give); assert.ok(m.give > 1.2);
});
test("a real throw, taped at 169 feet and filmed on a phone from behind the thrower", () => {
  // The places of the disc and the circle in the picture, and nothing else from the film. Before the distance was known this read 145 feet, give or take 19.
  const dots = [[0, 1071.2, 403.9], [2, 1096.3, 359.7], [4, 1117.5, 320.7], [6, 1136.6, 286.8], [8, 1154.1, 257.2], [10, 1171.6, 230.3], [12, 1183.5, 209.5], [18, 1227.7, 159.5], [20, 1234.6, 144.9], [22, 1241.8, 132.7], [24, 1254.7, 124.7], [26, 1263.0, 115.5], [28, 1269.4, 108.8], [30, 1279.7, 104.2], [32, 1286.1, 98.3], [34, 1290.2, 93.8], [36, 1297.4, 91.5], [38, 1306.3, 88.8], [40, 1310.2, 87.2], [42, 1318.0, 86.9], [44, 1320.6, 86.0], [46, 1327.3, 86.1], [48, 1330.3, 86.9], [50, 1335.1, 88.9], [52, 1340.9, 90.0], [54, 1344.1, 91.7], [56, 1346.0, 94.3]];
  const film = { ring: [[723, 619.5], [1122.5, 637], [890, 606.7], [930, 645]], front: [1050, 618], size: [172, 0, 1576, 886], marks: dots.map(([n, x, y]) => ({ t: n / 60, x, y })) };
  const m = read(film); assert.ok(m.miss < 1.6, `the flight sits on the disc: ${m.miss}`); near(m.far / FT, 169, m.farGive / FT); near(m.angle, 36, 3);
  const t = read({ ...film, tape: 169 * FT }); near(t.speed * MPH, 48, 1.2); assert.ok(t.give * MPH < 1.5);
  const lost = read({ ...film, marks: [...film.marks, { t: 66 / 60, x: 1360.3, y: 131.1 }, { t: 70 / 60, x: 1364.4, y: 141.9 }, { t: 72 / 60, x: 1361.4, y: 149.4 }] }); near(lost.speed, m.speed, 0.4); // specks of sky, seen after the disc went behind a post
});

// Small made-up pictures: a speckled wood that stays put, a post, and a pale disc crossing them.
const W = 640, H = 360, wood = (() => { const a = new Float32Array(900 * 600); for (let i = 0; i < a.length; i++) a[i] = rnd() * 255; const b = new Float32Array(a.length); for (let y = 2; y < 598; y++) for (let x = 2; x < 898; x++) { let s = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) s += a[(y + v) * 900 + x + u]; b[y * 900 + x] = 60 + (s / 25 - 127) * 2.4; } return b; })();
const paint = (t, disc, { dx = 0, dy = 0, grow = 1, post = -99 } = {}) => {
  const data = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = (x - W / 2) * grow + W / 2 + 120 + dx, Y = (y - H / 2) * grow + H / 2 + 110 + dy, i = X | 0, j = Y | 0, a = X - i, b = Y - j, k = j * 900 + i; let g = (wood[k] * (1 - a) + wood[k + 1] * a) * (1 - b) + (wood[k + 900] * (1 - a) + wood[k + 901] * a) * b, r = g * 0.7, bl = g * 0.5;
    if (disc) { const q = ((x + dx - disc[0]) / 6) ** 2 + ((y + dy - disc[1]) / 3) ** 2; if (q < 1) r = g = bl = 215; } if (Math.abs(x + dx - post) < 7) r = g = bl = 120;
    const p = (y * W + x) * 4; data[p] = r; data[p + 1] = g; data[p + 2] = bl; data[p + 3] = 255;
  } return { t, w: W, h: H, data };
};
const flight = (t) => [60 + 620 * t - 170 * t * t, 300 - 520 * t + 330 * t * t];
const chase = async ({ post, shake = 0, twice = false, zoom = 0, n = 26 }) => {
  const hand = (t) => ({ dx: shake * Math.sin(t * 9), dy: shake * Math.cos(t * 7), grow: 1 + zoom * t }); let i = 0; const every = twice ? 60 : 30, truth = (t) => flight(twice ? Math.floor(t * 30 + 1e-6) / 30 : t);
  const tap = (k) => { const t = k / 30, [x, y] = flight(t), h = hand(t); return { t, x: x - h.dx + 1, y: y - h.dy - 1 }; };
  const r = await follow({ home: paint(0, null, { ...hand(0), post }), twice, marks: [tap(0), tap(1)], guess: undefined, said: undefined, next: async () => { if (i >= n * (twice ? 2 : 1)) return null; const t = i++ / every, u = twice ? Math.floor(t * 30 + 1e-6) / 30 : t; return paint(t, truth(t), { ...hand(u), post }); } });
  const h0 = hand(0); return { ...r, off: r.marks?.map((m) => { const [x, y] = truth(m.t); return Math.hypot(m.x - (x - h0.dx), m.y - (y - h0.dy)); }) };
};
test("two taps, and the disc is followed: past a post, with a shaking hand, and with every picture shown twice", async () => {
  for (const o of [{}, { post: 300 }, { shake: 9 }, { twice: true, n: 20 }]) { const r = await chase(o), say = JSON.stringify(o); assert.ok(!r.error, say); assert.ok(r.marks.length >= (o.n ?? 26) - 4, `${say} found ${r.marks.length}`); assert.ok(Math.max(...r.off) < 1.2, `${say} off by ${Math.max(...r.off)}`); }
});
test("a camera that zooms is refused, never guessed at", async () => assert.equal((await chase({ zoom: 0.25 })).error, "moved"));
test("black bars and doubled pictures are noticed, and a dark corner is not a bar", () => {
  const p = paint(0, null); assert.deepEqual(inside(p), [0, 0, W, H]); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 60 || x >= W - 60) p.data.fill(0, (y * W + x) * 4, (y * W + x) * 4 + 3); assert.deepEqual(inside(p), [60, 0, W - 120, H]);
  const q = paint(0, null); for (let y = 0; y < H; y++) for (let x = 0; x < 80; x++) q.data.fill(0, (y * W + x) * 4, (y * W + x) * 4 + 3); assert.deepEqual(inside(q), [0, 0, W, H]);
  assert.equal(doubled([0.6, 0, 0.5, 0.02, 0.7, 0, 0.6, 0.01]), true); assert.equal(doubled([0.6, 0.5, 0.5, 0.7, 0.4, 0.6, 0.6, 0.5]), false); assert.equal(doubled([0, 0, 0, 0, 0, 0, 0]), false); assert.ok(apart(greys(p), greys(q)) > 1);
});
test("speed is worth more feet than anything else, and a rough angle is never called", () => {
  const speed = speedFor(120 * FT, { tilt: FLIGHTS.usual }), g = gains({ speed, angle: 36, angleGive: 4 }); assert.equal(g[0].id, "speed"); near(g[0].feet, 5.8, 0.5);
  assert.equal(g.find((x) => x.id === "angle").unsure, true); const low = gains({ speed, angle: 24, angleGive: 4 }).find((x) => x.id === "angle"); assert.equal(low.unsure, false); assert.equal(low.way, 1); assert.ok(low.feet > 5);
});
test("distances are read the way people write them", () => { for (const [t, f] of [["120", 120], ["118 6", 118.5], ["118' 6\"", 118.5], ["118-06", 118.5], ["118.5", 118.5], ["99ft 3in", 99.25]]) near(readFeet(t), f, 1e-9, t); for (const t of ["", "abc", "12", "118 13", "900"]) assert.equal(readFeet(t), null, t); assert.equal(sayFeet(118.5), "118 ft 6 in"); assert.equal(sayFeet(119.99), "120 ft"); });
test("a spoiled store is made safe and keeps no names", () => { const t = tidy({ disc: "x", goal: "far", throws: [null, { when: 1, speed: 18, name: "Somebody", feet: "no" }, { speed: 3 }] }); assert.deepEqual([t.disc, t.goal, t.throws.length, "name" in t.throws[0], t.throws[0].feet], ["boys", 170, 1, false, null]); assert.equal(tidy(null).throws.length, 0); });
