// The two acts of history on the table: a journey over a map, and two sides
// that meet. Like acts.ts it only says where everything is at a moment.
import { boats, onLeg, type Chart } from "./chart.ts";
import { boundsOf, folkFor, thingOf, type FolkId, type ThingId } from "./things.ts";
import type { Bead, Kit, Prop, Stage, Table, V3 } from "./acts.ts";

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n)), ease = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, u: number) => a + (b - a) * u;
const back = (t: number) => { const u = clamp(t) - 1; return 1 + 2.5 * u ** 3 + 1.5 * u ** 2; };
export const SEA = 0.06, LAND = 0.17, GROUND = 0.12;
const afloat = new Set<ThingId>(boats);
// Where a load is carried, next to the middle of what carries it.
const deck: Partial<Record<ThingId, [number, number]>> = { sailship: [0.46, 0.4], junk: [0.46, 0.42], steamship: [0.92, 0.3], ship: [1.1, 0.1], camel: [1.4, 0], wagon: [1.7, 0], horse: [1.05, 0], train: [1.55, 0] };

// When it sets out for each stop: it rests a moment where it is, unless it is in a hurry.
export const leaves = (parts: number[], i: number) => { const gap = parts[i] - parts[i - 1]; return parts[i - 1] + Math.min(0.7, gap * 0.25); };

export function voyageAt(s: Table, t: number, times: { parts: number[] }, out: Stage, { drop, label, figure }: Kit) {
  const c: Chart | undefined = s.chart; if (!c || !c.stops.length) return;
  const n = Math.min(s.parts.length, c.stops.length), at = times.parts, size = (th: ThingId, wide: number) => wide / (boundsOf(thingOf(s, th)).w * 2), wide = c.w > 5 ? 1.12 : 0.86;
  out.board = { kind: "chart", chart: c };
  const floor = (x: number, z: number) => (c.wetAt(x, z) ? SEA : LAND);
  let leg = 0; while (leg + 1 < n && t >= leaves(at, leg + 1)) leg++; // on its way to stop `leg`, or resting there
  const u = leg ? clamp((t - leaves(at, leg)) / Math.max(0.2, at[leg] - leaves(at, leg))) : 1, soft = 0.35 * u + 0.65 * ease(u);

  // The way so far, in little dots.
  for (let k = 1; k <= leg; k++) { const l = c.legs[k - 1], to = (k === leg ? soft : 1) * l.long, step = 0.17; for (let d = step; d < to - 0.05; d += step) { const p = onLeg(l, d / l.long); out.beads.push({ key: `${k}:${d}`, at: [p.at[0], p.wet ? SEA : LAND, p.at[1]], size: 0.036, tone: p.wet ? "wake" : "track" }); } }
  s.parts.slice(0, n).forEach((p, i) => {
    const [x, z] = c.stops[i].at, y = Math.max(floor(x, z), LAND), when = at[i], v = (t - when) / 0.4;
    if (v > 0) out.props.push({ key: `pin${i}`, kind: "pin", at: [x, y + (v < 1 ? (1 - ease(v)) * 1.6 : 0), z], turn: 0, tilt: 0, size: p.keep ? 1.2 : 0.92, color: p.keep ? "#EDB92E" : "#D8402F" });
    label(`p${i}`, [x, y + (p.keep ? 0.78 : 0.62), z], p.label, p.note || (p.amount ? figure(p.amount) : ""), when + 0.18, p.keep);
  });

  const l = c.legs[Math.max(0, leg - 1)], first = c.stops[0].at, here = l ? onLeg(l, leg ? soft : 0) : { at: first, toward: [1, 0] as [number, number], wet: c.wetAt(...first) };
  const water: ThingId = s.ride !== "auto" && afloat.has(s.ride) ? s.ride : "sailship", dry: ThingId = s.ride !== "auto" && !afloat.has(s.ride) ? s.ride : "camel", rides = here.wet ? water : dry;
  // Off one and onto the other, at the shore.
  let near = 9; if (l && leg) { const want = soft * l.long; for (let i = 1; i < l.wet.length; i++) if (l.wet[i] !== l.wet[i - 1]) near = Math.min(near, Math.abs(l.along[i] - want)); }
  const swap = clamp(0.25 + near / 0.2, 0.25, 1), k = size(rides, wide) * swap, going = leg > 0 && u > 0 && u < 1, [dx, dz] = here.toward, whole = l ? l.points[l.points.length - 1][0] - l.points[0][0] : 1;
  const right = Math.abs(dx) > 0.4 * Math.abs(dz) ? dx >= 0 : whole >= 0, slope = clamp(Math.atan2(-dz, Math.abs(dx) + 1e-6), -0.8, 0.8), turn = right ? slope : Math.PI - slope;
  const y = here.wet ? SEA - 0.045 + 0.014 * Math.sin(t * 2.6) : LAND + (going ? Math.abs(Math.sin(t * 7)) * 0.05 : 0), rock = here.wet ? 0.05 * Math.sin(t * 2.1) : going ? 0.05 * Math.sin(t * 7) : 0;
  drop("ride", rides, [here.at[0], y, here.at[1]], k, 0.1, { turn, tilt: rock * (right ? 1 : -1), keep: true });
  // What was taken aboard at a stop travels on to the next one that has something of its own, or to the end.
  let load = -1; for (let i = 0; i < n; i++) if (s.parts[i].thing && at[i] <= t) load = i;
  s.parts.slice(0, n).forEach((p, i) => {
    if (!p.thing || t < at[i] + 0.1) return;
    const next = s.parts.findIndex((q, j) => j > i && j < n && !!q.thing), last = next < 0 ? n - 1 : next, kk = size(p.thing, wide * 0.5), aboard = i < n - 1 ? ease((t - leaves(at, i + 1) + 0.35) / 0.35) : 0, ashore = last > i ? ease((t - at[last] - 0.05) / 0.4) : 0;
    const seat = (j: number, sideways: number): V3 => { const [x, z] = c.stops[j].at; return [x + sideways, Math.max(LAND, floor(x, z)), z + 0.16]; }, from = seat(i, 0.36), to = seat(last, -0.36), up = deck[rides] ?? [1, 0], on: V3 = [here.at[0], y + up[0] * k, here.at[1] + up[1] * k];
    const spot = (ashore > 0 ? [0, 1, 2].map((q) => mix(on[q], to[q], ashore)) : [0, 1, 2].map((q) => mix(from[q], on[q], aboard))) as V3, air = Math.sin(clamp(ashore > 0 ? ashore : aboard) * Math.PI) * 0.5;
    drop(`load${i}`, p.thing, [spot[0], spot[1] + air, spot[2]], kk, at[i] + 0.1, { keep: i === load });
  });
}

