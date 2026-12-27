// A battle seen from above: who stood where, and how it changed, phase by
// phase. The field is 1600 by 900 whatever the shape of the video; places on
// it are fractions. Pure.
import { land } from "./clock.ts";
import type { Rect } from "./mount.ts";
import type { SceneOf } from "./schema.ts";
import { landOf } from "./terrain.ts";

export type Battle = SceneOf<"battle">;
export type Unit = Battle["units"][number];
export type Move = Battle["phases"][number]["moves"][number];
export type Ground = Battle["ground"][number];
export type Vessel = NonNullable<Unit["vessel"]>;
export const vesselOf = (s: Pick<Battle, "dress">, u: Pick<Unit, "vessel">): Vessel => u.vessel ?? ({ shields: "galley", muskets: "warship", modern: "carrier" } as const)[s.dress];
type P = [number, number];
export const FIELD: P = [1600, 900];
export const DOWN = 2.9, UP = 1.7; // the way in from the map, and back out to it
const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; };

export const opensAt = (s: Battle) => (s.coords ? Math.min(DOWN, s.durationInSeconds * 0.4) : 0);
export const leavesAt = (s: Battle) => (s.coords && s.back ? Math.max(opensAt(s) + 0.5, s.durationInSeconds - UP) : s.durationInSeconds);
export function phaseTimes(s: Battle): number[] {
  const open = opensAt(s), out = leavesAt(s), told = !!(s.outcome || s.outcomeNote).trim(), end = told ? out - Math.min(4.2, (out - open) * 0.18) : out, n = s.phases.length;
  // Long enough to read who is fighting and why.
  const first = open + (s.intro.trim() ? Math.min(1.4 + s.intro.trim().split(/\s+/).length / 3.6, (end - open) * 0.34) : Math.min(2, (end - open) * 0.22)), last = Math.max(first, end - Math.max(2.6, ((end - first) / Math.max(1, n)) * 0.9));
  let before = -Infinity;
  return s.phases.map((p, i) => (before = Math.max(before + 0.3, land(p.at, s.durationInSeconds, n > 1 ? first + ((last - first) * i) / (n - 1) : first))));
}
// When it says who won. After everything else, whatever was asked for.
export function endsAt(s: Battle): number | null {
  if (!(s.outcome || s.outcomeNote).trim()) return null;
  const open = opensAt(s), out = leavesAt(s), last = phaseTimes(s).at(-1);
  return Math.max(last === undefined ? 0 : last + 0.6, land(s.outcomeAt, s.durationInSeconds, out - Math.min(4.2, (out - open) * 0.18)));
}
// Every moment at which the story moves on.
const beats = (s: Battle) => { const end = endsAt(s); return end === null ? phaseTimes(s) : [...phaseTimes(s), end]; };
export const phaseSpan = (s: Battle, times: number[], k: number) => Math.min(2.4, Math.max(0.3, ((times[k + 1] ?? endsAt(s) ?? leavesAt(s)) - times[k]) * 0.72));
// Which phase is on: -1 is how they stood at the start.
export const phaseNow = (s: Battle, t: number) => phaseTimes(s).findLastIndex((x) => x <= t);
// A moment at which a phase has come to rest.
export function restOf(s: Battle, k: number): number {
  const times = phaseTimes(s);
  return Math.min(s.durationInSeconds - 0.05, k < 0 ? Math.max(opensAt(s) + 0.05, (times[0] ?? leavesAt(s)) - 0.1) : times[k] + phaseSpan(s, times, k) + 0.05);
}

