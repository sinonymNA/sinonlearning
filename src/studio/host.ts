// The host: the author as a graphic, designed for this studio from flat shapes.
// The shapes are drawn in scenes/Me.tsx; what the figure does at each moment is
// worked out here. No picture of anybody is kept in the project.
import { z } from "zod";

export const polos = ["#2F7D5C", "#1F4E8C", "#C8402F", "#E0A126", "#5B4A8A", "#2B3750", "#F4EFE4", "#7F8C99"] as const;
export const poloNames = ["Green", "Blue", "Red", "Gold", "Purple", "Navy", "White", "Grey"] as const;
export const styles = ["paper", "print", "line", "bold"] as const;
export const styleNames: Record<(typeof styles)[number], string> = { paper: "Cut paper", print: "Screen print", line: "Ink line", bold: "Bold" };
export const poses = ["rest", "point", "think", "thumb", "wow", "explain"] as const;
export type Pose = (typeof poses)[number];
export const poseNames: Record<Pose, string> = { rest: "Standing", point: "Pointing", think: "Thinking", thumb: "Thumbs up", wow: "Shocked", explain: "Explaining" };

export const hostSchema = z.object({
  style: z.enum(styles).default("paper").catch("paper"),
  polo: z.string().regex(/^#[0-9a-fA-F]{6}$/).default(polos[0]).catch(polos[0]),
});
export type Host = z.infer<typeof hostSchema>;
export const plainHost: Host = hostSchema.parse({});

// What the host wears from film to film, kept in this browser.
const KEY = "studio:me";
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
// Quick off the mark, a little past the place, and back.
const swing = (t: number) => { const v = Math.min(1, Math.max(0, t)) - 1; return 1 + 2.1 * v ** 3 + 1.1 * v ** 2; };
const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

// What the host is doing at `t` seconds: arms move from pose to pose, and the
// mouth and the head follow the words. A pure function of the time.
export function actingAt(t: number, beats: Beat[], words: [number, number][] = []): Acting {
  let i = 0;
  while (i + 1 < beats.length && beats[i + 1].at <= t) i++;
  const now = beats[i] ?? { at: 0, pose: "rest" as Pose }, was = beats[i - 1]?.pose ?? now.pose, u = i ? swing((t - now.at) / 0.42) : 1;
  const n = words.findIndex(([a, b]) => t >= a && t < b), said = n < 0 ? 0 : Math.sin(Math.min(1, (t - words[n][0]) / Math.max(0.08, words[n][1] - words[n][0])) * Math.PI);
  const shock = now.pose === "wow" ? Math.sin(ease((t - now.at) / 0.4) * Math.PI) * 0.12 : 0;
  return { from: was, to: now.pose, u, mouth: said > 0.75 ? 2 : said > 0.3 ? 1 : 0, up: 0.035 * said + shock, lean: Math.sin(t * 1.7) * 0.02 + (n >= 0 ? Math.sin(t * 3.1) * 0.025 : 0), breath: 1.2 + 1.2 * Math.sin(t * 2.1), blink: (t + 1.1) % 3.7 < 0.12 };
}

// The picture the figure is drawn on, in its own units. There is room at the
// sides for a pointing hand. `tall` is from the soles to the top of the hair.
export const ME = { x: 0, y: -34, w: 600, h: 896, foot: 882, tall: 855 };
export const cutAspect = ME.w / ME.h;

export type Pt = [number, number];
export type Hand = "down" | "hip" | "point" | "fist" | "thumb" | "open" | "chin";
export type Arm = { shoulder: Pt; elbow: Pt; wrist: Pt; hand: Hand; turn: number; flip: boolean };
type Joints = Omit<Arm, "shoulder">;
const SHOULDERS: [Pt, Pt] = [[215, 270], [385, 270]];
const armsOf: Record<Pose, { left: Joints; right: Joints; over?: boolean }> = {
  rest: { left: { elbow: [194, 370], wrist: [203, 462], hand: "down", turn: 87, flip: false }, right: { elbow: [406, 370], wrist: [397, 462], hand: "down", turn: 93, flip: true } },
  point: { left: { elbow: [168, 366], wrist: [232, 440], hand: "hip", turn: 40, flip: false }, right: { elbow: [444, 346], wrist: [496, 266], hand: "point", turn: -46, flip: false } },
  think: { left: { elbow: [194, 384], wrist: [300, 394], hand: "fist", turn: 4, flip: false }, right: { elbow: [397, 360], wrist: [343, 264], hand: "chin", turn: -124, flip: false }, over: true },
  thumb: { left: { elbow: [168, 366], wrist: [232, 440], hand: "hip", turn: 40, flip: false }, right: { elbow: [440, 354], wrist: [476, 266], hand: "thumb", turn: -80, flip: false } },
  wow: { left: { elbow: [170, 358], wrist: [140, 266], hand: "open", turn: -104, flip: true }, right: { elbow: [430, 358], wrist: [460, 266], hand: "open", turn: -76, flip: false } },
  explain: { left: { elbow: [174, 362], wrist: [116, 314], hand: "open", turn: -146, flip: true }, right: { elbow: [426, 362], wrist: [484, 314], hand: "open", turn: -34, flip: false } },
};
const slant = (j: { elbow: Pt; wrist: Pt }) => Math.atan2(j.wrist[1] - j.elbow[1], j.wrist[0] - j.elbow[0]);
// Where the arms are between two poses. The hands change shape half way.
export function armsAt(a: Acting): { left: Arm; right: Arm; over: boolean } {
  const from = armsOf[a.from], to = armsOf[a.to], u = a.u, late = u < 0.5 ? from : to;
  // The forearm swings round the elbow, the short way, and the hand goes with it.
  const arm = (side: "left" | "right", shoulder: Pt): Arm => {
    const [m, n, h] = [from[side], to[side], late[side]], [p, q] = [slant(m), slant(n)], way = p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * u, long = (j: Joints) => Math.hypot(j.wrist[0] - j.elbow[0], j.wrist[1] - j.elbow[1]), l = long(m) + (long(n) - long(m)) * u;
    const elbow: Pt = [m.elbow[0] + (n.elbow[0] - m.elbow[0]) * u, m.elbow[1] + (n.elbow[1] - m.elbow[1]) * u];
    return { shoulder, elbow, wrist: [elbow[0] + Math.cos(way) * l, elbow[1] + Math.sin(way) * l], hand: h.hand, turn: h.turn + ((way - slant(h)) * 180) / Math.PI, flip: h.flip };
  };
  return { left: arm("left", SHOULDERS[0]), right: arm("right", SHOULDERS[1]), over: !!late.over };
}
