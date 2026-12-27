// The author on top of any scene: the same drawing as beside the table, and
// talking when the narration does.
import { actingAt, ME, plainHost } from "../host";
import { looks } from "../table/looks";
import { lookOfTable } from "../table/labels";
import type { LayerOf } from "../schema";
import { Me } from "./Me";
import { useStyle } from "./shared";

export function HostLayer({ l, w, seconds, said }: { l: LayerOf<"host">; w: number; seconds: number; said: [number, number][] }) {
  const { told } = useStyle(), look = lookOfTable({ look: "auto" }, told), steps = looks[look].steps, t = steps ? Math.floor(seconds * steps + 1e-6) / steps : seconds;
  return <Me host={told.host ?? plainHost} acting={actingAt(t, [{ at: 0, pose: l.pose }], said)} height={(w * ME.h) / ME.w} flip={l.flip} edge="#FFFAF0" />;
}
