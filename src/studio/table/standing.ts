// Brings the film's host to a table scene. The same scene gives the same
// object back, because the camera and the labels are worked out once for each.
import { narrationTimes } from "../moments.ts";
import type { Host } from "../host.ts";
import type { Scene, SceneOf } from "../schema.ts";

type Tabletop = SceneOf<"tabletop">;
export type Standing = Tabletop & { host?: Host; side?: "left" | "right"; said?: [number, number][] };
const made = new WeakMap<Tabletop, { host: Host; got: Standing }>();
// When each word of the narration is said, in seconds.
export function saidIn(s: Scene): [number, number][] {
  if (!s.narrationText.trim()) return [];
  const d = s.voiceUrl && s.voiceSeconds ? s.voiceSeconds : s.durationInSeconds * 0.96;
  return narrationTimes(s).map((w) => [w.from * d, w.to * d]);
}
export function standing(s: Tabletop, host: Host | undefined): Standing {
  if (!host || s.you === "off") return s;
  const had = made.get(s);
  if (had && had.host === host) return had.got;
  const side = s.you !== "auto" ? s.you : s.act === "show" && s.number.trim() ? "right" : "left";
  const got: Standing = { ...s, host, side, said: saidIn(s) };
  made.set(s, { host, got });
  return got;
}
