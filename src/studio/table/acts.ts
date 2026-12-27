// What happens on the table at every moment of a scene, in plain numbers: where
// each thing, person and coin is, what the labels say and where the camera
// stands. A pure function of the time, for the editor, the export and the tests.
import type { z } from "zod";
import type { Own } from "./own.ts";
import { boundsOf, folkFor, sawAt, thingOf, type FolkId, type ThingId } from "./things.ts";
import type { tablePartSchema, tabletopFields } from "./schema.ts";
import type { Chart } from "./chart.ts";
import { clashAt, groundFor, leaves, voyageAt } from "./history.ts";
import { actingAt, type Acting, type Beat, type Host, type Pose } from "../host.ts";

export type TablePart = z.infer<typeof tablePartSchema>;
// `host` and what follows are filled in by standing.ts when the film has a host.
export type Table = z.infer<z.ZodObject<typeof tabletopFields>> & { durationInSeconds: number; host?: Host; side?: "left" | "right"; said?: [number, number][]; chart?: Chart };
export type V3 = [number, number, number];
export type Piece = { key: string; thing: ThingId; cut: [number, number]; at: V3; turn: number; tilt: number; size: number; squash: number; keep?: boolean; tag?: number };
export type Person = { key: string; who: FolkId; at: V3; turn: number; lean: number; size: number; skin: number; keep?: boolean; coat?: string; armed?: boolean; tag?: number };
export type Pile = { key: string; at: V3; tall: number; coins: number; up: number; wood: boolean; tone: number; keep?: boolean };
export type Plank = { key: string; at: V3; size: V3; tilt: number; tone: "wood" | "dark" | "wedge" };
export type Prop = { key: string; kind: "pin" | "flag" | "burst" | "wall"; at: V3; turn: number; tilt: number; size: number; color: string; flip?: boolean };
export type Bead = { key: string; at: V3; size: number; tone: "wake" | "track" | "dust" | "smoke" };
export type Board = { kind: "chart"; chart: Chart } | { kind: "ground"; ground: "field" | "sand" | "snow" | "sea" | "wall"; w: number; d: number };
export type Kit = { drop: (key: string, thing: ThingId, at: V3, size: number, when: number, more?: Partial<Piece>) => void; label: (key: string, at: V3, text: string, sub: string, when: number, strong?: boolean) => void; figure: (n: number) => string };
export type Label = { key: string; at: V3; text: string; sub: string; show: number; strong: boolean };
export type Standee = { x: number; foot: number; tall: number; flip: boolean; acting: Acting }; // the author, drawn flat in front of the table
export type Stage = { pieces: Piece[]; people: Person[]; piles: Pile[]; planks: Plank[]; labels: Label[]; props: Prop[]; beads: Bead[]; board?: Board; me?: Standee; own?: Own[] };
export type Cam = { target: V3; dist: number; el: number; az: number; shift: [number, number]; aspect: number; roll?: number };
export type Room = { l: number; r: number; t: number; b: number }; // where the picture may be, from 0 to 1

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const ease = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const back = (t: number) => { const u = clamp(t) - 1; return 1 + 2.5 * u ** 3 + 1.5 * u ** 2; };
const fall = (t: number) => { const u = clamp(t); return u < 0.55 ? 1 - (u / 0.55) ** 2 : 0.13 * Math.sin(((u - 0.55) / 0.45) * Math.PI) * (1 - u) * 2; }; // height left, with a bounce
const hop = (t: number, n: number) => Math.abs(Math.sin(clamp(t) * Math.PI * n));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

export const personOf = (p: TablePart, i: number): FolkId => p.who ?? folkFor(p.label) ?? (["person", "shopper", "builder", "driver", "student", "seller", "worker", "farmer"] as const)[i % 8];
export function figure(n: number, s: Pick<Table, "unit" | "after">, cents = !Number.isInteger(n)): string {
  const short = n >= 1e6 && n < 1e15 ? ([[1e12, "trillion"], [1e9, "billion"], [1e6, "million"]] as const).find(([k]) => n >= k)! : null;
  const digits = short ? (n / short[0]).toLocaleString("en-US", { maximumFractionDigits: 2 }) + ` ${short[1]}` : n.toLocaleString("en-US", { minimumFractionDigits: cents && s.unit ? 2 : 0, maximumFractionDigits: 2 });
  const after = n === 1 ? s.after.trim().replace(/([^s])s(?=$|\s*\/|\s+(?:a|per)\b)/, "$1") : s.after.trim();
  return `${s.unit}${digits}${after ? (/^[%°]/.test(after) ? after : ` ${after}`) : ""}`;
}
const centsIn = (list: number[]) => list.some((n) => !Number.isInteger(n) && n < 1e6);
// Shares in the order they lie. The one the story is about is last.
export const sharesOf = (s: Table) => { const real = s.parts.map((p, i) => ({ ...p, i })).filter((p) => p.amount > 0), sum = real.reduce((n, p) => n + p.amount, 0); return { sum, list: [...real.filter((p) => !p.keep), ...real.filter((p) => p.keep)].map((p) => ({ ...p, share: p.amount / sum })) }; };