// ---- Two sides meet.
export const sideColours = ["#2F6FB5", "#C8362B"] as const;
const gunners = new Set<FolkId>(["musketeer", "redcoat", "trooper"]);
export const fighterOf = (s: Table, i: number): FolkId => s.parts[i]?.who ?? folkFor(s.parts[i]?.label ?? "") ?? "soldier";
export const mounted = (s: Table, i: number) => s.ground !== "sea" && (s.parts[i]?.thing === "horse" || fighterOf(s, i) === "rider");
export const winnerOf = (s: Table): -1 | 0 | 1 => (s.tips === "left" ? 0 : s.tips === "right" ? 1 : s.tips === "even" ? -1 : s.parts[0]?.keep ? 0 : s.parts[1]?.keep ? 1 : -1);
// How many figures each side gets. With numbers they stand in proportion, and
// the picture says how many each stands for. Without, both sides look alike.
export function musterOf(s: Table, aspect: number): { counts: [number, number]; each: number } {
  const [a, b] = [s.parts[0]?.amount ?? 0, s.parts[1]?.amount ?? 0], sea = s.ground === "sea", horse = mounted(s, 0) || mounted(s, 1), tall = aspect < 0.9, most = sea ? (tall ? 6 : 9) : horse ? (tall ? 6 : 9) : tall ? 9 : 15;
  if (!(a > 0 && b > 0)) { const n = sea ? (tall ? 4 : 6) : horse ? (tall ? 4 : 6) : tall ? 6 : 10; return { counts: [n, n], each: 0 }; }
  const want = Math.max(a, b) / most, ten = 10 ** Math.floor(Math.log10(want)), each = Math.max(1, [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((k) => k * ten).find((k) => k >= want - 1e-9) ?? 10 * ten);
  return { counts: [Math.max(1, Math.round(a / each)), Math.max(1, Math.round(b / each))], each };
}
export const groundFor = (aspect: number): [number, number] => (aspect < 0.9 ? [4.9, 4.1] : aspect > 1.2 ? [8.6, 3.9] : [6.4, 4.1]);
const chance = (i: number, n: number) => { const v = Math.sin(i * 127.1 + n * 311.7 + 7.3) * 43758.5453; return v - Math.floor(v); };

export function clashAt(s: Table, t: number, times: { parts: number[]; turn: number }, aspect: number, out: Stage, { label, figure }: Kit) {
  const tall = aspect < 0.9, sea = s.ground === "sea", wall = s.ground === "wall", [W, D] = groundFor(aspect), { counts } = musterOf(s, aspect), won = winnerOf(s), v = t - times.turn, base = sea ? SEA - 0.04 : GROUND;
  out.board = { kind: "ground", ground: s.ground, w: W, d: D };
  const kinds = [0, 1].map((i) => fighterOf(s, i)), guns = sea || kinds.some((k) => gunners.has(k)), apart = tall ? 0.7 : 1.35, meet = sea ? (tall ? 0.55 : 0.66) : wall ? 0.4 : guns ? 0.62 : 0.3;
  // One row, front to back, and the next behind it.
  for (const side of [0, 1] as const) {
    const dir = side ? 1 : -1, who = kinds[side], ridden = mounted(s, side), ship: ThingId = (boats as readonly string[]).includes(s.parts[side]?.thing ?? "") ? s.parts[side].thing! : "sailship", n = counts[side], rows = Math.min(n, sea ? 3 : ridden ? 3 : 4), size = sea ? (tall ? 0.33 : 0.38) : 0.74, sx = sea ? (tall ? 0.78 : 0.95) : ridden ? (tall ? 0.72 : 0.92) : tall ? 0.44 : 0.52, sz = sea ? 1.05 : ridden ? 0.92 : 0.66;
    const cols = Math.ceil(n / rows), high = sea ? 0.85 : ridden ? 1.35 : 0.95, space = W / 2 - 0.12 - (sea ? 1.35 * size : ridden ? 0.6 : 0.3) - (cols - 1) * sx, away = clamp(space - meet, 0, tall ? 0.75 : 1.25), open = Math.max(meet, Math.min(apart, space)); let middle = 0; // the beaten side backs off as far as there is ground
    for (let i = 0; i < n; i++) {
      const j = Math.floor(i / rows), inCol = Math.min(rows, n - j * rows), r = (i % rows) - (inCol - 1) / 2, z0 = r * sz + (j % 2 ? 0.1 : -0.06) + (chance(i, side) - 0.5) * 0.1, seed = i + side * 40, lost = won >= 0 && won !== side, falls = lost && chance(seed, 3) < 0.55, fallAt = 0.35 + chance(seed, 4) * 1.4;
      const defends = wall && side === 1, held = Math.max(0, v - 1.5), beat = ease(held / 0.9);
      let gap = v < -0.6 ? open : v < 0 ? mix(open, meet, ease((v + 0.6) / 0.6)) : meet;
      if (defends) gap = j ? 0.86 : 0.3;
      if (won < 0) gap = defends ? gap : mix(gap, open, beat); else if (won === side) gap -= beat * (defends ? 0 : wall ? 0.5 : 0.55); else if (!falls) gap += beat * away;
      const depth = defends && !j ? 0 : (defends ? j - 1 : j) * sx, x = dir * (gap + depth), late = 0.12 + j * 0.07 + (i % rows) * 0.05, a = ease((t - late) / 0.9), press = v > -0.05 && v < 1.5 ? 1 : 0, bounce = press * Math.abs(Math.sin(v * 9 + seed * 1.7)) * (j ? 0.05 : 0.11) + (won === side && held > 0.3 ? Math.abs(Math.sin((held - 0.3) * 6 + seed)) * 0.14 * clamp(2.4 - held) : 0);
      if (t <= late) continue;
      const top = defends && !j ? 0.86 : 0, tumble = falls ? clamp((v - fallAt) / 0.35) : 0, march = a < 1 || (v > -0.6 && v < 0) || (held > 0 && held < 0.9 && !falls) ? Math.abs(Math.sin(t * 9 + seed)) * 0.06 : 0;
      const px = mix(x + dir * 4.4, x, a) + (falls && v > fallAt ? dir * 0.12 * tumble : 0), y = base + top * (falls ? 1 - ease((v - fallAt) / 0.4) : 1) + (sea ? 0.014 * Math.sin(t * 2.4 + seed) : march + bounce), turn = side ? -1.02 : 1.02, flee = lost && !falls && held > 0 ? ease(held / 0.3) * (1 - ease((held - 0.8) / 0.3) * 0.0) : 0;
      if (sea) {
        // A ship that is beaten heels over and settles. It does not vanish.
        const facing = side ? Math.PI + 0.12 : 0.12; out.pieces.push({ key: `s${side}:${i}`, thing: ship, cut: [0, 1], at: [px, y - ease((v - fallAt) / 2.2) * (falls ? 0.3 : 0), z0], turn: facing, tilt: (falls ? ease((v - fallAt) / 1.4) * 0.5 : 0) + 0.03 * Math.sin(t * 1.9 + seed), size, squash: 1, tag: side ? 0.8 : 0.3 });
      } else {
        const lean = tumble ? -dir * 1.42 * ease(tumble) : press && !j ? -dir * 0.1 * Math.sin(v * 9 + seed) : 0, up = ridden ? 0.66 * size : 0;
        if (ridden) out.pieces.push({ key: `h${side}:${i}`, thing: "horse", cut: [0, 1], at: [px, y + (tumble ? 0.02 : 0), z0], turn: side ? Math.PI - 0.2 : 0.2, tilt: tumble * dir * 0.0 + (march ? 0.06 * Math.sin(t * 9 + seed) : 0), size: size * 0.62, squash: 1, tag: side ? 0.8 : 0.3 });
        out.people.push({ key: `f${side}:${i}`, who, at: [px + (ridden && tumble ? dir * 0.35 * tumble : 0), y + up * (1 - tumble) + (tumble ? 0.12 * tumble : 0), z0 + (ridden ? 0.02 + 0.3 * tumble : 0)], turn: mix(turn, -turn, flee), lean, size, skin: seed, coat: s.parts[side] ? sideColours[side] : undefined, armed: true, tag: side ? 0.8 : 0.3 });
      }
      middle += dir * (open + depth) / n;
    }
    const p = s.parts[side], edge = D / 2; if (p) label(`p${side}`, [side && wall ? 1.3 : middle || dir * (open + ((cols - 1) * sx) / 2), base + high + (wall && side ? 0.62 : 0.12), -Math.min(edge - 0.4, ((rows - 1) * sz) / 2)], p.label, [p.amount ? figure(p.amount) : "", p.note].filter(Boolean).join(" "), times.parts[side], won === side);
    if (!sea && t > 0.4) out.props.push({ key: `flag${side}`, kind: "flag", at: [dir * (W / 2 - 0.42), base, -D / 2 + 0.5], turn: 0, tilt: 0.03 * Math.sin(t * 3 + side), size: back((t - 0.4) / 0.4), color: sideColours[side], flip: !!side });
  }
  if (wall) for (const k of [-1, 0, 1]) { const breached = won === 0 && !k ? ease((v - 0.5) / 0.7) : 0; out.props.push({ key: `wall${k}`, kind: "wall", at: [0.3 + breached * 0.5, base - breached * 0.55, k * 1.12], turn: 0, tilt: -breached * 0.5, size: 1, color: "#B9B3A4" }); }
  // Dust, or the smoke of guns, where they meet.
  const puff = (key: string, at: V3, u: number, big: number, tone: Bead["tone"]) => { if (u > 0 && u < 1) out.beads.push({ key, at: [at[0], at[1] + u * 0.35, at[2]], size: big * Math.sin(Math.min(1, u * 1.6 + 0.15) * Math.PI * 0.5) * (u > 0.6 ? 1 - ((u - 0.6) / 0.4) ** 2 : 1), tone }); };
  const spread = Math.min(D / 2 - 0.5, 1.3); for (let i = 0; i < 18; i++) puff(`d${i}`, [(chance(i, 11) - 0.5) * (guns ? meet * 2.4 : 0.9), base + 0.06, (chance(i, 12) * 2 - 1) * spread], (v + (guns ? 0.5 : 0) - chance(i, 13) * 1.5) / 0.75, (guns ? 0.2 : 0.13) * (0.7 + chance(i, 14) * 0.6), guns ? "smoke" : "dust");
  if (v > 0 && v < 1.1) { const pop = back(v / 0.22) * (v > 0.8 ? 1 - ease((v - 0.8) / 0.3) : 1); out.props.push({ key: "burst", kind: "burst", at: [wall ? 0.05 : 0, base + (sea ? 0.8 : 0.72), 0.25], turn: 0, tilt: Math.floor(v * 12) % 2 ? 0.1 : -0.06, size: (tall ? 0.85 : 1) * pop * (1 + 0.05 * Math.sin(v * 40)), color: "#FFC933" }); }
}
export type { Prop };
