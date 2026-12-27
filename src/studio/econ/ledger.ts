// Who paid whom, day by day, and what that makes of everybody. Counting is
// strict: a loan is not income, paying it back is not spending, and money that
// moves between two pockets of one owner is neither. Pure.
import { add, cmp, neg, num, sub, zero, type Q } from "./exact.ts";
import type { Books } from "./model.ts";
import type { Move, MoveKind, ObjOf } from "./schema.ts";

export type Flow = ObjOf<"flow">;
export type Entry = { move: string; day: number; from: string; to: string; what: MoveKind; v: Q };
export const sums = ["earned", "given", "borrowed", "backIn", "ownIn", "spent", "taxed", "gave", "lent", "repaid", "interest", "shared", "ownOut"] as const;
export type Sum = (typeof sums)[number];
export type Account = { id: string; name: string; start: Q; end: Q; low: Q; lowDay: number; owes: Q; owed: Q } & Record<Sum, Q>;
export type Ledger = { entries: Entry[]; accounts: Map<string, Account>; total: Map<string, Q>; wrong: string[] };
export const carriesMoney = (k: MoveKind) => k !== "goods" && k !== "work";
// How each kind of move is counted on the side that pays and the side that is paid.
const counted: Record<Exclude<MoveKind, "goods" | "work">, [Sum, Sum]> = {
  pay: ["spent", "earned"], wage: ["spent", "earned"], tax: ["taxed", "earned"], transfer: ["gave", "given"], own: ["ownOut", "ownIn"], loan: ["lent", "borrowed"], repay: ["repaid", "backIn"], interest: ["interest", "earned"], dividend: ["shared", "earned"],
};
export const sumNames: Record<Sum, string> = { earned: "Earned", given: "Received, nothing sold", borrowed: "Borrowed", backIn: "Loans paid back to it", ownIn: "Own money moved in", spent: "Spent", taxed: "Paid in tax", gave: "Given away", lent: "Lent", repaid: "Paid back", interest: "Interest paid", shared: "Paid to owners", ownOut: "Own money moved out" };

