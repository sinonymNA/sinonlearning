// Savings, one step at a time: what was put in, what it made, what was taken by
// fees and taxes, and what was taken out. Rounded only when it is shown. Pure.
import { add, div, mul, num, of, round, sub, zero, type Q } from "./exact.ts";
import type { Books } from "./model.ts";
import type { GrowSide, ObjOf } from "./schema.ts";

export type Grow = ObjOf<"grow">;
export type Step = { step: number; put: Q; made: Q; fees: Q; taxes: Q; drawn: Q; balance: Q; rate: Q }; // all but the balance and the rate so far in total; `put` counts the start
export type GrowTerms = { start: Q; monthly: Q; rate: Q; steps: number; first?: number; last?: number; begins?: boolean; fee?: Q; tax?: Q; draw?: Q; drawFrom?: number; path?: Q[] }; // rate, fee: by the step

// Fifteen places: far finer than a cent, and hundreds of steps stay quick.
const kept = (q: Q) => round(q, 15);
export function saved({ start, monthly, rate, steps, first = 1, last = Infinity, begins = false, fee = zero, tax = zero, draw = zero, drawFrom = 1, path }: GrowTerms): Step[] | { why: string } {
  if (!Number.isInteger(steps) || steps < 1 || steps > 720) return { why: "It has to run for 1 to 720 whole steps." };
  if ([start, monthly, draw].some((v) => v.n < 0n)) return { why: "What is put in or taken out cannot be less than nothing." };
  if (num(rate) < -1 || path?.some((r) => num(r) < -1)) return { why: "Nothing can lose more than all of itself." };
  if ([fee, tax].some((v) => v.n < 0n || num(v) > 1)) return { why: "Fees and taxes have to be from 0 to 100 percent." };
  if (path && path.length < steps) return { why: `There are returns for ${path.length} of the ${steps} steps.` };
  const out: Step[] = [];
  let bal = start, put = start, made = zero, fees = zero, taxes = zero, drawn = zero;
  for (let step = 1; step <= steps; step++) {
    const pays = step >= first && step <= last && monthly.n > 0n, wants = step >= drawFrom && draw.n > 0n, r = path?.[step - 1] ?? rate;
    const move = () => {
      if (pays) { bal = add(bal, monthly); put = add(put, monthly); }
      if (wants) { const take = num(sub(bal, draw)) < 0 ? bal : draw; bal = sub(bal, take); drawn = add(drawn, take); }
    };
    if (begins) move();
    const gain = kept(mul(bal, r)), cost = kept(mul(bal, fee)), cut = gain.n > 0n ? kept(mul(gain, tax)) : zero;
    bal = sub(sub(add(bal, gain), cost), cut);
    made = add(made, gain); fees = add(fees, cost); taxes = add(taxes, cut);
    if (!begins) move();
    out.push({ step, put, made, fees, taxes, drawn, balance: bal, rate: r });
  }
  return out;
}

export function growOf(o: Grow, side: GrowSide, books: Books, scenario?: string): { steps: Step[]; start: Q } | { why: string } {
  const s = side.scenario ?? scenario, twelfth = (v: Q) => (o.every === "month" ? div(v, of(12)) : v), get = (b: GrowSide["start"] | undefined, or = zero) => { if (b === undefined) return or; const a = books.value(b, s); if (!a.ok) throw new Missing(a.why); return a.v; };
  try {
    const at = books.value(side.rate, s), typedPlain = at.ok && at.u.dims.month === -1; // a rate stored by the month or year is held by the month
    const rate = path(side.rate), steps = num(get(o.steps)), start = get(side.start), each = get(side.monthly);
    const got = saved({ start, monthly: each, rate, steps, first: num(get(side.first, of(1))), last: side.last === undefined ? Infinity : num(get(side.last)), begins: side.begins, fee: twelfth(get(side.fee)), tax: get(side.tax), draw: get(side.draw), drawFrom: num(get(side.drawFrom, of(1))), path: side.path?.map((v) => of(Math.round(v * 1e6) / 1e8)) });
    return "why" in got ? got : { steps: got, start };
    function path(b: GrowSide["rate"]) { const v = get(b); return typedPlain ? (o.every === "month" ? v : mul(v, of(12))) : o.rateBy === "year" ? twelfth(v) : v; }
  } catch (e) { if (e instanceof Missing) return { why: e.message }; throw e; }
}
class Missing extends Error {}
// In the money of the first day: what it would buy then.
export const inOldMoney = (o: Grow, books: Books, scenario: string | undefined, step: number): number => { const i = o.real && o.inflation !== undefined ? books.n(o.inflation, scenario) : 0; return 1 / (1 + i) ** (o.every === "month" ? step / 12 : step); };