export type Now = { unit: Unit; x: number; y: number; angle: number; men?: number; status: Move["status"]; was: Move["status"]; turn: number; show: number; trail?: { from: P; to: P; bend: number; u: number; fade: number } };
const curve = (a: P, b: P, bend: number, u: number): P => {
  const dx = (b[0] - a[0]) * FIELD[0], dy = (b[1] - a[1]) * FIELD[1], c: P = [(a[0] + b[0]) / 2 + (dy * bend) / FIELD[0], (a[1] + b[1]) / 2 - (dx * bend) / FIELD[1]], v = 1 - u;
  return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]];
};
export const trailPoints = (t: NonNullable<Now["trail"]>, n = 24): P[] => Array.from({ length: n + 1 }, (_, i) => curve(t.from, t.to, t.bend, i / n));
export function fieldAt(s: Battle, t: number): Now[] {
  const times = phaseTimes(s), open = opensAt(s), end = endsAt(s) ?? Infinity;
  return s.units.map((unit, i) => {
    const enters = unit.enters > 0 ? (times[unit.enters - 1] ?? 1e5) : open + (s.coords ? -0.9 : 0.15) + Math.min(0.09, 1 / s.units.length) * i;
    const now: Now = { unit, x: unit.x, y: unit.y, angle: unit.angle, men: unit.men, status: "stands", was: "stands", turn: 1, show: Math.min(1, Math.max(0, (t - enters) / 0.4)) };
    times.forEach((at, k) => {
      if (t <= at) return;
      const m = s.phases[k].moves.find((x) => x.unit === unit.id), raw = (t - at) / phaseSpan(s, times, k), u = ease(raw);
      if (now.trail) now.trail.fade = 1 - Math.min(1, (t - at) / 0.5);
      if (!m) return;
      const from: P = [now.x, now.y], far = Math.hypot((m.x - from[0]) * FIELD[0], (m.y - from[1]) * FIELD[1]);
      [now.x, now.y] = curve(from, [m.x, m.y], m.bend, u);
      if (far > 12) now.trail = { from, to: [m.x, m.y], bend: m.bend, u, fade: 1 };
      if (m.angle !== undefined) now.angle += (((((m.angle - now.angle) % 360) + 540) % 360) - 180) * u;
      const men = m.men ?? (m.status === "gone" && now.men !== undefined ? 0 : undefined);
      if (men !== undefined) now.men = Math.round((now.men ?? men) + (men - (now.men ?? men)) * u);
      if (m.status !== now.status) { now.was = now.status; now.status = m.status; now.turn = Math.min(1, Math.max(0, (raw - 0.55) / 0.45)); } else now.turn = 1;
    });
    if (now.trail && t > end) now.trail.fade = 1 - Math.min(1, (t - end) / 0.5);
    return now;
  });
}
// How many each side still has, when every one of its units says.
export const strengths = (s: Battle, now: Now[]) => s.sides.map((_, i) => { const mine = now.filter((n) => n.unit.side === i); return mine.length && mine.every((n) => n.men !== undefined) ? mine.reduce((sum, n) => sum + (n.show > 0 || !n.unit.enters ? n.men! : 0), 0) : null; });
// Who the eye should be on, and how far the others have stepped back.
export function focusAt(s: Battle, t: number): { on: Set<string>; back: number } {
  const times = beats(s), k = times.findLastIndex((x) => x <= t), on = new Set(s.phases[k]?.focus ?? []), before = new Set(s.phases[k - 1]?.focus ?? []), u = k < 0 ? 1 : Math.min(1, (t - times[k]) / 0.6);
  return on.size ? { on, back: before.size ? 1 : u } : { on: before, back: before.size ? 1 - u : 0 };
}

