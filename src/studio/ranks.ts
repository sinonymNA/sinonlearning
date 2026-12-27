// Everybody on a model battlefield: where each soldier, horse, cannon and ship
// stands at a moment, which way it faces and what it is doing. How many there
// are says how large a unit is on the field, never how many there were. Pure.
import { fieldAt, focusAt, phaseTimes, trailPoints, vesselOf, type Battle, type Now, type Unit, type Vessel } from "./battle.ts";
import { afloatAt, FH, FW, landOf, roll, seaAt, standAt, WATER } from "./terrain.ts";

export type Part = "foot" | "horse" | "gun" | "ship" | "plane" | "tank" | "flag" | "boat";
// walk, fight: how much of it, 0 to 1. down: fallen. dim: not who we are looking at.
export type One = { part: Part; side: number; x: number; y: number; h: number; turn: number; walk: number; fight: number; down: number; dim: number; size: number; seed: number; tilt: number; vessel?: Vessel };
export const MAN = 25;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), RAD = Math.PI / 180;
const step = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
const folk = (u: Unit) => u.kind === "foot" || u.kind === "horse" || u.kind === "command";

export type Shape = { cols: number; rows: number; gx: number; gy: number };
export function shapeOf(u: Unit, crowd = 1): Shape {
  const w = u.w * FW;
  if (u.kind === "foot") { const gx = 12.5 * crowd, cols = Math.max(3, Math.round(w / gx)); return { cols, rows: Math.max(3, Math.min(7, Math.round(2.4 + cols / 6))), gx, gy: 15 * crowd }; }
  if (u.kind === "horse") { const gx = 23 * crowd, cols = Math.max(2, Math.round(w / gx)); return { cols, rows: Math.max(2, Math.min(4, Math.round(1.4 + cols / 3))), gx, gy: 40 * crowd }; }
  if (u.kind === "command") return { cols: 3, rows: 2, gx: 26 * crowd, gy: 36 * crowd };
  if (u.kind === "guns") { const cols = Math.max(1, Math.round(w / (58 * crowd))); return { cols, rows: 1, gx: cols > 1 ? w / cols : 0, gy: 0 }; }
  if (u.kind === "tanks") { const cols = Math.max(1, Math.round(w / (52 * crowd))); return { cols, rows: w > 130 ? 2 : 1, gx: 52 * crowd, gy: 62 * crowd }; }
  if (u.kind === "planes") return { cols: 5, rows: 1, gx: Math.max(30, w / 4.2), gy: 0 };
  return { cols: 1, rows: 1, gx: 0, gy: 0 };
}
// How large people are drawn: larger on a tall or square picture, which shows
// the field smaller, and larger again (so fewer) when there would be too many
// for a phone to draw.
export function crowdOf(s: Battle, W: number, H: number, most = 1500): number {
  let crowd = W > H ? 1.12 : H > W * 1.2 ? 1.45 : 1.25;
  const cost = () => s.units.reduce((n, u) => { const q = shapeOf(u, crowd); return n + (u.kind === "horse" ? 3 : 1) * q.cols * q.rows; }, 0);
  while (crowd < 6 && cost() > most) crowd *= 1.12;
  return crowd;
}
// How far a unit reaches from its middle, across and along the way it faces.
export function reachOf(u: Unit, crowd = 1): [number, number] {
  const q = shapeOf(u, crowd), w = u.w * FW;
  return u.kind === "ships" ? [w * 0.18, w / 2] : u.kind === "planes" ? [w / 2, w * 0.35] : [Math.max(18, (q.cols * q.gx) / 2), Math.max(16, (q.rows * q.gy) / 2)];
}

