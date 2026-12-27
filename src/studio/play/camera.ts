// The one behind the camera. Each shot is framed by who is in it and by what
// happens: feelings close, a deal between two, somebody running from far, and
// never the same picture twice in a row. Pure.
import { FOV, seen, type Cam } from "../table/acts.ts";
import type { FrameId, PlayShot } from "./schema.ts";
import { LAND, POP, solemn, beganAt, castAt, cutTimes, endOf, handAt, handOf, headAt, indoors, shotAt, travels, type Actor, type Bit, type Play, type V3 } from "./stage.ts";

export type Framed = { frame: Exclude<FrameId, "auto">; on: string[]; az: number; el: number };
const { max, min, abs } = Math;
const feeling = new Set(["gasp", "think", "cry", "laugh", "whisper", "tremble", "nod", "refuse", "look", "shrug", "drink", "phone"]), big = new Set(["shout", "stomp", "point", "salute", "show"]), between = new Set(["give", "take", "trade", "shake", "teach", "talk", "grab", "fight", "push"]);
const swing: Partial<Record<Play["place"], number>> = { street: 0.34, prison: 0.22, mine: 0.24, shop: 0.4, home: 0.4, school: 0.4, office: 0.4, bank: 0.4, court: 0.36, palace: 0.4, temple: 0.36, factory: 0.4, ship: 0.42 };

// How every shot of the scene is taken, decided once.
const kept = new WeakMap<Play, Framed[]>();
export function framing(s: Play): Framed[] {
  const had = kept.get(s); if (had) return had;
  const out: Framed[] = [], most = swing[s.place] ?? 0.62;
  s.cuts.forEach((c: PlayShot, i) => {
    const lead = s.cuts[beganAt(s, i).first], acts = lead.acts, doers = acts.filter((a) => a.does !== "stand"), all = acts.map((a) => a.who), main = acts.find((a) => a.says) ?? (c.frame === "close" ? acts.find((a) => a.does === "gasp") : undefined) ?? doers[0] ?? acts[0], before = out[i - 1], held = main && handOf(main);
    const last = i === s.cuts.length - 1, natural = (): Framed["frame"] => (!acts.length ? (c.thing ? "thing" : "wide") : acts.some((a) => travels.has(a.does)) || acts.length > 3 || main.does === "cheer" || main.does === "fall" || main.does === "sleep" || main.does === "dance" || main.does === "jump" || main.does === "fly" || main.does === "grow" || main.does === "shrink" || lead.giant ? "wide" : acts.length === 1 && s.sign && !i ? "wide" : big.has(main.does) ? "low" : between.has(main.does) && acts.length > 1 ? "two" : feeling.has(main.does) ? "close" : acts.length > 1 ? "two" : "two");
    const both = (main?.to && between.has(main.does)) || (main?.does === "whisper" && main.to); // something done to somebody needs them both in the picture
    const work = main && main.does !== "gasp" && (!!main.near || main.does === "peel"); // hands on a latch are what a close look is for
    let frame: Framed["frame"] = c.frame === "auto" ? natural() : c.frame === "close" && (both || work) ? "two" : c.frame, on = frame === "close" || frame === "thing" ? [main?.who].filter(Boolean) as string[] : all;
    if (c.carry && c.frame === "auto") {
      // The same moment again: the face it is done to, the thing in the hand, or everybody from further off.
      const round = i - beganAt(s, i).first, other = acts.find((a) => a.who !== main?.who), moving = acts.some((a) => travels.has(a.does) && a.does !== "enter");
      const ways: Framed[] = [...(other && !moving ? [{ frame: "close" as const, on: [other.who], az: 0, el: 0 }] : []), ...(main && !moving ? [{ frame: "close" as const, on: [main.who], az: 0, el: 0 }] : []), ...(held && !moving ? [{ frame: "thing" as const, on: [main.who], az: 0, el: 0 }] : []), { frame: "wide", on: all, az: 0, el: 0 }, { frame: "high", on: all, az: 0, el: 0 }];
      const fresh = ways.filter((w) => !out.slice(i - round).some((o) => o.frame === w.frame && o.on.join() === w.on.join())), pick = fresh[(round - 1) % Math.max(1, fresh.length)] ?? ways[0];
      frame = pick.frame; on = pick.on;
      if (!acts.length && lead.thing) { frame = "thing"; on = []; }
    } else if (c.frame === "auto" && before && before.frame === frame && before.on.join() === on.join() && (!last || frame === "close")) { frame = frame === "two" ? (big.has(main?.does ?? "") ? "low" : "over") : frame === "close" ? (i % 2 ? "wide" : "low") : frame === "wide" ? "high" : "two"; on = all; }
    if (frame === "over" && acts.length < 2) frame = "two";
    // From the other side than last time.
    const side = (i + s.seed) % 2 ? 1 : -1, pair = on.length > 1 || all.length > 1, [az, el] = ({ close: [0.16, 0.07], two: [0.3, 0.1], wide: [0.24, 0.13], low: [0.3, 0.02], high: [0.42, 0.62], top: [0.1, 1.25], over: [0.95, 0.16], thing: [0.2, 0.3] } as const)[frame];
    // On a face, the camera stands where that face is looking.
    let look = side * az;
    if (frame === "close" || frame === "thing" || frame === "over") { const a = castAt(s, cutTimes(s)[i] + 0.5).actors.find((q) => q.name === on[0]); if (a) look = (frame === "over" ? Math.sign(a.turn || 1) * -1 : Math.sign(a.turn || side)) * (frame === "over" ? az : min(most, abs(a.turn) * 0.55 + 0.05)); }
    out.push({ frame, on, az: max(-most, min(most, look)) * (pair ? 1 : 1), el });
  });
  kept.set(s, out); return out;
}

