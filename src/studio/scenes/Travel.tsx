// How one scene gives way to the next. The arriving scene is drawn over the
// leaving one, which stays on, frozen, until the move is over.
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from "remotion";
import type { Transition } from "../schema";
import { Static } from "./Effects";
import { dice, progress, smooth, useStyle } from "./shared";

// "flow" is one continuous camera move from map to map.
export type Arrival = Exclude<Transition, "auto"> | "flow";
export const stays = (a: Arrival) => a !== "cut" && a !== "flow";
const lengths: Partial<Record<Arrival, number>> = { static: 0.7, film: 0.75, burn: 1.1, ink: 0.8, flash: 0.45, clock: 0.8, curtain: 1.3, glitch: 0.5, page: 0.95, walk: 1.25 };
export const spanOf = (a: Arrival, fps: number) => Math.round(fps * (lengths[a] ?? 0.6));

// A closed ragged ring around the middle, for burns and ink.
function blob(w: number, h: number, r: number, rough: number, seed: number) {
  const roll = dice(seed), n = 132;
  const a = roll() * 6, b = roll() * 6, c = roll() * 6;
  return Array.from({ length: n }, (_, i): [number, number] => {
    const th = (i / n) * Math.PI * 2;
    const k = 1 + 0.2 * Math.sin(th * 3 + a) + 0.12 * Math.sin(th * 5 + b) + 0.07 * Math.sin(th * 11 + c) + (roll() - 0.5) * rough;
    return [w * 0.52 + Math.cos(th) * r * k, h * 0.48 + Math.sin(th) * r * k];
  });
}
const polygon = (pts: [number, number][]) => `polygon(${pts.map(([x, y]) => `${x.toFixed(0)}px ${y.toFixed(0)}px`).join(",")})`;
const line = (pts: [number, number][]) => "M" + pts.map(([x, y]) => `${x.toFixed(0)} ${y.toFixed(0)}`).join("L");

function Curtain({ w, h, shut }: { w: number; h: number; shut: number }) {
  const folds = 9, wide = (w / 2) * 1.04 * shut;
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      {[0, 1].map((side) => (
        <g key={side} transform={side ? `translate(${w} 0) scale(-1 1)` : undefined}>
          <rect width={wide} height={h} fill="#A3141F" />
          {Array.from({ length: folds }, (_, i) => {
            const x = (i / folds) * wide, f = wide / folds;
            return <path key={i} d={`M${x} 0h${f * 0.42}Q${x + f * 0.5} ${h / 2} ${x + f * 0.42} ${h}h${-f * 0.42}Z`} fill={i % 2 ? "#C62531" : "#74101A"} fillOpacity={0.75} />;
          })}
          <rect y={h - 46} width={wide} height={16} fill="#F2C14E" />
          <path d={`M${wide} 0V${h}`} stroke="#4E0910" strokeWidth={10} />
        </g>
      ))}
    </svg>
  );
}

const PIER = 0.13; // the pier between two walls, as a part of the frame's width
function Pier({ x, w, h }: { x: number; w: number; h: number }) {
  const { t } = useStyle();
  const foot = h * 0.1, band = (a: number, b: number, fill: string, o = 1) => <rect x={x + w * a} width={w * (b - a)} height={h} fill={fill} fillOpacity={o} />;
  return (
    <g>
      <rect x={x - w * 0.5} width={w * 0.5} height={h} fill="#000000" fillOpacity={0.22} />
      <rect x={x + w} width={w * 0.5} height={h} fill="#000000" fillOpacity={0.22} />
      {band(0, 1, t.world === "museum" ? "#1E4350" : t.landSide)}
      {band(0, 0.1, "#FFFFFF", 0.14)}
      {band(0.1, 0.2, "#000000", 0.2)}
      {band(0.2, 0.8, "#FFFFFF", 0.05)}
      {band(0.8, 0.9, "#FFFFFF", 0.1)}
      {band(0.9, 1, "#000000", 0.28)}
      <rect x={x - w * 0.07} y={h - foot} width={w * 1.14} height={foot} fill="#3A2415" />
      <rect x={x - w * 0.07} y={h - foot} width={w * 1.14} height={foot * 0.14} fill="#7A5232" />
      <rect x={x - w * 0.05} y={h * 0.03} width={w * 1.1} height={h * 0.012} fill="#C79A46" />
    </g>
  );
}

