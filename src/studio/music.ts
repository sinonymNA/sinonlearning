// Which music plays when, worked out from the storyboard. Pure, in seconds.
import type { Storyboard } from "./schema.ts";
import type { TrackId } from "./tracks.ts";

export type Stretch = { track: TrackId | "own"; from: number; to: number };
// Around the big line the music is out of the way: gone just before it, back once it has landed.
const BEFORE = 0.8, AFTER = 1.5;

export function musicPlan({ meta, scenes }: Storyboard): { stretches: Stretch[]; hushes: [number, number][] } {
  let now: Stretch["track"] | "none" = meta.musicUrl ? "own" : meta.score, at = 0;
  const stretches: Stretch[] = [], hushes: [number, number][] = [];
  for (const s of scenes) {
    if (s.score !== "keep") now = s.score;
    const last = stretches[stretches.length - 1], to = at + s.durationInSeconds;
    // The same track carries on across the cut.
    if (last && last.track === now && last.to === at) last.to = to;
    else if (now !== "none") stretches.push({ track: now, from: at, to });
    if (s.hushAt !== undefined) {
      const line = at + Math.min(s.hushAt, s.durationInSeconds);
      hushes.push([Math.max(0, line - BEFORE), line + AFTER]);
    }
    at = to;
  }
  return { stretches, hushes };
}

// How loud a stretch is at a moment, 0..1: eased in and out at its ends, and
// cut short before a big line.
export function musicLevel(plan: ReturnType<typeof musicPlan>, s: Stretch, t: number, fades = { musicIn: 0.5, musicOut: 1.2 }): number {
  const ramp = (x: number, over: number) => Math.min(1, Math.max(0, x / over));
  // The fades the author chose are for the start and the end of the film.
  const end = Math.max(...plan.stretches.map((x) => x.to)), over = (v: number) => Math.max(0.01, v);
  const edge = Math.min(ramp(t - s.from + (s.from ? 0.3 : 0), s.from ? 0.5 : over(fades.musicIn)), ramp(s.to - t, s.to === end ? over(fades.musicOut) : 1.2));
  const hush = Math.max(0, ...plan.hushes.map(([a, b]) => Math.min(ramp(t - a, 0.18), ramp(b - t, 0.5))));
  return edge * (1 - hush);
}
export const hasMusic = (sb: Storyboard) => musicPlan(sb).stretches.length > 0;
