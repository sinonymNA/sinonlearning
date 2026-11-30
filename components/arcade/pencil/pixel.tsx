"use client";

/* eslint-disable react-hooks/set-state-in-effect, react-hooks/immutability, react-hooks/refs */
import { useEffect, useMemo, useRef, useState } from "react";
import { usePrefs } from "../prefs";

/* eslint-disable @typescript-eslint/no-explicit-any */
export const PAL = { ink: "#17102b", deep: "#2b1a5e", cream: "#fff4d6", yellow: "#ffd23f", cyan: "#3ee6ff", pink: "#ff3d9a", lime: "#7cff4f", orange: "#ff8a1f", red: "#ff4d5a", violet: "#9b6bff" };
export const CHOICE_COLORS = [PAL.red, PAL.cyan, PAL.yellow, PAL.lime];
export const CHOICE_SHAPES = ["▲", "●", "■", "◆"];
export const LETTERS = ["A", "B", "C", "D"];

// ---------- pixel sprites: rows of characters, one character per pixel ----------
const COLORS: Record<string, string> = { k: PAL.ink, p: "#ff7aa8", P: "#d9457a", s: "#e3e9f5", S: "#8f9bb5", y: PAL.yellow, Y: "#e0a800", h: "#fff3a8", w: "#f2c48a", W: "#c98f52", g: "#4a4a63", e: "#ffffff", r: PAL.red, o: PAL.orange, c: PAL.cyan, l: PAL.lime, v: PAL.violet, m: PAL.pink, d: "#b8860b", t: "#ffffff" };

import { pennyRows, STAR, SPARK, CHECK, CROSS, CROWN, HEART, BUBBLE_TAIL, SHAPES, hPencil } from "./sprites.mjs";
export { pennyRows, STAR, SPARK, CHECK, CROSS, CROWN, HEART, BUBBLE_TAIL, SHAPES, hPencil };
export type Mood = "happy" | "wow" | "sad" | "think";

/** Draws a character grid as crisp SVG rectangles (horizontal runs are merged to keep the DOM small). */
export function Sprite({ rows, px = 4, title, className, style }: { rows: string[]; px?: number; title?: string; className?: string; style?: React.CSSProperties }) {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  const rects = useMemo(() => {
    const out: { x: number; y: number; n: number; c: string }[] = [];
    rows.forEach((row, y) => { let x = 0; while (x < row.length) { const ch = row[x]; if (ch === "." || !COLORS[ch]) { x++; continue; } let n = 1; while (row[x + n] === ch) n++; out.push({ x, y, n, c: COLORS[ch] }); x += n; } });
    return out;
  }, [rows]);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w * px} height={h * px} shapeRendering="crispEdges" className={`pp-sprite ${className ?? ""}`} style={style} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {rects.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.n} height={1} fill={r.c} />)}
    </svg>
  );
}

export function Penny({ mood = "happy", px = 5, className = "", title }: { mood?: Mood; px?: number; className?: string; title?: string }) {
  const rows = useMemo(() => pennyRows(mood), [mood]);
  return <Sprite rows={rows} px={px} className={className} title={title} />;
}

// ---------- pixel confetti: tiny squares thrown from a point, created imperatively and removed when done ----------
export function pixelBurst(x: number, y: number, { count = 36, colors = [PAL.yellow, PAL.cyan, PAL.pink, PAL.lime, PAL.orange], power = 1 }: { count?: number; colors?: string[]; power?: number } = {}) {
  if (typeof document === "undefined") return;
  const layer = document.createElement("div");
  layer.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:70;overflow:hidden";
  document.body.appendChild(layer);
  for (let i = 0; i < count; i++) {
    const s = [6, 8, 10, 12][Math.floor(Math.random() * 4)], el = document.createElement("i");
    el.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:${colors[i % colors.length]};box-shadow:inset -2px -2px 0 rgba(0,0,0,.25)`;
    layer.appendChild(el);
    const a = Math.random() * Math.PI * 2, v = (120 + Math.random() * 380) * power, dx = Math.cos(a) * v, dy = Math.sin(a) * v - 220 * power;
    el.animate([{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5}px)`, opacity: 1, offset: 0.4 }, { transform: `translate(${dx}px, ${dy + 420}px)`, opacity: 0 }], { duration: 1100 + Math.random() * 700, easing: "cubic-bezier(.2,.6,.4,1)", fill: "forwards" });
  }
  setTimeout(() => layer.remove(), 2100);
}
export function burstFromElement(el: Element | null, opts?: Parameters<typeof pixelBurst>[2]) { if (!el) return pixelBurst(window.innerWidth / 2, window.innerHeight / 2, opts); const r = el.getBoundingClientRect(); pixelBurst(r.left + r.width / 2, r.top + r.height / 2, opts); }

