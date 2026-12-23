// The scale model on screen. Brings in the 3D engine the first time it is
// needed; a browser that cannot run it gets the drawing on paper instead.
import { useLayoutEffect, useRef, useState } from "react";
import { useCurrentScale, useDelayRender, useRemotionEnvironment, useVideoConfig } from "remotion";
import { engine, type Battle, type FieldView } from "../battle";
import { isDark } from "./shared";

type World = { wake: () => Promise<void>; lost: () => boolean; draw: (to: CanvasRenderingContext2D, s: Battle, seconds: number, view: FieldView, how: { W: number; H: number; colors: string[]; tone: string; warm: number; grey: boolean; px: number }) => void };
// How well this device keeps up while things move.
const pace: { at: number; seconds: number; scene?: Battle; slow: number; fine: number } = { at: 0, seconds: 0, slow: 0, fine: 1 };
let world: World | null = null, waking: Promise<void> | null = null;
export const wakeModel = () => (waking ??= import("../field/world.js").then(async (m) => {
  await (m as unknown as World).wake();
  world = m as unknown as World;
}).catch((e) => {
  console.error("No 3D here: battles are drawn flat.", e);
  engine.works = false;
}));

// True once the engine is up. `engine.works` says whether there is one.
export function useModel(wanted: boolean): boolean {
  const { delayRender, continueRender } = useDelayRender(), [, again] = useState(0), ready = !wanted || !!world || !engine.works;
  useLayoutEffect(() => {
    if (ready) return;
    const handle = delayRender("Building the battlefield");
    let live = true;
    void wakeModel().then(() => live && again((n) => n + 1));
    return () => {
      live = false;
      continueRender(handle);
    };
  }, [ready, delayRender, continueRender]);
  return !!world;
}

export function FieldModel({ scene, seconds, view, colors, tone, grey, clip }: { scene: Battle; seconds: number; view: FieldView; colors: string[]; tone: string; grey: boolean; clip: string | undefined }) {
  const { width: W, height: H } = useVideoConfig(), canvas = useRef<HTMLCanvasElement>(null), drawn = useRef<unknown[]>([]), scale = useCurrentScale({ dontThrowIfOutsideOfRemotion: true }), { isRendering } = useRemotionEnvironment();
  useLayoutEffect(() => {
    const to = canvas.current?.getContext("2d");
    if (!to || !world || !view.tilt || world.lost()) return;
    // Nothing has changed since it was last drawn: typing a title elsewhere must not cost a battle.
    const draw = (px: number) => {
      const now = [scene, seconds, W, H, tone, grey, px, colors.join(), view.k, view.x, view.y];
      if (now.every((v, i) => v === drawn.current[i])) return;
      drawn.current = now;
      world!.draw(to, scene, seconds, view, { W, H, colors, tone, warm: isDark(tone) ? 0.1 : 0.22, grey, px: Math.round(px * 20) / 20 });
    };
    if (isRendering) return draw(1);
    // No finer than the screen can show, and coarser while a slow device is
    // playing or a unit is dragged. Standing still, it is as fine as it can be.
    const px = Math.min(1, Math.max(0.1, scale * Math.min(2, devicePixelRatio || 1))), now = performance.now(), gap = now - pace.at, moves = gap < 1500 && (scene !== pace.scene || (seconds > pace.seconds && seconds - pace.seconds < 1));
    if (moves && scale > 0.15) {
      pace.slow = Math.max(0, pace.slow + (gap > 75 ? 1 : -0.25));
      if (pace.slow > 5 && pace.fine > 0.4) Object.assign(pace, { fine: pace.fine * 0.75, slow: 0 });
    }
    if (scale > 0.15) Object.assign(pace, { at: now, seconds, scene });
    const less = moves ? pace.fine : 1;
    draw(px * less);
    if (less === 1) return;
    const rest = setTimeout(() => draw(px), 400);
    return () => clearTimeout(rest);
  });
  return <canvas ref={canvas} style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: clip }} />;
}