// When each part of the story happens, in seconds.
export function tableTimes(s: Table) {
  const d = s.durationInSeconds, n = s.parts.length, begin = Math.min(1.5, d * 0.24), end = Math.max(begin, d * 0.74);
  const order = s.act === "split" ? sharesOf(s).list.map((p) => p.i) : s.parts.map((_, i) => i), rest = s.parts.map((_, i) => i).filter((i) => !order.includes(i));
  const parts: number[] = Array(n).fill(0);
  [...order, ...rest].forEach((i, k) => {
    const auto = s.act === "show" ? 0.3 + k * 0.15 : s.act === "scale" || s.act === "clash" ? Math.min(0.5 + k * 0.6, d * 0.4) : s.act === "voyage" ? 0.35 + ((Math.max(0.35, d * 0.8) - 0.35) * k) / Math.max(1, n - 1) : n > 1 ? begin + ((end - begin) * k) / (n - 1) : begin;
    parts[i] = Math.min(s.parts[i].at ?? auto, Math.max(0, d - 0.4));
  });
  if (s.act === "pass" || s.act === "voyage") for (let i = 1; i < n; i++) parts[i] = Math.max(parts[i], parts[i - 1] + 0.35);
  return { parts, turn: Math.min(s.turnAt ?? d * (s.act === "scale" ? 0.42 : s.act === "clash" ? 0.45 : 0.4), Math.max(0, d - 0.6)) };
}
export const turns = (s: Table) => s.act === "price" || s.act === "clash" || s.act === "scale" || (s.act === "crowd" && ((s.goodsThen ?? s.goods) !== s.goods || (s.buyersThen ?? s.buyers) !== s.buyers || (s.to !== undefined && s.to !== s.from)));

const FOLK = 1.55, COIN = 0.115, TALLEST = 2.1;
const wooden = (s: Table) => !/[$€£¥₹]/.test(s.unit) && !/coin|silver|gold|dollar|cent\b|cents|dinar|denari|ducat|peso|money/i.test(`${s.unit} ${s.after}`); // money is coins, anything else is blocks
export const personTall = (size: number) => size * 0.96;