// Where the field lies on screen: clear of the headline above it. A wide video
// shows all of it; a tall or square one closes in on where the units are.
//
// `x`, `y` and `k` are a sheet of paper seen from straight above. With a tilt
// the same sheet is a table seen from the south: `cx`, `cy` is the spot on
// screen the camera looks at, `far` its distance there in field pixels times k.
export type Tilt = { cx: number; cy: number; far: number; pitch: number; high: (x: number, y: number) => number };
export type FieldView = { k: number; x: number; y: number; tilt?: Tilt };
// Whether a battle is built as a model. A browser without 3D gets the drawing.
export const engine = { works: true };
export const modelled = (s: Battle) => engine.works && s.look === "model" && s.troops === "men" && !(s.mediaUrl && s.mapShown > 0);
const RAD = Math.PI / 180;
// Points of the field, in its own pixels, to the screen.
function seenFrom(v: FieldView, t: Tilt, x: number, y: number, up: number): P {
  const dx = x - (t.cx - v.x) / v.k, dy = y - (t.cy - v.y) / v.k, s = Math.sin(t.pitch * RAD), c = Math.cos(t.pitch * RAD), k = v.k / Math.max(0.05, 1 - ((dy * c + up * s) * v.k) / t.far);
  return [t.cx + dx * k, t.cy + (dy * s - up * c) * k];
}
// The nearest view, up to `most`, that holds a piece of the field in a window.
function sight(s: Battle, [l, r, t, b]: number[], [L, R, T, B]: number[], most: number, pitch: number, H: number): FieldView {
  const { high } = landOf(s.ground), far = H * 2.1, x = (l + r) / 2, y = (t + b) / 2, cx = (L + R) / 2;
  let k = most, lo = 0, hi = 0;
  for (let i = 0; i < 12; i++) {
    const v = { k, x: cx - x * k, y: -y * k }, tilt = { cx, cy: 0, far, pitch, high }, pts = [seenFrom(v, tilt, l, t, 44), seenFrom(v, tilt, r, t, 44), seenFrom(v, tilt, l, b, 0), seenFrom(v, tilt, r, b, 0)];
    lo = Math.min(...pts.map((p) => p[1])); hi = Math.max(...pts.map((p) => p[1]));
    const over = Math.max((Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]))) / (R - L), (hi - lo) / (B - T));
    if (over <= 1.002) break;
    k /= over;
  }
  const cy = (T + B) / 2 - (lo + hi) / 2;
  return { k, x: cx - x * k, y: cy - y * k, tilt: { cx, cy, far, pitch, high } };
}
export function fieldView(s: Battle, m: Rect, W: number, H: number): FieldView {
  const pts = [...s.units.map((u) => ({ ...u, r: (u.w * FIELD[0]) / 2 })), ...s.phases.flatMap((p) => p.moves.map((v) => ({ ...v, r: ((s.units.find((u) => u.id === v.unit)?.w ?? 0) * FIELD[0]) / 2 })))];
  const head = !!s.headline?.trim(), says = !!s.intro.trim() || s.phases.some((p) => p.title.trim());
  if (modelled(s)) {
    const xs = pts.flatMap((p) => [p.x * FIELD[0] - p.r, p.x * FIELD[0] + p.r]), ys = pts.map((p) => p.y * FIELD[1]), low = W <= H, square = low && H < W * 1.2;
    const all = pts.length ? [Math.min(...xs) - 30, Math.max(...xs) + 30, Math.min(...ys) - 50, Math.max(...ys) + 60] : [0, FIELD[0], 0, FIELD[1]];
    const top = m.y + H * ((head ? (low && !square ? 0.13 : 0.15) : 0.03) + (says ? (low && !square ? 0.06 : 0.09) : 0));
    return sight(s, all, [m.x + 24, m.x + m.w - 24, top, low ? m.y + m.h * (square ? 0.84 : 0.78) : Math.min(m.y + m.h, H * 0.87)], 2, low && !square ? 58 : 52, H);
  }
  if (W > H) {
    const full = Math.min(m.w / FIELD[0], m.h / FIELD[1]);
    const ceiling = (x: number) => m.y + H * (x < 0.52 ? (head ? 0.2 : 0.03) + (says ? 0.09 : 0) : 0.17);
    // Down as far as leaves room for a name under the lowest unit, then a little smaller.
    for (let q = 1; ; q -= 0.04) {
      const k = full * q, y = m.y + (m.h - FIELD[1] * k) / 2, turned = (p: (typeof pts)[number]) => ((p.angle ?? 0) % 180 ? p.r : p.r * 0.45);
      const need = Math.max(0, ...pts.map((p) => ceiling(p.x) - (y + (p.y * FIELD[1] - turned(p)) * k))), room = Math.max(0, H * 0.865 - 80 - y - Math.max(0, ...pts.map((p) => p.y * FIELD[1] + turned(p))) * k);
      if (need <= room || q < 0.78) return { k, x: m.x + (m.w - FIELD[0] * k) / 2, y: y + Math.min(need, room) };
    }
  }
  const xs = pts.map((p) => p.x * FIELD[0]), ys = pts.map((p) => p.y * FIELD[1]), square = H < W * 1.2;
  const [l, r, t, b] = pts.length ? [Math.min(...xs) - 130, Math.max(...xs) + 130, Math.min(...ys) - 110, Math.max(...ys) + 110] : [0, FIELD[0], 0, FIELD[1]];
  const top = m.y + H * ((head ? (square ? 0.2 : 0.14) : 0.03) + (says ? (square ? 0.1 : 0.06) : 0)), low = m.y + m.h * (square ? 0.84 : 0.76), k = Math.min(1.6, m.w / (r - l), (low - top) / (b - t));
  return { k, x: m.x + m.w / 2 - ((l + r) / 2) * k, y: (top + low) / 2 - ((t + b) / 2) * k };
}
// The camera on the field. It opens on both armies, below the words that say
// who they are. When all eyes are on some units it moves in on them, from where
// they set out to where they end up, and at the end it shows everybody again.
function lens(s: Battle, k: number, base: FieldView, m: Rect, W: number, H: number): FieldView {
  const n = s.phases.length, on = new Set(s.phases[k]?.focus ?? []), whole = k < 0 ? !!s.intro.trim() : k >= n;
  if (!on.size && !whole) return base;
  const now = k < 0 ? fieldAt(s, restOf(s, -1)) : k >= n ? fieldAt(s, 1e4) : [...fieldAt(s, phaseTimes(s)[k]), ...fieldAt(s, restOf(s, k))];
  const seen = now.filter((x) => (whole ? x.show > 0 && x.status !== "gone" : on.has(x.unit.id))), side = whole ? 40 : 130, r = (x: Now) => (x.unit.w * FIELD[0]) / 2, xs = seen.flatMap((x) => [x.x * FIELD[0] - r(x) - side, x.x * FIELD[0] + r(x) + side]), ys = seen.flatMap((x) => [x.y * FIELD[1] - r(x) * 0.7 - 60, x.y * FIELD[1] + r(x) * 0.7 + 50]);
  if (!seen.length) return base;
  const [l, right, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], low = W <= H, square = low && H < W * 1.2;
  const head = whole ? (k < 0 ? (low && !square ? 0.31 : 0.4) : low && !square ? 0.25 : 0.3) : (s.headline?.trim() ? (low && !square ? 0.14 : 0.2) : 0.03) + (s.phases.some((p) => p.title.trim()) ? (low && !square ? 0.06 : 0.09) : 0);
  if (base.tilt) {
    const tall = low && !square, near = whole ? 30 : tall ? 60 : 80, foot = low ? m.y + m.h * (square ? (k < 0 ? 0.88 : 0.84) : 0.78) : Math.min(m.y + m.h - 10, H * (k < 0 && s.sides.some((x) => x.name.trim()) ? 0.77 : 0.86)); // room below for the name of the nearer army
    // A square has little room under its words, but the armies always get a fair share of it.
    const up = square && k < 0 ? Math.min(m.y + H * 0.42, foot - H * 0.26) : m.y + H * (whole ? (k < 0 ? (tall ? 0.33 : 0.37) : tall ? 0.24 : 0.27) : tall ? 0.19 : 0.23), most = Math.min(3.4, base.k * (whole ? 1.25 : 2.5));
    return sight(s, [Math.min(...xs) + side - near, Math.max(...xs) - side + near, Math.min(...ys) + 10, Math.max(...ys) + 10], [m.x + 24, m.x + m.w - 24, up, foot], most, whole ? (tall ? 58 : 52) : tall ? 47 : 41, H);
  }
  const top = m.y + H * head, foot = low ? m.y + m.h * (square ? 0.84 : 0.76) : Math.min(m.y + m.h - 20, H * 0.86), k2 = Math.min(base.k * (whole ? 1 : 1.55), (m.w - 60) / (right - l), (foot - top) / (b - t));
  if (!whole && k2 < base.k * 1.05) return base;
  return { k: k2, x: m.x + m.w / 2 - ((l + right) / 2) * k2, y: (top + foot) / 2 - ((t + b) / 2) * k2 };
}
export function viewAt(s: Battle, t: number, m: Rect, W: number, H: number, base = fieldView(s, m, W, H)): FieldView {
  const times = beats(s), k = times.findLastIndex((x) => x <= t), b = lens(s, k, base, m, W, H);
  if (k < 0) return b;
  const a = lens(s, k - 1, base, m, W, H), u = ease((t - times[k]) / Math.min(1.5, phaseSpan(s, times, k)));
  if (u >= 1) return b;
  // The middle of the picture travels, and the size grows by an even share.
  if (a.tilt && b.tilt) {
    const k = a.k * (b.k / a.k) ** u, p = a.tilt, q = b.tilt, at = (v: FieldView, t: Tilt): P => [(t.cx - v.x) / v.k, (t.cy - v.y) / v.k], [c, d] = [at(a, p), at(b, q)], cx = p.cx + (q.cx - p.cx) * u, cy = p.cy + (q.cy - p.cy) * u;
    return { k, x: cx - (c[0] + (d[0] - c[0]) * u) * k, y: cy - (c[1] + (d[1] - c[1]) * u) * k, tilt: { ...q, cx, cy, pitch: p.pitch + (q.pitch - p.pitch) * u } };
  }
  const z = a.k * (b.k / a.k) ** u, mid = (v: FieldView): P => [(W / 2 - v.x) / v.k, (H / 2 - v.y) / v.k], [p, q] = [mid(a), mid(b)];
  return { k: z, x: W / 2 - (p[0] + (q[0] - p[0]) * u) * z, y: H / 2 - (p[1] + (q[1] - p[1]) * u) * z };
}
// Whether a line from a unit to its name runs over somebody else: such a name
// would seem to belong to them.
export const passes = ([ax, ay]: P, [bx, by]: P, others: { l: number; r: number; t: number; b: number }[]) => others.some((o) => Array.from({ length: 25 }, (_, i) => [ax + ((bx - ax) * i) / 24, ay + ((by - ay) * i) / 24]).some(([x, y]) => x > o.l && x < o.r && y > o.t && y < o.b));
export const onField = (v: FieldView, [x, y]: P, up = 0): P => v.tilt ? seenFrom(v, v.tilt, x * FIELD[0], y * FIELD[1], up + Math.max(-7, v.tilt.high(x * FIELD[0], y * FIELD[1]))) : [v.x + x * FIELD[0] * v.k, v.y + y * FIELD[1] * v.k];
export function offField(v: FieldView, [x, y]: P): P {
  if (!v.tilt) return [(x - v.x) / v.k / FIELD[0], (y - v.y) / v.k / FIELD[1]];
  // Back along the line of sight, to where it meets the ground.
  const t = v.tilt, s = Math.sin(t.pitch * RAD), c = Math.cos(t.pitch * RAD);
  let up = 0, out: P = [0, 0];
  for (let i = 0; i < 18; i++) {
    const q = (y - t.cy) / v.k, dy = (q * (1 - (up * s * v.k) / t.far) + up * c) / (s + (q * c * v.k) / t.far), k = v.k / (1 - ((dy * c + up * s) * v.k) / t.far);
    out = [(t.cx - v.x) / v.k + (x - t.cx) / k, (t.cy - v.y) / v.k + dy];
    const here = Math.max(-7, t.high(...out));
    up += (here - up) * (i < 3 ? 1 : 0.5); // a steep slope is walked up to, not jumped over
  }
  return [out[0] / FIELD[0], out[1] / FIELD[1]];
}

