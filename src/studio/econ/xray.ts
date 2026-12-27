// What something really costs, in two sums that have to agree: the money that
// was handed over, and what is gone for good. Pure.
import { add, mul, sub, zero, type Q } from "./exact.ts";
import type { Books } from "./model.ts";
import type { ObjOf, roles } from "./schema.ts";

export type Xray = ObjOf<"xray">;
export type Role = (typeof roles)[number];
export type XItem = { id: string; name: string; role: Role; v: Q };
export type XSum = { items: XItem[]; paid: Q; back: Q; outlay: Q; kept: Q; wear: Q; forgone: Q; cost: Q; economic: Q; notes: string[] };
export function xrayOf(o: Xray, books: Books, scenario?: string): XSum {
  const notes: string[] = [], items = o.items.flatMap((i): XItem[] => {
    const a = books.value(i.value, scenario), n = i.times === undefined ? null : books.value(i.times, scenario), name = books.text(i.name, scenario);
    if (!a.ok || (n && !n.ok)) { notes.push(`${name} is left out. ${!a.ok ? a.why : n && !n.ok ? n.why : ""}`); return []; }
    if (a.v.n < 0n) { notes.push(`${name} is below zero. Mark it as money that came back instead.`); return []; }
    return [{ id: i.id, name, role: i.role, v: n?.ok ? mul(a.v, n.v) : a.v }];
  });
  const all = (r: Role) => items.filter((i) => i.role === r).reduce((s, i) => add(s, i.v), zero), cost = all("cost"), kept = all("kept"), back = all("back"), wear = all("wear"), forgone = all("forgone");
  // Sold again, what was lost on it is the price less what came back: naming it once more would count it twice.
  if (back.n > 0n && wear.n > 0n) notes.push("It was sold, so the loss in value is already the price less what came back. Take out one of the two.");
  const still = back.n > 0n ? zero : sub(kept, wear);
  if (still.n < 0n) notes.push("More value is lost than was ever paid for it. Check the loss in value.");
  const outlay = sub(add(cost, kept), back);
  return { items, paid: add(cost, kept), back, outlay, kept: still, wear, forgone, cost, economic: add(sub(outlay, still), forgone), notes };
}
