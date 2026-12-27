// How far a story is allowed to go: told straight, for fun, or completely wild.
// A film is read "for fun"; the other two are made from that. Pure.
import type { Storyboard } from "../schema.ts";
import { calmed, geese, heavy } from "./gags.ts";
import { paceShots } from "./script.ts";
import { solemn } from "./stage.ts";

export const tones = {
  calm: { name: "Calm", about: "Acted out, with no cartoon tricks" },
  fun: { name: "Fun", about: "Name cards, a few cartoon moments, one goose" },
  wild: { name: "Wild", about: "Everything, all the time" },
} as const;
export type Tone = keyof typeof tones;
export function toned(sb: Storyboard, tone: Tone): Storyboard {
  if (tone === "calm" || heavy.test([sb.meta.title, ...sb.scenes.map((s) => s.narrationText)].join(" "))) return calmed(sb);
  const mild = tone === "fun", lesson = sb.scenes.some((s) => s.type === "play" && (s.chapter || s.word || s.steps.length)), plays = sb.scenes.filter((s) => s.type === "play"), visits = geese(plays.map((s) => ({ sad: solemn(s) })), mild);
  return {
    ...sb, meta: { ...sb.meta, captions: mild ? "bold" : "loud", score: mild ? "curious" : "bonkers", narrator: { ...sb.meta.narrator, ...(lesson ? { pace: 1.05, rest: 0.7 } : mild ? { pace: 1.14, rest: 0.55 } : { pace: 1.2, rest: 0.45 }) } },
    scenes: sb.scenes.map((s) => (s.type === "play" ? { ...s, wild: true, mild, goose: visits[plays.indexOf(s)], cuts: mild ? s.cuts : paceShots(s.cuts, s.durationInSeconds, lesson ? 2.6 : 2) } : s)),
  };
}
