// Weather, dirt and light laid over a whole scene, and television static.
// Every speck is placed from the frame number, so the export matches the preview.
import { useId } from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";
import type { Effect } from "../schema";
import { dice, fill, progress, smooth, useStyle } from "./shared";

const dot = (x: number, y: number, r: number) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-r * 2).toFixed(1)} 0`;
const wrap = (v: number, size: number) => ((v % size) + size) % size;

// Snow on an untuned set. Two still textures, moved and flipped every frame.
export function Static({ opacity = 1 }: { opacity?: number }) {
  const frame = useCurrentFrame();
  const roll = dice(frame + 3);
  const x = roll() * -25, y = roll() * -25, fx = roll() > 0.5 ? 1 : -1, fy = roll() > 0.5 ? 1 : -1;
  const band = ((frame * 2.3) % 130) - 25;
  return (
    <div style={{ ...fill, overflow: "hidden", opacity, backgroundColor: "#1A1D1C" }}>
      {[1, 2].map((n) => (
        <Img key={n} src={`/studio/static-${n}.webp`} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: "130%", height: "130%", maxWidth: "none", objectFit: "cover", opacity: frame % 2 === n - 1 ? 1 : 0, transform: `scale(${fx}, ${fy})` }} />
      ))}
      <div style={{ position: "absolute", left: 0, width: "100%", top: `${band}%`, height: "16%", backgroundColor: "#FFFFFF", opacity: 0.13 }} />
    </div>
  );
}

export function ScanLines({ w, h, gap = 5, opacity = 0.2 }: { w: number; h: number; gap?: number; opacity?: number }) {
  let d = "";
  for (let y = gap / 2; y < h; y += gap) d += `M0 ${y.toFixed(1)}H${w}`;
  return <path d={d} stroke="#000804" strokeOpacity={opacity} strokeWidth={gap * 0.42} />;
}

// Scratches, hairs and blinks of an old print.
export function FilmDirt() {
  const frame = useCurrentFrame();
  const { width: w, height: h } = useVideoConfig();
  const slow = dice(Math.floor(frame / 9) + 40), fast = dice(Math.floor(frame / 2) + 90);
  const lines = Array.from({ length: 3 }, () => ({ x: slow() * w, on: slow() > 0.4 }));
  let specks = "";
  for (let i = 0; i < 9; i++) specks += dot(fast() * w, fast() * h, 1.5 + fast() * 5);
  const hx = fast() * w, hy = fast() * h, hair = fast() > 0.6;
  return (
    <>
      <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
        {lines.map((l, i) => l.on && <path key={i} d={`M${l.x + fast() * 5} 0L${l.x + fast() * 5} ${h}`} stroke={i ? "#FFFFFF" : "#0A0A08"} strokeOpacity={0.3} strokeWidth={i ? 1.6 : 3} />)}
        <path d={specks} fill="#0A0A08" fillOpacity={0.55} />
        {hair && <path d={`M${hx} ${hy}q${40 - fast() * 80} ${20 + fast() * 40} ${fast() * 90} ${fast() * 80}`} fill="none" stroke="#0A0A08" strokeOpacity={0.6} strokeWidth={3} />}
      </svg>
      <AbsoluteFill style={{ backgroundColor: "#0A0803", opacity: fast() * 0.09 }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(20,12,2,0) 50%, rgba(20,12,2,0.62) 100%)" }} />
    </>
  );
}

function Vhs() {
  const frame = useCurrentFrame();
  const { width: w, height: h, fps } = useVideoConfig();
  const roll = dice(Math.floor(frame / 2) + 7);
  const s = Math.min(w, h) / 1080, sec = Math.floor(frame / fps);
  const y = h * (0.86 + 0.06 * Math.sin(frame / 17));
  return (
    <>
      <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
        <ScanLines w={w} h={h} gap={5} opacity={0.17} />
        {Array.from({ length: 5 }, (_, i) => <rect key={i} x={roll() * w * 0.7} y={roll() * h} width={w * (0.1 + roll() * 0.5)} height={2 + roll() * 4} fill={i % 2 ? "#FF4F7B" : "#46E6FF"} fillOpacity={0.35} />)}
      </svg>
      <div style={{ position: "absolute", left: roll() * -20, top: y, width: w + 40, height: h * 0.045, overflow: "hidden", opacity: 0.62 }}><Static /></div>
      <div style={{ position: "absolute", left: 70 * s, top: 62 * s, fontFamily: '"Studio Press", monospace', fontSize: 34 * s, lineHeight: 1.5, color: "#FFFFFF", opacity: 0.92 }}>
        PLAY &gt;<br />SP 0:{String(Math.floor(sec / 60)).padStart(2, "0")}:{String(sec % 60).padStart(2, "0")}
      </div>
    </>
  );
}

// Things that fall, drift or rise. `t` is in seconds.
function Particles({ kind, behind }: { behind?: boolean; kind: Exclude<Effect, "film" | "vhs" | "spotlight" | "shake"> }) {
  const { t: theme } = useStyle();
  const id = useId();
  const frame = useCurrentFrame();
  const { width: w, height: h, fps } = useVideoConfig();
  const t = frame / fps + 4, s = Math.min(w, h) / 1080;
  const count = Math.round(({ dust: 46, snow: 150, rain: 210, embers: 110, smoke: 9, confetti: 90, money: 26 } as const)[kind] * Math.max(1, (w * h) / 2_073_600));
  const roll = dice({ dust: 3, snow: 5, rain: 8, embers: 13, smoke: 21, confetti: 34, money: 55 }[kind]);
  const bits = Array.from({ length: count }, () => ({ x: roll(), y: roll(), v: roll(), z: roll(), a: roll() * 6.28 }));
  const svg = { width: w, height: h, style: { position: "absolute", left: 0, top: 0 } as const };
  if (kind === "smoke")
    return (
      <svg {...svg}>
        <defs><radialGradient id={id}><stop offset="0%" stopColor="#DDE7E1" stopOpacity={0.3} /><stop offset="100%" stopColor="#DDE7E1" stopOpacity={0} /></radialGradient></defs>
        {bits.map((b, i) => <circle key={i} cx={wrap(b.x * w * 1.6 + t * (18 + b.v * 34), w * 1.6) - w * 0.3} cy={h * (0.45 + b.y * 0.6) + Math.sin(t * 0.4 + b.a) * 30} r={h * (0.26 + b.z * 0.26)} fill={`url(#${id})`} />)}
      </svg>
    );
  if (kind === "money" || kind === "confetti") {
    const colours = [theme.accent, "#FFFFFF", theme.highlight, "#FF5A4E", "#FFC94A"];
    return (
      <svg {...svg}>
        {bits.map((b, i) => {
          const big = kind === "money", size = (big ? 62 + b.z * 50 : 13 + b.z * 15) * s;
          const y = wrap(b.y * h * 1.3 + t * (big ? 130 + b.v * 130 : 210 + b.v * 230) * s, h * 1.3) - h * 0.15;
          // In front of a picture, banknotes keep to the two sides.
          const across = big && !behind ? (b.x < 0.5 ? b.x * 0.36 : 1 - (1 - b.x) * 0.36) : b.x;
          const x = across * w + Math.sin(t * (1 + b.v) + b.a) * (big && !behind ? 26 : 40) * s;
          const turn = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((t * (40 + b.v * 90) + b.a * 57) % 360).toFixed(1)}) scale(1 ${(0.18 + 0.82 * Math.abs(Math.cos(t * (2 + b.z * 2) + b.a))).toFixed(3)})`;
          if (!big) return <rect key={i} transform={turn} x={-size / 2} y={-size / 3} width={size} height={size * 0.66} fill={colours[i % colours.length]} />;
          return (
            <g key={i} transform={turn}>
              <rect x={-size} y={-size * 0.46} width={size * 2} height={size * 0.92} rx={4} fill="#BFE8CB" stroke="#1E6B45" strokeWidth={3} />
              <rect x={-size * 0.88} y={-size * 0.34} width={size * 1.76} height={size * 0.68} fill="none" stroke="#1E6B45" strokeWidth={2} />
              <circle r={size * 0.24} fill="#1E6B45" />
              <path d={`M${-size * 0.72} 0h${size * 0.3}M${size * 0.42} 0h${size * 0.3}`} stroke="#1E6B45" strokeWidth={5} />
            </g>
          );
        })}
      </svg>
    );
  }
  if (kind === "embers") {
    return (
      <svg {...svg}>
        {bits.map((b, i) => {
          const life = wrap(b.y + t * (0.12 + b.v * 0.16), 1);
          return <circle key={i} cx={b.x * w + Math.sin(t * 1.7 + b.a) * 46 * s} cy={h * (1.04 - life * 1.1)} r={(3 + b.z * 8) * s} fill={i % 3 ? "#FF8B2B" : "#FFD27A"} fillOpacity={(1 - life) * (0.6 + 0.4 * Math.sin(t * 9 + b.a))} />;
        })}
      </svg>
    );
  }
  let near = "", far = "";
  for (const b of bits) {
    if (kind === "rain") {
      const v = (1500 + b.v * 900) * s, len = (46 + b.z * 60) * s;
      const y = wrap(b.y * h * 1.2 + t * v, h * 1.2) - h * 0.1, x = wrap(b.x * w * 1.2 - t * v * 0.16, w * 1.2) - w * 0.1;
      const d = `M${x.toFixed(1)} ${y.toFixed(1)}l${(-len * 0.16).toFixed(1)} ${len.toFixed(1)}`;
      if (b.z > 0.5) near += d; else far += d;
    } else {
      const snow = kind === "snow";
      const y = snow ? wrap(b.y * h * 1.1 + t * (60 + b.z * 150) * s, h * 1.1) - h * 0.05 : wrap(b.y * h + Math.sin(t * 0.5 + b.a) * 60 - t * 14, h);
      const x = wrap(b.x * w + (snow ? Math.sin(t * 0.9 + b.a) * 50 * s : t * (10 + b.v * 22)), w);
      const d = dot(x, y, (snow ? 2.5 + b.z * 8.5 : 1.5 + b.z * 4) * s);
      if (b.z > 0.5) near += d; else far += d;
    }
  }
  return (
    <svg {...svg}>
      {kind === "rain" ? (
        <><path d={far} stroke="#CFE6F2" strokeOpacity={0.42} strokeWidth={2.6 * s} /><path d={near} stroke="#E6F3FA" strokeOpacity={0.7} strokeWidth={4.2 * s} /></>
      ) : (
        <><path d={far} fill="#FFFFFF" fillOpacity={kind === "snow" ? 0.55 : 0.2} /><path d={near} fill="#FFFFFF" fillOpacity={kind === "snow" ? 0.92 : 0.4} /></>
      )}
    </svg>
  );
}

function Spotlight() {
  const id = useId();
  const frame = useCurrentFrame();
  const { width: w, height: h, fps } = useVideoConfig();
  // It searches, settles in the middle, then opens up so nothing stays hidden.
  const t = frame / fps, find = Math.exp(-t * 1.5), open = progress(frame, fps * 1.3, fps * 2.3, smooth);
  const x = w * (0.5 + Math.sin(t * 2.6 + 1) * 0.42 * find + Math.sin(t * 0.6) * 0.02), y = h * (0.45 + Math.cos(t * 2.1) * 0.3 * find);
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={x} cy={y} r={Math.max(w, h) * (0.36 + open * 0.5)}>
          <stop offset="0%" stopColor="#000A05" stopOpacity={0} /><stop offset="68%" stopColor="#000A05" stopOpacity={0.05} /><stop offset="84%" stopColor="#000A05" stopOpacity={0.86} /><stop offset="100%" stopColor="#000A05" stopOpacity={0.9} />
        </radialGradient>
      </defs>
      <rect width={w} height={h} fill={`url(#${id})`} />
    </svg>
  );
}

export function Effects({ list, behind }: { list: Effect[]; behind?: boolean }) {
  return list.map((e) => (e === "film" ? <FilmDirt key={e} /> : e === "vhs" ? <Vhs key={e} /> : e === "spotlight" ? <Spotlight key={e} /> : e === "shake" ? null : <Particles key={e} kind={e} behind={behind} />));
}

// How the picture itself moves: an unsteady hand, or film slipping in its gate.
export function useJolt(list: Effect[]): string | undefined {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  if (list.includes("shake")) return `translate(${(Math.sin(t * 31) * 7 + Math.sin(t * 17.3) * 6).toFixed(1)}px, ${(Math.cos(t * 27) * 7 + Math.sin(t * 13) * 5).toFixed(1)}px) rotate(${(Math.sin(t * 19) * 0.35).toFixed(3)}deg) scale(1.03)`;
  if (list.includes("film")) {
    const roll = dice(Math.floor(frame / 3) + 60);
    return `translate(${(roll() * 3).toFixed(1)}px, ${(roll() * 5 - 2.5).toFixed(1)}px) scale(1.008)`;
  }
  return undefined;
}