function thingsAt(s: Table, time: number, aspect: number): Stage {
  const t = Math.max(0, time), d = s.durationInSeconds, times = tableTimes(s), tall = aspect < 0.9, b = boundsOf(thingOf(s, s.thing)), out: Stage = { pieces: [], people: [], piles: [], planks: [], labels: [], props: [], beads: [], own: s.own };
  const drop = (key: string, thing: ThingId, at: V3, size: number, when: number, more: Partial<Piece> = {}) => { const u = (t - when) / 0.55; if (u <= 0) return; const land = clamp((u - 0.5) / 0.35); out.pieces.push({ key, thing, cut: [0, 1], at: [at[0], at[1] + fall(u) * 4.2, at[2]], turn: 0, tilt: 0, size, squash: 1 - 0.1 * Math.sin(land * Math.PI) * (u < 1 ? 1 : 0), ...more }); };
  const walkIn = (key: string, who: FolkId, from: V3, to: V3, size: number, when: number, i: number, more: Partial<Person> = {}) => { const u = ease((t - when) / 0.75); if (t <= when) return; const h = u < 1 ? hop(u, 4) * 0.3 * (1 - u * 0.5) : 0; out.people.push({ key, who, at: [mix(from[0], to[0], u), to[1] + h, mix(from[2], to[2], u)], turn: clamp(-to[0] * 0.12, -0.5, 0.5), lean: u < 1 ? Math.sin(u * Math.PI * 4) * 0.08 : 0, size, skin: i, ...more }); };
  const label = (key: string, at: V3, text: string, sub: string, when: number, strong = false) => { const show = back((t - when) / 0.28); if (t > when && (text || sub)) out.labels.push({ key, at, text, sub, show, strong }); };

  if (s.act === "voyage" || s.act === "clash") { const kit: Kit = { drop, label, figure: (n) => figure(n, s.act === "clash" ? { ...s, unit: s.unit === "$" ? "" : s.unit } : s) }; if (s.act === "voyage") voyageAt(s, t, times, out, kit); else clashAt(s, t, times, aspect, out, kit); return out; }

  if (s.act === "show") {
    const size = 1.15 * Math.min(1.25, 1.5 / Math.max(b.w, b.h * 0.8)), u = clamp(t / d);
    drop("hero", s.thing, [0, 0, 0], size, 0.05, { turn: thingOf(s, s.thing).cut === "pie" ? u * 0.7 : mix(-0.42, 0.3, ease(u)) });
    s.parts.slice(0, 6).forEach((p, i) => { const side = i % 2 ? 1 : -1, x = side * (b.w * size + 0.6 + Math.floor(i / 2) * 0.72), z = 0.35 + Math.floor(i / 2) * 0.32; walkIn(`p${i}`, personOf(p, i), [side * 6, 0, z], [x, 0, z], 1.15, times.parts[i], i, { turn: -side * 0.45 }); if (p.label || p.amount) label(`p${i}`, [x, personTall(1.15) + 0.42, z], p.amount ? figure(p.amount, s) : "", p.label, times.parts[i] + 0.6, p.keep); });
    return out;
  }

  if (s.act === "split") {
    out.own = s.own?.map((o) => ({ ...o, stand: false })); // the base would be sawn up with it
    const { list, sum } = sharesOf(s), cents = centsIn(list.map((p) => p.amount)), pie = thingOf(s, s.thing).cut === "pie", first = Math.min(...list.map((p) => times.parts[p.i]), d), size = pie ? 1.3 / b.w : 1.75 / b.w;
    if (!list.length) { drop("whole", s.thing, [0, 0, 0], size, 0); return out; }
    const born = fall(t / 0.55) * 4.2, alive = t > 0 || time === 0, arrive = (k: number) => Math.min(0.15 + k * 0.08, Math.max(0, first - 0.75));
    if (first > 0.9) { const gone = 1 - ease((t - first) / 0.25); if (gone > 0 && t > 0.45) out.labels.push({ key: "whole", at: [0, b.h * size + 0.25, 0], text: figure(sum, s, cents), sub: "", show: gone * back((t - 0.45) / 0.28), strong: true }); }
    if (pie) {
      // The kept share faces us, the large ones lie to the sides and the thin ones at the back, where they can fan out.
      const kept = list.filter((p) => p.keep), rest = list.filter((p) => !p.keep).sort((x, y) => y.amount - x.amount), ring = [...kept, ...rest.filter((_, i) => i % 2 === 0), ...rest.filter((_, i) => i % 2 === 1).reverse()];
      const lead = kept.reduce((n, p) => n + p.share, 0) || ring[0].share;
      let a = 0.25 - lead / 2;
      const seats = ring.map((p) => { const mid = (a + p.share / 2) * Math.PI * 2, cut: [number, number] = [a, a + p.share]; a += p.share; return { p, mid, cut, seat: mid }; });
      // Nobody stands on anybody else.
      for (let go = 0; go < 60; go++) seats.forEach((x, i) => { const y = seats[(i + 1) % seats.length]; if (seats.length < 2) return; let gap = y.seat - x.seat; while (gap < 0) gap += Math.PI * 2; if (gap < 0.5) { x.seat -= (0.5 - gap) / 4; y.seat += (0.5 - gap) / 4; } });
      seats.forEach(({ p, mid, cut, seat }, k) => {
        const when = times.parts[p.i], u = back((t - when) / 0.42), far = p.keep ? 1.0 : 0.4, go = t > when ? far * u : 0, on = t > when && t < when + 0.42 ? Math.sin(((t - when) / 0.42) * Math.PI) : 0;
        if (alive) out.pieces.push({ key: `p${p.i}`, thing: s.thing, cut, at: [Math.cos(mid) * go, born, Math.sin(mid) * go], turn: 0, tilt: 0, size, squash: 1 + 0.05 * on, keep: p.keep });
        const behind = Math.max(0, -Math.sin(seat)), r = 1.3 + 0.62 + behind * 0.75 + go * (p.keep ? 0.55 : 1.1), front = p.keep ? 1.2 : 0;
        const to: V3 = front ? [Math.cos(mid) * go + front, 0, 1.3 + go * 0.42] : [Math.cos(seat) * r, 0, Math.sin(seat) * r], from: V3 = front ? [to[0] + 0.4, 0, 5.5] : [Math.cos(seat) * 5.6, 0, Math.sin(seat) * 5.6];
        walkIn(`p${p.i}`, personOf(p, p.i), from, to, FOLK, arrive(k), p.i, { keep: p.keep });
        const me = out.people.find((q) => q.key === `p${p.i}`); if (me) me.at[1] += on * 0.2 + (p.keep && t > when + 0.42 ? hop((t - when - 0.42) / 0.9, 2) * 0.16 * clamp(1 - (t - when - 0.42) / 0.9) : 0);
        label(`p${p.i}`, [to[0], personTall(FOLK) + 0.42, to[2]], figure(p.amount, s, cents), p.note || p.label, when + 0.12, p.keep);
      });
    } else {
      const gap = 0.24; let u0 = 0;
      const strips = list.map((p) => { const lo = sawAt(thingOf(s, s.thing), u0), hi = sawAt(thingOf(s, s.thing), u0 + p.share); u0 += p.share; return { p, cut: [u0 - p.share, Math.min(1, u0)] as [number, number], mid: ((lo + hi) / 2) * size, half: ((hi - lo) / 2) * size }; });
      const room = strips.map((x) => Math.max(x.half * 2, 0.62) + gap), wide = room.reduce((m, x) => m + x, 0); let x0 = -wide / 2;
      strips.forEach(({ p, cut, mid }, k) => {
        const seat = x0 + room[k] / 2; x0 += room[k];
        const when = times.parts[p.i], u = t > when ? back((t - when) / 0.45) : 0, on = t > when && t < when + 0.42 ? Math.sin(((t - when) / 0.42) * Math.PI) : 0, dz = (p.keep ? 0.75 : 0) * u;
        if (alive) out.pieces.push({ key: `p${p.i}`, thing: s.thing, cut, at: [(seat + (p.keep ? 0.18 : 0) - mid) * u, born, dz], turn: 0, tilt: 0, size, squash: 1 + 0.05 * on, keep: p.keep });
        const to: V3 = [seat + (p.keep ? 0.18 : 0), 0, b.d * size + 0.62 + (p.keep ? 0.75 : 0)]; walkIn(`p${p.i}`, personOf(p, p.i), [to[0] * 2.4, 0, 5.5], to, 0.95, arrive(k), p.i, { keep: p.keep });
        const me = out.people.find((q) => q.key === `p${p.i}`); if (me) me.at[1] += on * 0.2;
        label(`p${p.i}`, [seat + (p.keep ? 0.18 : 0), b.h * size + 0.22, dz], figure(p.amount, s, cents), p.note || p.label, when + 0.12, p.keep);
      });
    }
    return out;
  }

  if (s.act === "stacks") {
    const n = s.parts.length, most = Math.max(...s.parts.map((p) => p.amount), 1e-9), step = Math.min(1.5, (tall ? 4.4 : 7.6) / Math.max(1, n)), cents = centsIn(s.parts.map((p) => p.amount));
    s.parts.forEach((p, i) => {
      const x = (i - (n - 1) / 2) * step, high = (p.amount / most) * TALLEST, when = times.parts[i], u = ease((t - when) / Math.min(1.1, 0.35 + high * 0.4));
      if (p.thing) { const q = boundsOf(thingOf(s, p.thing)), k = 0.46 / Math.max(q.w, q.h / 1.8); drop(`t${i}`, p.thing, [x, 0, 1.02], k, Math.max(0, when - 0.5), { turn: -x * 0.06 }); }
      else walkIn(`p${i}`, personOf(p, i), [x * 2.2, 0, 5.5], [x, 0, 1.08], 1.05, Math.max(0, Math.min(when - 0.6, 0.1 + i * 0.08)), i, { keep: p.keep });
      out.piles.push({ key: `p${i}`, at: [x, 0, 0], tall: high, coins: Math.max(1, Math.round(high / COIN)), up: t > when ? u : 0, wood: wooden(s), tone: i, keep: p.keep });
      label(`p${i}`, [x, high + 0.2, 0], figure(p.amount, s, cents), p.note || p.label, when + 0.3, p.keep);
    });
    return out;
  }

  if (s.act === "price") {
    const a = s.from ?? s.parts[0]?.amount ?? 0, z = s.to ?? s.parts[1]?.amount ?? a, most = Math.max(a, z, 1e-9), u = ease((t - times.turn) / 0.9), now = mix(a, z, u), size = 1.35 / Math.max(b.w, b.h * 0.72), x = 1.75, cents = centsIn([a, z]);
    const jolt = t > times.turn && t < times.turn + 0.5 ? Math.sin(((t - times.turn) / 0.5) * Math.PI) : 0;
    drop("hero", s.thing, [-1.05, 0, 0], size, 0.05, { turn: 0.25 }); const hero = out.pieces[0]; if (hero && t > 0.7) hero.squash = 1 + 0.12 * jolt * (z >= a ? 1 : -1);
    const high = (now / most) * TALLEST; out.piles.push({ key: "now", at: [x, 0, 0.1], tall: high, coins: Math.max(1, Math.round(high / COIN)), up: ease((t - 0.45) / 0.7), wood: wooden(s), tone: 0, keep: true });
    label("now", [x, Math.max(high, (a / most) * TALLEST * (1 - u)) + 0.2, 0.1], figure(u > 0 && u < 1 ? (cents ? Math.round(now * 100) / 100 : Math.round(now)) : u >= 1 ? z : a, s, cents), u > 0.4 && a !== z ? `was ${figure(a, s, cents)}` : (s.parts[0]?.label ?? ""), 0.9, true);
    return out;
  }

  if (s.act === "pass") {
    const n = Math.max(1, s.parts.length), rows = tall && n > 3 ? 2 : 1, per = Math.ceil(n / rows), cents = centsIn(s.parts.map((p) => p.amount)), most = Math.max(...s.parts.map((p) => p.amount), 1e-9);
    const seat = (i: number): V3 => { const r = Math.floor(i / per), k = r % 2 ? per - 1 - (i % per) : i % per, inRow = Math.min(per, n - r * per), off = r % 2 ? 0 : 0; return [(k - (per - 1) / 2 + off) * (tall ? 1.85 : 1.85) + (inRow < per && r % 2 ? 0 : 0), 0, rows === 2 ? (r ? 2.0 : -2.0) : (i % 2 ? 0.3 : -0.3)]; };
    const size = 0.6 / Math.max(b.w, b.h * 0.65); let k = 0; while (k + 1 < s.parts.length && t >= times.parts[k + 1]) k++;
    const hand = (i: number): V3 => { const q = seat(i); return [q[0] + 0.12, 0, q[2] + 0.95]; }, here = hand(k), u = k ? clamp((t - times.parts[k]) / 0.55) : 1, was = hand(Math.max(0, k - 1)), e = ease(u);
    if (k === 0) drop("hero", s.thing, here, size, Math.max(0, times.parts[0] - 0.5)); else out.pieces.push({ key: "hero", thing: s.thing, cut: [0, 1], at: [mix(was[0], here[0], e), Math.sin(u * Math.PI) * 1.25, mix(was[2], here[2], e)], turn: Math.sin(u * Math.PI) * 0.5, tilt: Math.sin(u * Math.PI * 2) * 0.12, size, squash: 1 });
    s.parts.forEach((p, i) => {
      const q = seat(i), when = times.parts[i], gain = Math.max(0, p.amount - (i ? s.parts[i - 1].amount : 0)), high = (gain / most) * 1.5; walkIn(`p${i}`, personOf(p, i), [q[0] * 2, 0, -5], q, 1.45, 0.05 + i * 0.07, i, { keep: p.keep, turn: 0.1 });
      const me = out.people.find((x) => x.key === `p${i}`); if (me && t > when) me.at[1] += hop((t - when - 0.3) / 0.4, 1) * (t < when + 0.7 && t > when + 0.3 ? 0.2 : 0);
      if (gain > 0) out.piles.push({ key: `p${i}`, at: [q[0] + 0.78, 0, q[2] + 0.1], tall: high, coins: Math.max(1, Math.round(high / COIN)), up: ease((t - when - 0.4) / 0.4), wood: wooden(s), tone: i, keep: p.keep });
      label(`p${i}`, [q[0] + 0.1, Math.max(personTall(1.45) + 0.42, high + 0.2), q[2]], p.amount ? figure(p.amount, s, cents) : "", p.note || p.label, when + (i ? 0.45 : 0.1), p.keep);
    });
    return out;
  }

  if (s.act === "crowd") {
    const u = ease((t - times.turn) / 0.8), g0 = s.goods, g1 = s.goodsThen ?? g0, p0 = s.buyers, p1 = s.buyersThen ?? p0, gm = Math.max(g0, g1), pm = Math.max(p0, p1), wide = tall ? 4 : 6.4, gStep = Math.min(0.95, wide / Math.max(1, gm)), size = Math.min(0.42, gStep * 0.42) / Math.max(b.w, b.h * 0.6), shelf = 0.95;
    out.planks.push({ key: "shelf", at: [0, shelf / 2, -1.2], size: [Math.max(2.4, gm * gStep + 0.5), shelf, 0.95], tilt: 0, tone: "wood" });
    for (let i = 0; i < gm; i++) {
      const x = (i - (gm - 1) / 2) * gStep, first = i < g0, last = i < g1;
      if (first) { const going = !last ? ease((t - times.turn - (gm - i) * 0.05) / 0.35) : 0; if (going < 1) drop(`g${i}`, s.thing, [x, shelf + going * 0.6, -1.2], size * (1 - going), 0.1 + i * 0.05); }
      else if (last) drop(`g${i}`, s.thing, [x, shelf, -1.2], size, times.turn + (i - g0) * 0.08);
    }
    const per = Math.max(3, Math.min(tall ? 5 : 8, Math.ceil(pm / Math.ceil(pm / (tall ? 5 : 8))))), kinds = ["shopper", "person", "worker", "student", "farmer", "builder", "driver", "landlord", "cook", "seller"] as const;
    for (let i = 0; i < pm; i++) {
      const r = Math.floor(i / per), inRow = Math.min(per, pm - r * per), x = ((i % per) - (inRow - 1) / 2) * 0.82 + (r % 2 ? 0.2 : 0), z = 0.35 + r * 0.8, stays = i < p1, was = i < p0, when = was ? 0.15 + i * 0.05 : times.turn + (i - p0) * 0.07, leave = was && !stays ? ease((t - times.turn - i * 0.03) / 0.8) : 0;
      if (leave >= 1) continue;
      const to: V3 = [mix(x, Math.sign(x || 1) * 8, leave), 0, z]; walkIn(`b${i}`, kinds[(i * 7 + 3) % kinds.length], [x * 2.5, 0, 6], to, 0.85, when, i, { turn: clamp(-x * 0.08, -0.35, 0.35) });
      // More people than things: those who will go without cannot stand still.
      const me = out.people.find((q) => q.key === `b${i}`); if (me && t > when + 0.8 && i >= (t > times.turn ? g1 : g0)) me.at[1] += Math.max(0, Math.sin(t * 7 + i * 2.1)) * 0.13 * clamp((t - when - 0.8) * 2);
    }
    const goods = t > times.turn ? g1 : g0, buyers = t > times.turn ? p1 : p0, a = s.from, z = s.to ?? a;
    label("goods", [-(gm * gStep) / 2, shelf + b.h * size + 0.12, -1.2], `${goods}`, s.parts[0]?.label || "for sale", 0.7);
    label("buyers", [0, 0, 0.35 + (Math.ceil(pm / per) - 1) * 0.8 + (tall ? 1.35 : 1.6)], `${buyers}`, s.parts[1]?.label || "want one", 1.0);
    if (a !== undefined) { const cents = centsIn([a, z!]), now = mix(a, z!, u); label("price", [(gm * gStep) / 2, shelf + b.h * size + 0.12, -1.2], figure(u > 0 && u < 1 ? (cents ? Math.round(now * 100) / 100 : Math.round(now)) : u >= 1 ? z! : a, s, cents), "each", 1.3, true); }
    return out;
  }

  // scale: two things on a plank, and it tips towards the one that weighs more.
  const [l, r] = [s.parts[0], s.parts[1]], cents = centsIn([l?.amount ?? 0, r?.amount ?? 0]), arm = tall ? 1.75 : 2.3, tip = s.tips === "left" ? 1 : s.tips === "right" ? -1 : s.tips === "even" || !l || !r || l.amount === r.amount ? 0 : l.amount > r.amount ? 1 : -1;
  const v = t - times.turn, lean = v > 0 ? tip * 0.2 * (1 - Math.exp(-v * 3.4) * Math.cos(v * 7.5)) : 0, rock = v <= 0 ? Math.sin(t * 2.2) * 0.018 : 0, tilt = lean + rock, top = 0.78;
  out.planks.push({ key: "wedge", at: [0, 0, 0], size: [0.9, top - 0.06, 1], tilt: 0, tone: "wedge" }, { key: "plank", at: [0, top, 0], size: [arm * 2 + 1.5, 0.13, 1.15], tilt, tone: "wood" });
  ([[l, -1], [r, 1]] as const).forEach(([p, side], i) => {
    if (!p) return;
    const id = p.thing ?? (i ? "coin" : s.thing), q = boundsOf(thingOf(s, id)), size = (tall ? 0.72 : 0.88) / Math.max(q.w, q.h * 0.62), x = side * arm, at: V3 = [Math.cos(tilt) * x - Math.sin(tilt) * 0.065, top + Math.sin(tilt) * x + Math.cos(tilt) * 0.065, 0], when = Math.max(0, times.parts[i] - 0.3);
    drop(`t${i}`, id, at, size, when, { tilt, keep: p.keep }); label(`p${i}`, [at[0] - Math.sin(tilt) * q.h * size, at[1] + q.h * size + 0.18, 0], p.amount ? figure(p.amount, s, cents) : p.note ? p.label : p.label, p.amount ? p.note || p.label : p.note, when + 0.5, p.keep);
  });
  return out;
}