type Box = V3[];
function boxOf(f: Framed, actors: Actor[], loose: { at: V3; size: number }[], tall: boolean, bits: Bit[] = []): Box {
  const who = actors.filter((a) => f.on.includes(a.name)), pts: Box = [], put = (at: V3, w: number, lo: number, hi: number) => { for (const x of [-w, w]) for (const y of [lo, hi]) pts.push([at[0] + x, at[1] + y, at[2]]); };
  if (f.frame === "thing") { const a = who.find((x) => x.held); if (a) put(handAt(a), 0.3, -0.24, 0.32); else if (loose.length && !who.length) put([0, 0.55, 0], 0.62, -0.25, 1.0); else for (const x of who) put(headAt(x), 0.36, -0.42, 0.4); return pts; }
  for (const a of who) {
    const h = headAt(a), k = a.look.size, top = a.look.hat === "none" ? 0.3 : 0.46;
    if (f.frame === "close") put(h, 0.33 * k, -0.42 * k, top * k);
    else if (f.frame === "two" || f.frame === "over" || f.frame === "low") { put(h, 0.36 * k, -0.62 * k, top * k); if (f.frame === "low" || !tall) put([a.at[0], a.pose.up, a.at[2]], 0.34 * k, 0.42 * k, 1); }
    else { put(h, 0.4, 0, top * k); put(a.at, 0.42, 0, 1); }
  }
  // A hand in the air, or with something in it, is not cut off.
  if (who.length === 1 && f.frame !== "wide" && f.frame !== "high" && f.frame !== "top" && (who[0].held || ["wave", "surrender", "show", "salute"].includes(who[0].does))) { const h = handAt(who[0]); put(h, 0.17, -0.12, who[0].held ? 0.22 : 0.14); if (who[0].does === "surrender") put([2 * who[0].at[0] - h[0], h[1], h[2]], 0.17, -0.12, 0.14); }
  for (const l of loose) if (l.size > 1) put([l.at[0], 0, l.at[2]], min(1, Math.max(0.62, l.size * 0.5)), 0, l.at[1] > 0.3 ? 2.1 : 1.25);
  // A door that somebody has to do with, or what they point at, belongs in the picture.
  if (who.length && f.frame !== "close") for (const b of bits) { if (b.kind === "door") put(b.at, 0.42, tall ? 0.7 : 0.4, 2.0); if (b.kind === "crate" || b.kind === "stand") put(b.at, 0.36, 0.35, 1.35); }
  if (f.frame === "wide" && who.length === 1) pts.push([who[0].at[0] - 1.0, 0, 0], [who[0].at[0] + 1.0, 2.1, 0]);
  if (!pts.length) pts.push([-2.2, 0, 0], [2.2, 2.7, 0]);
  return pts;
}
// The part of the picture that is free: captions run along the bottom.
export const roomOf = (aspect: number) => (aspect < 0.9 ? { l: 0.07, r: 0.93, t: 0.15, b: 0.79 } : aspect < 1.2 ? { l: 0.08, r: 0.92, t: 0.1, b: 0.8 } : { l: 0.12, r: 0.88, t: 0.09, b: 0.83 });