export function everybody(s: Battle, t: number, crowd = 1): { all: One[]; now: Now[] } {
  const now = fieldAt(s, t), land = landOf(s.ground), { on, back } = focusAt(s, t), all: One[] = [];
  now.forEach((n, ui) => {
    if (n.show <= 0) return;
    const { unit } = n, q = shapeOf(unit, crowd), cx = n.x * FW, cy = n.y * FH;
    const is = (x: Now["status"]) => (n.status === x ? n.turn : n.was === x ? 1 - n.turn : 0), broken = is("breaks"), gone = is("gone"), fights = is("fights");
    const u = n.trail && n.trail.fade > 0 ? n.trail.u : 1, going = u < 1 && n.trail ? Math.min(1, u / 0.05, (1 - u) / 0.05) : 0;
    let way = n.angle;
    if (going > 0) { const p = trailPoints(n.trail!), i = Math.min(p.length - 2, Math.floor(u * (p.length - 1))); way = Math.atan2((p[i + 1][0] - p[i][0]) * FW, -(p[i + 1][1] - p[i][1]) * FH) / RAD; }
    // They turn to where they are going, unless they are stepping back in order.
    let off = ((((way - n.angle) % 360) + 540) % 360) - 180;
    const flees = n.status === "breaks" || broken > 0.2;
    if (Math.abs(off) > 115 && !flees) off = 0;
    const turn = n.angle + off * (flees ? Math.max(going, broken) : going), face = n.angle * RAD, fx = Math.sin(face), fy = -Math.cos(face);
    const lost = unit.men && n.men !== undefined && n.men < unit.men && n.status !== "gone" ? (1 - n.men / unit.men) * 0.8 : 0, dim = Math.max(back > 0 && !on.has(unit.id) ? back * 0.62 : 0, unit.sure ? 0 : 0.35);
    // Nobody walks on water. Over a sea they go in boats, across a river they
    // wade, and whoever would only just be in the sea stays on the shore.
    const afloat = unit.kind === "ships" || unit.kind === "planes" ? 0 : afloatAt(land, cx, cy);
    const running = going > 0 || broken > 0.05 ? Math.max(going, broken * 0.5) : 0;
    const add = (part: Part, lx: number, ly: number, i: number, more: Partial<One> = {}) => {
      const seed = roll(ui * 977 + i, 41), wild = broken * (24 + unit.w * 130), a = roll(i, ui, 42) * 6.28, r = Math.sqrt(roll(i, ui, 43)) * wild;
      if (afloat > 0) { lx *= 1 + 0.55 * afloat; ly *= 1 + 0.35 * afloat; }
      let x = cx + fy * -lx - fx * ly + Math.cos(a) * r, y = cy + fx * lx - fy * ly + Math.sin(a) * r, deep = 0;
      if (part !== "ship" && part !== "plane" && part !== "boat" && seaAt(land, x, y) < 16) {
        [x, y] = standAt(land, x, y, afloat, 16 + seed * 46); deep = afloat;
      }
      const fate = roll(i, ui, 44), fell = Math.max(step(fate * 0.8, fate * 0.8 + 0.2, gone), lost > fate ? 1 : 0), bed = land.high(x, y), h = part === "ship" || part === "plane" || part === "boat" ? Math.max(bed, WATER) : deep > 0 ? Math.max(bed, WATER + 3 * deep - 8 * (1 - deep)) : bed < WATER ? WATER - Math.min(1, (WATER - bed) / 6) * (part === "horse" ? 16 : part === "flag" ? 0 : 12) * crowd : bed; // to the waist, a horse to its belly
      all.push({ part, side: unit.side, x, y, h, turn: turn + (roll(i, ui, 45) - 0.5) * (8 + broken * 90), walk: running * (1 - fell) * (1 - deep), fight: 0, down: fell, dim, size: step(seed * 0.5, seed * 0.5 + 0.5, n.show), seed, tilt: 0, ...more });
      if (part !== "ship" && part !== "plane" && part !== "boat") all[all.length - 1].size *= crowd;
    };
    if (folk(unit)) {
      const horse = unit.kind !== "foot";
      for (let j = 0, i = 0; j < q.rows; j++) for (let c = 0; c < q.cols; c++, i++) {
        const loose = 1 - fights * 0.4, jx = (roll(i, ui, 46) - 0.5) * q.gx * 0.34, jy = (roll(i, ui, 47) - 0.5) * q.gy * 0.3, busy = fights * (j < 2 ? 1 : 0.35);
        // The front rank presses on and is pushed back, each in his own time.
        const surge = busy * Math.sin(t * (3 + roll(i, ui, 48) * 2.4) + roll(i, ui, 49) * 6.28) * (j < 2 ? 4 : 1.6);
        add(horse ? "horse" : "foot", (c - (q.cols - 1) / 2) * q.gx + jx, (j - (q.rows - 1) / 2) * q.gy * loose + jy - surge, i, { fight: busy });
      }
      if (afloat > 0.02) {
        const [a, b] = horse ? [1, 1] : [2, 4], long = (Math.min(b, q.rows) + 0.6) * q.gy * 1.35;
        for (let j = 0; j < q.rows; j += b) for (let c = 0; c < q.cols; c += a) add("boat", (c + (Math.min(a, q.cols - c) - 1) / 2 - (q.cols - 1) / 2) * q.gx, (j + (Math.min(b, q.rows - j) - 1) / 2 - (q.rows - 1) / 2) * q.gy, 5000 + j * 60 + c, { size: long * afloat, h: WATER, turn, down: 0 });
      }
      add("flag", 0, unit.kind === "command" ? -10 : q.gy * 0.4, 9001, { size: n.show * (unit.kind === "command" ? 1.35 : 1), turn: 0, fight: 0 });
    } else if (unit.kind === "guns") {
      for (let c = 0; c < q.cols; c++) {
        const x = (c - (q.cols - 1) / 2) * q.gx;
        add("gun", x, 0, c, { walk: going, fight: fights, turn });
        for (const [k, [dx, dy]] of [[-17, 4], [17, 8], [-12, 28], [13, 30]].entries()) add("foot", x + dx * crowd, dy * crowd, 100 + c * 5 + k, { fight: 0 });
      }
    } else if (unit.kind === "ships") {
      add("ship", 0, 0, 0, { vessel: vesselOf(s, unit), size: unit.w * FW * step(0, 1, n.show), h: WATER - gone * unit.w * FW * 0.11, down: gone, tilt: gone, turn: turn, walk: going, fight: fights });
    } else if (unit.kind === "planes") {
      for (let c = 0; c < 5; c++) { const k = c - 2, fate = roll(c, ui, 44) * 0.6, fall = step(fate, fate + 0.4, gone); add("plane", k * q.gx, Math.abs(k) * q.gx * 0.62, c, { size: Math.max(46, unit.w * FW * 0.4) * n.show, h: Math.max(land.high(cx, cy), WATER) + (95 + Math.sin(t * 1.3 + c) * 4) * (1 - fall) + 4, down: 0, tilt: fall, turn, walk: 1, fight: fights }); }
    } else {
      for (let j = 0, i = 0; j < q.rows; j++) for (let c = 0; c < q.cols; c++, i++) add("tank", (c - (q.cols - 1) / 2) * q.gx + (j % 2) * 14, (j - (q.rows - 1) / 2) * q.gy, i, { walk: going, fight: fights, down: 0, tilt: gone });
    }
  });
  return { all, now };
}

