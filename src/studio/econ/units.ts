// What a number counts. Dollars cannot be added to percentages, nor a monthly
// bill to a balance; the check here is what stops a formula from trying. Pure.
import { cmp, digits, div, isWhole, mul, num, of, type Q } from "./exact.ts";

export const unitIds = ["money", "percent", "points", "count", "index", "number", "minutes", "hours", "days", "months", "years", "date"] as const;
export type UnitId = (typeof unitIds)[number];
export const perIds = ["", "hour", "day", "month", "year", "item"] as const;
export type Per = (typeof perIds)[number];
export const unitNames: Record<UnitId, string> = {
  money: "Money", percent: "Percent", points: "Percentage points", count: "How many", index: "Index", number: "Plain number", minutes: "Minutes", hours: "Hours", days: "Days", months: "Months", years: "Years", date: "Date (year)",
};
export const perNames: Record<Per, string> = { "": "One amount", hour: "Each hour", day: "Each day", month: "Each month", year: "Each year", item: "Each item" };

// `dims` are what it is made of (dollars, hours); `kind` tells apart the
// numbers that are made of nothing (a percentage, a count).
export type Unit = { dims: Record<string, number>; kind: "plain" | "percent" | "points" | "count" | "index" | "date" | "any" };
const base: Partial<Record<UnitId, [string, Q]>> = {
  minutes: ["hour", { n: 1n, d: 60n }], hours: ["hour", of(1)], days: ["day", of(1)], months: ["month", of(1)], years: ["month", of(12)],
};
const perDim: Record<Per, [string, Q] | null> = { "": null, item: null, hour: ["hour", of(1)], day: ["day", of(1)], month: ["month", of(1)], year: ["month", of(12)] };

export function unitOf(id: UnitId, per: Per = "", code = "USD"): Unit {
  const dims: Record<string, number> = {};
  if (id === "money") dims[code] = 1;
  if (base[id]) dims[base[id][0]] = 1;
  const p = perDim[per];
  if (p) dims[p[0]] = (dims[p[0]] ?? 0) - 1;
  const kind = id === "percent" || id === "points" || id === "count" || id === "index" || id === "date" ? id : "plain";
  return { dims: tidy(dims), kind };
}
// Between what is typed ("6" percent, "40" minutes) and what is worked with.
const factor = (id: UnitId, per: Per): Q => {
  const own = id === "percent" || id === "points" ? of(0.01) : (base[id]?.[1] ?? of(1)), p = perDim[per];
  return p ? div(own, p[1]) : own;
};
export const toBase = (v: Q, id: UnitId, per: Per = "") => mul(v, factor(id, per));
export const fromBase = (v: Q, id: UnitId, per: Per = "") => div(v, factor(id, per));

const tidy = (d: Record<string, number>) => Object.fromEntries(Object.entries(d).filter(([, v]) => v));
const same = (a: Unit, b: Unit) => { const k = new Set([...Object.keys(a.dims), ...Object.keys(b.dims)]); return [...k].every((x) => (a.dims[x] ?? 0) === (b.dims[x] ?? 0)); };
export const bareUnit: Unit = { dims: {}, kind: "any" }; // a number written into the formula itself
const isBare = (u: Unit) => u.kind === "any";

export function named(u: Unit): string {
  const up = Object.entries(u.dims).filter(([, v]) => v > 0).map(([k]) => (k === "hour" ? "time" : k === "month" ? "months" : k === "day" ? "days" : "money"));
  const down = Object.entries(u.dims).filter(([, v]) => v < 0).map(([k]) => (k.length === 3 && k === k.toUpperCase() ? "money" : k));
  if (!up.length && !down.length) return u.kind === "percent" ? "a percentage" : u.kind === "points" ? "percentage points" : u.kind === "count" ? "a count" : u.kind === "index" ? "an index" : u.kind === "date" ? "a date" : "a plain number";
  return (up.join(" × ") || "a number") + (down.length ? ` for each ${down.join(" and ")}` : "");
}

