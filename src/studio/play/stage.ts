// Who stands where at every moment of an acted scene, what each body is doing,
// and what is in its hands. A pure function of the time: the player, the
// export, the tests and the camera all ask here.
import type { SceneOf } from "../schema.ts";
import { wordTimes } from "../text.ts";
import { poseFor, seated, still, feels, type Pose } from "./poses.ts";
import type { Act1, Deed, HatId, Mood, PlaceId, Player, PlayShot } from "./schema.ts";
import { tools } from "./schema.ts";
import { hash } from "./words.ts";

export type Play = SceneOf<"play">;
export type V3 = [number, number, number];
export type Actor = { name: string; look: Player; at: V3; turn: number; pose: Pose; mood: Mood; blink: boolean; held?: string; acting: boolean; says?: string; does: Deed; fun?: Fun };
// How far a body is from its right shape in a film told loudly, and what comes out of it.
export type Fun = { sx: number; sy: number; head: number; eyes: number; steam?: number; tears?: number };
export type Extra = { at: V3; turn: number; size: number; look: Player; arms: 0 | 1; hop: number };
export type Bit = { kind: "chair" | "desk" | "loom" | "bench" | "block" | "crate" | "door" | "stand"; at: V3; turn: number; open?: number; taped?: boolean };
export type Lone = { thing: string; at: V3; turn: number; size: number; tilt: number };
export type Cast = { actors: Actor[]; extras: Extra[]; bits: Bit[]; loose: Lone[]; shot: number; since: number };

const { min, max, abs, sin, hypot, atan2 } = Math;
const clamp = (n: number, a = 0, b = 1) => min(b, max(a, n)), ease = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };

// When each shot begins. Left alone, they share the sentence out, and a cut
// falls between two words, at a comma where there is one near.
export const deadly = /\b(kill(s|ed|ing)?|dead|deaths?|die[sd]?|dying|execut\w+|hang(ed|s)|behead\w*|suicides?|murder\w*|funerals?|graves?|buried|corpses?|wounded|tortur\w+|enslav\w+|slaves?|massacre\w*|starv\w+|famine|plague)\b/i, serious = new WeakMap<Play, boolean>();
// Somebody is really hurt here: it is told straight.
export function solemn(s: Play): boolean { let v = serious.get(s); if (v === undefined) serious.set(s, (v = deadly.test(`${s.narrationText} ${s.cuts.map((c) => c.line).join(" ")}`))); return v; }
const kept = new WeakMap<Play, number[]>();
export function cutTimes(s: Play): number[] {
  const had = kept.get(s); if (had) return had;
  const d = s.durationInSeconds, talk = s.voiceUrl && s.voiceSeconds ? s.voiceSeconds : d * 0.96, words = wordTimes(s.narrationText, talk, s.voiceUrl ? s.speech : undefined), n = s.cuts.length, out: number[] = [];
  s.cuts.forEach((c, i) => {
    if (!i) return void out.push(0);
    let at = c.at;
    if (at === undefined) {
      const want = (d * i) / n, near = words.map((w, k) => ({ at: w.from, off: abs(w.from - want) - (/[,.;:!?—]["”]?$/.test(words[k - 1]?.text ?? "") ? 0.45 : 0) })).filter((w) => abs(w.at - want) < (d / n) * 0.42).sort((a, b) => a.off - b.off)[0];
      at = near?.at ?? want;
    }
    out.push(min(max(at, out[i - 1] + 0.4), max(0.2, d - 0.3)));
  });
  kept.set(s, out); return out;
}
export const shotAt = (s: Play, t: number) => max(0, cutTimes(s).findLastIndex((x) => t >= x - 1e-6));
// A shot that carries on goes on from where the moment began.
export const beganAt = (s: Play, i: number) => { let k = i; while (k > 0 && s.cuts[k].carry) k--; return { first: k, at: cutTimes(s)[k] ?? 0 }; };
export const endOf = (s: Play, i: number) => cutTimes(s)[i + 1] ?? s.durationInSeconds;

export const travels = new Set<Deed>(["walk", "enter", "leave", "run", "chase", "sneak", "march"]);
const touching = new Set<Deed>(["give", "take", "trade", "grab", "shake", "push", "fight", "whisper"]);
// What nobody named, but everybody expects in that hand.
const usual: Partial<Record<Deed, string>> = { write: "pen", read: "letter", hammer: "hammer", dig: "hoe", sweep: "broom", drink: "teacup", eat: "bread", trade: "bag", give: "bag", carry: "box", show: "letter", drop: "box", throw: "bag" };
// What is too large for a hand stands on the ground, this wide.
const huge: Record<string, number> = { stone: 1.05, car: 2.3, truck: 2.6, horse: 1.9, camel: 1.9, wagon: 2.2, train: 2.8, cannon: 1.5, ship: 2.4, sailship: 2.4, junk: 2.4, steamship: 2.6, chest: 0.9, barrel: 0.8, house: 2.2, shop: 2.2, factory: 2.6, bank: 2.4, castle: 2.6, gas: 1.2 };
// Too small for two arms, and in front of the face it would hide it.
const slight = new Set<string>(tools.filter((x) => !["cloth", "bag", "stone", "basket", "laptop", "rope", "brick", "picture"].includes(x)));
const empty = new Set<Deed>(["open", "shut", "tape", "surrender", "grab", "shake", "push", "cheer", "sleep", "fall", "kneel", "weave", "count", "fight", "cry", "laugh", "jump", "dance", "gasp", "tremble", "fly", "spin", "grow", "shrink", "flat"]);
export const handOf = (a: Act1): string | undefined => (empty.has(a.does) ? (a.does === "fight" ? a.thing : undefined) : a.does === "phone" ? (a.thing === "phone" ? "phone" : "telephone") : a.does === "peel" ? "tape" : a.does === "hide" ? a.thing : a.does === "write" ? "pen" : a.does === "hammer" ? "hammer" : a.thing ?? usual[a.does]);
const inside = new Set<PlaceId>(["palace", "home", "school", "office", "shop", "factory", "bank", "prison", "court", "temple"]);
export const indoors = (p: PlaceId) => inside.has(p);

export const LAND = 0.42, POP = 0.38; // when the enormous thing arrives, and when the eyes jump out

// The door of a scene: where it is, how far open it stands and whether there is tape on the latch. It is there in
// every shot with somebody in it, so that a cut never takes it away.
const doorish = (a: Act1) => a.does === "open" || a.does === "shut" || a.does === "tape" || (a.does === "peel" && a.thing !== "letter") || a.thing === "door" || a.near === "door";
const doors = new WeakMap<Play, boolean>();
export const hasDoor = (s: Play): boolean => { let v = doors.get(s); if (v === undefined) doors.set(s, (v = s.cuts.some((c) => !c.carry && c.acts.some(doorish)))); return v; };
export function doorAt(s: Play, i: number, since: number): { open: number; taped: boolean } {
  const all = s.cuts.map((c, k) => ({ k, a: c.carry ? undefined : c.acts.find((x) => ["open", "shut", "tape", "peel"].includes(x.does)) })), firstTape = all.find((x) => x.a?.does === "tape" || x.a?.does === "peel")?.a?.does, u = ease((since - 0.25) / 0.45);
  let open = 0, taped = firstTape ? firstTape === "peel" : /\b(taped?|tapes|latch)\b/i.test(`${s.narrationText} ${s.cuts.map((c) => c.line).join(" ")}`);
  for (const { k, a } of all) { if (!a || k > i) continue; const w = k < i ? 1 : u; if (a.does === "open") open += (1 - open) * w; if (a.does === "shut") { if (k === i && !open) open = 1; open *= 1 - w; } if (a.does === "tape" && w > 0.5) taped = true; if (a.does === "peel" && w > 0.5) taped = false; }
  return { open, taped };
}

type Mark = { x: number; z: number };
// The places people take in one shot. They keep to the side they first came
// in on, so that a cut never swaps them over.
export function marksOf(s: Play, i: number): Map<string, Mark> {
  const order = s.cast.map((p) => p.name), acts = s.cuts[i].acts, names = [...new Set(acts.map((a) => a.who))].filter((n) => order.includes(n)).sort((a, b) => order.indexOf(a) - order.indexOf(b)), out = new Map<string, Mark>(), n = names.length;
  const close = acts.some((a) => touching.has(a.does) && a.to), held = acts.filter((a) => (a.does === "grab" || a.does === "push") && a.to);
  // Whoever is seized by two stands between them.
  if (held.length > 1 && held[0].to === held[1].to) names.sort((a, b) => (a === held[0].to ? 0.5 : a === held[0].who ? 0 : 1) - (b === held[0].to ? 0.5 : b === held[0].who ? 0 : 1));
  const gap = n === 2 ? (close ? 0.98 : 1.24) : n === 3 ? (close ? 0.92 : 1.08) : 0.92, across = min(n, 4);
  names.forEach((name, k) => { const row = Math.floor(k / across), col = k % across, wide = min(across, n - row * across); out.set(name, { x: (col - (wide - 1) / 2) * gap, z: -row * 0.95 + (n > 2 && col % 2 ? -0.22 : 0) }); });
  return out;
}

export function castAt(s: Play, time: number): Cast {
  const t = max(0, time), i = shotAt(s, t), shot: PlayShot | undefined = s.cuts[i];
  if (!shot) return { actors: [], extras: [], bits: [], loose: [], shot: 0, since: 0 };
  const { first, at } = beganAt(s, i), lead = s.cuts[first], since = t - at, marks = marksOf(s, first), bits: Bit[] = [], actors: Actor[] = [], loose: Lone[] = [];
  const door = hasDoor(s) && lead.acts.length > 0 && !lead.giant, doorX = max(0, ...[...marks.values()].map((m) => m.x)) + 1.0, spot: Mark = { x: doorX, z: -0.22 };
  if (door) { const d = doorAt(s, first, since); bits.push({ kind: "door", at: [spot.x, 0, spot.z], turn: -0.34, open: d.open, taped: d.taped }); }
  let end = first; while (s.cuts[end + 1]?.carry) end++;
  const lasts = max(0.6, endOf(s, end) - at);
  for (const a of lead.acts) {
    const look = s.cast.find((p) => p.name === a.who), m = marks.get(a.who); if (!look || !m || actors.some((x) => x.name === a.who)) continue;
    const seed = hash(a.who) % 97, side = door && abs(m.x) < 0.01 ? -1 : m.x < -0.01 || (abs(m.x) < 0.01 && seed % 2) ? -1 : 1, to = a.to ? marks.get(a.to) : undefined, other = to ?? [...marks.entries()].find(([n]) => n !== a.who)?.[1], b = since + (seed % 10) * 0.012;
    let { x } = m; const { z } = m; let turn: number, moving = false;
    const toward = (q: Mark, face: number) => { const full = atan2(q.x - x, q.z - z); return full * face; };
    if (travels.has(a.does)) {
      const fast = a.does === "run" || a.does === "chase" ? 3.6 : a.does === "sneak" ? 0.9 : a.does === "march" ? 1.3 : a.does === "enter" ? (s.wild ? 5.4 : 2.6) : a.does === "leave" ? 1.9 : 1.35, far = a.does === "enter" ? 2.7 : 0;
      if (a.does === "enter") { const left = far - fast * b; moving = left > 0; x += side * max(0, left); }
      else if (a.does === "leave") { const go = max(0, b - 0.25); moving = go > 0; x += side * fast * go; }
      else if (to && a.does === "walk") { const left = 1.5 - fast * b; moving = left > 0; x += side * max(0, left); }
      else { const way = a.does === "chase" || !lead.acts.some((q) => q.does === "chase") ? 1 : 1; moving = true; x = m.x * (a.does === "chase" ? 1 : 1) + way * fast * (b - lasts / 2) * (a.does === "sneak" || a.does === "march" || a.does === "walk" ? 1 : 0.72); }
      const goes = a.does === "enter" || (to && a.does === "walk") ? -side : a.does === "leave" ? side : 1;
      turn = moving ? goes * (a.does === "sneak" ? 1.1 : 1.25) : other ? toward(other, 0.62) : -side * 0.25;
    } else {
      // Somebody who is being run after runs too.
      const hunter = lead.acts.find((q) => q.does === "chase" && q.to === a.who);
      if (hunter && a.does === "stand") { x = m.x + 3.6 * (b - lasts / 2) * 0.72 + 0.35; turn = 1.25; moving = true; }
      else turn = touching.has(a.does) && to ? toward(to, 0.86) : other ? toward(other, a.does === "stand" ? 0.6 : a.does === "gasp" || a.does === "show" ? 0.32 : 0.66) : ((seed % 5) - 2) * 0.09;
    }
    // What it is about stands beside whoever has to do with it, and is looked at.
    if (door && doorish(a) && !travels.has(a.does)) turn = 0.95;
    else if (a.near && a.near !== "door") { const way = door ? -1 : m.x > 0.01 ? 1 : m.x < -0.01 ? -1 : a.does === "enter" || a.does === "walk" ? -side : 1, wide = huge[a.near], q: Mark = { x: m.x + way * (wide ? 0.75 + wide * 0.5 : 0.92), z: z - (wide ? 0.55 : 0.1) }; if (!travels.has(a.does)) turn = a.does === "point" || a.does === "look" || a.does === "gasp" ? way * 0.9 : way * 0.3;
      if (wide) loose.push({ thing: a.near, at: [q.x, 0, q.z], turn: way * -0.3, size: wide, tilt: 0 }); else if (a.near === "sign") loose.push({ thing: "sign", at: [q.x, 0.12, q.z - 0.15], turn: 0, size: 1.0, tilt: 0 }); else if (a.near === "microphone") { bits.push({ kind: "stand", at: [q.x, 0, q.z], turn: 0 }); loose.push({ thing: "microphone", at: [q.x, 0.74, q.z], turn: 0, size: 1.5, tilt: 0 }); } else { bits.push({ kind: "crate", at: [q.x, 0, q.z], turn: 0.2 }); loose.push({ thing: a.near, at: [q.x, 0.55, q.z], turn: -way * 0.35, size: 0.7, tilt: 0 }); } }
    if (a.does === "read" || a.does === "write" || a.does === "count" || a.does === "weave") turn *= 0.5;
    const does: Deed = moving && a.does === "stand" ? "run" : a.does, sits = seated.includes(does) && !moving, great = !!a.thing && a.thing in huge && does !== "throw" && does !== "drop", held0 = great ? undefined : handOf(a), held = held0 === "door" ? undefined : held0;
    // Stone money, a car or a horse: it stands on the ground in front of whoever has to do with it.
    if (great) { const rolls = does === "push" || does === "carry" || does === "grab", way = to ? Math.sign(to.x - x) || 1 : 1, go = rolls ? 0.22 * b : 0; if (rolls) { x += way * go; turn = way * 1.2; } else turn = way * 0.75; const wide = huge[a.thing!]; loose.push({ thing: a.thing!, at: [x + way * ((rolls ? 0.95 : 1.15) + (wide - 1.05) * 0.5), 0, z + (rolls ? 0.1 : -0.25) - (wide - 1.05) * 0.5], turn: way * (rolls ? 0.35 : 0.2), size: wide, tilt: 0 }); }
    // It leaves the hand when it is given, thrown or dropped.
    const early = does === "peel" && b < 0.45, gone = early || (does === "throw" && b > 0.56) || (does === "drop" && b > 0.1) || ((does === "give" || does === "trade") && !!to && b > 1.15), p = poseFor(great && does === "carry" ? "push" : does === "carry" && held && slight.has(held) ? "show" : does, b, seed, !!held && !gone, moving);
    // Held out to whoever is to see it, and not in front of a face.
    if (does === "show" && to && held) { const r = ease(b / 0.4); p.r = [0.06 + 1.08 * r, 0.05, 0.28 + 0.4 * r]; }
    // The one it is given to takes it.
    const from = does === "stand" ? lead.acts.find((q) => (q.does === "give" || q.does === "trade") && q.to === a.who) : undefined, got = !!from && b > 1.15;
    if (from) { const r = ease((b - 0.45) / 0.45); p.r = [0.06 + 1.12 * r, 0.05, 0.28 + 0.5 * r]; }
    if (does === "stand" && lead.acts.some((q) => q.does === "shake" && q.to === a.who)) Object.assign(p, poseFor("shake", b, seed, false, false));
    if (does === "stand" && lead.acts.some((q) => (q.does === "grab" || q.does === "push") && q.to === a.who)) { p.roll = 0.09 * sin(b * 7); p.waist = -0.1; p.l = [0.7 + 0.4 * sin(b * 9), 0.7, 0.8]; p.r = [0.7 - 0.4 * sin(b * 9), 0.7, 0.8]; }
    if (sits) { const seat = does === "sit" ? 0.3 : 0.3; p.up -= seat; p.legL = [1.42, 1.42]; p.legR = [1.42, 1.42]; const back = [sin(turn), Math.cos(turn)]; bits.push({ kind: "chair", at: [x, 0, z], turn }); if (does !== "sit") bits.push({ kind: does === "weave" ? "loom" : "desk", at: [x + back[0] * 0.62, 0, z + back[1] * 0.62], turn }); if (does === "count") for (let k = 0; k < 5; k++) loose.push({ thing: a.thing && a.thing !== "bag" ? a.thing : "coin", at: [x + back[0] * 0.62 + (k - 2) * 0.13 * back[1], 0.66 + (k % 2) * 0.02 + (a.thing === "note" ? k * 0.012 - 0.06 : 0), z + back[1] * 0.62 - (k - 2) * 0.13 * back[0]], ...(a.thing === "note" ? { turn: turn + 0.3 * sin(k * 5), size: 0.5, tilt: -1.35 } : { turn: k, size: 0.12, tilt: 0 }) }); if (does === "write") loose.push({ thing: "letter", at: [x + back[0] * 0.56, 0.655, z + back[1] * 0.56], turn, size: 0.9, tilt: -1.57 }); }
    if (does === "hammer") bits.push({ kind: "block", at: [x + sin(turn) * 0.56, 0, z + Math.cos(turn) * 0.56], turn });
    if (does === "throw" && gone && held) { const u = b - 0.56; loose.push({ thing: held, at: [x + sin(turn) * (0.4 + 3.4 * u), max(0.06, 1.55 + 2.2 * u - 4.4 * u * u), z + Math.cos(turn) * (0.4 + 3.4 * u)], turn: u * 7, size: 0.34, tilt: u * 6 }); }
    if (does === "drop" && gone && held) { const u = b - 0.1; loose.push({ thing: held, at: [x + sin(turn) * 0.42, max(0, 0.82 - 4.4 * u * u), z + Math.cos(turn) * 0.42], turn: 0.5, size: 0.36, tilt: 0.3 * min(1, u * 3) }); }
    const now = s.cuts[i].acts.find((q) => q.who === a.who), mood = a.mood ?? feels[does] ?? (lead.acts.some((q) => q.does === "grab" && q.to === a.who) ? "scared" : "calm");
    actors.push({ name: a.who, look, at: [x, 0, z], turn, pose: p, mood, blink: (t * 0.9 + seed * 0.37) % 3.1 < 0.12, held: held && !gone ? held : got ? handOf(from!) : undefined, acting: does !== "stand", says: now?.says, does: does === "carry" && held && slight.has(held) ? "show" : does });
  }
  // Only a thing: it stands on a crate and turns towards whoever is watching.
  if (!actors.length && shot.thing) { bits.push({ kind: "crate", at: [0, 0, 0], turn: 0.25 }); loose.push({ thing: shot.thing, at: [0, 0.55, 0], turn: -0.5 + since * 0.55, size: 0.95, tilt: 0 }); }
  const funny = s.wild && !solemn(s);
  // Far too much money, tea or fish.
  if (shot.rain) for (let k = 0; k < 32; k++) { const r = (n: number) => (hash(`${s.seed}:r${k}:${n}`) % 1000) / 1000, fall = 3 + r(3) * 1.4, high = 5.4; loose.push({ thing: shot.rain, at: [(r(1) - 0.5) * 5.4, max(0, high - (((since + 0.5) * fall + r(4) * high) % high)), -1.7 + r(2) * 2.5], turn: since * 3 + k, size: (tools as readonly string[]).includes(shot.rain) ? 0.95 : 0.46, tilt: since * 4 + k }); }
  // One enormous thing out of the sky, and whoever stood there is flat.
  if (lead.giant) {
    const under = actors[0], down = clamp(since / LAND), hit = max(0, since - LAND), hop = hit > 0 ? 0.16 * abs(sin(hit * 11)) * Math.exp(-hit * 5) : 0, on = under ? 0.5 * under.look.size : 0;
    loose.push({ thing: lead.giant, at: [under?.at[0] ?? 0, on + 6.5 * (1 - down * down) + hop, (under?.at[2] ?? 0) + 0.02], turn: 0.35, size: lead.giant === "stone" || !(tools as readonly string[]).includes(lead.giant) ? 1.5 : lead.giant === "letter" ? 5 : 2.6, tilt: 0 });
    if (under && funny) { if (hit > 0) { under.mood = "shocked"; under.does = "flat"; under.pose = poseFor("flat", hit, 1, false, false); under.held = undefined; } else under.pose.head = [-0.45, 0, 0]; }
  }
  if (s.wild) for (const a of actors) {
    const b = since, much = s.mild ? 0.5 : 1, wob = a.acting ? 0.16 * much * Math.exp(-b * 6.5) * Math.cos(b * 21) : 0, f: Fun = { sx: 1 - wob * 0.55, sy: 1 + wob, head: 1, eyes: 0 };
    if (funny) {
      if (a.does === "grow" || a.does === "shrink") { const u = clamp((b - 0.25) / 0.35), k = u ? 1 + (1 - Math.exp(-u * 7) * Math.cos(u * 14)) * (a.does === "grow" ? 0.85 : -0.62) : 1; a.look = { ...a.look, size: a.look.size * k }; }
      if (a.does === "flat") { const u = lead.giant ? 1 : clamp((b - 0.2) / 0.12), j = 1 + 0.12 * sin((b - LAND) * 24) * Math.exp(-max(0, b - LAND) * 5); f.sy = 1 - 0.72 * u * j; f.sx = 1 + 0.5 * u * j; }
      if (a.acting && (a.mood === "shocked" || (a.mood === "scared" && a.does !== "hide"))) f.eyes = much * ease((b - POP) / 0.09) * (1 + 0.12 * sin(b * 26) * Math.exp(-max(0, b - POP) * 4));
      if (a.acting && a.mood === "angry" && !(a.pose.tip < -0.5)) f.steam = b;
      if (a.does === "cry") f.tears = b;
      if (a.does === "shout" || a.does === "laugh") f.head = 1 + much * (0.26 * ease(b / 0.2) + 0.05 * sin(b * 16));
    }
    a.fun = f;
  }
  return { actors, extras: crowdOf(s, t, lead), bits, loose, shot: i, since };
}

const pale = ["#8C9BB0", "#B08D7A", "#8FA58B", "#A79AB8", "#B7A98A", "#7F96A3"], coats = [0, 1, 2, 3, 4, 5, 6, 7];
const caps: Record<Play["build"], HatId[]> = { chinese: ["cone", "skull", "none"], japanese: ["cone", "none", "none"], indian: ["turban", "none", "scarf"], islamic: ["turban", "scarf", "none"], african: ["none", "scarf", "none"], pacific: ["none", "none", "straw"], roman: ["none", "none"], medieval: ["scarf", "cap", "none"], european: ["cap", "bowler", "none", "scarf"], american: ["cap", "bowler", "none"], mesoamerican: ["none", "none"], modern: ["none", "none", "cap"], city: ["cap", "bowler", "none", "none"] };
const skinOf: Record<Play["build"], [number, number]> = { chinese: [1, 3], japanese: [1, 3], indian: [3, 5], islamic: [2, 4], african: [5, 7], pacific: [3, 5], roman: [1, 3], medieval: [0, 1], european: [0, 1], american: [0, 6], city: [0, 6], mesoamerican: [3, 4], modern: [0, 7] };
// People further back. They are few shapes, drawn many times.
export function crowdOf(s: Play, t: number, lead: PlayShot): Extra[] {
  const loud = lead.acts.some((a) => a.does === "cheer" || a.does === "shout") || /\b(crowd|everyone|everybody|people|town)\b.*\b(cheer|shout|protest|celebrat|clap|scream)/i.test(lead.line), list: Extra[] = [];
  for (let k = 0; k < s.crowd; k++) {
    const r = (n: number) => (hash(`${s.seed}:${k}:${n}`) % 1000) / 1000, side = k % 2 ? 1 : -1, x = side * (lead.acts.length ? 1.75 + r(1) * 2.1 : 0.15 + r(1) * 1.7), z = lead.acts.length ? -1.7 - r(2) * 2.4 : -0.2 - r(2) * 2.2, [lo, hi] = skinOf[s.build], arms = loud ? 1 : 0;
    list.push({ at: [x + (loud ? 0 : 0.12 * sin(t * 0.7 + k)), 0, z], turn: atan2(-x, 3.4) * 0.8 + 0.2 * sin(t * 0.9 + k * 2), size: 0.9 + 0.14 * r(3), arms, hop: loud ? abs(sin(t * 6 + k)) * 0.12 : 0, look: { name: "", about: "", joke: "", skin: lo + Math.floor(r(4) * (hi - lo + 0.99)), hair: lo >= 1 && s.build !== "modern" ? "#231A17" : ["#231A17", "#5E3B22", "#8A5A2C"][k % 3], cut: k % 3 === 1 ? "long" : lo >= 5 ? "curly" : "short", hat: caps[s.build][k % caps[s.build].length], hatColor: ["#3A3F4A", "#D9BE77", "#7A4B3A"][k % 3], top: pale[coats[k % 6] % pale.length], bottom: "#4A4650", robe: s.build !== "modern" && s.build !== "american" && s.build !== "city" && k % 2 === 0, beard: false, glasses: false, apron: false, suit: false, badge: false, size: 1 } });
  }
  return list;
}
export const nobody = still;
// About where the hand with something in it is.
export const handAt = (a: Actor): V3 => { const [sw, , bend] = a.pose.r, k = a.look.size, reach = 0.24 * sin(sw) + 0.28 * sin(sw + bend), drop = 0.24 * Math.cos(sw) + 0.28 * Math.cos(sw + bend), [c, n] = [Math.cos(a.turn), sin(a.turn)], side = -0.27; return [a.at[0] + (side * c + reach * n) * k, (a.pose.up + 1.06 - drop) * k, a.at[2] + (-side * n + reach * c) * k]; };
export const headAt = (a: Actor): V3 => { const k = a.look.size, { tip, waist, up } = a.pose, back = 0.62 * sin(tip) + 0.82 * sin(waist + tip), high = 0.62 * Math.cos(tip) + 0.82 * Math.cos(waist + tip); return [a.at[0] + sin(a.turn) * back * k, (up + max(0.1, high)) * k, a.at[2] + Math.cos(a.turn) * back * k]; };
export const far = (a: V3, b: V3) => hypot(a[0] - b[0], a[2] - b[2]);
