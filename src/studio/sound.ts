// Which sound effect plays when. Worked out from the storyboard, so effects
// stay in time however a scene is edited. Pure, in seconds.
import type { Scene } from "./schema.ts";

export type SoundName = "whoosh" | "pop" | "tick" | "ding" | "thud" | "scratch" | "paper" | "rise" | "static" | "switch" | "dive" | "beep" | "crackle" | "shutter" | "steps";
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
  const arrive = mapArrival(scene);
  if (scene.type === "map") {
    scene.pins.forEach((_, i) => add("pop", arrive * 0.75 + i * 0.2, 0.5));
    scene.routes.forEach((_, i) => add("scratch", arrive * 0.85 + i * 0.35, 0.25));
  }
  if (scene.type === "title") add("thud", 0.25, 0.5);
  if (scene.type === "framedClip" && scene.frameStyle !== "fullBleed") add("paper", 0.1, 0.35);
  if (scene.type === "dataCallout" && scene.metric) add("ding", 0.35 + Math.min(scene.durationInSeconds * 0.35, 1.8), 0.3);
  if (scene.type === "timeline") scene.events.forEach((_, i) => add("pop", timelineAt(i, scene.events.length, scene.durationInSeconds), 0.4));
  if (scene.type === "versus") {
    const v = versusTimes(scene);
    if (scene.layout === "split" || scene.layout === "pair") {
      add("whoosh", 0.1, 0.35);
      add("thud", 0.75, 0.5);
    } else if (scene.layout === "scale") add("thud", v.tip, 0.4);
    else if (scene.layout === "bars") add("rise", v.tip, 0.4);
    else if (scene.layout === "tape") scene.rows.forEach((_, i) => add("pop", v.row(i), 0.35));
    else if (scene.layout === "myth") {
      add("scratch", v.strike, 0.5);
      add("thud", v.strike + 0.5, 0.5);
      add("ding", v.truth, 0.3);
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
  if (scene.type === "photos") scene.items.forEach((_, i) => add(scene.layout === "reel" ? "shutter" : "paper", photoAt(i, scene.items.length, scene.durationInSeconds), 0.4));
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
export function versusTimes(s: Extract<Scene, { type: "versus" }>) {
  const d = s.durationInSeconds;
  return { tip: 0.8, strike: Math.min(d * 0.32, 2.4), truth: Math.min(d * 0.32, 2.4) + 0.9, sweep: Math.min(d * 0.28, 2), row: (i: number) => 0.9 + (i * Math.max(0.4, Math.min(1.1, (d - 2.4) / Math.max(1, s.rows.length)))) };
}
export const photoAt = (i: number, n: number, seconds: number) => 0.25 + (i * Math.max(0.6, seconds - 1.4)) / Math.max(1, n);
export const mapArrival = (s: Scene) => (s.type === "map" && s.camera === "still" ? 0.5 : Math.min(s.durationInSeconds * 0.45, 2.6));
export const timelineAt = (i: number, n: number, seconds: number) => 0.5 + (i * Math.max(0.5, seconds - 1.6)) / n;
