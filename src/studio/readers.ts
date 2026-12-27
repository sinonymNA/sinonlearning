// The voices the narrator can have, and what a finished take was made from. Pure.
import type { Meta, Scene } from "./schema.ts";
import { knownIn } from "./say.ts";

export const readerIds = ["heart", "bella", "emma", "nicole", "sarah", "aoede", "kore", "michael", "fenrir", "puck", "george", "fable"] as const;
export type ReaderId = (typeof readerIds)[number];
// `grade` is the makers' own, from the voice's model card.
export const readers: Record<ReaderId, { file: string; name: string; from: "American" | "British"; pitch: "Higher" | "Lower"; grade: string; about?: string }> = {
  heart: { file: "af_heart", name: "Heart", from: "American", pitch: "Higher", grade: "A", about: "The best of them" },
  bella: { file: "af_bella", name: "Bella", from: "American", pitch: "Higher", grade: "A-" },
  emma: { file: "bf_emma", name: "Emma", from: "British", pitch: "Higher", grade: "B-" },
  nicole: { file: "af_nicole", name: "Nicole", from: "American", pitch: "Higher", grade: "B-", about: "Almost a whisper" },
  sarah: { file: "af_sarah", name: "Sarah", from: "American", pitch: "Higher", grade: "C+" },
  aoede: { file: "af_aoede", name: "Aoede", from: "American", pitch: "Higher", grade: "C+" },
  kore: { file: "af_kore", name: "Kore", from: "American", pitch: "Higher", grade: "C+" },
  michael: { file: "am_michael", name: "Michael", from: "American", pitch: "Lower", grade: "C+", about: "The best lower voice" },
  fenrir: { file: "am_fenrir", name: "Fenrir", from: "American", pitch: "Lower", grade: "C+" },
  puck: { file: "am_puck", name: "Puck", from: "American", pitch: "Lower", grade: "C+" },
  george: { file: "bm_george", name: "George", from: "British", pitch: "Lower", grade: "C" },
  fable: { file: "bm_fable", name: "Fable", from: "British", pitch: "Lower", grade: "C" },
};

export type Reading = { voices: [string, number][]; pace: number; rest: number };
export function readingOf(scene: Pick<Scene, "reader"> | null, meta: Pick<Meta, "narrator">): Reading {
  const n = meta.narrator, first = scene?.reader ?? n.voice, second = scene?.reader || n.blend === n.voice ? undefined : n.blend;
  return { voices: second && n.mix > 0 ? [[readers[first].file, 1 - n.mix], [readers[second].file, n.mix]] : [[readers[first].file, 1]], pace: n.pace, rest: n.rest };
}

const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};
const wordsOf = (text: string) => hash(text.trim().split(/\s+/).join(" "));
// What a take is made from: the voice, how its names are said, and the words.
export const madeFrom = (scene: Scene, meta: Pick<Meta, "narrator" | "sayAs">) =>
  `${hash(JSON.stringify([readingOf(scene, meta), knownIn(scene.narrationText, meta.sayAs)]))}.${wordsOf(scene.narrationText)}`;
// Cutting words out of a take takes them out of the script too: still in step.
export const afterCut = (voiceBy: string | undefined, text: string) => voiceBy && `${voiceBy.split(".")[0]}.${wordsOf(text)}`;

// Scenes the narrator has still to read. A person's own recording is never one.
export const isStale = (s: Scene, meta: Meta) => !!s.voiceUrl && !!s.voiceBy && s.voiceBy !== madeFrom(s, meta);
export const unread = (scenes: Scene[], meta: Meta) => scenes.filter((s) => s.narrationText.trim() && (!s.voiceUrl || isStale(s, meta)));
