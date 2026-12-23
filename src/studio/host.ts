// The host: the author as a cartoon, drawn from their own photograph. What is
// worn can change with the story; the face stays theirs. The figure is drawn in
// scenes/Me.tsx, and what it does at each moment is worked out here.
import { z } from "zod";

export const coats = ["#E8553A", "#2E9E78", "#3E7FC4", "#F2B01E", "#8B63D6", "#D94F8A", "#2B3750", "#EFE6D2"] as const;
export const hatIds = ["none", "cap", "top", "bowler", "straw", "hard", "helmet", "chef", "grad", "crown"] as const;
export const hatNames: Record<(typeof hatIds)[number], string> = { none: "No hat", cap: "Cap", top: "Top hat", bowler: "Bowler", straw: "Straw hat", hard: "Hard hat", helmet: "Helmet", chef: "Chef", grad: "Graduate", crown: "Crown" };
export const poses = ["rest", "point", "think", "thumb", "wow", "explain"] as const;
export type Pose = (typeof poses)[number];
export const poseNames: Record<Pose, string> = { rest: "Standing", point: "Pointing", think: "Thinking", thumb: "Thumbs up", wow: "Shocked", explain: "Explaining" };

export const wears = ["camo", "tee", "hoodie", "suit"] as const;
export const wearNames: Record<(typeof wears)[number], string> = { camo: "Camo tee", tee: "Plain tee", hoodie: "Hoodie", suit: "Suit" };

export const hostSchema = z.object({
  wear: z.enum(wears).default("camo"),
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

// Everything the drawing needs for one moment. `from` and `to` are two poses
// and `u` how far the arms have come between them.
export type Acting = { from: Pose; to: Pose; u: number; mouth: 0 | 1 | 2; up: number; lean: number; breath: number; blink: boolean };
export type Beat = { at: number; pose: Pose };
const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

// What the host is doing at `t` seconds: arms move from pose to pose, and the
// mouth and the head follow the words. A pure function of the time.
export function actingAt(t: number, beats: Beat[], words: [number, number][] = []): Acting {
  let i = 0;
  while (i + 1 < beats.length && beats[i + 1].at <= t) i++;
  const now = beats[i] ?? { at: 0, pose: "rest" as Pose }, was = beats[i - 1]?.pose ?? now.pose, u = i ? ease((t - now.at) / 0.38) : 1;
  const n = words.findIndex(([a, b]) => t >= a && t < b), said = n < 0 ? 0 : Math.sin(Math.min(1, (t - words[n][0]) / Math.max(0.08, words[n][1] - words[n][0])) * Math.PI);
  const shock = now.pose === "wow" ? Math.sin(ease((t - now.at) / 0.4) * Math.PI) * 0.12 : 0;
  return { from: was, to: now.pose, u, mouth: said > 0.75 ? 2 : said > 0.3 ? 1 : 0, up: 0.035 * said + shock, lean: Math.sin(t * 1.7) * 0.02 + (n >= 0 ? Math.sin(t * 3.1) * 0.025 : 0), breath: 1.2 + 1.2 * Math.sin(t * 2.1), blink: (t + 1.1) % 3.7 < 0.12 };
}

// The picture the figure is drawn on, in its own units: the feet stand near the
// bottom edge, and there is room above for a tall hat and at the sides for a
// pointing hand. `tall` is from the soles to the tips of the hair.
export const ME = { w: 520, h: 560, foot: 550, tall: 440 };
export const cutAspect = ME.w / ME.h;
export type Pt = [number, number];
export type Hand = "down" | "hip" | "point" | "thumb" | "open" | "chin";
export type Arm = { shoulder: Pt; elbow: Pt; wrist: Pt; hand: Hand; turn: number; flip: boolean };
type Joints = Omit<Arm, "shoulder">;
const armsOf: Record<Pose, { left: Joints; right: Joints; over?: boolean }> = {
  rest: { left: { elbow: [162, 396], wrist: [170, 440], hand: "down", turn: 84, flip: true }, right: { elbow: [358, 396], wrist: [350, 440], hand: "down", turn: 96, flip: false } },
  point: { left: { elbow: [140, 392], wrist: [180, 432], hand: "hip", turn: 38, flip: false }, right: { elbow: [374, 376], wrist: [418, 338], hand: "point", turn: -36, flip: false } },
  think: { left: { elbow: [162, 410], wrist: [258, 436], hand: "hip", turn: 6, flip: false }, right: { elbow: [362, 412], wrist: [318, 346], hand: "chin", turn: -112, flip: true }, over: true },
  thumb: { left: { elbow: [140, 392], wrist: [180, 432], hand: "hip", turn: 38, flip: false }, right: { elbow: [370, 402], wrist: [404, 354], hand: "thumb", turn: 5, flip: false }, over: true },
  wow: { left: { elbow: [134, 382], wrist: [108, 330], hand: "open", turn: -112, flip: true }, right: { elbow: [386, 382], wrist: [412, 330], hand: "open", turn: -68, flip: false } },
  explain: { left: { elbow: [142, 396], wrist: [100, 362], hand: "open", turn: -142, flip: true }, right: { elbow: [378, 396], wrist: [420, 362], hand: "open", turn: -38, flip: false } },
};
// Where the arms are between two poses. The hands change shape half way.
export function armsAt(a: Acting): { left: Arm; right: Arm; over: boolean } {
  const from = armsOf[a.from], to = armsOf[a.to], u = a.u, late = u < 0.5 ? from : to, at = (p: Pt, q: Pt): Pt => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
  const arm = (side: "left" | "right", shoulder: Pt): Arm => ({ shoulder, elbow: at(from[side].elbow, to[side].elbow), wrist: at(from[side].wrist, to[side].wrist), hand: late[side].hand, turn: late[side].turn, flip: late[side].flip });
  return { left: arm("left", [198, 340]), right: arm("right", [322, 340]), over: !!late.over };
}