// Smoke, dust and fire: soft puffs that rise, spread and thin out.
export type Puff = { x: number; y: number; h: number; size: number; alpha: number; tone: "smoke" | "dust" | "fire" | "flash" | "foam"; seed: number };
export function puffsAt(s: Battle, t: number, now: Now[], crowd = 1): Puff[] {
  const out: Puff[] = [], land = landOf(s.ground), powder = s.dress !== "shields";
  now.forEach((n, ui) => {
    if (n.show <= 0.5) return;
    const { unit } = n, is = (x: Now["status"]) => (n.status === x ? n.turn : n.was === x ? 1 - n.turn : 0), fights = is("fights"), gone = is("gone"), a = n.angle * RAD, fx = Math.sin(a), fy = -Math.cos(a), [rw, rd] = reachOf(unit, crowd), cx = n.x * FW, cy = n.y * FH, going = !!n.trail && n.trail.u > 0.02 && n.trail.u < 0.97 && n.trail.fade > 0;
    const stream = (count: number, life: number, strength: number, make: (i: number, age: number, turn: number) => Puff | null) => {
      if (strength <= 0.02) return;
      for (let i = 0; i < count; i++) { const at = t / life + roll(i, ui, 61), turn = Math.floor(at), p = make(i, at - turn, turn); if (p) out.push({ ...p, alpha: p.alpha * strength }); }
    };
    const ground = (x: number, y: number) => Math.max(land.high(x, y), WATER), wide = Math.max(4, Math.round(rw / 14));
    if (going && (folk(unit) || unit.kind === "tanks")) stream(wide * (unit.kind === "horse" ? 3 : 2), 1.5, 1, (i, age, k) => { const lx = (roll(i, k, 62) - 0.5) * 2 * rw, ly = (roll(i, k, 63) - 0.2) * rd, x = cx - fy * lx - fx * ly, y = cy + fx * lx - fy * ly; return { x, y, h: ground(x, y) + 4 + age * 12, size: 16 + age * 34, alpha: land.high(x, y) < WATER ? 0 : 0.24 * Math.sin(Math.PI * Math.sqrt(age)), tone: "dust", seed: roll(i, k, 64) }; });
    if (fights > 0 && unit.kind !== "ships" && unit.kind !== "planes") {
      const guns = unit.kind === "guns" || unit.kind === "tanks", shape = shapeOf(unit, crowd);
      if (guns) for (let c = 0; c < shape.cols; c++) {
        // Each gun fires in its own time: a flash, then a cloud that drifts.
        const every = 2.6, at = t / every + roll(c, ui, 65), age = (at - Math.floor(at)) * every, lx = (c - (shape.cols - 1) / 2) * shape.gx, x = cx - fy * lx + fx * 34, y = cy + fx * lx + fy * 34;
        if (age < 0.12) out.push({ x, y, h: ground(x, y) + 13, size: 42, alpha: fights * (1 - age / 0.12), tone: "flash", seed: c });
        for (let i = 0; i < 5; i++) out.push({ x: x + fx * (8 + age * (22 + i * 9)) + (roll(i, c, 66) - 0.5) * 14 + age * 7, y: y + fy * (8 + age * (22 + i * 9)), h: ground(x, y) + 13 + age * (7 + i * 3), size: 14 + age * 34 + i * 4, alpha: fights * 0.62 * Math.min(1, age / 0.08) * (1 - age / every) ** 1.4, tone: "smoke", seed: roll(i, c, 67) });
      }
      else if (powder) stream(wide * 4, 2.1, fights, (i, age, k) => { const lx = (roll(i, k, 68) - 0.5) * 2 * rw, x = cx - fy * lx + fx * (rd + 10 + age * 26), y = cy + fx * lx + fy * (rd + 10 + age * 26); return { x: x + age * 10, y, h: ground(x, y) + 17 + age * 14, size: 9 + age * 44, alpha: 0.5 * Math.min(1, age / 0.05) * (1 - age) ** 1.3, tone: "smoke", seed: roll(i, k, 69) }; });
      else stream(wide * 2, 1.3, fights, (i, age, k) => { const lx = (roll(i, k, 68) - 0.5) * 2 * rw, x = cx - fy * lx + fx * rd, y = cy + fx * lx + fy * rd; return { x, y, h: ground(x, y) + 5 + age * 16, size: 14 + age * 34, alpha: land.high(x, y) < WATER ? 0 : 0.3 * Math.sin(Math.PI * Math.sqrt(age)), tone: "dust", seed: roll(i, k, 69) }; });
    }
    if (unit.kind === "ships") {
      const long = unit.w * FW;
      if (going) stream(16, 1.8, 1, (i, age, k) => { const q = (roll(i, k, 70) - 0.5) * long * 0.2 * (1 + age); return { x: cx - fx * (long * 0.42 + age * long * 0.4) - fy * q, y: cy - fy * (long * 0.42 + age * long * 0.4) + fx * q, h: WATER + 2, size: long * (0.07 + age * 0.1), alpha: 0.4 * (1 - age), tone: "foam", seed: roll(i, k, 71) }; });
      // A steamer smokes whatever it does, from the funnel, and leaves the smoke behind.
      if (vesselOf(s, unit) === "steamer" && gone < 0.5) stream(14, 2.6, 1 - gone, (i, age, k) => { const q = (roll(i, k, 78) - 0.5) * long * 0.05 * (1 + age * 3), back = long * (0.06 - age * (going ? 0.55 : 0.24)); return { x: cx + fx * back - fy * q, y: cy + fy * back + fx * q, h: WATER + long * (0.42 + age * 0.26), size: long * (0.05 + age * 0.2), alpha: 0.5 * Math.min(1, age / 0.05) * (1 - age), tone: "smoke", seed: roll(i, k, 79) }; });
      const burns = Math.max(fights * (powder ? 0.55 : 0.12), gone, is("breaks"));
      if (burns > 0.15) stream(22, 3.2, burns, (i, age, k) => { const q = (roll(i, k, 72) - 0.5) * long * 0.5; return { x: cx + fx * q + age * long * 0.26, y: cy + fy * q, h: 14 + age * long * 0.62, size: long * (0.09 + age * 0.3), alpha: 0.6 * Math.min(1, age / 0.06) * (1 - age), tone: gone + is("breaks") > 0.3 && age < 0.13 ? "fire" : "smoke", seed: roll(i, k, 73) }; });
    }
    if (unit.kind === "planes" && gone > 0.05) stream(12, 1.6, gone, (i, age, k) => ({ x: cx + (roll(i, k, 74) - 0.5) * rw * 2, y: cy + (roll(i, k, 75) - 0.5) * rd * 2, h: 90 * (1 - gone) + age * 60, size: 16 + age * 40, alpha: 0.5 * (1 - age), tone: "smoke", seed: roll(i, k, 76) }));
  });
  return out;
}

// How the light changes: 0 to 1 into each hour's light.
export function lightAt(s: Battle, t: number): { from: Battle["light"]; to: Battle["light"]; u: number } {
  const times = phaseTimes(s);
  let from = s.light, to = s.light, at = -9;
  s.phases.forEach((p, i) => { if (times[i] <= t && p.light && p.light !== to) [from, to, at] = [to, p.light, times[i]]; });
  return { from, to, u: step(0, 1.8, t - at) };
}
