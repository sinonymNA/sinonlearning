// The loud way of telling an acted story: what goes comically wrong in each
// shot. It is decided here from what the shot already does, so that a story is
// wild even when the chatbot that wrote it was not. The facts are never touched,
// and wherever somebody dies or is hurt for real, the comedy stops. Pure.
import { camOf, framing } from "./camera.ts";
import type { Deed, PlayShot } from "./schema.ts";
import { beganAt, cutTimes, endOf, solemn, travels, type Play, type V3 } from "./stage.ts";
import { hash } from "./words.ts";

export type Goose = { mode: "dash" | "stare" | "hop"; at: V3; turn: number; step: number; flap: number; tilt: number };
const { max, min, abs, sin } = Math;

// When a name card is up, the picture stands still: from here, for this long.
const STOP = 0.42, STILL = 0.75;
export const frozen = (s: Play, i: number) => !!s.cuts[i]?.tag && endOf(s, i) - (cutTimes(s)[i] ?? 0) > 1.3;
export function clockOf(s: Play, t: number, i: number): number {
  if (!s.wild || !frozen(s, i)) return t;
  const from = cutTimes(s)[i] ?? 0, b = t - from; return b < STOP ? t : from + max(STOP, b - STILL);
}
export const stopAt = STOP;

// Where the goose turns up: once in a scene, late, and where there is room for it.
const spots = new WeakMap<Play, { shot: number; mode: Goose["mode"]; x: number } | null>();
export function gooseIn(s: Play) {
  if (!s.wild || !s.goose || solemn(s)) return null;
  const had = spots.get(s); if (had !== undefined) return had;
  const f = framing(s), at = cutTimes(s), fit = s.cuts.map((c, i) => i).filter((i) => f[i].frame !== "close" && f[i].frame !== "thing" && f[i].frame !== "over" && f[i].frame !== "top" && f[i].on.length > 0 && !(f[i].frame !== "wide" && f[i].frame !== "high" && f[i].on.length === 1) && !s.cuts[i].tag && endOf(s, i) - at[i] > 0.9);
  const shot = fit.at(-1), going = shot !== undefined && s.cuts[beganAt(s, shot).first].acts.some((a) => travels.has(a.does)), odd = hash(`${s.id}${s.narrationText}`) % 2;
  const out = shot === undefined ? null : { shot, x: camOf(s, at[shot] + 0.6, 9 / 16).target[0], mode: f[shot].on.length > 1 && f[shot].on.length < 4 && f[shot].frame === "two" && !s.cuts[beganAt(s, shot).first].acts.some((a) => a.to && ["whisper", "shake", "grab", "fight", "give", "trade", "take", "push"].includes(a.does)) ? ("hop" as const) : going || odd ? ("dash" as const) : ("stare" as const) };
  spots.set(s, out); return out;
}
export function gooseAt(s: Play, t: number, i: number): Goose | null {
  const g = gooseIn(s); if (!g || g.shot !== i) return null;
  const b = t - cutTimes(s)[i], way = hash(s.narrationText) % 2 ? 1 : -1;
  if (g.mode === "dash") return { mode: g.mode, at: [g.x + way * (-2.9 + 4.6 * b), 0.05 * abs(sin(b * 26)), 0.85], turn: way * 1.5, step: b * 26, flap: 0.5 + 0.5 * sin(b * 30), tilt: 0.22 };
  if (g.mode === "hop") { const h = abs(sin(b * 5.2)); return { mode: g.mode, at: [g.x, 0.3 + 0.42 * h, 0.12], turn: 0, step: b * 18, flap: h, tilt: -0.06 }; }
  const up = min(1, b / 0.22); return { mode: g.mode, at: [g.x + way * 0.42, -0.9 * (1 - up), 0.8], turn: 0, step: 0, flap: 0, tilt: 0.16 * sin(max(0, b - 0.7) * 2.4) };
}

// The marks that hang in the air by a head, and the lines that shoot towards it.
const marks: Partial<Record<Deed, string>> = { gasp: "?!", think: "???", sleep: "zZz", shrug: "???", count: "$ $ $" };
const loud = new Set<Deed>(["gasp", "shout", "run", "chase", "fly", "grow", "stomp", "fight"]);
export const markOf = (s: Play, c: PlayShot) => { if (!s.wild || solemn(s) || c.big || c.tag || c.rain) return null; const a = c.acts.find((x) => marks[x.does] && !x.says); return a ? { who: a.who, text: marks[a.does]! } : null; };
export const linesIn = (s: Play, c: PlayShot) => s.wild && !solemn(s) && (!!c.giant || (!s.mild && (!!c.tag || c.acts.some((a) => loud.has(a.does)))));

// Which scenes the goose drops by in: one in the middle of the film, or every
// second one. Never where somebody dies, and never straight after.
export function geese(scenes: { sad: boolean }[], mild: boolean): boolean[] {
  const free = scenes.map((s, i) => !s.sad && !scenes[i - 1]?.sad), mid = Math.floor(scenes.length / 2);
  if (!mild) return free.map((ok, i) => ok && i % 2 === 1);
  if (scenes.length > 20) { const n = Math.round(scenes.length / 12), size = scenes.length / n; const picks = Array.from({ length: n }, (_, k) => free.findIndex((ok, i) => ok && i >= Math.floor((k + 0.5) * size) && i < Math.floor((k + 1) * size))); return free.map((_, i) => picks.includes(i)); }
  const one = free.map((ok, i) => (ok && i ? i : -1)).filter((i) => i > 0).sort((a, b) => abs(a - mid) - abs(b - mid))[0]; return free.map((_, i) => i === one);
}
// A film about real injustice is told straight from first to last, whichever tone was picked: no goose, no steam, no jokes on the name cards.
export const heavy = /\b(segregat\w*|jim crow|civil rights|lynch\w*|colou?r of (your|his|her|their|people.s) skin|rosa parks|emmett till|martin luther king|bus boycott|apartheid|trail of tears|internment|concentration camps?|holocaust|assassinat\w*|terroris[tm]\w*|9\/11)\b/i;
// The same film told quietly.
export const calmed = <T extends { meta: object; scenes: object[] }>(sb: T): T => ({ ...sb, meta: { ...sb.meta, captions: "pop", score: "curious" }, scenes: sb.scenes.map((s) => ("cuts" in s ? { ...s, wild: false, goose: false, cuts: (s.cuts as PlayShot[]).map((c) => ({ ...c, tag: undefined })) } : s)) });
