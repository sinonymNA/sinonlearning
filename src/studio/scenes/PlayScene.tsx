// People who act out the story in a small 3D place. play/picture.js makes the
// picture; what somebody says, the big number and the name of the place are
// laid over it.
import { useLayoutEffect, useState } from "react";
import { AbsoluteFill, useCurrentFrame, useDelayRender, useVideoConfig } from "remotion";
import type { SceneOf } from "../schema";
import { camOf } from "../play/camera";
import { clockOf, linesIn, markOf, stopAt } from "../play/gags";
import { beganAt, castAt, cutTimes, endOf, headAt, shotAt, type Play } from "../play/stage";
import { seen, type Cam } from "../table/acts";
import { lookOfTable } from "../table/labels";
import { looks } from "../table/looks";
import type { LookId } from "../table/schema";
import { card, Picture3, useWorld } from "./TabletopScene";
import { displayType, fitLine, progress, useStyle } from "./shared";

type Draw = (to: CanvasRenderingContext2D, s: Play, seconds: number, cam: Cam, look: LookId, how: { W: number; H: number; px: number; samples: number }) => void;
let drawPlay: Draw | null = null, coming: Promise<void> | null = null;
function useActors(): boolean {
  const { delayRender, continueRender } = useDelayRender(), [, again] = useState(0), up = useWorld();
  useLayoutEffect(() => {
    if (drawPlay) return;
    const handle = delayRender("The actors are getting ready"); let live = true;
    coming ??= import("../play/picture.js").then((m) => { drawPlay = m.drawPlay as unknown as Draw; }, (e) => { console.error("The actors did not arrive.", e); coming = null; });
    void coming.then(() => live && again((n) => n + 1));
    return () => { live = false; continueRender(handle); };
  }, [delayRender, continueRender]);
  return up && !!drawPlay;
}

// Lines that shoot in from the edges. They change slowly enough for everybody's eyes.
function Rays({ W, H, turn }: { W: number; H: number; turn: number }) {
  const n = 30, far = Math.hypot(W, H) * 0.62, near = Math.min(W, H) * 0.5, at = (a: number, r: number) => `${(W / 2 + Math.cos(a) * r).toFixed(1)},${(H / 2 + Math.sin(a) * r * (H > W ? 1.35 : 0.8)).toFixed(1)}`;
  const d = Array.from({ length: n }, (_, i) => { const a = ((i + (((i * 37 + turn * 17) % 10) / 10) * 0.8) / n) * Math.PI * 2, w = 0.02 + ((i * 53 + turn * 7) % 10) * 0.0035, r = near * (0.96 + ((i * 29 + turn * 13) % 10) * 0.03); return `M${at(a, r)}L${at(a - w, far)}L${at(a + w, far)}Z`; }).join("");
  return <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}><path d={d} fill="#FFFFFF" fillOpacity={0.62} /></svg>;
}

// Two lines at most, broken where they come out most alike.
function halves(text: string): string[] {
  const w = text.split(/\s+/); if (text.length < 13 || w.length < 2) return [text];
  const cut = w.slice(1).map((_, i) => i + 1).reduce((b, i) => { const long = (k: number) => Math.max(w.slice(0, k).join(" ").length, w.slice(k).join(" ").length); return long(i) < long(b) ? i : b; }, 1);
  return [w.slice(0, cut).join(" "), w.slice(cut).join(" ")];
}

