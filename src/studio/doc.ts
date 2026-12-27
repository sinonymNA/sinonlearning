// A document under the camera: where the page lies at rest, and how the view
// moves from one marked line to the next. Pure, in pixels and seconds.
import type { SceneOf } from "./schema.ts";
import { spotTimes } from "./sound.ts";

export type Doc = SceneOf<"document">;
export type Place = { x: number; y: number; k: number }; // the page's corner on screen, and its scale

// The page, whole, at rest: as large as the frame allows.
export function pageSize(aspect: number, W: number, H: number, hung: boolean): { w: number; h: number } {
  const [mw, mh] = H > W ? [W * (hung ? 0.74 : 0.84), H * 0.6] : H === W ? [W * 0.8, H * 0.7] : [W * 0.72, H * (hung ? 0.62 : 0.76)];
  const w = Math.min(mw, mh * aspect);
  return { w, h: w / aspect };
}
const rest = (w: number, h: number, W: number, H: number): Place => ({ k: 1, x: (W - w) / 2, y: (H > W ? H * 0.43 : H * 0.455) - h / 2 });

// Close enough to read a line, with room under it for what it means.
export function placeFor(s: Doc["spots"][number], w: number, h: number, W: number, H: number): Place {
  const room = s.words.trim() || s.plain.trim() ? (H > W ? 0.3 : 0.34) : 0.56;
  const k = Math.min(7, Math.max(1.15, Math.min((W * 0.8) / (s.w * w), (H * room) / (s.h * h))));
  return { k, x: W / 2 - (s.x + s.w / 2) * w * k, y: H * (room > 0.5 ? 0.45 : H > W ? 0.34 : 0.33) - (s.y + s.h / 2) * h * k };
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
// Two places as one move: zoom and travel tied, so it closes in on one point.
function between(a: Place, b: Place, t: number): Place {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const k = a.k * (b.k / a.k) ** t, ia = 1 / a.k, ib = 1 / b.k, u = Math.abs(ia - ib) < 1e-4 ? t : (1 / k - ia) / (ib - ia);
  // The point of the page at the corner of the screen.
  const left = (-a.x / a.k) * (1 - u) + (-b.x / b.k) * u, top = (-a.y / a.k) * (1 - u) + (-b.y / b.k) * u;
  return { k, x: -left * k, y: -top * k };
}
export const GLIDE = 0.9;
export function docAt(s: Doc, t: number, W: number, H: number, hung: boolean): { place: Place; w: number; h: number; now: number } {
  const { w, h } = pageSize(s.aspect, W, H, hung), times = spotTimes(s);
  let place = rest(w, h, W, H), now = -1;
  const order = times.map((at, i) => ({ at, i })).sort((a, b) => a.at - b.at);
  order.forEach(({ at, i }, n) => {
    if (at > t) return;
    place = between(place, placeFor(s.spots[i], w, h, W, H), ease(Math.min(1, (Math.min(t, order[n + 1]?.at ?? t) - at) / GLIDE)));
    now = i;
  });
  return { place, w, h, now };
}
