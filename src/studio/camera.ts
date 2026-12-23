// The camera over a scene: at each chosen moment it glides to a point and
// closes in. Pure, in seconds; positions are fractions of the frame.
import type { Shot } from "./schema.ts";

export type View = { left: number; top: number; zoom: number }; // the part of the frame that fills the screen
const whole: View = { left: 0, top: 0, zoom: 1 };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Centred on the point, but never past the edge of the frame.
export function viewAt({ x, y, zoom }: Pick<Shot, "x" | "y" | "zoom">): View {
  const room = 1 - 1 / zoom;
  return { zoom, left: clamp(x - 0.5 / zoom, 0, room), top: clamp(y - 0.5 / zoom, 0, room) };
}
function between(a: View, b: View, t: number): View {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const wa = 1 / a.zoom, wb = 1 / b.zoom, w = wa * (wb / wa) ** t;
  // Tied to the zoom, so that it closes in on one spot in a straight line.
  const u = Math.abs(wb - wa) < 1e-4 ? t : (w - wa) / (wb - wa);
  return { zoom: 1 / w, left: a.left + (b.left - a.left) * u, top: a.top + (b.top - a.top) * u };
}
// `from` is where the scene before left it: with no move of its own at the
// start, the camera eases back out.
export function cameraAt(shots: Shot[], t: number, from: View = whole): View {
  const list = [...shots].sort((a, b) => a.at - b.at);
  let now = from.zoom > 1 && !(list[0]?.at < 0.2) ? between(from, whole, ease(clamp(Math.min(t, list[0]?.at ?? Infinity) / 1.1, 0, 1))) : from;
  for (let i = 0; i < list.length && list[i].at <= t; i++) {
    const until = Math.min(t, list[i + 1]?.at ?? Infinity); // a new move takes over from wherever the last one had got to
    now = between(now, viewAt(list[i]), ease(clamp((until - list[i].at) / list[i].glide, 0, 1)));
  }
  return now;
}
export const cssOf = (v: View, w: number, h: number) => (v.zoom > 1.0005 ? `scale(${v.zoom}) translate(${-v.left * w}px, ${-v.top * h}px)` : undefined);
