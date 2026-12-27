// Colours for money, charts and props, from whatever theme the episode wears.
// Pure.
import { themes, type EconLook, type Theme } from "../themes.ts";
import { readable } from "../look.ts";

export const lookOf = (t: Theme): Required<EconLook> => {
  const own = t.econ ?? {
    series: [t.accent, t.highlight, t.alert, t.waterline, t.border, t.land, t.muted, t.contour].filter((c, i, l) => l.indexOf(c) === i),
    good: "#5DBB8F", bad: t.alert, sheet: t.card, onSheet: t.onCard, ground: t.landSide, groundEdge: t.contour, wall: t.bg,
  };
  return { line: "ink", dots: true, back: "press", ...own };
};
export const inkFor = (on: string, ...inks: string[]) => [...inks, "#FFFFFF", "#141414"].find((c) => readable(c, on) >= 4.5) ?? inks[0] ?? "#141414";
const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mixed = (a: string, b: string, p: number) => "#" + parts(a).map((v, i) => Math.round(v + (parts(b)[i] - v) * p).toString(16).padStart(2, "0")).join("");
// A colour from the first look, chosen by its author, becomes its partner in
// the look the film wears now. Any other colour is the author's own and stays.
const first = themes.everyday.econ, partners = (l: Required<EconLook>, ink: string) => new Map([...first.series.map((c, i): [string, string] => [c, l.series[i % l.series.length]]), [first.good, l.good], [first.bad, l.bad], [first.onSheet, ink]]);
export function dressed<T>(what: T, l: Required<EconLook>, ink: string): T {
  if (l.series[0] === first.series[0]) return what;
  const to = partners(l, ink), walk = (x: unknown): unknown => (Array.isArray(x) ? x.map(walk) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === "color" && typeof v === "string" ? (to.get(v.toUpperCase()) ?? v) : walk(v)])) : x);
  return walk(what) as T;
}
export const seriesColor = (l: Required<EconLook>, i: number, own?: string) => own ?? l.series[i % l.series.length];