export function camOf(s: Play, time: number, aspect: number): Cam {
  const i = shotAt(s, time), f = framing(s)[i], from = cutTimes(s)[i] ?? 0, d = max(0.5, endOf(s, i) - from), t = max(0, time - from), u = min(1, t / d), room = roomOf(aspect), tall = aspect < 0.9;
  if (!f) return { target: [0, 1, 0], dist: 9, el: 0.15, az: 0, shift: [0, 0], aspect };
  const lead = s.cuts[beganAt(s, i).first], c0 = s.cuts[i], going = lead.acts.some((a) => ["walk", "run", "chase", "sneak", "march"].includes(a.does) && !(a.does === "walk" && a.to)), settle = lead.acts.some((a) => a.does === "enter" || a.does === "walk") && !going;
  // Framed on where people will be; somebody on the move is followed.
  const when = going ? time : settle ? Math.max(from + 1.2, from + d * 0.8) : from + min(0.8, d * 0.5), here = castAt(s, min(when, endOf(s, i) - 0.02)), away0 = f.frame !== "wide" && (lead.acts.some((a) => a.does === "leave")), sky = lead.acts.some((a) => a.does === "fly"), pts = boxOf(f, away0 || sky ? castAt(s, from).actors : here.actors, sky || c0.rain ? [] : here.loose, tall, lead.giant || c0.rain ? [] : here.bits.filter((b) => b.kind !== "door" || lead.acts.some((a) => a.near === "door" || a.does === "peel")));
  // Somebody who bends or kneels stays in the picture from first to last.
  if (!going && !settle && !away0 && !sky && f.frame !== "thing") for (const x of [0.05, 0.95]) pts.push(...boxOf(f, castAt(s, from + d * x).actors, [], tall));
  const lo = [0, 1, 2].map((k) => min(...pts.map((p) => p[k]))), hi = [0, 1, 2].map((k) => max(...pts.map((p) => p[k])));
  const drift = i % 3 === 1 ? 0.05 * (u - 0.5) : 0, cam: Cam = { target: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], dist: 40, el: f.el, az: f.az + drift * 1.6, shift: [0, 0], aspect };
  const spread = () => { const q = pts.map((p) => seen(cam, p)); return { l: min(...q.map((p) => p[0])), r: max(...q.map((p) => p[0])), t: min(...q.map((p) => p[1])), b: max(...q.map((p) => p[1])) }; };
  let near = 1.5, away = 40;
  for (let k = 0; k < 22; k++) { cam.dist = (near + away) / 2; const q = spread(); if (q.r - q.l > room.r - room.l || q.b - q.t > (room.b - room.t) * (f.frame === "close" ? 0.8 : 1)) near = cam.dist; else away = cam.dist; }
  cam.dist = max(away, indoors(s.place) ? 2.2 : 2.6); const q = spread();
  // Feet belong low in the picture; a face sits a little above the middle.
  const low = f.frame === "close" || f.frame === "thing" ? 0.62 : 0.88, spare = room.b - room.t - (q.b - q.t);
  cam.shift = [room.l + room.r - q.l - q.r, 2 * (q.t - room.t - spare * low)];
  // It always leans in a little, except where it is pulling back.
  const shut = lead.acts.some((a) => a.does === "gasp" || a.does === "stomp"), push = f.frame === "close" ? 0.12 : i % 4 === 2 ? -0.06 : 0.07; cam.dist *= 1 + push * (0.5 - u); if (shut && t < 0.5) cam.dist *= 1 + 0.09 * Math.exp(-t * 9);
  // A hard knock shakes the hand that holds it.
  if (lead.acts.some((a) => a.does === "stomp" || a.does === "shout" || a.does === "fight")) { const k = 0.006; cam.shift = [cam.shift[0] + k * Math.sin(time * 43), cam.shift[1] + k * Math.sin(time * 37)]; }
  // Under a card the people stand a little lower, so that nobody loses a face.
  if (s.word || s.steps.length) { cam.dist *= 1.26; cam.shift = [cam.shift[0], cam.shift[1] + 0.1]; }
  else if (c0.big && aspect > 1.2) { cam.dist *= 1.15; cam.shift = [cam.shift[0], cam.shift[1] + 0.07]; }
  if (s.wild) {
    // Every shot snaps into place, a shock is jumped at, and trouble hangs crooked.
    const w = lead.acts, soft = solemn(s), shock = !soft && !c0.carry && w.some((a) => a.does === "gasp" || a.mood === "shocked" || a.mood === "scared"), land = !soft && lead.giant, one = f.frame === "close" || (f.on.length === 1 && f.frame !== "wide");
    const much = s.mild ? 0.5 : 1; cam.dist *= 1 + 0.2 * much * Math.exp(-t * 15);
    if (shock) { const z = max(0, t - POP); cam.dist *= 1 - much * (one ? 0.24 : 0.09) * min(1, z / (s.mild ? 0.18 : 0.1)); if (z && !s.mild) { const k = 0.02 * Math.exp(-z * 9); cam.shift = [cam.shift[0] + k * Math.sin(z * 90), cam.shift[1] + k * Math.sin(z * 71)]; } }
    if (land && t > LAND) { const z = t - LAND, k = 0.06 * much * Math.exp(-z * 7); cam.shift = [cam.shift[0], cam.shift[1] + k * Math.sin(z * 60)]; }
    if (!soft && f.frame !== "top" && f.frame !== "thing") cam.roll = (shock ? 0.1 : w.some((a) => ["shout", "stomp", "chase", "run", "fight", "sneak"].includes(a.does)) ? 0.075 : i % 3 === 1 ? 0.035 : 0) * (i % 2 ? 1 : -1) * (s.mild ? 0.3 : 1);
  }
  return cam;
}
export { FOV };
