// Formulas, read by a small parser and worked out by hand: text is never run
// as code. A formula may only add, subtract, multiply, divide, take powers and
// call the functions listed here. `price@after` is the price in the scenario
// "after"; `price@base` is always the original. Pure.
import { add, cmp, div, mul, neg, num, of, one, parse, pow, round, sub, TooLarge, zero, type Q } from "./exact.ts";
import { added, bareUnit, times, WrongUnits, type Unit } from "./units.ts";
import { saved } from "./grow.ts";
import { aprOf, owedAfter, schedule } from "./loan.ts";

export type Node =
  | { t: "num"; v: Q; money?: true } // written with a dollar sign: an amount of the episode's money
  | { t: "ref"; id: string; at?: string }
  | { t: "day"; day: string } // "1932-07": only inside look(...)
  | { t: "name"; id: string } // of a dataset or one of its columns
  | { t: "neg"; a: Node }
  | { t: "op"; op: "+" | "-" | "*" | "/" | "^" | "<" | ">" | "<=" | ">=" | "="; a: Node; b: Node }
  | { t: "call"; f: FnName; args: Node[] };

export const functions = {
  min: { args: [1, 20], about: "The smallest" }, max: { args: [1, 20], about: "The largest" }, sum: { args: [1, 40], about: "All of them together" }, avg: { args: [1, 40], about: "The average" },
  abs: { args: [1, 1], about: "Without its minus sign" }, bare: { args: [1, 1], about: "bare(price): the number alone, without its dollars" }, round: { args: [1, 2], about: "round(amount, 2) keeps two places" }, if: { args: [3, 3], about: "if(a > b, then, otherwise)" },
  payment: { args: [3, 4], about: "payment(borrowed, yearly rate, months): the level monthly payment" },
  interest: { args: [3, 4], about: "interest(borrowed, yearly rate, months, extra a month): all the interest paid" },
  owed: { args: [4, 5], about: "owed(borrowed, yearly rate, months, after how many, extra a month): what is still owed then" },
  apr: { args: [4, 4], about: "apr(borrowed, yearly rate, months, fee taken out): the yearly rate with the fee counted" },
  saved: { args: [4, 5], about: "saved(start, put in each month, yearly rate, months, first month): start, deposits and growth" },
  look: { args: [3, 3], about: "look(dataset, column, 1932): one reading from your data" },
  tax: { args: [2, 2], about: "tax(income, dataset): each part of an income at the rate for that part. The first column says where each part begins, the second its rate" },
  grow: { args: [3, 3], about: "grow(amount, rate each period, periods)" },
} as const;
export type FnName = keyof typeof functions;

export class BadFormula extends Error {}
const token = /\s*(?:(\$?(?:\d+(?:\.\d*)?|\.\d+))(%?)|([A-Za-z_][\w]*)(?:@([A-Za-z_][\w]*))?|(<=|>=|[-+*/^(),<>=])|["'\u201C\u201D]([^"'\u201C\u201D]{0,20})["'\u201C\u201D])/y;

const parsed = new Map<string, Node | BadFormula>();
export function read(text: string): Node {
  let hit = parsed.get(text);
  if (!hit) {
    try { hit = parseText(text); } catch (e) { if (!(e instanceof BadFormula)) throw e; hit = e; }
    if (parsed.size > 2000) parsed.clear();
    parsed.set(text, hit);
  }
  if (hit instanceof BadFormula) throw hit;
  return hit;
}