// The host stands in a corner of the picture, at the edge of the table, and the
// things make room. `x` and `foot` are where the feet are, `tall` how high the
// whole figure is, all from 0 to 1 of the picture.
export function spotOf(s: Table, aspect: number): { x: number; foot: number; tall: number } | null {
  if (!s.host || !s.side) return null;
  const pie = s.act === "split" && thingOf(s, s.thing).cut === "pie", spot = aspect < 0.9 ? (s.act === "voyage" || s.act === "clash" ? { x: 0.24, foot: 0.82, tall: 0.29 } : { x: 0.2, foot: 0.805, tall: 0.22 }) : aspect > 1.2 ? { x: pie ? 0.15 : 0.12, foot: 0.9, tall: pie ? 0.37 : 0.58 } : { x: 0.14, foot: 0.86, tall: 0.4 };
  return s.side === "left" ? spot : { ...spot, x: 1 - spot.x };
}
// What the host does by itself: it looks on, points at the first thing that
// happens, and is taken aback or explains when the story turns.
export function beatsOf(s: Table): Beat[] {
  if (s.pose !== "auto") return [{ at: 0, pose: s.pose }];
  const t = tableTimes(s), kept = s.parts.findIndex((p) => p.keep), first = Math.min(...t.parts, s.durationInSeconds), then = (list: [number, Pose][]) => { const out: Beat[] = []; for (const [at, pose] of list.sort((a, b) => a[0] - b[0])) if (!out.length || at > out[out.length - 1].at + 0.7) out.push({ at, pose }); return out; };
  if (s.act === "split" || s.act === "stacks") return then([[0, "rest"], [Math.max(0.1, first - 0.15), "point"], ...(kept >= 0 && s.parts.length > 1 ? [[t.parts[kept], "explain"] as [number, Pose]] : [])]);
  if (s.act === "price") return then([[0, "point"], [t.turn, "wow"], [t.turn + 2.6, "explain"]]);
  if (s.act === "crowd") return then([[0, "rest"], [t.turn, turns(s) ? "wow" : "point"], ...(turns(s) ? [[t.turn + 2.8, "explain"] as [number, Pose]] : [])]);
  if (s.act === "scale") return then([[0, "think"], [t.turn + 0.7, "explain"]]);
  if (s.act === "voyage") return then([[0, "rest"], [0.6, "point"], ...(t.parts.length > 2 ? [[t.parts[Math.floor(t.parts.length / 2)], "explain"] as [number, Pose]] : []), ...(t.parts.length > 1 ? [[t.parts[t.parts.length - 1] + 0.1, "thumb"] as [number, Pose]] : [])]);
  if (s.act === "clash") return then([[0, "rest"], [Math.max(0.3, first), "point"], [t.turn, "wow"], [t.turn + 2.4, "explain"]]);
  if (s.act === "pass") return then([[0, "point"], ...(t.parts.length > 1 ? [[t.parts[t.parts.length - 1] + 0.3, "explain"] as [number, Pose]] : [])]);
  return then([[0, "rest"], [0.7, "explain"], [Math.max(3, s.durationInSeconds * 0.6), "rest"]]);
}
export function stageAt(s: Table, time: number, aspect: number): Stage {
  const g = thingsAt(s, time, aspect), spot = spotOf(s, aspect);
  return spot && s.host ? { ...g, me: { ...spot, flip: s.side === "right", acting: actingAt(Math.max(0, time), beatsOf(s), s.said) } } : g;
}

