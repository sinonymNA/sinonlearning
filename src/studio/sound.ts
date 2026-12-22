// Which sound effect plays when. Worked out from the storyboard, so effects
// stay in time however a scene is edited. Pure, in seconds.
import type { Scene } from "./schema.ts";

export type SoundName = "whoosh" | "pop" | "tick" | "ding" | "thud" | "scratch" | "paper" | "rise";
export type Cue = { sound: SoundName; at: number; volume: number };

const forLayer = { pop: "pop", stamp: "thud", draw: "scratch", up: "whoosh", down: "whoosh", left: "whoosh", right: "whoosh", fade: null, none: null, type: null } as const;
const forTransition = { cut: null, fade: null, auto: null, wipe: "whoosh", push: "whoosh", zoom: "whoosh", paper: "paper", iris: "whoosh" } as const;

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
    add("whoosh", 0.1, 0.35);
    add("thud", 0.75, 0.5);
  }
  for (const l of scene.layers) add(forLayer[l.enter], l.start, 0.45);
  // Two effects on the same beat turn to mush; keep the first.
  cues.sort((a, b) => a.at - b.at);
  return cues.filter((c, i) => i === 0 || c.at - cues[i - 1].at > 0.07);
}

// Shared with the scenes, so sight and sound agree.
export const mapArrival = (s: Scene) => (s.type === "map" && s.camera === "still" ? 0.5 : Math.min(s.durationInSeconds * 0.45, 2.6));
export const timelineAt = (i: number, n: number, seconds: number) => 0.5 + (i * Math.max(0.5, seconds - 1.6)) / n;
