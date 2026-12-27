// The one clock for economic time. Film time stands still on a date for as
// long as its author likes, or crosses thirty years in a second; what a chart,
// a map or a counter shows is read from here, and a pause lets no time pass. Pure.
import { yearOf } from "./chart.ts";
import type { DateStop } from "./schema.ts";

export type Grain = "year" | "month" | "day";
export type Now = { v: number; at: string; name: string; still: boolean; grain: Grain; stop: number; since: number }; // since: film seconds this date has been held
export const grainOf = (s: string): Grain => (/^-?\d{1,4}$/.test(s.trim()) ? "year" : /^-?\d{1,4}[-/]\d{1,2}$/.test(s.trim()) ? "month" : "day");
const order: Grain[] = ["year", "month", "day"], coarse = (a: Grain, b: Grain) => order[Math.min(order.indexOf(a), order.indexOf(b))];
export const datesIn = (dates: DateStop[]): DateStop[] => dates.filter((d) => yearOf(d.to) !== null).sort((a, b) => a.at - b.at);
export const lastDate = (dates: DateStop[]): number | undefined => { const l = datesIn(dates); return l.length ? yearOf(l[l.length - 1].to)! : undefined; };

type Dated = { dates?: DateStop[] };
// `before` is the scene that came before, so that time goes on from where it was.
export function nowAt(scene: Dated, before: Dated | null | undefined, t: number): Now | null {
  const list = datesIn(scene.dates ?? []);
  if (!list.length) return null;
  const old = datesIn(before?.dates ?? []), last = old[old.length - 1];
  // The first date is where the scene opens, unless there is a date to travel from.
  let from: { to: string; name: string } = last ?? list[0], i = -1;
  list.forEach((d, k) => { if (t >= d.at) i = k; });
  if (i < 0) { from = last ?? list[0]; return { v: yearOf(from.to)!, at: from.to, name: from.name, still: true, grain: grainOf(from.to), stop: -1, since: t }; }
  if (i > 0) from = list[i - 1];
  const d = list[i], a = yearOf(from.to)!, b = yearOf(d.to)!, p = a === b || !d.over ? 1 : Math.min(1, (t - d.at) / d.over);
  // Years go by at an even pace: a year is never longer than another.
  return p < 1 ? { v: a + (b - a) * p, at: "", name: "", still: false, grain: coarse(grainOf(from.to), grainOf(d.to)), stop: i, since: 0 } : { v: b, at: d.to, name: d.name, still: true, grain: grainOf(d.to), stop: i, since: t - d.at - (a === b ? 0 : d.over) };
}
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const lengths = (y: number) => [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
// The moment as words, no finer than it was given.
export function sayDate(v: number, grain: Grain, short = false): string {
  const y = Math.floor(v + 1e-6), m = Math.min(11, Math.max(0, Math.floor((v - y) * 12 + 1e-4))), name = short ? months[m].slice(0, 3) : months[m], year = y < 1 ? `${1 - y} BCE` : String(y);
  if (grain === "year") return year;
  if (grain === "month") return `${name} ${year}`;
  const day = Math.min(lengths(y)[m], Math.floor((v - y - m / 12) * 365.25 + 1.0001));
  return `${name} ${Math.max(1, day)}, ${year}`;
}
export const inside = (x: { since?: string; till?: string }, now: number | null): "now" | "past" | "later" => {
  if (now === null) return "now";
  const a = x.since ? yearOf(x.since) : null, b = x.till ? yearOf(x.till) : null;
  return a !== null && now < a - 1e-6 ? "later" : b !== null && now >= b - 1e-6 ? "past" : "now";
};
// A scene cut in two while time is moving: each half goes its own part of the way.
export function splitDates(dates: DateStop[], cut: number): [DateStop[], DateStop[]] {
  const first: DateStop[] = [], second: DateStop[] = [], r = (v: number) => Math.round(v * 100) / 100;
  for (const d of dates) {
    if (d.at >= cut) { second.push({ ...d, at: r(d.at - cut) }); continue; }
    const now = nowAt({ dates }, null, cut);
    if (now && !now.still && datesIn(dates)[now.stop]?.id === d.id && now.v > 0) {
      const y = Math.floor(now.v), m = Math.min(11, Math.floor((now.v - y) * 12)), day = Math.min(lengths(y)[m], 1 + Math.floor((now.v - y - m / 12) * 365.25));
      first.push({ ...d, name: "", to: `${y}-${String(m + 1).padStart(2, "0")}-${String(Math.max(1, day)).padStart(2, "0")}`, over: r(cut - d.at) });
      second.push({ ...d, at: 0, over: r(d.at + d.over - cut) });
    } else first.push(d);
  }
  return [first, second];
}
