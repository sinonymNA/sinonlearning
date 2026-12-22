// Numbers on land: a table pasted from anywhere, one land and one figure a
// line. Pure.
import { landIds, type Lands } from "./lands.ts";
import type { SceneOf } from "./schema.ts";

type Figures = NonNullable<SceneOf<"map">["figures"]>;
const TIMES: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, bn: 1e9, billion: 1e9, trillion: 1e12 };
export function readFigures(text: string): { items: { land: string; value: number }[]; unit: string } {
  const items: { land: string; value: number }[] = [], units = new Map<string, number>();
  for (const line of text.split(/\n+/)) {
    // The last number on the line is the figure; what stands before it is the land.
    const m = /^\s*["“]?(.+?)["”]?\s*[\t,;:|=]?\s*([$£€¥]?)\s*(-?\d[\d,\u202f\u00a0 ]*(?:\.\d+)?)\s*(%|[a-z]{1,8})?\.?\s*$/i.exec(line);
    if (!m) continue;
    const value = Number(m[3].replace(/[,\u202f\u00a0 ]/g, "")) * (TIMES[(m[4] ?? "").toLowerCase()] ?? 1), unit = m[2] || (m[4] === "%" ? "%" : "");
    if (!Number.isFinite(value) || !/[a-z]/i.test(m[1])) continue;
    if (unit) units.set(unit, (units.get(unit) ?? 0) + 1);
    items.push({ land: m[1].replace(/[\s,;:|=]+$/, ""), value });
  }
  return { items, unit: [...units].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "" };
}
export function figureName(v: number, unit = "", short = false): string {
  const a = Math.abs(v), [n, end] = a >= 1e9 ? [v / 1e9, " bn"] : a >= 1e6 ? [v / 1e6, "m"] : a >= (short ? 1e4 : 1e5) ? [v / 1e3, "k"] : [v, ""];
  const text = n.toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) >= 100 || (end === "" && a >= 10) ? 0 : 1 }) + end;
  return unit === "%" ? text + "%" : /^[$£€¥]$/.test(unit) ? unit + text : text;
}
// Five even bands, as an atlas has: the figure where each begins.
export function bands(values: number[]): number[] {
  const lo = Math.min(...values), hi = Math.max(...values);
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / 5, ten = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((k) => k * ten).find((s) => s >= raw * 0.999)!;
  const from = Math.floor(lo / step + 1e-9) * step, out: number[] = [];
  for (let v = from; v <= hi + 1e-9 && out.length < 7; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}
export const bandOf = (list: number[], v: number) => Math.max(0, list.findLastIndex((b) => v >= b - 1e-9));
// The figures that have land on this map, largest first.
export const placed = (f: Figures, lands: Lands) => f.items.map((x) => ({ ...x, ids: landIds(lands, [x.land]) })).filter((x) => x.ids.length).sort((a, b) => b.value - a.value);