export function PlayScene({ scene }: { scene: SceneOf<"play"> }) {
  const ready = useActors(), { f, told } = useStyle(), { width: W, height: H, fps } = useVideoConfig(), frame = useCurrentFrame(), k = Math.min(W, H) / 1080, tall = H > W * 1.1;
  const look = lookOfTable(scene, told), l = looks[look], now0 = l.steps ? Math.floor((frame / fps) * l.steps + 1e-6) / l.steps : frame / fps;
  const seconds = clockOf(scene, now0, shotAt(scene, now0)), cast = castAt(scene, seconds), cam = camOf(scene, seconds, W / H), times = cutTimes(scene), i = cast.shot, shot = scene.cuts[i], from = (times[i] ?? 0) * fps;
  // Words stay clear of the edges, where a phone puts its own buttons.
  const edge = (tall ? 64 : 70) * k, top = (tall ? 190 : 60) * k, big = shot?.big.trim() ?? "", pop = progress(frame, from + 2, from + 9);
  const size = big ? fitLine(big, f, W - 2 * edge - 90 * k, (tall ? 210 : 180) * k) : 0, tag = scene.sign.trim(), shown = tag ? progress(frame, 3, 12) * (1 - progress(frame, Math.min(2.4, endOf(scene, scene.cuts[0]?.carry ? 1 : Math.min(1, Math.max(0, scene.cuts.length - 1)))) * fps - 6, Math.min(2.4, scene.durationInSeconds) * fps)) : 0, tagSize = tag ? fitLine(tag, f, W - 2 * edge - 50 * k, 46 * k) : 0;
  const said = cast.actors.find((a) => a.says && a.acting), at = said && seen(cam, headAt(said)), lines = said ? halves(said.says!) : [], start = from + 0.25 * fps, open = progress(frame, start, start + 6);
  const talk = said ? Math.min(...lines.map((x) => fitLine(x, f, W * (tall ? 0.72 : 0.36), 74 * k))) : 0;
  let bubble = null;
  if (said && at && open > 0) {
    // Beside or above the head, wherever it fits, with the tail towards it.
    const long = Math.max(...lines.map((x) => x.length)), w = Math.min(W * (tall ? 0.82 : 0.44), Math.max(150 * k, long * talk * 0.62 + 80 * k)), h = lines.length * talk * 1.12 + 48 * k, hx = at[0] * W, hy = at[1] * H;
    const least = top + (shown > 0 ? tagSize * 1.9 : 0) + (big ? size * 1.35 : 0), headTall = (0.36 * H) / (2 * Math.tan((13.5 * Math.PI) / 180) * at[2]);
    const y = Math.max(least, hy - headTall * 1.5 - h - 34 * k), x = Math.min(W - edge - w, Math.max(edge, hx - w * (hx > W / 2 ? 0.7 : 0.3))), tail = Math.min(x + w - 60 * k, Math.max(x + 60 * k, hx));
    bubble = (
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `scale(${0.6 + 0.4 * open})`, transformOrigin: `${tail}px ${y + h + 30 * k}px`, opacity: Math.min(1, open * 2) }}>
        <div style={{ position: "absolute", left: tail - 20 * k, top: y + h - 26 * k, width: 40 * k, height: 40 * k, backgroundColor: "#FFFFFF", transform: "rotate(45deg)", ...(look === "comic" ? { border: `${4 * k}px solid #111111`, boxSizing: "border-box" as const } : {}) }} />
        <div style={{ position: "absolute", left: x, top: y, width: w, height: h, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", backgroundColor: "#FFFFFF", borderRadius: Math.min(h / 2, 54 * k), boxSizing: "border-box", ...(look === "comic" ? { border: `${4 * k}px solid #111111` } : {}) }}>
          {lines.map((x, n) => <div key={n} style={{ ...displayType(f, talk), lineHeight: 1.12, color: "#17201F", whiteSpace: "nowrap" }}>{x}</div>)}
        </div>
      </div>
    );
  }
  // The card that says who this is, while the picture stands still.
  const tag2 = scene.wild && !big ? shot?.tag : undefined, up = tag2 ? progress(frame, from + stopAt * fps - 1, from + stopAt * fps + 5) : 0, nameSize = tag2 ? fitLine(tag2.who, f, W - 2 * edge - 120 * k, (tall ? 124 : 104) * k) : 0, jokeSize = tag2 ? fitLine(tag2.text, f, W - 2 * edge - 90 * k, (tall ? 62 : 52) * k) : 0;
  const mark = shot && markOf(scene, scene.cuts[beganAt(scene, i).first]), whose = mark && cast.actors.find((a) => a.name === mark.who), over = whose && seen(cam, headAt(whose)), rise = progress(frame, from + 0.42 * fps, from + 0.42 * fps + 5);
  const rays = shot && linesIn(scene, scene.cuts[beganAt(scene, i).first]);
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${l.back[0]}, ${l.floor ?? l.back[1]})`, overflow: "hidden" }}>
      {ready && <Picture3 scene={scene} seconds={seconds} look={look} paint={(to, how) => drawPlay!(to, scene, seconds, cam, look, how)} />}
      {rays && <Rays W={W} H={H} turn={Math.floor((frame / fps) * 2.5)} />}
      {over && mark && rise > 0 && <div style={{ position: "absolute", left: over[0] * W - 220 * k, top: Math.max(top + (shown > 0 ? tagSize * 1.9 : 0), over[1] * H - (0.5 * H) / (2 * Math.tan((13.5 * Math.PI) / 180) * over[2]) - 130 * k), width: 440 * k, textAlign: "center", whiteSpace: "nowrap", ...displayType(f, 130 * k), lineHeight: 1, color: "#FFE14A", WebkitTextStroke: `${18 * k}px #141414`, paintOrder: "stroke fill", opacity: Math.min(1, rise * 2), transform: `scale(${0.5 + 0.5 * rise}) rotate(${8 * Math.sin(frame / 5)}deg)` }}>{mark.text}</div>}
      {shown > 0 && <div style={{ position: "absolute", left: edge, top, padding: `${8 * k}px ${22 * k}px ${10 * k}px`, ...displayType(f, tagSize), lineHeight: 1.15, whiteSpace: "nowrap", opacity: shown, transform: `translateY(${(1 - shown) * -20 * k}px)`, ...card(look, false, k, 0) }}>{tag}</div>}
      {big && pop > 0 && (
        <div style={{ position: "absolute", left: 0, top: top + (shown > 0 ? tagSize * 1.9 : 0), width: W, display: "flex", justifyContent: "center" }}>
          <div style={{ padding: `${size * 0.05}px ${size * 0.22}px ${size * 0.09}px`, ...displayType(f, size), lineHeight: 1.1, whiteSpace: "nowrap", transform: `scale(${0.7 + 0.3 * pop}) rotate(-2deg)`, opacity: Math.min(1, pop * 2), ...card(look, true, k, 1) }}>{big}</div>
        </div>
      )}
      {tag2 && up > 0 && (
        <div style={{ position: "absolute", left: 0, top: top + (shown > 0 ? tagSize * 1.9 : 0), width: W, display: "flex", flexDirection: "column", alignItems: "center", transform: `scale(${1.5 - 0.5 * up}) rotate(-3deg)`, opacity: Math.min(1, up * 2) }}>
          <div style={{ padding: `${2 * k}px ${40 * k}px ${10 * k}px`, backgroundColor: "#FFE14A", color: "#141414", borderRadius: 14 * k, ...displayType(f, nameSize), lineHeight: 1.1, whiteSpace: "nowrap" }}>{tag2.who}</div>
          <div style={{ marginTop: -10 * k, padding: `${6 * k}px ${26 * k}px ${10 * k}px`, backgroundColor: "#141414", color: "#FFFFFF", borderRadius: 12 * k, ...displayType(f, jokeSize), lineHeight: 1.15, whiteSpace: "nowrap" }}>{tag2.text}</div>
        </div>
      )}
      {bubble}
    </AbsoluteFill>
  );
}