const kept = new WeakMap<Books, Map<string, Ledger | { why: string }>>();
export function ledgerOf(o: Pick<Flow, "places" | "moves" | "days">, books: Books, scenario: string): Ledger | { why: string } {
  let shelf = kept.get(books);
  if (!shelf) kept.set(books, (shelf = new Map()));
  const key = scenario + JSON.stringify([o.days, o.places.map((p) => [p.id, p.name, p.owner, p.cash]), o.moves.map((m) => [m.id, m.name, m.from, m.to, m.what, m.amount, m.day, m.every, m.of])]), had = shelf.get(key);
  if (had) return had;
  const made = count(o, books, scenario);
  if (shelf.size > 30) shelf.clear();
  shelf.set(key, made);
  return made;
}
function count(o: Pick<Flow, "places" | "moves" | "days">, books: Books, scenario: string): Ledger | { why: string } {
  const wrong: string[] = [], entries: Entry[] = [], total = new Map<string, Q>(), name = (id: string) => o.places.find((p) => p.id === id)?.name || "Somebody", say = (q: Q) => books.say(`$${num(q)}`);
  const accounts = new Map<string, Account>();
  for (const p of o.places) {
    const a = books.value(p.cash, scenario);
    if (!a.ok) return { why: `${p.name || "A place"}: ${a.why}` };
    accounts.set(p.id, { id: p.id, name: p.name, start: a.v, end: a.v, low: a.v, lowDay: 0, owes: zero, owed: zero, ...(Object.fromEntries(sums.map((k) => [k, zero])) as Record<Sum, Q>) });
  }
  for (const m of o.moves) {
    const a = accounts.get(m.from), b = accounts.get(m.to), label = m.name || "A move";
    if (!a || !b) { wrong.push(`${label} needs a place to leave and a place to go.`); continue; }
    const v = books.value(m.amount, scenario), day = books.value(m.day, scenario);
    if (!v.ok) return { why: `${label}: ${v.why}` };
    if (!day.ok) return { why: `${label}: ${day.why}` };
    if (!carriesMoney(m.what)) { total.set(m.id, v.v); continue; }
    if (v.n < 0) { wrong.push(`${label} is below zero. Turn it round, and make the amount positive.`); continue; }
    const mine = o.places.find((p) => p.id === m.from)!.owner.trim().toLowerCase(), theirs = o.places.find((p) => p.id === m.to)!.owner.trim().toLowerCase();
    if (mine && mine === theirs && m.what !== "own") wrong.push(`${name(m.from)} and ${name(m.to)} have the same owner, so ${label.toLowerCase()} is not income. Make it their own money, moved.`);
    if (m.what === "own" && (!mine || mine !== theirs)) wrong.push(`${label} moves somebody's own money, but ${name(m.from)} and ${name(m.to)} are not marked as having one owner.`);
    let sum = zero;
    for (let d = Math.max(1, Math.round(day.n)); d <= o.days; d += m.every ?? Infinity) { entries.push({ move: m.id, day: d, from: m.from, to: m.to, what: m.what, v: v.v }); sum = add(sum, v.v); if (entries.length > 6000) return { why: "There are too many moves to follow." }; }
    if (day.n > o.days) wrong.push(`${label} is on day ${Math.round(day.n)}, after the last day.`);
    total.set(m.id, sum);
  }
  entries.sort((a, b) => a.day - b.day);
  // On one day money comes in before it goes out, as far as anybody can tell.
  for (let i = 0; i < entries.length; ) {
    const day = entries[i].day, from = i;
    for (; i < entries.length && entries[i].day === day; i++) {
      const e = entries[i], a = accounts.get(e.from)!, b = accounts.get(e.to)!, [out, into] = counted[e.what as keyof typeof counted];
      a.end = sub(a.end, e.v); b.end = add(b.end, e.v); a[out] = add(a[out], e.v); b[into] = add(b[into], e.v);
      if (e.what === "loan") { a.owed = add(a.owed, e.v); b.owes = add(b.owes, e.v); }
      if (e.what === "repay") { a.owes = sub(a.owes, e.v); b.owed = sub(b.owed, e.v); }
    }
    for (const a of accounts.values()) if (entries.slice(from, i).some((e) => e.from === a.id) && cmp(a.end, a.low) < 0) { a.low = a.end; a.lowDay = day; }
  }
  for (const a of accounts.values()) {
    if (a.low.n < 0n && o.places.find((p) => p.id === a.id)!.cash !== 0) wrong.push(`${a.name} runs out on day ${a.lowDay}, by ${say(neg(a.low))}.`);
    if (a.owes.n < 0n) wrong.push(`${a.name} pays back ${say(neg(a.owes))} more than was borrowed here.`);
  }
  // Money said to come out of another payment cannot be more than that payment.
  for (const m of o.moves) {
    const parts = o.moves.filter((x) => x.of === m.id && carriesMoney(x.what));
    if (!parts.length) continue;
    if (parts.some((x) => x.from !== m.to)) wrong.push(`Something said to be paid out of ${m.name || "a payment"} does not start where that payment went.`);
    const all = parts.reduce((s, x) => add(s, total.get(x.id) ?? zero), zero), whole = total.get(m.id) ?? zero;
    if (cmp(all, whole) > 0) wrong.push(`${say(all)} is paid out of ${m.name || "a payment"} of ${say(whole)}.`);
  }
  return { entries, accounts, total, wrong };
}
// Everything between two places, both ways: gross, and what is left after setting one against the other.
export type Link = { id: string; a: string; b: string; there: Q; back: Q; net: Q; moves: string[] };
export function linksOf(l: Ledger): Link[] {
  const links = new Map<string, Link>();
  for (const e of l.entries) {
    const flip = links.has(`${e.to}>${e.from}`), id = flip ? `${e.to}>${e.from}` : `${e.from}>${e.to}`, x = links.get(id) ?? { id, a: e.from, b: e.to, there: zero, back: zero, net: zero, moves: [] };
    if (flip) x.back = add(x.back, e.v); else x.there = add(x.there, e.v);
    x.net = sub(x.there, x.back);
    if (!x.moves.includes(e.move)) x.moves.push(e.move);
    links.set(id, x);
  }
  return [...links.values()];
}
// One payment and what its author says was paid out of it. Money has no names
// on it, so nothing is followed further than what was stated.
export function follow(moves: Pick<Move, "id" | "from" | "to" | "of">[], id: string): string[] {
  const out = new Set<string>([id]);
  for (let grew = true; grew; ) { grew = false; for (const m of moves) if (m.of && out.has(m.of) && !out.has(m.id)) { out.add(m.id); grew = true; } }
  return [...out, ...new Set(moves.filter((m) => out.has(m.id)).flatMap((m) => [m.from, m.to]))];
}
// The widest any payment gets in any version, so that a ribbon means the same amount in all of them.
export const widest = (o: Pick<Flow, "places" | "moves" | "days">, books: Books, scenarios: string[]): number => Math.max(0, ...scenarios.flatMap((s) => { const l = ledgerOf(o, books, s); return "why" in l ? [] : o.moves.filter((m) => carriesMoney(m.what)).map((m) => num(l.total.get(m.id) ?? zero)); }));
