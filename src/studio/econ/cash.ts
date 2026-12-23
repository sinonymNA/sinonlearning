// A month of money: what comes in, what goes out, and what is there at the end
// of each day. Everything on one day counts together. Every payment is made,
// even with nothing there to pay it: that is what a shortfall is. Pure.
import { add, cmp, neg, zero, type Q } from "./exact.ts";
import type { Books } from "./model.ts";
import type { CashEvent, ObjOf } from "./schema.ts";

export type Cash = ObjOf<"cash">;
export type Move = { id: string; key: string; name: string; way: CashEvent["way"]; amount: Q; day: number };
export type Day = { day: number; opening: Q; moves: Move[]; closing: Q };
export type CashMonth = { start: Q; days: Day[]; end: Q; low: Day; short: Day | null; aside: Q; notes: string[] };

export function cashOf(o: Cash, books: Books, scenario?: string): CashMonth | { why: string } {
  const start = books.value(o.start, scenario), moves: Move[] = [], notes: string[] = [];
  if (!start.ok) return { why: `The money at the start: ${start.why}` };
  for (const e of o.events) {
    const name = books.text(e.name, scenario) || "A payment", amount = books.value(e.amount, scenario), day = books.value(e.day, scenario);
    if (!amount.ok || !day.ok) { notes.push(`${name} is left out. ${!amount.ok ? amount.why : (day as { why: string }).why}`); continue; }
    if (amount.v.n < 0n) { notes.push(`${name} is below zero. Say instead whether it comes in or goes out.`); continue; }
    if (!Number.isInteger(day.n) || day.n < 1) { notes.push(`${name} needs a whole day, from 1.`); continue; }
    if (day.n > o.days) { notes.push(`${name} falls on day ${day.n}, after the ${o.days} days shown.`); continue; }
    for (let d = day.n, k = 0; d <= o.days; d += e.every ?? Infinity, k++) moves.push({ id: e.id, key: `${e.id}:${k}`, name, way: e.way, amount: amount.v, day: d });
  }
  const days: Day[] = [];
  let now = start.v, aside = zero;
  for (let day = 1; day <= o.days; day++) {
    const today = moves.filter((m) => m.day === day), opening = now;
    for (const m of today) { now = add(now, m.way === "in" ? m.amount : neg(m.amount)); if (m.way === "aside") aside = add(aside, m.amount); }
    days.push({ day, opening, moves: today, closing: now });
  }
  const low = days.reduce((a, b) => (cmp(b.closing, a.closing) < 0 ? b : a));
  return { start: start.v, days, end: now, low, short: low.closing.n < 0n ? low : null, aside, notes };
}