// Where a point of the table is on the picture, from 0 to 1 across and down.
export function seen(c: Cam, [x, y, z]: V3): [number, number, number] {
  const [ce, se, ca, sa] = [Math.cos(c.el), Math.sin(c.el), Math.cos(c.az), Math.sin(c.az)], f: V3 = [-ce * sa, -se, -ce * ca], eye = c.target.map((v, i) => v - f[i] * c.dist) as V3, p = [x - eye[0], y - eye[1], z - eye[2]], right: V3 = [ca, 0, -sa], up: V3 = [-se * sa, ce, -se * ca];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], deep = dot(p, f), k = 1 / (Math.tan(FOV / 2) * Math.max(0.01, deep));
  const R = dot(p, right), U = dot(p, up), cr = Math.cos(c.roll ?? 0), sr = Math.sin(c.roll ?? 0);
  return [0.5 + (((R * cr - U * sr) * k) / c.aspect + c.shift[0]) / 2, 0.5 - ((U * cr + R * sr) * k + c.shift[1]) / 2, deep];
}
export const FOV = (27 * Math.PI) / 180;
const plainRoom = (s: Table, aspect: number): Room => { const words = s.headline.trim() || (s.act === "show" && s.number.trim()), tall = aspect < 0.9, big = s.act === "show" && !!s.number.trim(); if (aspect > 1.2 && s.act === "split" && thingOf(s, s.thing).cut === "pie") return { l: words ? 0.36 : 0.12, r: words ? 0.93 : 0.88, t: 0.19, b: 0.855 }; return aspect > 1.2 && big ? { l: 0.46, r: 0.94, t: 0.13, b: 0.87 } : { l: tall ? 0.105 : 0.07, r: tall ? 0.895 : 0.93, t: (words ? (tall ? (big ? 0.4 : 0.27) : aspect > 1.2 ? 0.275 : 0.315) : 0.12) + (s.act === "show" && !s.parts.length ? 0 : 0.045), b: s.act === "crowd" ? 0.76 : tall ? 0.8 : 0.85 }; };
export function roomFor(s: Table, aspect: number): Room {
  const r = plainRoom(s, aspect), spot = spotOf(s, aspect);
  if (!spot) return r;
  if (aspect < 0.9) return { ...r, b: spot.foot - spot.tall * (s.act === "voyage" || s.act === "clash" ? 0.68 : 1) - 0.015 }; // a board may reach behind the author, a pile of coins may not
  const wide = (spot.tall / aspect) * 0.29 + 0.012; // the arms reach out this far
  return s.side === "left" ? { ...r, l: Math.max(r.l, spot.x + wide) } : { ...r, r: Math.min(r.r, spot.x - wide) };
}
// The camera stands where everything that is ever on the table fits its room.
const cams = new WeakMap<Table, Map<number, Cam>>();
export function camFor(s: Table, aspect: number): Cam {
  const had = cams.get(s)?.get(aspect);
  if (had) return had;
  const pie = thingOf(s, s.thing).cut === "pie", el = ({ show: pie ? 0.36 : 0.2, split: pie ? (aspect < 0.9 ? 0.86 : 0.76) : 0.36, stacks: 0.28, price: 0.26, pass: aspect < 0.9 && s.parts.length > 3 ? 0.52 : 0.4, crowd: 0.42, scale: 0.18, voyage: aspect < 0.9 ? 0.98 : 0.86, clash: aspect < 0.9 ? 0.6 : 0.5 } as const)[s.act], points: V3[] = [];
  const t = tableTimes(s);
  for (const at of turns(s) ? [Math.max(1.6, t.turn - 0.01), s.durationInSeconds, s.durationInSeconds + 9] : [s.durationInSeconds, s.durationInSeconds + 9]) {
    const g = thingsAt(s, at, aspect);
    if (g.board) { const [w, d] = g.board.kind === "chart" ? [g.board.chart.w, g.board.chart.d] : groundFor(aspect), up = g.board.kind === "chart" ? 0.5 : 1.25; for (const x of [-w / 2, w / 2]) points.push([x, 0, d / 2], [x, up, -d / 2]); continue; }
    for (const p of g.pieces) { const th = thingOf(s, p.thing), b = boundsOf(th), part = p.cut[1] - p.cut[0] < 0.999;
      if (part && th.cut === "pie") for (let i = 0; i <= 6; i++) { const a = (p.cut[0] + ((p.cut[1] - p.cut[0]) * i) / 6) * Math.PI * 2; for (const y of [0, b.h]) points.push([p.at[0] + Math.cos(a) * b.w * p.size, y * p.size, p.at[2] + Math.sin(a) * b.w * p.size]); }
      else { const [lo, hi] = part ? [sawAt(th, p.cut[0]), sawAt(th, p.cut[1])] : [-b.w, b.w]; for (const x of [lo, hi]) for (const y of [0, b.h]) for (const z of [-b.d, b.d]) points.push([p.at[0] + (Math.cos(p.tilt) * x - Math.sin(p.tilt) * y) * p.size, Math.min(p.at[1], 3) + (Math.sin(p.tilt) * x + Math.cos(p.tilt) * y) * p.size, p.at[2] + z * p.size]); } }
    for (const p of g.people) if (Math.abs(p.at[0]) < 6.5) for (const y of [0, personTall(p.size) + 0.12]) for (const x of [-0.2, 0.2]) points.push([p.at[0] + x * p.size, y, p.at[2]]);
    for (const p of g.piles) for (const x of [-0.42, 0.42]) points.push([p.at[0] + x, 0, p.at[2] + 0.4], [p.at[0] + x, p.tall, p.at[2]]);
    for (const p of g.planks) for (const x of [-0.5, 0.5]) points.push([p.at[0] + x * p.size[0], p.at[1] + Math.sin(p.tilt) * x * p.size[0], p.at[2] + p.size[2] / 2]);
  }
  if (!points.length) points.push([-1, 0, 0], [1, 2, 0]);
  const lo = [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k]))), hi = [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k])));
  const cam: Cam = { target: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], dist: 60, el, az: 0, shift: [0, 0], aspect }, room = roomFor(s, aspect);
  const spread = () => { const q = points.map((p) => seen(cam, p)); return { l: Math.min(...q.map((p) => p[0])), r: Math.max(...q.map((p) => p[0])), t: Math.min(...q.map((p) => p[1])), b: Math.max(...q.map((p) => p[1])) }; };
  let near = 4, far = 60;
  for (let i = 0; i < 26; i++) { cam.dist = (near + far) / 2; const q = spread(); if (q.r - q.l > room.r - room.l || q.b - q.t > room.b - room.t) near = cam.dist; else far = cam.dist; }
  cam.dist = far; const q = spread();
  cam.shift = [(room.l + room.r - q.l - q.r), -(room.t + room.b - q.t - q.b)];
  if (!cams.has(s)) cams.set(s, new Map()); cams.get(s)!.set(aspect, cam);
  return cam;
}
// It leans in a little all the way through.
export function camAt(s: Table, t: number, aspect: number): Cam {
  const c = camFor(s, aspect), u = ease(t / s.durationInSeconds), out = ease((0.6 - t) / 0.6);
  return { ...c, dist: c.dist * (1.045 - 0.045 * u + 0.08 * out), az: c.az + (s.act === "show" ? 0 : (0.5 - u) * 0.09) };
}