function parseText(text: string): Node {
  if (text.length > 500) throw new BadFormula("That formula is too long.");
  const src = text.replace(/[×·]/g, "*").replace(/÷/g, "/").replace(/[\u2212–]/g, "-");
  type T = { v?: Q; money?: true; id?: string; at?: string; op?: string; day?: string };
  const list: T[] = [];
  token.lastIndex = 0;
  while (token.lastIndex < src.length) {
    if (!src.slice(token.lastIndex).trim()) break;
    const from = token.lastIndex, m = token.exec(src);
    if (!m) throw new BadFormula(`"${src.slice(from).trim().slice(0, 12)}" is not something a formula can use.`);
    list.push(m[6] !== undefined ? { day: m[6] } : m[1] ? { v: m[2] ? mul(parse(m[1].replace("$", ""))!, of(0.01)) : parse(m[1].replace("$", ""))!, ...(m[1][0] === "$" ? { money: true as const } : {}) } : m[3] ? { id: m[3], at: m[4] } : { op: m[5] });
  }
  if (!list.length) throw new BadFormula("The formula is empty.");
  let i = 0, depth = 0;
  const is = (...ops: string[]) => list[i]?.op !== undefined && ops.includes(list[i].op!);
  const need = (op: string) => { if (!is(op)) throw new BadFormula(op === ")" ? "A bracket is not closed." : `"${op}" is missing.`); i++; };
  const left = (next: () => Node, ...ops: string[]) => () => {
    let a = next();
    while (is(...ops)) { const op = list[i++].op as "+"; a = { t: "op", op, a, b: next() }; }
    return a;
  };
  const atom = (): Node => {
    const x = list[i++];
    if (!x) throw new BadFormula("The formula stops too soon.");
    if (x.day !== undefined) return { t: "day", day: x.day };
    if (x.v) return { t: "num", v: x.v, ...(x.money ? { money: true as const } : {}) };
    if (x.op === "(") { if (++depth > 40) throw new BadFormula("Too many brackets."); const a = compare(); need(")"); depth--; return a; }
    if (x.id) {
      if (!is("(")) return { t: "ref", id: x.id, at: x.at };
      const f = x.id.toLowerCase() as FnName;
      if (!Object.hasOwn(functions, f)) throw new BadFormula(`There is no function called ${x.id}.`);
      i++;
      const args = [compare()];
      while (is(",")) { i++; args.push(compare()); }
      need(")");
      const [lo, hi] = functions[f].args;
      if (args.length < lo || args.length > hi) throw new BadFormula(`${f} needs ${lo === hi ? lo : `${lo} to ${hi}`} values.`);
      // These speak of a dataset by its name, and not of a shared number.
      const bare = f === "look" ? [0, 1] : f === "tax" ? [1] : [];
      for (const k of bare) { const a = args[k]; if (a.t !== "ref" || a.at) throw new BadFormula(`${f} needs the name of ${f === "look" && k === 1 ? "a column" : "a dataset"} there.`); args[k] = { t: "name", id: a.id }; }
      if (f === "look" && args[2].t === "op") throw new BadFormula("Put a month in quotation marks: \"1932-07\".");
      return { t: "call", f, args };
    }
    throw new BadFormula(`"${x.op}" is in the wrong place.`);
  };
  const power = (): Node => { const a = atom(); if (is("^")) { i++; return { t: "op", op: "^", a, b: minus() }; } return a; };
  const minus = (): Node => { if (is("-")) { i++; return { t: "neg", a: minus() }; } if (is("+")) { i++; return minus(); } return power(); };
  const product = left(minus, "*", "/"), total = left(product, "+", "-"), compare: () => Node = left(total, "<", ">", "<=", ">=", "=");
  const out = compare();
  if (i < list.length) throw new BadFormula("Something is missing between two values.");
  return out;
}

export function refs(n: Node, into: { id: string; at?: string }[] = []): { id: string; at?: string }[] {
  if (n.t === "ref") { if (n.id !== "now") into.push({ id: n.id, at: n.at }); }
  else if (n.t === "neg") refs(n.a, into);
  else if (n.t === "op") { refs(n.a, into); refs(n.b, into); }
  else if (n.t === "call") n.args.forEach((a) => refs(a, into));
  return into;
}

export function tablesIn(n: Node, into: string[] = []): string[] {
  if (n.t === "neg") tablesIn(n.a, into);
  else if (n.t === "op") { tablesIn(n.a, into); tablesIn(n.b, into); }
  else if (n.t === "call") { const at = n.f === "look" ? 0 : n.f === "tax" ? 1 : -1; n.args.forEach((a, i) => (a.t === "name" ? i === at && into.push(a.id) : tablesIn(a, into))); }
  return into;
}

