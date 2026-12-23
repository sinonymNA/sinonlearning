// The author's toy on top of any scene: the same figure as on the table, cut
// out of its background, and talking when the narration does.
import { useContext, useLayoutEffect, useRef } from "react";
import { useCurrentScale, useRemotionEnvironment } from "remotion";
import { actingAt, CUT, cutAspect, cutCam, plainHost, type Acting, type Host } from "../host";
import { FOV, type Stage } from "../table/acts";
import { lookOfTable } from "../table/labels";
import type { LookId } from "../table/schema";
import type { LayerOf } from "../schema";
import { useStyle } from "./shared";
import { Small, table, tableWorld, useWorld } from "./TabletopScene";

const stageOf = (host: Host, acting: Acting, flip: boolean): Stage => ({ pieces: [], people: [], piles: [], planks: [], labels: [], host: { ...host, at: [0, 0, 0], turn: flip ? -0.16 : 0.16, back: 0, size: 1, flip, acting } });
export function drawHost(to: CanvasRenderingContext2D, host: Host, acting: Acting, look: LookId, flip: boolean, H: number, samples: number, seconds: number) {
  tableWorld()?.draw(to, stageOf(host, acting, flip), cutCam(FOV), look, { W: Math.round(H * cutAspect), H: Math.round(H), px: 1, samples, seconds, clear: true });
}

export function HostLayer({ l, w, seconds, said }: { l: LayerOf<"host">; w: number; seconds: number; said: [number, number][] }) {
  const up = useWorld(), { told } = useStyle(), canvas = useRef<HTMLCanvasElement>(null), drawn = useRef(""), scale = useCurrentScale({ dontThrowIfOutsideOfRemotion: true }), { isRendering } = useRemotionEnvironment(), small = useContext(Small);
  const host = told.host ?? plainHost, look = lookOfTable({ look: "auto" }, told), h = (w * CUT.tall) / CUT.wide, acting = actingAt(seconds, [{ at: 0, pose: l.pose }], said), stepped = look === "collage" || look === "clay" ? Math.floor(seconds * 12) / 12 : seconds;
  useLayoutEffect(() => {
    const to = canvas.current?.getContext("2d");
    if (!to || !up) return;
    const draw = (size: number, samples: number) => {
      const key = JSON.stringify([host, { ...acting, up: 0, lean: Math.round(acting.lean * 200) }, look, l.flip, Math.round(size), samples, look === "collage" || look === "clay" ? Math.floor(seconds * 6) : 0]);
      if (key === drawn.current) return;
      drawn.current = key;
      drawHost(to, host, { ...acting, up: 0, lean: Math.round(acting.lean * 200) / 200 }, look, l.flip, size, samples, stepped);
    };
    if (isRendering) return draw(h * table.size, 16);
    const size = Math.max(40, Math.min(h, Math.round((h * scale * Math.min(2, devicePixelRatio || 1)) / 20) * 20));
    draw(size, small ? 5 : 6);
    if (small) return;
    const rest = setTimeout(() => draw(size, 16), 320);
    return () => clearTimeout(rest);
  });
  // The bob is a movement of the finished picture, so that it costs nothing.
  return <canvas ref={canvas} style={{ display: "block", width: w, height: h, transform: `translateY(${(-acting.up * h) / CUT.tall}px)` }} />;
}