// Parts that arrive one after another, each at a moment of its own.
export const partsLand = (s: Pick<Table, "act">) => s.act !== "price" && s.act !== "crowd";
export { leaves };
export function tableSounds(s: Table): { sound: "pop" | "ding" | "tick" | "thud" | "whoosh" | "rise"; at: number; volume: number }[] {
  const t = tableTimes(s), out: ReturnType<typeof tableSounds> = [], real = s.parts.map((p, i) => ({ p, at: t.parts[i] })).filter((x) => s.act !== "split" || x.p.amount > 0);
  if (s.act !== "stacks" && s.act !== "crowd" && s.act !== "clash" && s.act !== "voyage") out.push({ sound: "thud", at: s.act === "pass" ? Math.max(0.3, t.parts[0] ?? 0) : 0.33, volume: 0.35 });
  if (s.act === "voyage") { real.forEach(({ at }, i) => { if (i) out.push({ sound: "whoosh", at: leaves(t.parts, i), volume: 0.2 }); out.push({ sound: "pop", at: at + 0.3, volume: 0.36 }); }); return out; }
  if (partsLand(s)) for (const { p, at } of real) out.push(s.act === "stacks" ? { sound: "tick", at: at + 0.1, volume: 0.35 } : { sound: s.act === "pass" ? "whoosh" : "pop", at, volume: s.act === "pass" ? 0.25 : 0.38 }, ...(p.keep || s.act === "pass" ? [{ sound: "ding" as const, at: at + (s.act === "pass" ? 0.5 : 0.3), volume: p.keep ? 0.35 : 0.22 }] : []));
  if (turns(s)) out.push({ sound: s.act === "scale" || s.act === "clash" ? "thud" : s.act === "price" && (s.to ?? 0) < (s.from ?? 0) ? "whoosh" : "rise", at: t.turn, volume: 0.35 });
  return out;
}