// ---- Editing ---------------------------------------------------------------
// Puts a unit somewhere in a phase: at the start, or as a move.
export function withMove(s: Battle, id: string, k: number, p: Partial<Omit<Move, "unit">>): Battle {
  if (k < 0) { const { x, y, angle, men } = p; return { ...s, units: s.units.map((u) => (u.id === id ? { ...u, ...(x === undefined ? {} : { x }), ...(y === undefined ? {} : { y }), ...(angle === undefined ? {} : { angle }), ...("men" in p ? { men } : {}) } : u)) }; }
  const now = fieldAt(s, restOf(s, k)).find((n) => n.unit.id === id);
  if (!now) return s;
  return { ...s, phases: s.phases.map((ph, i) => {
    if (i !== k) return ph;
    const had = ph.moves.find((m) => m.unit === id);
    return { ...ph, moves: had ? ph.moves.map((m) => (m === had ? { ...m, ...p } : m)) : [...ph.moves, { unit: id, x: now.x, y: now.y, bend: 0, status: now.status, ...p }] };
  }) };
}
export const withoutUnit = (s: Battle, id: string): Battle => ({ ...s, units: s.units.filter((u) => u.id !== id), phases: s.phases.map((p) => ({ ...p, moves: p.moves.filter((m) => m.unit !== id), focus: p.focus.filter((f) => f !== id) })) });
export function withoutPhase(s: Battle, k: number): Battle {
  return { ...s, phases: s.phases.filter((_, i) => i !== k), units: s.units.map((u) => (u.enters > k + 1 ? { ...u, enters: u.enters - 1 } : u.enters === k + 1 ? { ...u, enters: 0 } : u)) };
}
export function withoutSide(s: Battle, i: number): Battle {
  const gone = s.units.filter((u) => u.side === i).reduce((b, u) => withoutUnit(b, u.id), s);
  return { ...gone, sides: s.sides.filter((_, k) => k !== i), units: gone.units.map((u) => (u.side > i ? { ...u, side: u.side - 1 } : u)) };
}

