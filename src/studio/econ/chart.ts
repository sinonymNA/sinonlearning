// The points behind a chart of data: typed in, or two columns of a dataset.
// Gaps stay gaps, and nothing is filled in between two readings. Pure.
import type { Econ, ObjOf, Series } from "./schema.ts";

export type Chart = ObjOf<"chart">;
export type Point = { x: number; y: number | null; name: string };
export type Line = { s: Series; pts: Point[]; why?: string };

// "1929-10" and "1929-10-24" are places along a year; a plain year is itself.
export function yearOf(v: string | number | null): number | null {
  if (typeof v === "number") return v;
  const m = /^\s*(-?\d{1,4})(?:[-/](\d{1,2})(?:[-/](\d{1,2}))?)?\s*$/.exec(v ?? "");
  if (!m) return null;
  const month = m[2] ? Number(m[2]) : 1, day = m[3] ? Number(m[3]) : 1;
  return month < 1 || month > 12 || day < 1 || day > 31 ? null : Number(m[1]) + (month - 1) / 12 + (day - 1) / 365.25;
}
export function linesOf(c: Pick<Chart, "series" | "form">, econ: Econ): { lines: Line[]; names: string[] | null } {
  const raw = c.series.map((s): { s: Series; rows: [string | number | null, number | null][]; why?: string } => {
    if (!s.data) return { s, rows: s.rows ?? [], why: s.rows?.length ? undefined : "There are no numbers in this line yet." };
    const d = econ.datasets.find((x) => x.id === s.data), i = d?.columns.findIndex((k) => k.id === s.xs) ?? -1, j = d?.columns.findIndex((k) => k.id === s.ys) ?? -1;
    if (!d || i < 0 || j < 0) return { s, rows: [], why: !d ? "Its dataset is no longer here." : "Choose a column to go across and one to go up." };
    return { s, rows: d.rows.map((r) => [r[i] ?? null, typeof r[j] === "number" ? (r[j] as number) : null]) };
  });
  // Names that are not numbers or dates stand side by side, in the order they come.
  const words = raw.some((r) => r.rows.some(([x]) => x !== null && yearOf(x) === null)), names = words ? [...new Set(raw.flatMap((r) => r.rows.map(([x]) => String(x ?? ""))))] : null;
  return {
    names, lines: raw.map(({ s, rows, why }) => {
      const pts = rows.flatMap(([x, y]): Point[] => { const at = names ? names.indexOf(String(x ?? "")) : yearOf(x); return at === null ? [] : [{ x: at, y, name: String(x) }]; });
      return { s, why, pts: c.form === "dots" ? pts : pts.sort((a, b) => a.x - b.x) };
    }),
  };
}
// One scale for everything on the chart, whatever has been drawn so far.
export function rangeOf(c: Chart, lines: Line[], names: string[] | null): { x: [number, number]; y: [number, number]; cut: boolean } {
  const xs = lines.flatMap((l) => l.pts.map((p) => p.x)), stacked = c.form === "stacked", all = lines.flatMap((l) => l.pts.flatMap((p) => (p.y === null ? [] : [p.y])));
  const at = new Map<number, [number, number]>();
  if (stacked) for (const l of lines) for (const p of l.pts) { const [lo, hi] = at.get(p.x) ?? [0, 0], v = p.y ?? 0; at.set(p.x, v < 0 ? [lo + v, hi] : [lo, hi + v]); }
  const ys = stacked ? [...at.values()].flat() : all, bars = c.form === "bars" || stacked || c.form === "area", zero = bars || c.zero;
  let lo = Math.min(...(ys.length ? ys : [0]), ...(zero ? [0] : [])), hi = Math.max(...(ys.length ? ys : [1]), ...(zero ? [0] : []));
  if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.06;
  if (hi > 0) hi += pad;
  if (lo < 0 || !zero) lo -= pad;
  const y: [number, number] = [c.up.lo ?? lo, c.up.hi ?? hi], x: [number, number] = names ? [-0.5, names.length - 0.5] : [c.across.lo ?? Math.min(...(xs.length ? xs : [0])), c.across.hi ?? Math.max(...(xs.length ? xs : [1]))];
  if (!names && (c.form === "bars" || c.form === "stacked")) { const u = [...new Set(xs)].sort((a, b) => a - b), gap = u.length > 1 ? Math.min(...u.slice(1).map((v, i) => v - u[i])) : 1; x[0] -= gap / 2; x[1] += gap / 2; } // room for the first bar and the last
  if (x[0] === x[1]) x[1] = x[0] + 1;
  return { x, y, cut: y[0] > 0 || y[1] < 0 };
}
// The latest reading at or before a moment. Never a made-up one in between.
export const readingAt = (pts: Point[], x: number): Point | null => pts.reduce<Point | null>((got, p) => (p.y !== null && p.x <= x + 1e-9 && (!got || p.x >= got.x) ? p : got), null);
export const kindSame = (a: Chart, b: Chart) => a.series.length === b.series.length && a.series.every((s, i) => s.id === b.series[i].id);
