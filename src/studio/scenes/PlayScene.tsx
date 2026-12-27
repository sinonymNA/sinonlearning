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

// What a lesson puts on the board: the name of a part, a new word, or what leads to what.
const CHAPTER = 2.6;
function Board({ scene, W, H, k, tall, top, edge }: { scene: Play; W: number; H: number; k: number; tall: boolean; top: number; edge: number }) {
  const { f } = useStyle(), frame = useCurrentFrame(), { fps } = useVideoConfig(), dark = "#141414", light = "#FFFFFF", sun = "#FFE14A", wide = W - 2 * edge;
  const box = { borderRadius: 18 * k, boxShadow: `0 ${8 * k}px ${22 * k}px rgba(10,6,2,0.28)` };
  if (scene.word) {
    const { term, means } = scene.word, up = progress(frame, 0.2 * fps, 0.2 * fps + 8), a = fitLine(term, f, wide * (tall ? 0.8 : 0.4), (tall ? 84 : 72) * k), w = Math.min(wide, (tall ? 940 : 1300) * k), rows = means.length > (tall ? 34 : 52) ? 2 : 1, parts = rows > 1 ? halves(means) : [means], b = Math.min(...parts.map((x) => fitLine(x, f, w - 70 * k, (tall ? 56 : 50) * k)));
    return <div data-board="word" style={{ position: "absolute", left: 0, top, width: W, display: "flex", flexDirection: "column", alignItems: "center", opacity: Math.min(1, up * 2), transform: `translateY(${(1 - up) * -40 * k}px)` }}>
      <div style={{ ...displayType(f, a), lineHeight: 1.1, whiteSpace: "nowrap", backgroundColor: sun, color: dark, padding: `${4 * k}px ${34 * k}px ${10 * k}px`, borderRadius: 18 * k, zIndex: 1 }}>{term}</div>
      <div style={{ ...box, marginTop: -8 * k, backgroundColor: light, color: dark, padding: `${18 * k}px ${35 * k}px ${16 * k}px`, textAlign: "center" }}>{parts.map((x, i) => <div key={i} style={{ ...displayType(f, b), lineHeight: 1.18, whiteSpace: "nowrap" }}>{x}</div>)}</div>
    </div>;
  }
  if (scene.steps.length) {
    // Each step arrives while it is being said, and the newest one is the bright one.
    const n = scene.steps.length, each = (scene.durationInSeconds * 0.86) / n, gap = 72 * k, w = tall ? wide * 0.86 : (Math.min(wide, 1760 * k) - gap * (n - 1)) / n, now = Math.min(n - 1, Math.floor(frame / fps / each)), parts = scene.steps.map((x) => (tall ? [x] : halves(x))), size = Math.min(...parts.flatMap((p) => p.map((x) => fitLine(x, f, w - 44 * k, (tall ? 58 : 50) * k)))), h = tall ? size * 1.7 : size * 2.9;
    return <div data-board="steps" style={{ position: "absolute", left: 0, top, width: W, display: "flex", flexDirection: tall ? "column" : "row", alignItems: "center", justifyContent: "center", gap: tall ? 34 * k : gap }}>
      {parts.map((p, i) => { const up = progress(frame, (i * each + 0.1) * fps, (i * each + 0.1) * fps + 7), lit = i === now; return (
        <div key={i} style={{ ...box, position: "relative", flexShrink: 0, width: w, height: h, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", backgroundColor: lit ? sun : light, color: dark, opacity: Math.min(1, up * 2), transform: `scale(${0.7 + 0.3 * up})` }}>
          {p.map((x, j) => <div key={j} style={{ ...displayType(f, size), lineHeight: 1.14, whiteSpace: "nowrap" }}>{x}</div>)}
          {i > 0 && <svg width={56 * k} height={56 * k} viewBox="0 0 44 44" style={{ position: "absolute", ...(tall ? { left: w / 2 - 28 * k, top: -45 * k } : { left: -64 * k, top: h / 2 - 28 * k }) }}><path d={tall ? "M6 12L22 34L38 12Z" : "M12 6L34 22L12 38Z"} fill={light} stroke={dark} strokeWidth={4} strokeLinejoin="round" /></svg>}
        </div>); })}
    </div>;
  }
  const up = progress(frame, 2, 10) * (1 - progress(frame, CHAPTER * fps - 7, CHAPTER * fps)), size = fitLine(scene.chapter, f, wide - 100 * k, (tall ? 84 : 92) * k);
  return up > 0 ? <div data-board="chapter" style={{ position: "absolute", left: 0, top: tall ? H * 0.2 : H * 0.12, width: W, display: "flex", justifyContent: "center" }}><div style={{ ...box, ...displayType(f, size), lineHeight: 1.15, whiteSpace: "nowrap", backgroundColor: dark, color: sun, padding: `${16 * k}px ${50 * k}px ${22 * k}px`, opacity: Math.min(1, up * 2), transform: `scale(${0.8 + 0.2 * up})` }}>{scene.chapter}</div></div> : null;
}

export function PlayScene({ scene }: { scene: SceneOf<"play"> }) {
  const ready = useActors(), { f, told } = useStyle(), { width: W, height: H, fps } = useVideoConfig(), frame = useCurrentFrame(), k = Math.min(W, H) / 1080, tall = H > W * 1.1;
  const look = lookOfTable(scene, told), l = looks[look], now0 = l.steps ? Math.floor((frame / fps) * l.steps + 1e-6) / l.steps : frame / fps;
  const seconds = clockOf(scene, now0, shotAt(scene, now0)), cast = castAt(scene, seconds), cam = camOf(scene, seconds, W / H), times = cutTimes(scene), i = cast.shot, shot = scene.cuts[i], from = (times[i] ?? 0) * fps;
  // Words stay clear of the edges, where a phone puts its own buttons.
  const edge = (tall ? 64 : 70) * k, top = (tall ? 190 : 60) * k, big = (scene.word || scene.steps.length ? "" : shot?.big.trim()) ?? "", pop = progress(frame, from + 2, from + 9);
  const size = big ? fitLine(big, f, W - 2 * edge - 90 * k, (tall ? 210 : W > H * 1.2 ? 140 : 180) * k) : 0, tag = scene.word || scene.steps.length ? "" : scene.sign.trim(), shown = tag ? progress(frame, 3, 12) * (1 - progress(frame, Math.min(2.4, endOf(scene, scene.cuts[0]?.carry ? 1 : Math.min(1, Math.max(0, scene.cuts.length - 1)))) * fps - 6, Math.min(2.4, scene.durationInSeconds) * fps)) : 0, tagSize = tag ? fitLine(tag, f, W - 2 * edge - 50 * k, 46 * k) : 0;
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
  const board = !!(scene.chapter || scene.word || scene.steps.length), tag2 = scene.wild && !big && !board ? shot?.tag : undefined, up = tag2 ? progress(frame, from + stopAt * fps - 1, from + stopAt * fps + 5) : 0, nameSize = tag2 ? fitLine(tag2.who, f, W - 2 * edge - 120 * k, (tall ? 124 : 104) * k) : 0, jokeSize = tag2 ? fitLine(tag2.text, f, W - 2 * edge - 90 * k, (tall ? 62 : 52) * k) : 0;
  const mark = shot && !board && markOf(scene, scene.cuts[beganAt(scene, i).first]), whose = mark && cast.actors.find((a) => a.name === mark.who), over = whose && seen(cam, headAt(whose)), rise = progress(frame, from + 0.42 * fps, from + 0.42 * fps + 5);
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
      {board && <Board scene={scene} W={W} H={H} k={k} tall={tall} top={top} edge={edge} />}
    </AbsoluteFill>
  );
}
