// Which sound effect plays when. Worked out from the storyboard, so effects
// stay in time however a scene is edited. Pure, in seconds.
import { tableSounds } from "./table/acts.ts";
import { playSounds } from "./play/sound.ts";
import { arriving } from "./econ/parts.ts";
import { arrivesAt, partTimes } from "./econ/stage.ts";
import { areaAt, figuresAt, frontAt, frontMoves, frontTimes, HIDDEN, highlightAt, land, mapArrival, pinAt, routeAt, stepSpan, stepTimes, yearAt } from "./clock.ts";
import { endsAt, leavesAt, phaseSpan, phaseTimes } from "./battle.ts";
import { readYear, yearName } from "./dates.ts";
import type { Scene, SceneOf } from "./schema.ts";

export { areaAt, frontTimes, HIDDEN, highlightAt, mapArrival, pinAt, readYear, routeAt, stepSpan, stepTimes, yearAt, yearName };

export const soundNames = ["whoosh", "pop", "tick", "ding", "thud", "scratch", "paper", "rise", "static", "switch", "dive", "beep", "crackle", "shutter", "steps", "boom", "boing", "honk", "zip", "bonk"] as const;
export type SoundName = (typeof soundNames)[number];
export type Cue = { sound: SoundName; at: number; volume: number };

const forLayer = { pop: "pop", stamp: "thud", draw: "scratch", up: "whoosh", down: "whoosh", left: "whoosh", right: "whoosh", fade: null, none: null, type: null, bounce: "thud", toss: "paper", swing: "whoosh", spin: "whoosh", flip: "whoosh", unroll: "paper", focus: null, neon: "switch", glitch: "static", letters: "pop" } as const;
const forTransition = { cut: null, fade: null, auto: null, wipe: "whoosh", push: "whoosh", zoom: "whoosh", paper: "paper", iris: "whoosh", static: "static", film: "whoosh", burn: "crackle", ink: "whoosh", flash: "shutter", clock: "whoosh", blinds: "whoosh", curtain: "whoosh", glitch: "static", page: "paper", walk: "steps" } as const;
const forExit = { none: null, fade: null, shrink: null, down: "whoosh", left: "whoosh", right: "whoosh", up: "whoosh", spin: "whoosh", tear: "paper", burn: "crackle", focus: null, glitch: "static" } as const;

