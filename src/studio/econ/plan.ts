// A household over the same months, in two or three versions that differ in
// one thing. Whatever is not spent stays as cash, so no money goes missing
// between the versions, and what is owned is counted apart from cash. Pure.
import { add, div, mul, num, of, round, sub, zero, type Q } from "./exact.ts";
import { schedule } from "./loan.ts";
import type { Books } from "./model.ts";
import type { Bind, ObjOf } from "./schema.ts";

export type Plan = ObjOf<"plan">;
export type PlanMonth = { month: number; liquid: Q; owned: Q; owed: Q; net: Q };
export type PlanRun = { rows: PlanMonth[]; interest: Q; low: PlanMonth }; // rows[0] is the first day
export function planOf(o: Plan, books: Books, scenario: string): PlanRun | { why: string } {
  let why = "";
  const get = (b: Bind | undefined, name: string): Q => { if (b === undefined) return zero; const a = books.value(b, scenario); if (!a.ok) { why ||= `${name}: ${a.why}`; return zero; } return a.v; };
  const yearly = (b: Bind | undefined, name: string): Q => { const v = get(b, name), a = b === undefined ? null : books.value(b, scenario); return a?.ok && a.u.dims.month === -1 ? mul(v, of(12)) : v; };
  const months = num(get(o.months, "Months")), price = get(o.price, "Price"), down = get(o.down, "Paid at the start"), fee = get(o.fee, "Fees"), pay = get(o.pay, "Pay"), spend = get(o.spend, "Spending"), rent = get(o.rent, "Rent"), rise = num(yearly(o.rentRise, "Rent rise")), keep = get(o.upkeep, "Upkeep"), growth = num(yearly(o.growth, "Change in value")), returns = div(yearly(o.returns, "Return on cash"), of(12)), shock = get(o.shock, "Surprise bill"), when = num(get(o.shockMonth, "Month of the surprise")), selling = get(o.selling, "Cost of selling");
  if (why) return { why };
  if (!Number.isInteger(months) || months < 1 || months > 600) return { why: "Compare over 1 to 600 whole months." };
  const borrowed = sub(price, down);
  if (borrowed.n < 0n) return { why: "More is paid at the start than the price." };
  const term = o.term === undefined ? months : num(get(o.term, "Months of the loan")), loan = borrowed.n > 0n ? schedule({ amount: borrowed, rate: yearly(o.rate, "Rate"), months: term }) : null;
  if (why) return { why };
  if (loan && "why" in loan) return loan;
  // What it would bring if it were sold that day.
  const worth = (m: number) => (price.n === 0n ? zero : round(mul(round(mul(price, of(Number(((1 + growth) ** (m / 12)).toPrecision(12)))), 2), sub(of(1), selling)), 2));
  let liquid = sub(sub(get(o.cash, "Cash"), down), fee), interest = zero;
  const row = (month: number, owed: Q): PlanMonth => { const owned = worth(month); return { month, liquid, owned, owed, net: sub(add(liquid, owned), owed) }; };
  const rows = [row(0, borrowed)];
  for (let m = 1; m <= months; m++) {
    const l = loan?.rows[m - 1], rented = round(mul(rent, of(Number(((1 + rise) ** Math.floor((m - 1) / 12)).toPrecision(12)))), 2), made = liquid.n > 0n ? round(mul(liquid, returns), 2) : zero;
    liquid = sub(sub(sub(sub(add(add(liquid, made), pay), spend), rented), keep), l?.paid ?? zero);
    if (m === when) liquid = sub(liquid, shock);
    if (l) interest = add(interest, l.interest);
    rows.push(row(m, l ? l.closing : m > (loan?.months ?? 0) ? zero : borrowed));
  }
  return { rows, interest, low: rows.reduce((a, b) => (num(b.liquid) < num(a.liquid) ? b : a)) };
}
