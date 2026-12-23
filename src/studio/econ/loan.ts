// Loans, month by month, to the cent. The level payment is rounded to the
// cent; each month's interest is worked out on what is still owed and rounded
// half up; the last payment clears whatever is left. Pure.
import { add, cmp, div, isWhole, mul, of, one, pow, round, sub, zero, type Q } from "./exact.ts";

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
  const total = (k: "interest" | "paid") => rows.reduce((s, r) => add(s, r[k]), zero);
  return { payment: level, rows, interest: total("interest"), paid: total("paid"), last: rows.at(-1)?.paid ?? zero, months: rows.length };
}
export const wholeCents = (v: Q) => isWhole(v, 2);
