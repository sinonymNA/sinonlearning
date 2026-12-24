import assert from "node:assert/strict"; import test from "node:test";
import { FLIGHTS, FT, MPH, best, fly, fromAir, fromTime, noAir, speedFor } from "../../lib/throwlab/flight.mjs";
import { Finder, curve, judge, onward, toHand, together } from "../../lib/throwlab/find.mjs"; import { apart, doubled, follow, greys, inside, move, undo } from "../../lib/throwlab/follow.mjs"; import { lensIn } from "../../lib/throwlab/lens.mjs";
import { gains, goal, readFeet, sayFeet, tidy, timed, usualTime } from "../../lib/throwlab/plan.mjs";
import { LENS, RING, lensOf, oval, pace, read } from "../../lib/throwlab/space.mjs"; import { STRIDE, Steps, learn, measure } from "../../lib/throwlab/walk.mjs";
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
const shoot = ({ speed, angle, away = 8, tall = 1.4, fps = 30, secs = 0.8, way = 0, roll = 0, W = 1920, H = 1080, lens = LENS, rough = 0, tilt = 32, wind = 0, side = 0 }) => {
  const R = (d) => (d * Math.PI) / 180, f = W * lens, e = Math.atan2(tall - 1.6, away), c = Math.cos(R(way)), s = Math.sin(R(way));
  const cam = ([x, y, z]) => { const d = away - y, h = z - tall, deep = d * Math.cos(e) - h * Math.sin(e), up = h * Math.cos(e) + d * Math.sin(e), u = (f * x) / deep, v = (-f * up) / deep; return [W / 2 + u * Math.cos(R(roll)) - v * Math.sin(R(roll)) + wob() * rough, H / 2 + u * Math.sin(R(roll)) + v * Math.cos(R(roll)) + wob() * rough]; };
  const r = RING / 2, path = fly({ speed, angle, tilt, wind, path: true, dt: 0.0005 }).path, at = (a, b, z) => cam([a * c - b * s, a * s + b * c, z]);
  const marks = Array.from({ length: Math.round(secs * fps) }, (_, i) => { const t = 0.004 + i / fps, [, x, z] = path[Math.round(t / 0.0005)], [px, py] = at(1.15 + x, 0.5 + 0.5 * side * t * t, z); return { t, x: px, y: py }; }).filter((m) => m.x > 0 && m.x < W && m.y > 0 && m.y < H);
  return { ring: [[-r, 0, 0], [r, 0, 0], [0, -r, 0], [0, r, 0]].map(cam), marks, size: [0, 0, W, H] };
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
test("a banked disc that drifts sideways, on the wide lens, still lands inside the stated give nine times in ten, with the circle or with the tape", () => {
  const n = 24, got = { circle: 0, taped: 0, angle: 0 }; for (let i = 0; i < n; i++) {
    const o = { speed: 16 + 6 * rnd(), angle: 36 + 4 * wob(), tilt: 32 + 7 * wob(), wind: 1.5 * wob() }, way = [-90, -70, -45][i % 3] + 6 * wob(), s = shoot({ ...o, way, side: 1.2 * wob(), away: 4 + 3 * rnd(), secs: 1.4, W: 1080, H: 1920, lens: (lensOf(13) * 1920 * (1 + 0.05 * wob())) / 1080, rough: 1.2 });
    const a = read({ ...s, lens: lensOf(13) }), b = read({ ...s, lens: lensOf(13), ring: null, tape: fly(o).far }); got.circle += Math.abs(a.speed - o.speed) <= a.give; got.taped += Math.abs(b.speed - o.speed) <= b.give; got.angle += Math.abs(b.angle - o.angle) <= b.angleGive;
  }
  for (const k of Object.keys(got)) assert.ok(got[k] >= n * 0.87, `${k} ${got[k]} of ${n}`);
});
test("when nobody says which lens it was, the answer is wide enough for both, nine times in ten", () => {
  const n = 24, got = { speed: 0, angle: 0, told: 0, untold: 0 }; for (let i = 0; i < n; i++) {
    const mm = i % 2 ? 13 : 26, o = { speed: 16 + 6 * rnd(), angle: 36 + 4 * wob(), tilt: 32 + 7 * wob(), wind: 1.5 * wob() }, way = [-80, -60, -35][i % 3] + 6 * wob(), s = { ...shoot({ ...o, way, side: 0.9 * wob(), away: mm === 13 ? 4 + 3 * rnd() : 6 + 5 * rnd(), secs: 1.3, W: 1080, H: 1920, lens: (lensOf(mm) * 1920 * (1 + 0.05 * wob())) / 1080, rough: 1 }), ring: null, tape: fly(o).far };
    const r = read(s), t = read({ ...s, lens: lensOf(mm) }); got.speed += Math.abs(r.speed - o.speed) <= r.give; got.angle += Math.abs(r.angle - o.angle) <= r.angleGive; got.told += t.angleGive; got.untold += r.angleGive;
  }
  for (const k of ["speed", "angle"]) assert.ok(got[k] >= n * 0.87, `${k} ${got[k]} of ${n}`); assert.ok(got.told < got.untold, "knowing the lens makes the angle surer"); assert.equal(lensOf(26), LENS); assert.equal(lensOf(0), null); assert.equal(lensOf(NaN), null);
});

// A film's list of contents, made by hand the way an iPhone writes it: boxes in boxes, with the lens in one list and the place it was filmed in another.
const bytes = (...l) => l.flatMap((v) => (typeof v === "string" ? [...v].map((c) => c.charCodeAt(0)) : Array.isArray(v) ? v : [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255])), box = (name, ...inside) => { const b = bytes(...inside); return bytes(b.length + 8, name, b); };
const facts = (pairs, old = true) => box("meta", ...(old ? [] : [0]), box("hdlr", 0, 0, "mdta", 0, 0, 0), box("keys", 0, pairs.length, ...pairs.map(([k]) => box("mdta", k))), box("ilst", ...pairs.map(([, kind, v], i) => { const d = box("data", kind, 0, v); return bytes(d.length + 8, i + 1, d); })));
const LENSKEY = "com.apple.quicktime.camera.focal_length.35mm_equivalent", PLACE = ["com.apple.quicktime.location.ISO6709", 1, "+12.3456-065.4321/"];
test("the lens is read from the film itself, quickly, and nothing else is", async () => {
  const ask = async (film) => { const b = Uint8Array.from(film), seen = []; const mm = await lensIn(b.length, async (from, to) => { seen.push(to - from); return b.slice(from, to).buffer; }); return [mm, seen.reduce((x, y) => x + y, 0), b.length]; }, start = box("ftyp", "qt  ", 0), body = box("mdat", new Array(60000).fill(7));
  const film = (lens, old) => [...start, ...body, ...box("moov", box("mvhd", 0, 0), box("trak", box("tkhd", 0), facts([["com.apple.quicktime.camera.lens_model", 1, "some lens"], [LENSKEY, ...lens]], old)), facts([PLACE], old))];
  for (const [lens, mm] of [[[21, 13], 13], [[21, [26]], 26], [[1, "77"], 77], [[23, [0x41, 0x50, 0, 0]], 13], [[21, 0], null], [[21, 9999], null]]) for (const old of [true, false]) { const [got, read, all] = await ask(film(lens, old)); assert.equal(got, mm, JSON.stringify(lens)); assert.ok(read < all / 50, `${read} of ${all}`); }
  assert.equal((await ask([...start, ...box("moov", facts([PLACE])), ...body]))[0], null, "a film that says where it was made, and not its lens, says nothing"); assert.equal((await ask(film([21, 13]).slice(0, -40)))[0] ?? 13, 13);
  for (const odd of [[], [1, 2, 3], new Array(400).fill(0), new Array(400).fill(255), bytes(0x1a45dfa3, new Array(100).fill(9)), film([21, 13]).slice(0, 60300)]) assert.equal((await ask(odd))[0], null); assert.equal(await lensIn(100, () => Promise.reject(new Error("no"))), null);
});
test("a film that cannot be read says why", () => {
  const s = shoot({ speed: 19, angle: 36 }); assert.equal(read({ ...s, ring: [[1, 1], [2, 1], [1, 0], [1, 2]] }).error, "ring"); assert.equal(read({ ...s, marks: s.marks.slice(0, 1) }).error, "marks");
  assert.equal(read({ ...s, ring: [[0, 100], [200, 100], [100, 0], [100, 200]] }).error, "above"); near(oval([[0, 0], [30, 40], [15, 10], [15, 30]]).a, 25, 1e-9);
});
test("a world-class throw read off an old clip: 69.40 m, two pictures, 1/30 s apart", () => {
  // Points read by hand from a 320 x 240 clip. A throw that long leaves at about 24 to 25 m/s. The camera's distance is a guess, and two pictures cannot say more than this.
  const a = (-2.8 * Math.PI) / 180, at = (x, y) => [115 + x * Math.cos(a) - y * Math.sin(a), 220 + x * Math.sin(a) + y * Math.cos(a)];
  const m = read({ ring: [at(-76.5, 0), at(76.5, 0), at(0, -19.5), at(0, 19.5)], size: [0, 0, 320, 240], away: 40, tap: 1, disc: "men", marks: [{ t: 0, x: 205.2, y: 107.5 }, { t: 1.001 / 30, x: 248.2, y: 80.2 }] });
  near(m.speed, 24.4, m.give); assert.ok(m.give > 1.2);
});
test("a real throw, taped at 169 feet and filmed on a phone from behind the thrower", () => {
  // The places of the disc and the circle in the picture, and nothing else from the film. Before the distance was known this read 145 feet, give or take 19.
  const dots = [[0, 1071.2, 403.9], [2, 1096.3, 359.7], [4, 1117.5, 320.7], [6, 1136.6, 286.8], [8, 1154.1, 257.2], [10, 1171.6, 230.3], [12, 1183.5, 209.5], [18, 1227.7, 159.5], [20, 1234.6, 144.9], [22, 1241.8, 132.7], [24, 1254.7, 124.7], [26, 1263.0, 115.5], [28, 1269.4, 108.8], [30, 1279.7, 104.2], [32, 1286.1, 98.3], [34, 1290.2, 93.8], [36, 1297.4, 91.5], [38, 1306.3, 88.8], [40, 1310.2, 87.2], [42, 1318.0, 86.9], [44, 1320.6, 86.0], [46, 1327.3, 86.1], [48, 1330.3, 86.9], [50, 1335.1, 88.9], [52, 1340.9, 90.0], [54, 1344.1, 91.7], [56, 1346.0, 94.3]];
  const film = { ring: [[723, 619.5], [1122.5, 637], [890, 606.7], [930, 645]], size: [172, 0, 1576, 886], marks: dots.map(([n, x, y]) => ({ t: n / 60, x, y })) };
  const m = read(film); assert.ok(m.miss < 1.6, `the flight sits on the disc: ${m.miss}`); near(m.far / FT, 169, m.farGive / FT); near(m.angle, 36, 3);
  const t = read({ ...film, tape: 169 * FT }); near(t.speed * MPH, 48, 1.2); assert.ok(t.give * MPH < 1.5);
  const lost = read({ ...film, marks: [...film.marks, { t: 66 / 60, x: 1360.3, y: 131.1 }, { t: 70 / 60, x: 1364.4, y: 141.9 }, { t: 72 / 60, x: 1361.4, y: 149.4 }] }); near(lost.speed, m.speed, 0.4); // specks of sky, seen after the disc went behind a post
});

test("with the distance known and nothing tapped, nine throws in ten are read inside the stated give, and the angle is better than a guess", () => {
  let speed = 0, angle = 0, n = 0; const off = [], guess = []; for (const way of [0, -45, -75]) for (let i = 0; i < 10; i++) { const o = { speed: 16 + 7 * rnd(), angle: 36 + 4 * wob(), tilt: 32 + 7 * wob(), wind: 1.5 * wob() }, m = read({ ...shoot({ ...o, way: way + 6 * wob(), lens: LENS * (1 + 0.06 * wob()), roll: 2 * wob(), rough: 1.2 }), ring: null, tape: fly(o).far }); speed += Math.abs(m.speed - o.speed) <= m.give; angle += Math.abs(m.angle - o.angle) <= m.angleGive; off.push(Math.abs(m.angle - o.angle)); guess.push(Math.abs(36 - o.angle)); n++; assert.ok(Math.abs(m.speed - o.speed) * MPH < 2.5); }
  assert.ok(speed >= n * 0.9, `speed ${speed} of ${n}`); assert.ok(angle >= n * 0.9, `angle ${angle} of ${n}`); const sum = (l) => l.reduce((a, b) => a + b, 0); assert.ok(sum(off) < 0.8 * sum(guess), `${sum(off)} against ${sum(guess)}`);
});
test("the circle makes the angle surer, and a film with neither a circle nor a distance is refused", () => { const s = shoot({ speed: 20, angle: 39, way: -20, roll: 2 }), tape = fly({ speed: 20, angle: 39, tilt: 32 }).far, bare = read({ ...s, ring: null, tape }), full = read({ ...s, tape }); assert.ok(full.angleGive < bare.angleGive / 2); near(full.angle, 39, 1.2); assert.equal(read({ ...s, ring: null }).error, "scale"); });
test("a film that was zoomed in is read when somebody says so", () => { for (const way of [0, -70]) { const o = { speed: 21, angle: 36 }, m = read({ ...shoot({ ...o, way, away: 16, lens: LENS * 2.2 }), ring: null, zoom: true, tape: fly({ ...o, tilt: 32 }).far }); near(m.speed, 21, m.give); near(m.angle, 36, Math.min(8, m.angleGive)); } });
test("slow motion saved as an ordinary film gives itself away", () => { const s = shoot({ speed: 20, angle: 36, way: -50, fps: 60, rough: 0.6 }), tape = fly({ speed: 20, angle: 36, tilt: 32 }).far; for (const k of [1, 4, 8]) assert.equal(pace({ ...s, ring: null, tape, marks: s.marks.map((m) => ({ ...m, t: m.t * k })) }, 1, [2, 4, 8]).slow, k); });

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
// Filmed through a cage, in the hand: the net hangs a step away and sways, the ground slides twice as far as the trees, and the disc comes out of the net and is gone against the sky.
const cage = ({ n = 44, first = 8 } = {}) => {
  const W = 480, H = 640, o = { speed: 20, angle: 40 }, s = shoot({ ...o, way: -55, W, H, lens: (lensOf(13) * H) / W, away: 5, secs: 1.3 }), hand = (i) => [0.22 * i + 1.2 * Math.sin(i * 0.3), 0.8 * Math.sin(i * 0.23)]; // about as far as a real one drifted
  const own = (i) => { const m = s.marks[i - first], [x, y] = hand(i); return m && { x: m.x - x, y: m.y - y }; };
  const draw = (i) => {
    const d = new Uint8ClampedArray(W * H * 4), [hx, hy] = hand(i), m = own(i), far = 1 + 2 * ((i - first) / 30), q = i * 0.42; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const deep = y > 345 ? 1 + (y - 345) / 150 : 1, X = Math.max(0, Math.min(898, x + 90 + hx * deep)), Y = Math.max(0, Math.min(598, y * 0.8 + 20 + hy * deep)), a = X | 0, b = Y | 0, k = b * 900 + a, u = X - a, v = Y - b, w = (wood[k] * (1 - u) + wood[k + 1] * u) * (1 - v) + (wood[k + 900] * (1 - u) + wood[k + 901] * u) * v; let c = y + hy < 285 ? 205 + w * 0.1 : w;
      if (m && ((x - m.x) / 8) ** 2 + ((y - m.y) / 5) ** 2 < 1 / far ** 2) c = 235 - (y + hy < 285 ? 140 : 0); if (i < first + 1 && ((x - 210 - 45 * Math.cos(q) + hx) / 6) ** 2 + ((y - 330 - 14 * Math.sin(q) + hy) / 5) ** 2 < 1) c = 225;
      const sx = x + 2.1 * hx + 1.2 * Math.sin(i * 0.11 + y * 0.011), sy = y + 2.1 * hy + Math.cos(i * 0.09 + x * 0.013), line = Math.min(Math.abs((((sx + 0.3 * sy) % 34) + 34) % 34 - 17), Math.abs((((sy - 0.35 * sx) % 38) + 38) % 38 - 19)); if (line < 1) c = 40 + c * 0.25 * line;
      const p = (y * W + x) * 4; d[p] = d[p + 1] = d[p + 2] = c + 3 * (((x * 7919 + y * 104729 + i * 1299709) % 97) / 97 - 0.5); d[p + 3] = 255;
    } return { t: i / 30, w: W, h: H, data: d };
  };
  return { draw, n, first, size: s.size, tape: fly({ ...o, tilt: 32 }).far, lens: lensOf(13), truth: (i, home) => { const m = s.marks[i - first], [x, y] = hand(home); return m && [m.x - x, m.y - y]; } };
};
test("filmed through a cage net that sways, with the phone drifting in the hand, the disc is found, followed and traced back to the hand", async () => {
  const c = cage(), pics = Array.from({ length: c.n }, (_, i) => c.draw(i)), f = new Finder(), film = { size: c.size, tape: c.tape, lens: c.lens }; for (const p of pics) f.add(p.t, greys(p));
  const g = await judge(f, { wide: 640, ...film }); assert.ok(g?.worth > 8, `worth ${g?.worth}`); const at = Math.round(g.marks[0].t * 30), home = Math.max(at, c.first + 3); assert.ok(at - c.first <= 4, `found from picture ${at}`);
  let i = home; const start = [home, home + 1].map((k) => { const [x, y] = c.truth(k, k); return { t: k / 30, x, y }; }), r = await follow({ home: pics[home], next: async () => pics[i++] ?? null, marks: start }); assert.ok(!r.error, r.error); assert.ok(r.marks.length > 16, `followed for ${r.marks.length}`);
  let j = home + 3; const back = await follow({ home: pics[home], known: r.marks.slice(0, 6).map((m) => ({ ...m, t: -m.t })).reverse(), next: async () => { const p = j >= 0 ? pics[j--] : null; return p && { ...p, t: -p.t }; } }), early = back.marks.filter((m) => -m.t < home / 30 - 0.01).map((m) => ({ ...m, t: -m.t })).reverse(), all = toHand({ film, marks: r.marks, early });
  assert.ok(Math.abs(Math.round(all[0].t * 30) - c.first) <= 1, `traced back to ${Math.round(all[0].t * 30)}, let go at ${c.first}`); const moves = [...back.moves.map((m) => ({ ...m, t: -m.t })), ...r.moves];
  const off = all.map((m) => { const k = Math.round(m.t * 30), q = c.truth(k, k), [x, y] = move(undo(moves.find((v) => Math.abs(v.t - m.t) < 0.01).to), [m.x, m.y]); return q ? Math.hypot(x - q[0], y - q[1]) : 99; }); assert.ok(off.filter((d) => d < 3).length >= 0.85 * off.length, off.map((d) => d.toFixed(1)).join(" "));
  const m = read({ ...film, marks: all }); near(m.speed, 20, 0.8); near(m.angle, 40, m.angleGive);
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

// A whole made-up film, small: the thrower's arm swings round, a bird goes over, a post stands in the way, and then the disc comes out.
const movie = async ({ throwIt = true, lose = 0, slow = 1, shake = 2, away = 8 } = {}) => {
  const W = 640, H = 360, o = { speed: 21, angle: 36 }, s = shoot({ ...o, way: -55, W, H, secs: 0.9, fps: 30, away }), f = new Finder({ lag: 0.1 * slow }), first = 14, all = s.marks, dot = (d, x, y, a, b, v) => { for (let j = Math.floor(y - b); j <= y + b; j++) for (let i = Math.floor(x - a); i <= x + a; i++) if (i >= 0 && j >= 0 && i < W && j < H && ((i - x) / a) ** 2 + ((j - y) / b) ** 2 < 1) { const p = (j * W + i) * 4; d[p] = d[p + 1] = d[p + 2] = v; } };
  for (let n = 0; n < first + 30; n++) {
    if (lose && n % lose === 1) continue; const t = n / 30, hx = shake * Math.sin(n * 0.5), hy = shake * Math.cos(n * 0.4), p = paint(t, null, { dx: hx, dy: hy, post: 372 }), m = throwIt ? all[n - first] : null, q = n * 0.42; // the hand goes round once and a half before it lets go
    dot(p.data, 230 + 55 * Math.cos(q) - hx, 195 + 16 * Math.sin(q) - hy, 7, 5, 225); dot(p.data, 40 + n * 13 - hx, 60 - n * 0.6 - hy, 4, 2, 20); if (m && Math.abs(m.x - 372) > 9) dot(p.data, m.x - hx, m.y - hy, 6, 3, 235); f.add(t * slow, greys(p));
  }
  const r = await judge(f, { wide: W, size: s.size, tape: fly({ ...o, tilt: 32 }).far, slow }); return { r, all, first };
};
test("the throw is found in a whole film with nobody pointing at it, among a swinging arm and a bird", async () => {
  for (const o of [{}, { lose: 6 }, { slow: 4 }]) { const { r, all, first } = await movie(o), say = JSON.stringify(o); assert.ok(r?.worth > 8, `${say} worth ${r?.worth}`); assert.ok(Math.round((r.marks[0].t / (o.slow ?? 1)) * 30) - first <= 1, `${say} starts at ${r.marks[0].t}`); const off = r.marks.map((m) => { const q = all[Math.round((m.t / (o.slow ?? 1)) * 30) - first]; return q ? Math.hypot(m.x - q.x - 2 * Math.sin(0), m.y - q.y) : 99; }); assert.ok(off.filter((d) => d < 6).length >= 0.9 * off.length, `${say} ${off.map((d) => d.toFixed(0))}`); }
});
test("the swing of the arm is never glued onto the front of the flight", async () => {
  // Places in a real film that once fooled it: picture, across, down, how big, how bright. Four from the swing, then the disc.
  const all = [[250,441.2,301.3,23,92],[252,446.4,286.6,46,72],[256,456.7,264.6,7,42],[260,462.1,243.5,20,65],[262,535.4,201.9,79,141],[264,547.6,179.6,93,162],[266,558.6,160.2,86,128],[268,567.8,143,45,109],[270,576.5,128.2,49,104],[272,585.6,114.7,33,78],[274,591.6,104.5,12,46],[280,613.8,79.2,9,76],[282,617.4,72.1,5,53],[284,620.7,65.9,26,104],[286,628,62.3,3,36],[290,634.5,53.9,13,55],[292,639.1,51.4,17,77],[294,642.9,48.6,15,81],[296,644.6,46.5,15,99],[298,648,45.2,18,111],[300,653.1,43.8,10,86],[302,654.2,43.1,7,44],[304,658,42.8,11,70],[306,659.9,42.6,10,54],[308,663,42.6,6,41],[310,664.8,42.9,9,78],[312,666.9,44,10,102],[318,672.2,46.7,6,62]];
  const f = new Finder(), at = new Map(all.map(([i, x, y, n, top]) => [i, { x, y, n, top }])); for (let i = 244; i <= 330; i += 2) f.notes.push({ t: i / 60, to: [1, 0, 0, 0], spots: at.has(i) ? [at.get(i)] : [] });
  const film = { size: [86, 0, 788, 443], tape: 169 * FT }, g = await judge(f, { wide: 960, ...film }); assert.ok(g.worth > 8, `worth ${g.worth}`); assert.equal(Math.round(g.marks[0].t * 60), 262); near(read({ marks: g.marks, ...film }).speed * MPH, 48.5, 1.5);
});
test("a disc that a post hides for a moment is still traced back to the hand, with pictures missing as well", async () => {
  let k = 77; const r = () => ((k = (k * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), W = 960, s = shoot({ speed: 20, angle: 36, way: -50, W, H: 540, secs: 0.8 }), tape = fly({ speed: 20, angle: 36, tilt: 32 }).far, spot = (x, y, n = 40) => ({ x, y, n, top: 120 });
  for (let go = 0; go < 6; go++) {
    const f = new Finder(); let lost = 0; for (let i = -12; i < s.marks.length; i++) { const m = s.marks[i], a = 1.1 * i, arm = spot(420 + 60 * Math.cos(a), 300 + 18 * Math.sin(a), 90); if (i > 1 && (i > 7 || !lost) && r() < 0.15) { lost++; continue; } f.notes.push({ t: 1 + i / 30, to: [1, 0, 0, 0], spots: [arm, spot(900 * r(), 500 * r(), 15), ...(m && i !== 5 && i !== 6 ? [spot(m.x + (i === 7 ? 3 : 0.6 * (r() - 0.5)), m.y + (i === 7 ? 3 : 0.6 * (r() - 0.5)))] : [])] }); }
    const g = await judge(f, { wide: W, size: s.size, tape }); assert.ok(g?.worth > 8, `worth ${g?.worth}`); assert.ok(Math.round((g.marks[0].t - 1) * 30) <= 1, `try ${go} starts at ${Math.round((g.marks[0].t - 1) * 30)}`);
  }
});
test("a quick throw across the picture, seen eight times and once half behind a post, is still believed", async () => {
  const W = 960, s = shoot({ speed: 20, angle: 36, way: 0, W, H: 540, secs: 0.27 }), f = new Finder(); for (let i = -12; i < 14; i++) { const m = s.marks[i], half = i === 4; f.notes.push({ t: 1 + i / 30, to: [1, 0, 0, 0], spots: [{ x: 300 + 60 * Math.cos(i), y: 330 + 18 * Math.sin(i), n: 300, top: 120 }, ...(m ? [{ x: m.x + (half ? 4 : 0), y: m.y, n: half ? 140 : 210, top: 150 }] : [])] }); }
  const g = await judge(f, { wide: W, size: s.size, tape: fly({ speed: 20, angle: 36, tilt: 32 }).far }); assert.ok(s.marks.length <= 8 && g?.marks.length >= 6 && g.worth > 10, `worth ${g?.worth} from ${g?.marks.length}`);
});
// A dark disc in front of dark trees: seen leaving the hand, gone for seven pictures, back again flying level, then gone for good. The arm goes on moving all the while.
const trees = (disc = true) => {
  const W = 1080, H = 1920, o = { speed: 16, angle: 36, tilt: 34 }, s = shoot({ ...o, way: -58, W, H, lens: (lensOf(13) * H) / W, away: 6, tall: 1.4, secs: 1 }), f = new Finder(), k = 0.5;
  for (let i = -14; i < 40; i++) {
    const m = disc && s.marks[i], gone = i > 7 && i < 15, crowd = Array.from({ length: 14 }, (_, j) => ({ x: 250 + 45 * Math.cos(i * 0.31 + j * 1.7) + 9 * wob(), y: 480 + 60 * Math.sin(i * 0.27 + j * 2.3) + 9 * wob(), n: 20 + 6 * (j % 5), top: 90 }));
    f.notes.push({ t: 1 + i / 30, to: [1, 0, 0, 0], spots: [...crowd, ...(m && !gone && i < 27 ? [{ x: m.x * k + 0.3 * wob(), y: m.y * k + 0.3 * wob(), n: 34 - i, top: 80 }] : [])] });
  }
  return { f, s, film: { wide: 960, size: [0, 0, 540, 960], tape: fly(o).far, disc: "boys", lens: lensOf(13) } };
};

test("a disc that crosses dark trees and comes back level is one throw, and the arm by itself is none", async () => {
  const { f, s, film } = trees(), g = await judge(f, film), n = (m) => Math.round((m.t - 1) * 30); assert.ok(g?.worth > 8, `worth ${g?.worth}`);
  assert.ok(g.marks.some((m) => n(m) < 8) && g.marks.some((m) => n(m) > 14), "both halves are in it"); const off = g.marks.filter((m) => !s.marks[n(m)] || Math.hypot(s.marks[n(m)].x / 2 - m.x, s.marks[n(m)].y / 2 - m.y) > 5).length; assert.ok(off <= 1, `${off} places are something else`);
  const none = trees(false), no = await judge(none.f, none.film); assert.ok(!(no?.worth > 5), `an arm is worth ${no?.worth}`);
});

test("one place by itself before a gap is as likely the hand, and does not start the throw", () => {
  // Pictures in which a real film had the disc. The first was still in the hand, and with it the throw read nine degrees too steep.
  const at = (l) => l.map((i) => ({ t: i / 30 })), first = (l) => Math.round(together(at(l), 1 / 30)[0].t * 30), rest = [136, 137, 139, 140, 141, 142, 149, 150, 151, 152, 153, 154]; assert.equal(first([133, ...rest]), 136); assert.equal(first([128, 133, ...rest]), 136);
  assert.equal(first(rest), 136); assert.equal(first([134, ...rest]), 134); assert.equal(first([132, 133, ...rest]), 132); assert.equal(together(at([1, 9, 17, 18, 19, 20]), 1 / 30).length, 6); // two together before a post are a throw, and a short one is left alone
});
test("after the finder's last place, a later one counts only where the flight goes", () => {
  const o = { speed: 18, angle: 36, tilt: 32 }, s = shoot({ ...o, way: -55, W: 1080, H: 1920, lens: (lensOf(13) * 1920) / 1080, away: 5, secs: 1.4 }), marks = s.marks.map((m, i) => (i < 24 ? m : i < 30 ? m : { ...m, x: m.x + 6 * (i - 29) + 40, y: m.y + 30 })), film = { size: s.size, tape: fly(o).far, lens: lensOf(13), quick: true };
  const kept = onward({ film, marks, till: marks[20].t }); assert.ok(kept.length >= 28 && kept.length <= 31, `${kept.length} kept`); assert.equal(onward({ film, marks: marks.slice(0, 20), till: marks[19].t }).length, 20);
});

test("a film with no throw in it is not given one", async () => { const { r } = await movie({ throwIt: false }); assert.ok(!r || r.worth < 8, `worth ${r?.worth}`); });
test("a curve through places says where they go next", () => { const f = curve([0, 1, 2, 3, 4].map((t) => ({ t, x: 5 * t, y: 100 - 20 * t + 2 * t * t }))); near(f.at(6)[0], 30, 1e-6); near(f.at(6)[1], 52, 1e-6); near(f.off, 0, 1e-6); });

// A walk: standing three seconds, `far` metres to the circle, standing three seconds. The GPS drifts slowly and lags a second behind. The hand sways.
const stroll = (far, own, { drift = 2.4, gps = true, legs = true } = {}) => {
  const step = own * (1 + 0.02 * wob()), rate = 1.8 * (1 + 0.06 * wob()), T = far / step / rate, head = 6.28 * rnd(), fixes = [], S = new Steps(); let ax = drift * wob(), ay = drift * wob(), beat = 0;
  for (let t = -3; gps && t < T + 3; t++) { const k = Math.exp(-1 / 60), q = drift * Math.sqrt(1 - k * k); ax = ax * k + q * wob(); ay = ay * k + q * wob(); const p = far * Math.min(1, Math.max(0, (t - 1) / T)); fixes.push({ t, lat: 40 + (p * Math.cos(head) + ay) / 110574, lon: -75 + (p * Math.sin(head) + ax) / (111320 * Math.cos((40 * Math.PI) / 180)), acc: 4 + 3 * rnd() }); }
  for (let t = -3; t < T + 3; t += 1 / 60) { const on = legs && t > 0 && t < T; if (on) beat += (rate / 60) * (1 + 0.08 * wob()); const v = 9.81 + (on ? 2.2 * Math.sin(6.283 * beat) + 0.7 * Math.sin(12.566 * beat + 1) : 0) + 0.3 * wob(); S.push(t, 0.2 * v, 0.55 * v, 0.81 * v); }
  return { from: 0, to: T, fixes, steps: S.between(0, T), count: far / step };
};
test("a walked throw lands inside its stated give nine times in ten, and learning a step makes it surer", () => {
  let first = 0, later = 0, a = 0, b = 0; const n = 60; for (let i = 0; i < n; i++) { const own = 0.75 + 0.06 * wob(), far = (100 + 80 * rnd()) * FT, w = stroll(far, own), m = measure(w); near(w.steps.length, w.count, 2.5); first += Math.abs(m.metres - far) <= m.give; a += m.give; let s = STRIDE; for (let k = 0; k < 2; k++) { const l = (100 + 80 * rnd()) * FT, t = stroll(l, own); s = learn(s, t.steps.length, l); } const v = measure({ ...w, stride: s }); later += Math.abs(v.metres - far) <= v.give; b += v.give; }
  assert.ok(first >= n * 0.87 && later >= n * 0.87, `${first} and ${later} of ${n}`); assert.ok(b < a * 0.75, `${b} against ${a}`); assert.ok(b / n / FT < 8.5, `give or take ${b / n / FT} feet`);
});
test("a walk works with only GPS or only steps, says so with a wider give, and with neither says nothing", () => {
  const w = stroll(50, 0.75), both = measure(w), gps = measure({ ...w, steps: [] }), legs = measure({ ...w, fixes: [] }); assert.deepEqual([both.by, gps.by, legs.by], ["both", "gps", "steps"]); assert.ok(gps.give > both.give && legs.give > both.give); near(gps.metres, 50, gps.give * 1.3); assert.equal(measure({ from: 0, to: 30 }), null); assert.equal(stroll(50, 0.75, { legs: false }).steps.length, 0, "a phone held still takes no steps");
});
test("strolling up to the mark and off again afterwards is not part of the walk", () => {
  const S = new Steps(), fixes = [], at = (t) => (t < -4 ? 30 : t < 0 ? 0 : t < 25 ? (50 * t) / 25 : t < 28 ? 50 : 50 - 1.5 * (t - 28)), moving = (t) => t < -4 || (t > 0 && t < 25) || t > 28; let beat = 0;
  for (let t = -12; t < 34; t += 1 / 60) { if (moving(t)) beat += 1.9 / 60; S.push(t, 0, 0, 9.81 + (moving(t) ? 2.3 * Math.sin(6.283 * beat) : 0)); } for (let t = -12; t < 34; t++) fixes.push({ t, lat: 40 + at(t) / 110574, lon: -75, acc: 5 });
  const w = { from: 0, to: 25, steps: S.between(0, 25) }, all = measure({ ...w, steps: [], fixes }), mine = measure({ ...w, steps: [], fixes: S.mine(fixes, 0, 25) }); near(mine.metres, 50, 2.5); assert.ok(Math.abs(all.metres - 50) > 2 * Math.abs(mine.metres - 50));
});
test("a walk teaches it the step slowly, and nonsense teaches it nothing", () => { const s = learn(STRIDE, 60, 60 * 0.82); near(s.m, 0.82, 0.02); assert.ok(s.sd < 0.03); assert.deepEqual(learn(STRIDE, 60, 500), STRIDE); assert.deepEqual(learn(STRIDE, 3, 2), STRIDE); const kept = tidy({ stride: s }); near(kept.stride.m, s.m, 1e-9); assert.equal(tidy({ stride: { m: "x" } }).stride.m, STRIDE.m); assert.equal(tidy(null).stride.n, 0); });
test("a walked distance makes a timed throw's speed less sure", () => { const a = timed({ feet: 120, time: 2.74 }), b = timed({ feet: 120, time: 2.74, feetGive: 8 }); near(a.speed, b.speed, 1e-9); assert.ok(b.give > a.give); });
