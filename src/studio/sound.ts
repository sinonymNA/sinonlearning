// Which sound effect plays when. Worked out from the storyboard, so effects
// stay in time however a scene is edited. Pure, in seconds.
import type { Scene, SceneOf } from "./schema.ts";

export const soundNames = ["whoosh", "pop", "tick", "ding", "thud", "scratch", "paper", "rise", "static", "switch", "dive", "beep", "crackle", "shutter", "steps"] as const;
export type SoundName = (typeof soundNames)[number];
export type Cue = { sound: SoundName; at: number; volume: number };

const forLayer = { pop: "pop", stamp: "thud", draw: "scratch", up: "whoosh", down: "whoosh", left: "whoosh", right: "whoosh", fade: null, none: null, type: null, bounce: "thud", toss: "paper", swing: "whoosh", spin: "whoosh", flip: "whoosh", unroll: "paper", focus: null, neon: "switch", glitch: "static", letters: "pop" } as const;
const forTransition = { cut: null, fade: null, auto: null, wipe: "whoosh", push: "whoosh", zoom: "whoosh", paper: "paper", iris: "whoosh", static: "static", film: "whoosh", burn: "crackle", ink: "whoosh", flash: "shutter", clock: "whoosh", blinds: "whoosh", curtain: "whoosh", glitch: "static", page: "paper", walk: "steps" } as const;
const forExit = { none: null, fade: null, shrink: null, down: "whoosh", left: "whoosh", right: "whoosh", up: "whoosh", spin: "whoosh", tear: "paper", burn: "crackle", focus: null, glitch: "static" } as const;

export function cuesFor(scene: Scene, transition: keyof typeof forTransition): Cue[] {
  const cues: Cue[] = [];
  const add = (sound: SoundName | null, at: number, volume = 0.5) => {
    if (sound && at >= 0 && at < scene.durationInSeconds - 0.1) cues.push({ sound, at, volume });
  };
  add(forTransition[transition], 0, 0.45);
  if (scene.type === "map") {
    scene.pins.forEach((_, i) => add("pop", pinAt(scene, i), 0.5));
    scene.routes.forEach((r, i) => add(r.style === "army" ? "steps" : "scratch", routeAt(scene, i), 0.25));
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
  if (scene.type === "photos") photoTimes(scene).forEach((at) => add(scene.layout === "reel" ? "shutter" : "paper", at, 0.4));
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
// When something lands: at the moment chosen for it, always before the scene
// is over, or else at its usual one. 120 means "not yet", while tapping along.
export const HIDDEN = 120;
const land = (at: number | undefined, d: number, usual: number) => (at === undefined ? usual : at >= HIDDEN ? 1e5 : Math.min(at, Math.max(0, d - 0.4)));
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
export const pinAt = (s: SceneOf<"map">, i: number) => land(s.pins[i].at, s.durationInSeconds, mapArrival(s) * 0.75 + i * 0.2);
export const routeAt = (s: SceneOf<"map">, i: number) => land(s.routes[i].at, s.durationInSeconds, mapArrival(s) * 0.85 + i * 0.35);
export const highlightAt = (s: SceneOf<"map">, i: number) => land(s.highlights[i].at, s.durationInSeconds, mapArrival(s) * 0.6 + i * 0.23);
export const areaAt = (s: SceneOf<"map">, i: number) => land(s.areas[i].at, s.durationInSeconds, mapArrival(s) * 0.6 + i * 0.5);
// When a territory changes. Left alone, its steps share the time that is left.
export function stepTimes(s: SceneOf<"map">, i: number): number[] {
  const a = s.areas[i], d = s.durationInSeconds, first = areaAt(s, i) + Math.min(1.8, d * 0.18), last = Math.max(first, Math.min(d, a.until ?? d) - 1.8);
  let before = 0;
  return a.steps.map((x, k) => (before = Math.max(before, land(x.at, d, a.steps.length > 1 ? first + ((last - first) * k) / (a.steps.length - 1) : (first + last) / 2))));
}
// How long the change takes: never so long that the next one catches it.
export const stepSpan = (times: number[], k: number) => Math.min(1.7, Math.max(0.35, ((times[k + 1] ?? Infinity) - times[k]) * 0.85));
// The year on the map at a moment. It runs from one dated change to the next.
export function yearAt(s: SceneOf<"map">, at: number): number | null {
  const keys = s.areas.flatMap((a, i) => { const t = stepTimes(s, i); return [[areaAt(s, i), a.year] as const, ...a.steps.map((x, k) => [t[k], x.year] as const)]; })
    .filter((k): k is readonly [number, number] => k[1] !== undefined && k[0] < HIDDEN).sort((a, b) => a[0] - b[0]);
  if (!keys.length) return null;
  const next = keys.findIndex((k) => k[0] > at);
  if (next === 0) return keys[0][1];
  if (next < 0) return keys[keys.length - 1][1];
  const [t0, y0] = keys[next - 1], [t1, y1] = keys[next];
  return Math.round(y0 + (y1 - y0) * ((at - t0) / Math.max(0.01, t1 - t0)));
}
// "1206", "44 BC", "-44", "476 AD". Empty clears it; anything else is not a year yet.
export function readYear(text: string): number | undefined | null {
  const t = text.trim();
  if (!t) return undefined;
  const m = /^(?:ad|ce)?\s*(-?\d{1,4})\s*(bce?|ad|ce)?\.?$/i.exec(t);
  if (!m) return null;
  const y = Number(m[1]) * (/^b/i.test(m[2] ?? "") ? -1 : 1);
  return y >= -5000 && y <= 2100 ? y : null;
}
export const yearName = (y: number) => (y <= 0 ? `${Math.max(1, -y)} BCE` : y < 500 ? `${y} CE` : String(y));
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
export const mapArrival = (s: Scene) => (s.type === "map" && s.camera === "still" ? 0.5 : Math.min(s.durationInSeconds * 0.45, 2.6));
const timelineAt = (i: number, n: number, seconds: number) => 0.5 + (i * Math.max(0.5, seconds - 1.6)) / n;