export function cuesFor(scene: Scene, transition: keyof typeof forTransition, previous: Scene | null = null): Cue[] {
  const cues: Cue[] = [];
  const add = (sound: SoundName | null, at: number, volume = 0.5) => {
    if (sound && at >= 0 && at < scene.durationInSeconds - 0.1) cues.push({ sound, at, volume });
  };
  add(forTransition[transition], 0, 0.45);
  if (scene.type === "map") {
    scene.pins.forEach((_, i) => add("pop", pinAt(scene, i), 0.5));
    scene.routes.forEach((r, i) => add(r.style === "army" ? "steps" : "scratch", routeAt(scene, i), 0.25));
    if (scene.figures?.items.length) add("rise", figuresAt(scene), 0.3);
    scene.fronts.forEach((_, i) => [frontAt(scene, i), ...frontMoves(scene, i).map((m) => m[0])].forEach((at) => add("steps", at, 0.25)));
    scene.areas.forEach((_, i) => {
      add("scratch", areaAt(scene, i), 0.35);
      stepTimes(scene, i).forEach((at) => add("scratch", at, 0.28));
    });
  }
  if (scene.type === "title") add("thud", 0.25, 0.5);
  if (scene.type === "framedClip" && scene.frameStyle !== "fullBleed") add("paper", 0.1, 0.35);
  if (scene.type === "dataCallout" && scene.metric) add("ding", metricTime(scene) + 0.08 + Math.min(scene.durationInSeconds * 0.35, 1.8), 0.3);
  if (scene.type === "timeline") eventTimes(scene).forEach((at) => add("pop", at, 0.4));
  if (scene.type === "versus") {
    const v = versusTimes(scene);
    if (scene.layout === "split" || scene.layout === "pair") {
      add("whoosh", v.left + 0.1, 0.35);
      add("thud", Math.max(v.left, v.right) + 0.65, 0.5);
    } else if (scene.layout === "scale") add("thud", v.tip, 0.4);
    else if (scene.layout === "bars") add("rise", v.tip, 0.4);
    else if (scene.layout === "tape") scene.rows.forEach((_, i) => add("pop", v.row(i), 0.35));
    else if (scene.layout === "myth") {
      add("scratch", v.strike, 0.5);
      add("thud", v.strike + 0.5, 0.5);
      add("ding", v.truth, 0.3);
    } else if (scene.layout === "accounts") {
      add("paper", v.left + 0.1, 0.4);
      add("paper", v.right + 0.1, 0.4);
      if (scene.verdict.trim()) add("ding", v.agree, 0.35);
    } else add("whoosh", v.sweep, 0.4);
  }
  if (scene.type === "dive") {
    const d = diveTimes(scene);
    add("pop", 0.05, 0.45);
    if (scene.screen !== "painting") add("switch", d.on, 0.5);
    add("dive", d.go, 0.55);
    if (scene.screen === "cinema") [0, 1, 2].forEach((i) => add("beep", d.arrive + (i * (d.clear - d.arrive)) / 3, 0.3));
    else if (scene.screen !== "painting") add("static", d.arrive - 0.25, 0.3);
    if (scene.ending === "off") add("switch", d.leave, 0.55);
    if (scene.ending === "back") add("whoosh", d.leave, 0.4);
  }
  if (scene.type === "document") {
    add("paper", 0.1, 0.4);
    spotTimes(scene).forEach((at) => {
      add("whoosh", at, 0.25);
      add("scratch", at + 0.6, 0.45);
    });
  }
  if (scene.type === "battle") {
    if (scene.coords) add("dive", 1.3, 0.4);
    phaseTimes(scene).forEach((at, i) => {
      if (scene.phases[i].moves.length) add("steps", at + 0.1, 0.35);
      if (scene.phases[i].moves.some((m) => m.status === "fights" || m.status === "gone")) add("thud", at + phaseSpan(scene, phaseTimes(scene), i) * 0.8, 0.45);
    });
    const end = endsAt(scene);
    if (end !== null) add("rise", end - 0.6, 0.35);
    if (scene.coords && scene.back) add("whoosh", leavesAt(scene), 0.4);
  }
  if (scene.type === "photos") photoTimes(scene).forEach((at) => add(scene.layout === "reel" ? "shutter" : "paper", at, 0.4));
  if (scene.type === "econ") {
    const back = previous?.type === "econ" ? previous : null;
    for (const o of scene.objects) {
      const had = !!back?.objects.find((x) => x.id === o.id), at = arrivesAt(scene, back, o);
      if (!had && o.enter !== "none") add(o.kind === "tag" || o.kind === "breakdown" ? "paper" : o.kind === "prop" ? "pop" : null, at, 0.35);
      const parts = arriving(o, back?.objects.find((x) => x.id === o.id));
      partTimes(scene, back, o, parts).forEach((t, i) => add(o.kind === "flow" ? (parts[i].takes ? (["goods", "work"].includes(o.moves.find((m) => m.id === parts[i].id)?.what ?? "") ? "whoosh" : "ding") : "pop") : o.kind === "world" ? (parts[i].takes ? "whoosh" : "pop") : o.kind === "bars" || o.kind === "people" || o.kind === "loan" || o.kind === "grow" || o.kind === "plan" ? "rise" : o.kind === "graph" || o.kind === "chart" ? "pop" : "tick", t, o.kind === "breakdown" ? 0.3 : 0.2));
      o.keys.forEach((k) => add(k.x !== undefined || k.y !== undefined ? "whoosh" : null, k.at, 0.22));
    }
  }
  if (scene.type === "play") for (const c of playSounds(scene)) add(c.sound, c.at, c.volume);
  if (scene.type === "tabletop") for (const c of tableSounds(scene)) add(c.sound, c.at, c.volume);
  if (scene.type === "question") {
    const q = questionTimes(scene);
    add("pop", 0.2, 0.4);
    scene.choices.forEach((_, i) => add("tick", q.choice(i), 0.4));
    [3, 2, 1].forEach((n) => add("tick", q.up - n, 0.45));
    if (scene.answer.trim()) add("ding", q.up, 0.4);
  }
  if (scene.type === "credits") add("ding", 0.3, 0.25);
  for (const l of scene.layers) {
    add(forLayer[l.enter], l.start, 0.45);
    // Something that leaves with the scene makes no sound of its own.
    if (l.end !== undefined) add(forExit[l.exit], l.end - 0.4, 0.4);
  }
  // Two effects on the same beat turn to mush; keep the first.
  cues.sort((a, b) => a.at - b.at);
  return cues.filter((c, i) => i === 0 || c.at - cues[i - 1].at > 0.07);
}

