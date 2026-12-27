// Loans, month by month, to the cent. The level payment is rounded to the
// cent; each month's interest is worked out on what is still owed and rounded
// half up; the last payment clears whatever is left. Pure.
import { add, cmp, div, isWhole, mul, num, of, one, pow, round, sub, zero, type Q } from "./exact.ts";

export type Terms = { amount: Q; rate: Q; months: number; extra?: Q; payment?: Q; stopAt?: number }; // rate: nominal, by the year
export type Month = { month: number; opening: Q; interest: Q; paid: Q; principal: Q; closing: Q };
export type Schedule = { payment: Q; rows: Month[]; interest: Q; paid: Q; last: Q; months: number };

const twelve = of(12);
export function levelPayment(amount: Q, rate: Q, months: number): Q {
  const i = div(rate, twelve);
  if (i.n === 0n) return round(div(amount, of(months)), 2);
  return round(div(mul(amount, i), sub(one, pow(add(one, i), of(-months)))), 2);
}

export function schedule({ amount, rate, months, extra = zero, payment, stopAt }: Terms): Schedule | { why: string } {
  if (amount.n < 0n) return { why: "The amount borrowed cannot be less than nothing." };
  if (rate.n < 0n) return { why: "The interest rate cannot be less than nothing." };
  if (!Number.isInteger(months) || months < 1 || months > 600) return { why: "The loan has to run for 1 to 600 whole months." };
  if (extra.n < 0n) return { why: "The extra payment cannot be less than nothing." };
  const level = payment ?? levelPayment(amount, rate, months), i = div(rate, twelve), rows: Month[] = [];
  const first = round(mul(amount, i), 2);
  if (amount.n > 0n && cmp(add(level, extra), first) <= 0) return { why: "The payment does not cover the interest, so this debt would keep growing." };
  let owed = amount;
  for (let month = 1; month <= 1200 && owed.n > 0n && !(stopAt && month > stopAt); month++) {
    const interest = round(mul(owed, i), 2), due = add(owed, interest), usual = add(level, extra);
    // The last month pays what is there, a few cents more or less than usual.
    const paid = month === months && !payment ? due : cmp(usual, due) < 0 ? usual : due;
    const closing = sub(due, paid);
    rows.push({ month, opening: owed, interest, paid, principal: sub(paid, interest), closing });
    owed = closing;
  }
  if (owed.n > 0n && !stopAt) return { why: "At this payment the debt takes more than a hundred years." };
  return totals(rows, level);
}
// A card nobody buys anything more with. Interest is on the balance the month
// opened with, as there are no days without interest once a balance is carried.
// The minimum is a part of that balance and the interest, but never below `least`.
export type CardTerms = { amount: Q; rate: Q; part: Q; least: Q; payment?: Q; extra?: Q };
export function cardSchedule({ amount, rate, part, least, payment, extra = zero }: CardTerms): Schedule | { why: string } {
  if ([amount, rate, part, least, extra].some((v) => v.n < 0n)) return { why: "None of a card’s numbers can be less than nothing." };
  const i = div(rate, twelve), rows: Month[] = [];
  let owed = amount;
  for (let month = 1; month <= 1200 && owed.n > 0n; month++) {
    const interest = round(mul(owed, i), 2), due = add(owed, interest), least_ = add(round(mul(owed, part), 2), interest), usual = add(payment ?? (cmp(least_, least) < 0 ? least : least_), extra);
    if (cmp(usual, interest) <= 0 && cmp(usual, due) < 0) return { why: "The payment does not cover the interest, so this debt would keep growing." };
    const paid = cmp(usual, due) < 0 ? usual : due, closing = sub(due, paid);
    rows.push({ month, opening: owed, interest, paid, principal: sub(paid, interest), closing });
    owed = closing;
  }
  if (owed.n > 0n) return { why: "At this payment the debt takes more than a hundred years." };
  return totals(rows, rows[0]?.paid ?? zero);
}
const totals = (rows: Month[], payment: Q): Schedule => ({ payment, rows, interest: rows.reduce((s, r) => add(s, r.interest), zero), paid: rows.reduce((s, r) => add(s, r.paid), zero), last: rows.at(-1)?.paid ?? zero, months: rows.length });
// A student loan that waits: interest is counted each month on what was
// borrowed, and joins the debt once, when payments begin. If it is covered,
// somebody else pays it while the loan waits, and it is not a cost here.
export function waitingLoan(t: Terms & { wait: number; covered: boolean }): Schedule | { why: string } {
  if (!Number.isInteger(t.wait) || t.wait < 0 || t.wait > 240) return { why: "The wait has to be 0 to 240 whole months." };
  if (t.amount.n < 0n || t.rate.n < 0n) return { why: "The amount and the rate cannot be less than nothing." };
  const each = t.covered ? zero : round(mul(t.amount, div(t.rate, twelve)), 2), rows: Month[] = [];
  let owed = t.amount;
  for (let month = 1; month <= t.wait; month++) { const closing = add(owed, each); rows.push({ month, opening: owed, interest: each, paid: zero, principal: sub(zero, each), closing }); owed = closing; }
  const rest = schedule({ ...t, amount: owed });
  if ("why" in rest) return rest;
  return totals([...rows, ...rest.rows.map((r) => ({ ...r, month: r.month + t.wait }))], rest.payment);
}
// The yearly rate at which the payments are worth what was really received:
// with a fee taken out at the start it is higher than the rate on the note.
export function aprOf(received: Q, rows: Month[]): number | null {
  const got = num(received), pay = rows.map((r) => num(r.paid)), worth = (i: number) => pay.reduce((s, p, k) => s + p / (1 + i) ** (k + 1), 0);
  if (!(got > 0) || !pay.length || worth(0) < got - 0.005) return null;
  let lo = 0, hi = 1;
  for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (worth(mid) > got) lo = mid; else hi = mid; }
  return lo * 12;
}
export const owedAfter = (s: Schedule, amount: Q, month: number): Q => (month < 1 ? amount : (s.rows[Math.min(Math.floor(month), s.rows.length) - 1]?.closing ?? zero));
export const wholeCents = (v: Q) => isWhole(v, 2);