// The classic shapes of a battle, to start from and pull about.
type Plan = { name: string; about: string; units: [side: number, kind: Unit["kind"], x: number, y: number, angle: number, w?: number][]; phases: { title: string; moves: [unit: number, x: number, y: number, more?: Partial<Move>][]; focus?: number[] }[]; ground?: Partial<Ground>[] };
export const plans: Record<string, Plan> = {
  line: { name: "Line against line", about: "One side attacks, and is thrown back or breaks through",
    units: [[0, "foot", 0.32, 0.7, 0], [0, "foot", 0.5, 0.7, 0], [0, "foot", 0.68, 0.7, 0], [0, "guns", 0.5, 0.85, 0, 0.07], [1, "foot", 0.32, 0.33, 180], [1, "foot", 0.5, 0.33, 180], [1, "foot", 0.68, 0.33, 180]],
    phases: [{ title: "The attack", moves: [[0, 0.32, 0.44, { status: "fights" }], [1, 0.5, 0.44, { status: "fights" }], [2, 0.68, 0.44, { status: "fights" }]] }, { title: "The line breaks", moves: [[1, 0.5, 0.3, { status: "fights" }], [5, 0.53, 0.21, { status: "breaks" }]], focus: [1, 5] }] },
  flank: { name: "Round the flank", about: "Held in front, struck from the side",
    units: [[0, "foot", 0.38, 0.68, 0], [0, "foot", 0.56, 0.68, 0], [0, "horse", 0.2, 0.74, 0, 0.09], [1, "foot", 0.38, 0.38, 180], [1, "foot", 0.56, 0.38, 180], [1, "horse", 0.74, 0.4, 180, 0.09]],
    phases: [{ title: "Pinned in front", moves: [[0, 0.38, 0.5, { status: "fights" }], [1, 0.56, 0.5, { status: "fights" }]] }, { title: "Round the side", moves: [[2, 0.27, 0.37, { angle: 90, bend: -0.4, status: "fights" }]], focus: [2, 3] }, { title: "The rout", moves: [[3, 0.52, 0.27, { status: "breaks" }], [4, 0.72, 0.25, { status: "breaks" }]] }] },
  ring: { name: "Encirclement", about: "The centre gives way, the wings close",
    units: [[0, "foot", 0.5, 0.64, 0, 0.16], [0, "foot", 0.33, 0.7, 0], [0, "foot", 0.67, 0.7, 0], [0, "horse", 0.2, 0.66, 0, 0.09], [0, "horse", 0.8, 0.66, 0, 0.09], [1, "foot", 0.5, 0.36, 180, 0.24], [1, "horse", 0.27, 0.41, 180, 0.09], [1, "horse", 0.73, 0.41, 180, 0.09]],
    phases: [{ title: "The centre gives way", moves: [[5, 0.5, 0.52, { status: "fights" }], [0, 0.5, 0.72, { status: "fights" }]] }, { title: "The horsemen win the wings", moves: [[3, 0.27, 0.46, { status: "fights" }], [4, 0.73, 0.46, { status: "fights" }], [6, 0.11, 0.47, { status: "breaks", angle: 270 }], [7, 0.88, 0.3, { status: "breaks", angle: 90 }]] }, { title: "The ring closes", moves: [[1, 0.31, 0.56, { angle: 90, status: "fights" }], [2, 0.69, 0.56, { angle: 270, status: "fights" }], [3, 0.42, 0.36, { angle: 180, bend: 0.4, status: "fights" }], [4, 0.58, 0.36, { angle: 180, bend: -0.4, status: "fights" }]], focus: [0, 1, 2, 3, 4, 5] }] },
  siege: { name: "Siege", about: "Walls, guns and a breach",
    units: [[1, "foot", 0.5, 0.3, 180], [0, "guns", 0.35, 0.72, 0, 0.07], [0, "guns", 0.65, 0.72, 0, 0.07], [0, "foot", 0.42, 0.84, 0], [0, "foot", 0.58, 0.84, 0]],
    phases: [{ title: "The guns open", moves: [[1, 0.35, 0.72, { status: "fights" }], [2, 0.65, 0.72, { status: "fights" }]] }, { title: "Through the breach", moves: [[3, 0.43, 0.56, { status: "fights" }], [4, 0.57, 0.56, { status: "fights" }]] }, { title: "The city falls", moves: [[0, 0.5, 0.24, { status: "breaks" }], [3, 0.43, 0.38], [4, 0.57, 0.38]] }],
    ground: [{ kind: "wall", points: [[0.2, 0.18], [0.24, 0.44], [0.5, 0.48], [0.76, 0.44], [0.8, 0.18]] }, { kind: "town", points: [[0.36, 0.1], [0.64, 0.1], [0.66, 0.2], [0.34, 0.2]] }] },
  landing: { name: "Landing", about: "From the sea, onto a defended shore",
    units: [[0, "ships", 0.3, 0.84, 0, 0.09], [0, "ships", 0.5, 0.86, 0, 0.09], [0, "ships", 0.7, 0.84, 0, 0.09], [0, "foot", 0.4, 0.74, 0, 0.09], [0, "foot", 0.6, 0.74, 0, 0.09], [1, "foot", 0.36, 0.36, 180], [1, "foot", 0.6, 0.36, 180], [1, "guns", 0.48, 0.24, 180, 0.07]],
    phases: [{ title: "The beaches", moves: [[3, 0.4, 0.56, { status: "fights" }], [4, 0.6, 0.56, { status: "fights" }]] }, { title: "Off the beaches", moves: [[4, 0.62, 0.42, { status: "fights" }], [6, 0.68, 0.24, { status: "breaks" }]], focus: [4, 6] }],
    ground: [{ kind: "sea", points: [[-0.2, 0.66], [0.2, 0.62], [0.5, 0.65], [0.8, 0.62], [1.2, 0.66], [1.2, 1.3], [-0.2, 1.3]] }] },
};
export function planned(s: Battle, id: string): Battle {
  const p = plans[id], ids = p.units.map((_, i) => `u${i + 1}`);
  return { ...s,
    units: p.units.map(([side, kind, x, y, angle, w = 0.12], i) => ({ id: ids[i], side, kind, name: "", commander: "", x, y, angle, w, sure: true, enters: 0 })),
    phases: p.phases.map((ph) => ({ time: "", title: ph.title, focus: (ph.focus ?? []).map((i) => ids[i]), moves: ph.moves.map(([u, x, y, more]) => ({ unit: ids[u], x, y, bend: 0, status: "stands", ...more })) })),
    ground: (p.ground ?? []).map((g) => ({ kind: "hill", label: "", points: [], ...g })),
  };
}