export class WrongUnits extends Error {}
export function added(a: Unit, b: Unit, word = "added to"): Unit {
  if (isBare(a)) return b;
  if (isBare(b)) return a;
  if (!same(a, b)) throw new WrongUnits(`${cap(named(a))} cannot be ${word} ${named(b)}.`);
  if (a.kind === b.kind || a.kind === "plain") return b;
  if (b.kind === "plain") return a;
  if (a.kind === "percent" && b.kind === "points") return a;
  if (Object.keys(a.dims).length) return a;
  throw new WrongUnits(`${cap(named(a))} cannot be ${word} ${named(b)}.`);
}
export function times(a: Unit, b: Unit, way: 1 | -1): Unit {
  const dims = { ...a.dims };
  for (const [k, v] of Object.entries(b.dims)) dims[k] = (dims[k] ?? 0) + v * way;
  const left = tidy(dims);
  if (Object.keys(left).length) return { dims: left, kind: "plain" };
  if (way === -1) return { dims: left, kind: isBare(b) || (b.kind === "percent" && a.kind !== "percent") ? a.kind : isBare(a) && !Object.keys(a.dims).length ? "plain" : "plain" };
  // A share of a count is a count; twice a share is a share.
  const rank = ["any", "plain", "percent", "points", "index", "count", "date"];
  return { dims: left, kind: rank.indexOf(a.kind) > rank.indexOf(b.kind) ? a.kind : b.kind };
}
// May a result of this unit be shown as `want`?
export function fits(got: Unit, want: Unit): boolean {
  if (isBare(got)) return true;
  if (!same(got, want)) return false;
  if (Object.keys(want.dims).length) return true;
  if (got.kind === want.kind || got.kind === "plain" || want.kind === "plain") return true;
  return (got.kind === "percent" && want.kind === "points") || (got.kind === "points" && want.kind === "percent");
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

// ---- Showing a number -------------------------------------------------------
const signs: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", JPY: "¥", CNY: "¥", INR: "₹", MXN: "MX$", CAD: "C$", KRW: "₩" };
export const currencies = Object.keys(signs);
export type Show = { places?: number; sign?: boolean; as?: "percent" | "short" | "bare"; unit?: UnitId; per?: Per; code?: string; exact?: boolean };

const compact: [bigint, string][] = [[1_000_000_000_000n, " trillion"], [1_000_000_000n, " billion"], [1_000_000n, " million"]];
export function show(v: Q, u: Unit, o: Show = {}): string {
  const money = Object.keys(u.dims).find((k) => k.length === 3 && k === k.toUpperCase() && u.dims[k] === 1);
  const per = Object.keys(u.dims).find((k) => u.dims[k] === -1);
  const id: UnitId = o.unit ?? (o.as === "percent" ? "percent" : money ? "money" : u.dims.hour === 1 ? "hours" : u.dims.month === 1 ? "months" : u.dims.day === 1 ? "days" : u.kind === "any" || u.kind === "plain" ? "number" : u.kind);
  let q = fromBase(v, id, o.per ?? (per as Per) ?? "");
  // Two thirds of an hour is 40 minutes to anybody.
  let hours = id;
  if (id === "hours" && !o.unit && cmp(q.n < 0n ? { n: -q.n, d: q.d } : q, of(1)) < 0 && q.n !== 0n) { hours = "minutes"; q = mul(q, of(60)); }
  let tail = "";
  const big = compact.find(([k]) => (q.n < 0n ? -q.n : q.n) >= k * q.d);
  if (big && o.as !== "bare" && (o.as === "short" || o.places === undefined) && id !== "date") { q = div(q, { n: big[0], d: 1n }); tail = big[1]; }
  const auto = id === "money" ? (tail ? 1 : isWhole(q) ? 0 : 2) : id === "date" ? 0 : [0, 1, 2].find((p) => isWhole(q, p)) ?? 2;
  const places = o.places ?? auto;
  const about = id === "percent" && !isWhole(q, places) && o.exact !== false && num(q) !== 0 ? "≈" : "";
  const text = id === "date" ? digits(q, 0).replace(/,/g, "") : digits(q, places), minus = text.startsWith("\u2212") && /[1-9]/.test(text), body = text.replace("\u2212", "");
  const lead = minus ? "\u2212" : o.sign && /[1-9]/.test(body) ? "+" : "";
  if (o.as === "bare") return lead + body;
  const code = o.code ?? money ?? "USD";
  const ends: Partial<Record<UnitId, string>> = { percent: "%", points: " points", minutes: " min", hours: " hours", days: " days", months: " months", years: " years" };
  const end = tail + (ends[hours] ?? "");
  return about + lead + (id === "money" ? (signs[code] ?? code + " ") : "") + body + (body === "1" ? end.replace(/s$/, "") : end) + (o.per === undefined && per ? ` ${per === "hour" ? "an" : "a"} ${per}` : "");
}
