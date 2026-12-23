// The host: the author as a toy. Dark tousled curls, square glasses, a short
// beard and a wide grin, after the character sheet they drew it from. What is
// worn can change with the story; the face stays theirs. The figure is carved
// in table/person.js, and what it does at each moment is worked out here.
import { z } from "zod";

export const coats = ["#E8553A", "#2E9E78", "#3E7FC4", "#F2B01E", "#8B63D6", "#D94F8A", "#2B3750", "#EFE6D2"] as const;
export const hatIds = ["none", "cap", "top", "bowler", "straw", "hard", "helmet", "chef", "grad", "crown"] as const;
export const hatNames: Record<(typeof hatIds)[number], string> = { none: "No hat", cap: "Cap", top: "Top hat", bowler: "Bowler", straw: "Straw hat", hard: "Hard hat", helmet: "Helmet", chef: "Chef", grad: "Graduate", crown: "Crown" };
export const poses = ["rest", "point", "think", "thumb", "wow", "explain"] as const;
export type Pose = (typeof poses)[number];
export const poseNames: Record<Pose, string> = { rest: "Standing", point: "Pointing", think: "Thinking", thumb: "Thumbs up", wow: "Shocked", explain: "Explaining" };

export const hostSchema = z.object({
  coat: z.string().regex(/^#[0-9a-fA-F]{6}$/).default(coats[0]),
  hat: z.enum(hatIds).default("none"),
});
export type Host = z.infer<typeof hostSchema>;
export const plainHost: Host = hostSchema.parse({});

// What the host wears from film to film, kept in this browser.
const KEY = "studio:host";
export function savedHost(): Host {
  try {
    const got = hostSchema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? "null"));
    return got.success ? got.data : plainHost;
  } catch {
    return plainHost;
  }
}
export function saveHost(h: Host) {
  try {
    localStorage.setItem(KEY, JSON.stringify(h));
  } catch {} // a private window: dressed again next time
}

// Everything the carver needs for one moment. `from` and `to` are two poses
// and `u` how far the arms have come between them.
export type Acting = { from: Pose; to: Pose; u: number; mouth: 0 | 1 | 2; up: number; lean: number; blink: boolean };
export type Beat = { at: number; pose: Pose };
const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const STEPS = 8; // so that the arms are carved a few times and not on every frame

// What the host is doing at `t` seconds: arms move from pose to pose, and the
// mouth and the head follow the words. A pure function of the time.
export function actingAt(t: number, beats: Beat[], words: [number, number][] = []): Acting {
  let i = 0;
  while (i + 1 < beats.length && beats[i + 1].at <= t) i++;
  const now = beats[i] ?? { at: 0, pose: "rest" as Pose }, was = beats[i - 1]?.pose ?? now.pose, u = i ? Math.round(ease((t - now.at) / 0.38) * STEPS) / STEPS : 1;
  const n = words.findIndex(([a, b]) => t >= a && t < b), said = n < 0 ? 0 : Math.sin(Math.min(1, (t - words[n][0]) / Math.max(0.08, words[n][1] - words[n][0])) * Math.PI);
  const shock = now.pose === "wow" ? Math.sin(ease((t - now.at) / 0.4) * Math.PI) * 0.12 : 0;
  return { from: was, to: now.pose, u, mouth: said > 0.75 ? 2 : said > 0.3 ? 1 : 0, up: 0.035 * said + shock, lean: Math.sin(t * 1.7) * 0.02 + (n >= 0 ? Math.sin(t * 3.1) * 0.025 : 0), blink: (t + 1.1) % 3.7 < 0.12 };
}

// The figure cut out of its background: the shape of that picture, and the
// camera that takes it. The feet stand on the bottom edge.
export const CUT = { wide: 1.3, tall: 1.4 };
export const cutAspect = CUT.wide / CUT.tall;
export const cutCam = (fov: number) => ({ target: [0, CUT.tall / 2 - 0.02, 0] as [number, number, number], dist: CUT.tall / (2 * Math.tan(fov / 2)), el: 0.16, az: 0, shift: [0, 0] as [number, number], aspect: cutAspect });