export type Got = { v: Q; u: Unit };
export class NoValue extends Error {}
export type Tables = { reading: (set: string, column: string, at: string) => Got; brackets: (set: string) => { from: Q; rate: Q }[] };
const noTables: Tables = { reading: () => { throw new NoValue("There is no data here."); }, brackets: () => { throw new NoValue("There is no data here."); } };
// `look` gives the value behind a name, or throws a NoValue saying why there is none.
export function work(n: Node, look: (id: string, at?: string) => Got, code = "USD", tables: Tables = noTables): Got {
  const go = (x: Node): Got => {
    if (x.t === "name" || x.t === "day") throw new BadFormula(x.t === "day" ? "A date can only be used to look something up." : "The name of a dataset is not a number.");
    if (x.t === "num") return { v: x.v, u: x.money ? { dims: { [code]: 1 }, kind: "plain" } : bareUnit };
    if (x.t === "ref") return look(x.id, x.at);
    if (x.t === "neg") { const a = go(x.a); return { v: neg(a.v), u: a.u }; }
    if (x.t === "op") {
      const a = go(x.a), b = go(x.b);
      if (x.op === "+") return { v: add(a.v, b.v), u: added(a.u, b.u) };
      if (x.op === "-") return { v: sub(a.v, b.v), u: a.u.kind === "percent" && b.u.kind === "percent" ? { dims: a.u.dims, kind: "points" } : added(a.u, b.u, "compared with") };
      if (x.op === "*") return { v: mul(a.v, b.v), u: times(a.u, b.u, 1) };
      if (x.op === "/") {
        if (b.v.n === 0n) throw new NoValue("Nothing can be divided by zero.");
        return { v: div(a.v, b.v), u: times(a.u, b.u, -1) };
      }
      if (x.op === "^") {
        if (Object.keys(b.u.dims).length && !b.u.dims.month) throw new WrongUnits("A power has to be a plain number.");
        if (a.v.n === 0n && b.v.n < 0n) throw new NoValue("Nothing can be divided by zero.");
        return { v: pow(a.v, b.v), u: a.u };
      }
      added(a.u, b.u, "compared with");
      const c = cmp(a.v, b.v), yes = x.op === "<" ? c < 0 : x.op === ">" ? c > 0 : x.op === "<=" ? c <= 0 : x.op === ">=" ? c >= 0 : c === 0;
      return { v: yes ? one : zero, u: bareUnit };
    }
    if (x.f === "if") { const c = go(x.args[0]), a = x.args[1], b = x.args[2]; return go(c.v.n !== 0n ? a : b); }
    if (x.f === "look") { const [set, column, at] = x.args as [{ id: string }, { id: string }, Node], when = at.t === "day" ? at.day : at.t === "ref" && at.id === "now" ? "now" : String(num(go(at).v)); return tables.reading(set.id, column.id, when); }
    if (x.f === "tax") {
      const income = go(x.args[0]), list = tables.brackets((x.args[1] as { id: string }).id);
      if (income.v.n < 0n) throw new NoValue("There is no tax on an income below zero.");
      // Only the part of the income inside each bracket is taxed at its rate.
      const due = list.reduce((s, b, i) => { const top = list[i + 1]?.from, high = top && cmp(income.v, top) > 0 ? top : income.v, part = sub(high, b.from); return part.n > 0n ? add(s, mul(part, b.rate)) : s; }, zero);
      return { v: due, u: income.u };
    }
    const args = x.args.map(go), all = () => args.reduce((u, a) => added(u, a.u), bareUnit);
    const best = (way: 1 | -1) => args.reduce((m, a) => (cmp(a.v, m.v) === way ? a : m)).v;
    if (x.f === "min") return { v: best(-1), u: all() };
    if (x.f === "max") return { v: best(1), u: all() };
    if (x.f === "sum" || x.f === "avg") { const v = args.reduce((s, a) => add(s, a.v), zero); return { v: x.f === "avg" ? div(v, of(args.length)) : v, u: all() }; }
    if (x.f === "abs") return { v: args[0].v.n < 0n ? neg(args[0].v) : args[0].v, u: args[0].u };
    if (x.f === "bare") return { v: args[0].v, u: bareUnit };
    if (x.f === "round") {
      // Rounded as it is read: a percentage to places of a percent.
      const k = args[0].u.kind === "percent" || args[0].u.kind === "points" ? of(100) : one;
      return { v: div(round(mul(args[0].v, k), Number(args[1]?.v.n ?? 0n)), k), u: args[0].u };
    }
    if (x.f === "grow") return { v: mul(args[0].v, pow(add(one, args[1].v), args[2].v)), u: args[0].u };
    if (x.f === "saved") {
      const [start, each, rate, months, first] = args;
      if (each.u.dims.month) each.u = times(each.u, { dims: { month: 1 }, kind: "plain" }, 1);
      added(start.u, each.u);
      const s = saved({ start: start.v, monthly: each.v, rate: rate.u.dims.month === -1 ? rate.v : div(rate.v, of(12)), steps: num(months.v), first: first ? num(first.v) : 1 });
      if ("why" in s) throw new NoValue(s.why);
      return { v: round(s.at(-1)?.balance ?? start.v, 2), u: start.u };
    }
    // The rate is by the year, however it was entered: a stored yearly rate is held by the month.
    const [amount, rate, months, extra] = args;
    const yearly = rate.u.dims.month === -1 ? mul(rate.v, of(12)) : rate.v;
    const s = schedule({ amount: amount.v, rate: yearly, months: num(months.v), extra: x.f === "owed" ? args[4]?.v : x.f === "apr" ? undefined : extra?.v });
    if ("why" in s) throw new NoValue(s.why);
    if (x.f === "owed") return { v: owedAfter(s, amount.v, num(args[3].v)), u: amount.u };
    if (x.f === "apr") { const a = aprOf(sub(amount.v, args[3].v), s.rows); if (a === null) throw new NoValue("With this fee nothing would be received."); return { v: of(Math.round(a * 1e6) / 1e6), u: { dims: {}, kind: "percent" } }; }
    return { v: x.f === "payment" ? s.payment : s.interest, u: amount.u };
  };
  return go(n);
}
// The same sums in ordinary floating point, for the hundreds of points a curve
// is drawn through. `null` where there is no value. Curves are plain numbers.
export function plot(n: Node, look: (id: string, at?: string) => number | null): number | null {
  const go = (x: Node): number => {
    if (x.t === "num") return num(x.v);
    if (x.t === "name" || x.t === "day") return NaN;
    if (x.t === "ref") return look(x.id, x.at) ?? NaN;
    if (x.t === "neg") return -go(x.a);
    if (x.t === "op") {
      const a = go(x.a), b = go(x.b);
      return x.op === "+" ? a + b : x.op === "-" ? a - b : x.op === "*" ? a * b : x.op === "/" ? a / b : x.op === "^" ? a ** b : Number(x.op === "<" ? a < b : x.op === ">" ? a > b : x.op === "<=" ? a <= b : x.op === ">=" ? a >= b : a === b);
    }
    if (x.f === "if") return go(x.args[0]) ? go(x.args[1]) : go(x.args[2]);
    const v = x.args.map(go), total = () => v.reduce((a, b) => a + b, 0);
    if (x.f === "min") return Math.min(...v);
    if (x.f === "max") return Math.max(...v);
    if (x.f === "sum") return total();
    if (x.f === "avg") return total() / v.length;
    if (x.f === "abs") return Math.abs(v[0]);
    if (x.f === "bare") return v[0];
    if (x.f === "round") { const k = 10 ** (v[1] ?? 0); return Math.round(v[0] * k) / k; }
    if (x.f === "grow") return v[0] * (1 + v[1]) ** v[2];
    throw new BadFormula(`A curve cannot use ${x.f}.`);
  };
  const v = go(n);
  return Number.isFinite(v) ? v : null;
}
export const whyNot = (e: unknown): string | null =>
  e instanceof NoValue || e instanceof WrongUnits || e instanceof BadFormula ? e.message : e instanceof TooLarge ? "This number is too large to work out." : e instanceof RangeError ? cap(e.message) + "." : null;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

// The same formula with one name changed, spacing and all.
export const renamed = (text: string, from: string, to: string) => text.replace(new RegExp(`(?<![\\w@])${from}(?![\\w(])`, "g"), to);