export function Travel({ arrive, leave, length, span, leaveSpan, children }: { arrive: Arrival; leave: Arrival; length: number; span: number; leaveSpan: number; children: ReactNode }) {
  const { t } = useStyle();
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const inn = progress(frame, 0, span, smooth), out = stays(leave) ? progress(frame, length, length + leaveSpan, smooth) : 0;
  const even = Math.min(1, frame / span); // the same journey at a steady pace
  const style: CSSProperties = {};
  const full = { width, height, style: { position: "absolute", left: 0, top: 0 } as const };
  let over: ReactNode = null;
  if (inn < 1) {
    if (arrive === "fade") style.opacity = inn;
    if (arrive === "push") style.transform = `translateX(${(1 - inn) * 100}%)`;
    if (arrive === "zoom") {
      style.opacity = Math.min(1, inn * 1.8);
      style.transform = `scale(${1.3 - inn * 0.3})`;
    }
    if (arrive === "iris") style.clipPath = `circle(${inn * Math.hypot(width, height) * 0.52}px at 50% 50%)`;
    if (arrive === "wipe") {
      const lean = height * 0.22, edge = -lean - 260 + inn * (width + lean * 2 + 520);
      const bar = (from: number, wide: number) => `M${edge + from + lean} 0h${wide}L${edge + from + wide - lean} ${height}h${-wide}Z`;
      style.clipPath = `polygon(0 0,${edge + lean}px 0,${edge - lean}px ${height}px,0 ${height}px)`;
      over = (
        <svg {...full}>
          <path d={bar(-2, 90)} fill={t.accent} />
          <path d={bar(86, 60)} fill="#FFFFFF" />
          <path d={bar(144, 110)} fill={t.highlight} />
        </svg>
      );
    }
    if (arrive === "paper") {
      const roll = dice(21), y = height + 90 - inn * (height + 200);
      const jag = Array.from({ length: 34 }, (_, i) => [(i / 33) * width, y + roll() * 34] as const);
      style.clipPath = `polygon(${jag.map(([a, b]) => `${a.toFixed(0)}px ${b.toFixed(0)}px`).join(",")},${width}px ${height + 200}px,0 ${height + 200}px)`;
      const lip = jag.map(([a, b]) => `${a.toFixed(0)} ${(b - 26 - roll() * 22).toFixed(0)}`);
      over = (
        <svg {...full}>
          <path d={`M${lip.join("L")}L${[...jag].reverse().map(([a, b]) => `${a.toFixed(0)} ${b.toFixed(0)}`).join("L")}Z`} fill={t.world ? t.card : "#FFFFFF"} />
        </svg>
      );
    }
    if (arrive === "static") {
      style.opacity = even < 0.5 ? 0 : 1;
      over = <Static opacity={Math.min(1, even * 6, (1 - even) * 3)} />;
    }
    if (arrive === "flash") {
      style.opacity = even < 0.2 ? 0 : 1;
      over = <AbsoluteFill style={{ backgroundColor: "#FFFFFF", opacity: even < 0.2 ? even * 5 : (1 - even) / 0.8 }} />;
    }
    if (arrive === "curtain") {
      style.opacity = even < 0.5 ? 0 : 1;
      const shut = even < 0.5 ? smooth(Math.min(1, even / 0.42)) : 1 - smooth(Math.max(0, (even - 0.58) / 0.42));
      over = <Curtain w={width} h={height} shut={shut} />;
    }
    if (arrive === "film") {
      const gap = 0.07;
      style.transform = `translateY(${(1 - inn) * (1 + gap) * 100}%)`;
      const show = Math.sin(Math.PI * Math.min(1, inn)) ** 0.4, side = Math.min(width, height) * 0.085 * show, hole = height / 9;
      const slip = ((1 - inn) * (1 + gap) * height) % hole;
      over = (
        <svg {...full}>
          <rect y={((1 - inn) * (1 + gap) - gap) * height} width={width} height={gap * height} fill="#0B0C0B" />
          {[0, width - side].map((x) => (
            <g key={x}>
              <rect x={x} width={side} height={height} fill="#0B0C0B" />
              {Array.from({ length: 11 }, (_, i) => <rect key={i} x={x + side * 0.27} y={(i - 1) * hole + slip + hole * 0.25} width={side * 0.46} height={hole * 0.5} rx={8} fill="#F4F1E4" />)}
            </g>
          ))}
        </svg>
      );
    }
    if (arrive === "burn" || arrive === "ink") {
      const ink = arrive === "ink", grown = ink ? inn : even ** 1.7;
      const ring = blob(width, height, grown * Math.hypot(width, height) * 0.86, ink ? 0.02 : 0.1, ink ? 9 : 31);
      style.clipPath = polygon(ring);
      const d = line(ring) + "Z";
      over = ink ? (
        <svg {...full}><path d={d} fill="none" stroke="#071F17" strokeWidth={52} strokeLinejoin="round" /></svg>
      ) : (
        <svg {...full}>
          <path d={d} fill="none" stroke="#120702" strokeWidth={104} strokeOpacity={0.5} strokeLinejoin="round" />
          <path d={d} fill="none" stroke="#1C0A02" strokeWidth={58} strokeLinejoin="round" />
          <path d={d} fill="none" stroke="#FF7A18" strokeWidth={24} strokeLinejoin="round" />
          <path d={d} fill="none" stroke="#FFE3A0" strokeWidth={9} strokeLinejoin="round" />
        </svg>
      );
    }
    if (arrive === "walk") {
      const x = (1 - inn) * (1 + PIER) * width;
      style.transform = `translateX(${x}px)`;
      over = <svg {...full}><Pier x={x - PIER * width} w={PIER * width} h={height} /></svg>;
    }
    if (arrive === "page") {
      // The old page folds over from the right; its back shows as it goes.
      const lean = height * 0.09 * Math.sin(Math.PI * inn), fold = width - inn * width * 1.08, back = Math.min(width * 0.62, (width - fold) * 0.72);
      const [top, foot] = [fold + lean, fold - lean];
      style.clipPath = `polygon(${top.toFixed(0)}px 0,${width + 9}px 0,${width + 9}px ${height}px,${foot.toFixed(0)}px ${height}px)`;
      const flap = `polygon(${top.toFixed(0)}px 0,${foot.toFixed(0)}px ${height}px,${(foot - back).toFixed(0)}px ${height}px,${(top - back * 1.06).toFixed(0)}px 0)`;
      const strip = (from: number, to: number) => `M${top + from} 0L${foot + from} ${height}L${foot + to} ${height}L${top + to} 0Z`;
      over = (
        <AbsoluteFill>
          <svg {...full}>
            {[90, 60, 34, 14].map((d) => <path key={d} d={strip(-2, d)} fill="#1A0D04" fillOpacity={0.13} />)}
            {[70, 44, 20].map((d) => <path key={d} d={strip(-back - d, -back + 2)} fill="#1A0D04" fillOpacity={0.12} />)}
          </svg>
          <AbsoluteFill style={{ clipPath: flap, backgroundColor: "#E3CFA2" }}>
            <Img src="/studio/worlds/paper.webp" style={{ position: "absolute", left: 0, top: 0, width, height, objectFit: "cover", opacity: 0.8 }} />
            <svg {...full}>
              {[0.05, 0.11, 0.19, 0.3].map((k) => <path key={k} d={strip(-back * k, 0)} fill="#2A1606" fillOpacity={0.11} />)}
              <path d={strip(-back * 0.62, -back * 0.42)} fill="#FFFFFF" fillOpacity={0.16} />
              <path d={strip(-back * 1.1, -back * 0.9)} fill="#2A1606" fillOpacity={0.1} />
            </svg>
          </AbsoluteFill>
        </AbsoluteFill>
      );
    }
    if (arrive === "clock") {
      const r = Math.hypot(width, height), turn = inn * Math.PI * 2, cx = width / 2, cy = height / 2;
      const at = (a: number): [number, number] => [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
      style.clipPath = polygon([[cx, cy], ...Array.from({ length: 33 }, (_, i) => at((i / 32) * turn))]);
      const [hx, hy] = at(turn);
      over = (
        <svg {...full}>
          <path d={`M${cx} ${cy}V${-r}M${cx} ${cy}L${hx} ${hy}`} stroke={t.accent} strokeWidth={14} />
          <circle cx={cx} cy={cy} r={26} fill={t.accent} />
        </svg>
      );
    }
    if (arrive === "blinds") {
      // One comb-shaped outline: a slat opens in each of nine columns.
      const n = 9, wide = width / n, pts: [number, number][] = [[0, 0]];
      for (let i = 0; i < n; i++) {
        const own = Math.min(1, Math.max(0, inn * 1.6 - (i / n) * 0.6));
        pts.push([i * wide, 0], [i * wide, height], [(i + own) * wide, height], [(i + own) * wide, 0]);
      }
      style.clipPath = polygon(pts);
    }
    if (arrive === "glitch") {
      const roll = dice(Math.floor(frame / 2) + 17);
      style.opacity = even > 0.66 || roll() < even ? 1 : 0;
      style.transform = `translateX(${((roll() - 0.5) * 120 * (1 - even)).toFixed(0)}px)`;
      over = (
        <svg {...full}>
          {Array.from({ length: 12 }, (_, i) => <rect key={i} x={(roll() - 0.3) * width} y={roll() * height} width={roll() * width * 0.8} height={6 + roll() * height * 0.05} fill={["#FF2E63", "#25F4EE", "#FFFFFF", t.accent][i % 4]} fillOpacity={(1 - even) * 0.8} />)}
        </svg>
      );
    }
  }
  const leaving: CSSProperties = {};
  if (out > 0) {
    if (leave === "push") leaving.transform = `translateX(${out * -100}%)`;
    if (leave === "walk") leaving.transform = `translateX(${-out * (1 + PIER) * 100}%)`;
    if (leave === "zoom") leaving.transform = `scale(${1 + out * 0.5})`;
    if (leave === "paper") leaving.transform = `translateY(${out * -12}%)`;
    if (leave === "film") leaving.transform = `translateY(${out * -107}%)`;
  }
  return (
    <AbsoluteFill style={leaving}>
      <AbsoluteFill style={{ ...style, overflow: "hidden" }}>{children}</AbsoluteFill>
      {over}
    </AbsoluteFill>
  );
}
