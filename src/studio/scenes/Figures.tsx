// Figures on the land: tinted in even bands like an atlas, or as circles
// whose area is the figure. The key says what is counted and who counted it.
import { useMemo } from "react";
import { figuresAt } from "../clock";
import { bandOf, bands, figureName, placed } from "../figures";
import type { Lands, LonLat, Shape } from "../lands";
import { thinLand } from "../lod";
import { mix, wordsOn } from "../palette";
import type { Box } from "../place";
import type { MapScene } from "../schema";
import { widthOf } from "../type";
import type { Frame, P } from "./labels";
import type { Draw } from "./Territories";
import { displayType, usePortrait, useStyle } from "./shared";

type Mark = { land: string; value: number; shape: Shape; heart: LonLat; on: number };
export type Numbers = { marks: Mark[]; steps: number[]; color: string; most: number };
const out = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
export function useNumbers(scene: MapScene, lands: Lands | null, seconds: number, color: string): Numbers | null {
  const f = scene.figures, set = useMemo(() => (f && lands ? placed(f, lands).map((x) => { const shape = lands.shapeOf(x.ids); return { land: x.land, value: x.value, shape, heart: shape.hearts[0] }; }) : []), [f, lands]);
  if (!f || !set.length) return null;
  const from = figuresAt(scene), each = Math.min(0.12, 1.4 / set.length), values = set.map((x) => x.value);
  return { marks: set.map((x, i) => ({ ...x, on: out((seconds - from - i * each) / 0.6) })), steps: bands(values), color: f.color ?? color, most: Math.max(...values.map(Math.abs)) || 1 };
}
const tone = (n: Numbers, land: string, k: number) => mix(land, n.color, n.steps.length < 2 ? 0.6 : 0.16 + (0.76 * k) / (n.steps.length - 1));
export const Tints = ({ n, d }: { n: Numbers; d: Draw }) => n.marks.map((x) => x.on > 0 && <path key={x.land} d={d.path(thinLand(x.shape.fill, d.view)) ?? ""} fill={tone(n, d.land, bandOf(n.steps, x.value))} fillOpacity={x.on} stroke={d.dark} strokeOpacity={0.5 * x.on} strokeWidth={2} strokeLinejoin="round" />);

export function Circles({ n, unit, at, dark, frame }: { n: Numbers; unit: string; at: (p: LonLat) => P | null; dark: string; frame: Frame }) {
  const { f } = useStyle(), full = Math.min(frame.w, frame.h) * 0.13;
  // The largest first, so that small ones are never covered.
  return n.marks.map((x) => {
    const p = at(x.heart), r = full * Math.sqrt(Math.abs(x.value) / n.most) * x.on, text = figureName(x.value, unit), size = Math.min(44, (r * 1.6) / Math.max(1, widthOf(text, f, 1)));
    return p && r > 0.5 && (
      <g key={x.land}>
        <circle cx={p[0]} cy={p[1]} r={r} fill={n.color} fillOpacity={0.82} stroke={dark} strokeWidth={4} />
        {size >= 17 && x.on > 0.8 && <text x={p[0]} y={p[1] + size * 0.35} textAnchor="middle" fontFamily={f.display} fontWeight={f.weight} fontSize={size} fill={wordsOn(n.color)}>{text}</text>}
      </g>
    );
  });
}

export function keyBox(scene: MapScene, m: Frame, tall: boolean, H: number): Box | null {
  if (!scene.figures?.items.length) return null;
  const w = tall ? 560 : 440, h = (scene.figures.as === "tint" ? 92 : 0) + (scene.figures.label ? 56 : 0) + (scene.figures.source ? 40 : 0) + 34;
  const b = Math.min(m.y + m.h - 40, H * (tall ? 0.8 : 0.845));
  return h > 40 ? { l: m.x + 40, r: m.x + 40 + w, t: b - h, b } : null;
}
export function Key({ n, scene, box, on, land }: { n: Numbers; scene: MapScene; box: Box; on: number; land: string }) {
  const { t, f } = useStyle(), tall = usePortrait(), { label, unit, source, as } = scene.figures!, w = box.r - box.l - 44;
  const fit = (text: string, size: number) => Math.min(size, w / Math.max(1, text.length * 0.52));
  return (
    <div style={{ position: "absolute", left: box.l, top: box.t, width: box.r - box.l, height: box.b - box.t, padding: "15px 22px", boxSizing: "border-box", backgroundColor: t.card, color: t.onCard, opacity: on, boxShadow: "0 6px 14px rgba(20,8,0,0.35)", fontFamily: f.text }}>
      {label && <div style={{ ...displayType(f, Math.min(tall ? 42 : 36, w / Math.max(1, widthOf(label, f, 1.02)))), whiteSpace: "nowrap", height: 56 }}>{label}</div>}
      {as === "tint" && (
        <div style={{ display: "flex", height: 92 }}>
          {n.steps.map((s, k) => (
            <div key={k} style={{ flex: "1 1 0" }}>
              <div style={{ height: 34, backgroundColor: tone(n, land, k), border: `2px solid ${t.onCard}` }} />
              <div style={{ fontSize: Math.min(28, (w / n.steps.length) / ((figureName(s, unit, true).length + 0.7) * 0.6)), fontWeight: 700, paddingTop: 7 }}>{figureName(s, unit, true)}{k === n.steps.length - 1 && n.steps.length > 1 ? "+" : ""}</div>
            </div>
          ))}
        </div>
      )}
      {source && <div style={{ fontSize: fit("Source: " + source, 24), whiteSpace: "nowrap", color: t.cardMuted }}>Source: {source}</div>}
    </div>
  );
}