// ---------- text that types itself ----------
export function Typewriter({ text, speed = 16, className = "", onDone }: { text: string; speed?: number; className?: string; onDone?: () => void }) {
  const { prefs } = usePrefs();
  const [n, setN] = useState(prefs.calm ? text.length : 0);
  const done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    if (prefs.calm) { setN(text.length); return; }
    setN(0); let i = 0;
    const t = setInterval(() => { i += 1 + Math.floor(text.length / 220); if (i >= text.length) { setN(text.length); clearInterval(t); done.current?.(); } else setN(i); }, speed);
    return () => clearInterval(t);
  }, [text, speed, prefs.calm]);
  return (<span className={className}><span className="sr-only">{text}</span><span aria-hidden>{text.slice(0, n)}{n < text.length ? <i className="pp-cursor" /> : null}</span></span>);
}

// ---------- a number that counts up in whole steps ----------
export function CountUp({ value, ms = 700 }: { value: number; ms?: number }) {
  const { prefs } = usePrefs();
  const [v, setV] = useState(prefs.calm ? value : 0), from = useRef(0);
  useEffect(() => {
    if (prefs.calm) { setV(value); return; }
    const start = from.current, t0 = performance.now(); let raf = 0;
    const tick = (now: number) => { const k = Math.min(1, (now - t0) / ms); setV(Math.round(start + (value - start) * (1 - (1 - k) * (1 - k)))); if (k < 1) raf = requestAnimationFrame(tick); else from.current = value; };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [value, ms, prefs.calm]);
  return <>{v}</>;
}

// ---------- full-screen "pass the pencil" wipe when the lesson moves to a new stage ----------
export const STAGE_STYLE: Record<string, { label: string; sub: string; bg: string; fg: string }> = {
  ido: { label: "I DO", sub: "Watch how I think it through", bg: PAL.pink, fg: "#fff" },
  we: { label: "WE DO", sub: "Let's work it out together", bg: PAL.cyan, fg: PAL.ink },
  you: { label: "YOU DO", sub: "Now it's your turn", bg: PAL.lime, fg: PAL.ink },
  wrap: { label: "NICE WORK", sub: "Here is how the class did", bg: PAL.yellow, fg: PAL.ink },
};
const H_PENCIL = hPencil();
export function StageSlam({ stageKey, stage, title }: { stageKey: string; stage: string; title?: string }) {
  const { prefs } = usePrefs();
  const [show, setShow] = useState<string | null>(null);
  useEffect(() => { if (prefs.calm) return; setShow(stageKey); const t = setTimeout(() => setShow(null), 1900); return () => clearTimeout(t); }, [stageKey, prefs.calm]);
  const st = STAGE_STYLE[stage] ?? STAGE_STYLE.ido;
  if (!show) return null;
  return (
    <div className="pp-slam" aria-hidden key={show}>
      <i className="pp-slam-bar b1" style={{ background: st.bg }} /><i className="pp-slam-bar b2" style={{ background: PAL.ink }} /><i className="pp-slam-bar b3" style={{ background: st.bg }} />
      <div className="pp-slam-pencil"><Sprite rows={H_PENCIL} px={9} /></div>
      <div className="pp-slam-text" style={{ color: st.fg }}><div className="pp-slam-label" style={{ textShadow: `0 8px 0 ${PAL.ink}, 8px 8px 0 ${PAL.ink}, 8px 0 0 ${PAL.ink}` }}>{st.label}</div><div className="pp-slam-sub">{title || st.sub}</div></div>
    </div>
  );
}