// Shared with the scenes, so sight and sound agree.
// A dive's beats in seconds: the set comes on, the camera goes, it arrives in
// the static, the static clears, and (perhaps) it leaves again. A short scene
// hurries the way in, so that the clip always gets its share.
export function diveTimes(s: Extract<Scene, { type: "dive" }>) {
  const hold = s.screen === "cinema" ? 1.5 : s.screen === "painting" ? 0.25 : 0.65;
  const k = Math.min(1, (s.durationInSeconds * 0.6) / (s.diveAt + 1.05 + hold));
  const go = s.diveAt * k, arrive = go + 1.05 * k, clear = arrive + hold * k;
  return { on: Math.min(0.5, go * 0.4), go, arrive, clear, leave: s.ending === "stay" ? s.durationInSeconds : Math.max(clear + 0.2, s.durationInSeconds - (s.ending === "off" ? 0.8 : 1.7)) };
}
// The beats of a versus, in seconds.
export function versusTimes(s: SceneOf<"versus">) {
  const d = s.durationInSeconds;
  const left = land(s.left.at, d, 0), right = land(s.right.at, d, s.layout === "accounts" ? Math.min(d * 0.32, 3) : 0), turn = (usual: number) => land(s.turnAt, d, usual);
  const strike = turn(Math.min(d * 0.32, 2.4));
  return {
    left, right, strike,
    agree: turn(Math.max(right + 1.2, d * 0.66)),
    tip: turn(Math.max(left, right) + 0.8),
    truth: s.right.at === undefined ? strike + 0.9 : Math.max(strike + 0.5, right),
    sweep: turn(s.right.at === undefined ? Math.min(d * 0.28, 2) : right),
    row: (i: number) => land(s.rows[i]?.at, d, 0.9 + i * Math.max(0.4, Math.min(1.1, (d - 2.4) / Math.max(1, s.rows.length)))),
    verdict: s.layout === "scale" && s.turnAt !== undefined ? turn(0) + 0.9 : turn(d * 0.62), // the loser fades
  };
}
const photoAt = (i: number, n: number, seconds: number) => 0.25 + (i * Math.max(0.6, seconds - 1.4)) / Math.max(1, n);
// One after another, whatever was asked for.
const inOrder = (times: number[]) => times.reduce<number[]>((list, t) => [...list, list.length ? Math.max(t, list[list.length - 1] + 0.15) : t], []);
export const photoTimes = (s: SceneOf<"photos">) => inOrder(s.items.map((x, i) => land(x.at, s.durationInSeconds, photoAt(i, s.items.length, s.durationInSeconds))));
export const eventTimes = (s: SceneOf<"timeline">) => inOrder(s.events.map((x, i) => land(x.at, s.durationInSeconds, timelineAt(i, s.events.length, s.durationInSeconds))));
// The page is seen whole first; then each marked line has an even share.
export const spotTimes = (s: SceneOf<"document">) => {
  const d = s.durationInSeconds, first = Math.min(1.5, d * 0.2);
  return s.spots.map((x, i) => land(x.at, d, first + (i * (d - first)) / Math.max(1, s.spots.length)));
};
export const metricTime = (s: SceneOf<"dataCallout">) => land(s.metricAt, s.durationInSeconds, 0.27);
export const bulletTime = (s: SceneOf<"dataCallout">, i: number) =>
  land(s.bulletTimes?.[i], s.durationInSeconds, 0.8 + ((s.chartPoints?.length ?? 0) > 1 ? Math.min(s.durationInSeconds * 0.35, 1.8) * 0.6 : 0) + i * 0.45);
// A question: the choices arrive, the clock runs, and the answer has the last few seconds.
export function questionTimes(s: SceneOf<"question">) {
  const d = s.durationInSeconds, choice = (i: number) => 0.9 + i * 0.3;
  const ready = choice(s.choices.length) + 0.3;
  return { choice, ready, up: Math.max(ready + 0.5, s.answer.trim() ? d - Math.min(4.5, d * 0.35) : d - 0.3) };
}
const timelineAt = (i: number, n: number, seconds: number) => 0.5 + (i * Math.max(0.5, seconds - 1.6)) / n;
