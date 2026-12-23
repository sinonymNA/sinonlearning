// Small parts the economics scenes are drawn with: words set to a width that
// is known in advance, numbers that change without inventing the ones between,
// and the props.
import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from "react";
import { Img } from "remotion";
import type { EconLook } from "../../themes";
import { lookOf } from "../../econ/look";
import { artOf, type Ink } from "../../econ/art";
import type { Now } from "../../econ/dates";
import type { Books } from "../../econ/model";
import type { EconScene } from "../../econ/stage";
import { smallWidth, widthOf } from "../../type";
import { useStyle } from "../shared";

export type World = { W: number; H: number; u: number; tall: boolean; t: number; now: Now | null; books: Books; scene: EconScene; previous: EconScene | null };
export const WorldContext = createContext<World | null>(null);
export const useEcon = () => {
  const w = useContext(WorldContext), { t: theme, f } = useStyle();
  return { ...w!, theme, f, look: useMemo<Required<EconLook>>(() => lookOf(theme), [theme]) };
};
export const useInk = (): Ink => {
  const { theme, look } = useEcon();
  return useMemo(() => ({ ink: theme.econ ? theme.ink : theme.landSide, paper: look.sheet, red: look.series[0], blue: look.series[1] ?? look.series[0], gold: look.series[2] ?? look.good, mint: look.good, line: look.line, dots: look.dots }), [theme, look]);
};

type WordsProps = { x: number; y: number; size: number; children: string; align?: "left" | "center" | "right"; color?: string; weight?: number; display?: boolean; room?: number; opacity?: number; style?: CSSProperties; lines?: number; plate?: boolean };
// `plate` puts the paper behind the words, where they cannot keep off a line.
// Words around a point: `y` is the middle of the line. Given a `room`, they
// break onto up to `lines` lines, and then shrink, sooner than leave it.
export function Words({ x, y, size, children, align = "left", color, weight = 700, display, room, opacity, style, lines = 1, plate }: WordsProps) {
  const { theme, f } = useEcon();
  const { set, s } = useMemo(() => {
    const wide = (text: string, px: number) => (display ? widthOf(text, f, px) : smallWidth(text, f, px) * (weight > 700 ? 1.03 : 1));
    return fitted(children, size, room, lines, wide);
  }, [children, size, room, lines, display, f, weight]);
  if (!children || opacity === 0) return null;
  const lh = s * 1.12 * (display ? f.scale : 1);
  return (
    <div data-words style={{ position: "absolute", left: align === "left" ? x : align === "center" ? x - 2000 : x - 4000, top: y - (lh * set.length) / 2, width: 4000, textAlign: align, whiteSpace: "nowrap", fontFamily: display ? f.display : f.text, fontWeight: display ? f.weight : weight, fontSize: display ? s * f.scale : s, lineHeight: `${lh}px`, color: color ?? theme.ink, opacity, textTransform: display && f.upper ? "uppercase" : undefined, pointerEvents: "none", ...style }}>
      {set.map((line, i) => <div key={i} style={{ height: lh }}><span style={plate ? { background: theme.bg, padding: `0 ${s * 0.14}px`, margin: `0 ${-s * 0.14}px` } : undefined}>{line}</span></div>)}
    </div>
  );
}
export function fitted(text: string, size: number, room: number | undefined, lines: number, wide: (t: string, px: number) => number): { set: string[]; s: number } {
  const given = text.split("\n");
  if (!room) return { set: given, s: size };
  for (let s = size; ; s *= 0.94) {
    const set = given.flatMap((g) => wrap(g, s, room, wide));
    if ((set.length <= Math.max(lines, given.length) && set.every((l) => wide(l, s) <= room)) || s < size * 0.3) return { set, s };
  }
}
function wrap(text: string, s: number, room: number, wide: (t: string, px: number) => number): string[] {
  const out: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = out[out.length - 1];
    if (last !== undefined && wide(`${last} ${word}`, s) <= room) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out.length ? out : [""];
}
// One reading gives way to another. The numbers in between are never shown:
// nobody measured them.
export function Flip({ a, b, p, ...rest }: Omit<WordsProps, "children"> & { a: string; b: string; p: number }) {
  if (a === b || p >= 1) return <Words {...rest}>{b}</Words>;
  if (p <= 0) return <Words {...rest}>{a}</Words>;
  const first = p < 0.5, k = first ? p * 2 : (1 - p) * 2, o = rest.opacity ?? 1;
  return <Words {...rest} y={rest.y + (first ? -k : k) * rest.size * 0.5} opacity={o * (1 - k)}>{first ? a : b}</Words>;
}

export function Prop({ art, x, y, w, h, apart = 0, flip, shadow = true, opacity }: { art: string; x: number; y: number; w: number; h: number; apart?: number; flip?: boolean; shadow?: boolean; opacity?: number }) {
  const ink = useInk(), a = artOf(art, ink), k = Math.min(w / a.w, h / a.h), W = a.w * k, H = a.h * k;
  return (
    <div style={{ position: "absolute", left: x - W / 2, top: y - H / 2, width: W, height: H, opacity, transform: flip ? "scaleX(-1)" : undefined, pointerEvents: "none" }}>
      {shadow && (
        <svg width={W * 1.2} height={W * 0.16} viewBox="0 0 120 16" style={{ position: "absolute", left: -W * 0.1, top: a.foot * k - W * 0.075 }}>
          <ellipse cx={60} cy={8} rx={50} ry={6} fill={ink.ink} opacity={0.17} />
          <ellipse cx={60} cy={8} rx={38} ry={4} fill={ink.ink} opacity={0.17} />
        </svg>
      )}
      {a.pieces.map((q) => <Img key={q.id} src={q.svg} style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: apart ? `translate(${q.apart[0] * k * apart}px, ${q.apart[1] * k * apart}px)` : undefined }} />)}
    </div>
  );
}
// The patterns every chart may fill with. One set for each picture, so that
// an exported frame has its own.
export function Patterns({ id, children }: { id: string; children?: ReactNode }) {
  const { theme, look, u } = useEcon();
  return (
    <defs>
      <pattern id={`good-${id}`} width={14 * u} height={14 * u} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={14 * u} height={14 * u} fill={look.good} /><rect width={3 * u} height={14 * u} fill={theme.ink} opacity={0.2} /></pattern>
      <pattern id={`bad-${id}`} width={16 * u} height={16 * u} patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width={16 * u} height={16 * u} fill={look.sheet} /><rect width={7 * u} height={16 * u} fill={look.bad} /></pattern>
      {children}
    </defs>
  );
}
export const lineOf = (u: number) => Math.max(2, 3.5 * u);
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const span = (t: number, at: number, over: number) => Math.min(1, Math.max(0, (t - at) / over));
export const soft = (p: number) => 1 - (1 - p) ** 3;
