// Ready graphs, people, causes and charts. Each brings the shared numbers it
// needs, so that it can be changed at once. The graphs are teaching models:
// their shapes are chosen to be clear, and are not measured. Pure.
import { addVariable } from "./model.ts";
import type { Econ, Variable } from "./schema.ts";

type Add = (name: string, value: number, more?: Omit<Partial<Variable>, "id" | "name" | "value">) => string;
type Make = (add: Add, work: (name: string, formula: string, more?: Omit<Partial<Variable>, "id" | "name">) => string) => Record<string, unknown>;
export type Preset = { id: string; name: string; about: string; words: string; make: Make };
const plain = { unit: "number" as const }, many = { unit: "count" as const, min: 0 }, pct = { unit: "percent" as const };

// Supply and demand, with both slopes and both starting points as numbers.
const sides = (add: Add) => { const d0 = add("Wanted if it were free", 200, many), dk = add("Fewer wanted for each $1", 2, { ...plain, min: 0 }), s0 = add("Offered if the price were zero", 20, plain), sk = add("More offered for each $1", 1, { ...plain, min: 0 }); return { d0, dk, s0, sk }; };
const market = (add: Add, more: Record<string, unknown> = {}, k = sides(add)) => ({
  across: { name: "Quantity", hi: 200 }, up: { name: "Price", hi: 100, unit: "money" }, demand: "demand", supply: "supply",
  curves: [{ id: "demand", name: "Demand", formula: `${k.d0} - ${k.dk} * P` }, { id: "supply", name: "Supply", formula: `${k.s0} + ${k.sk} * P` }], marks: [{ id: "settles", kind: "cross", a: "demand", b: "supply" }], ...more,
});
export const graphPresets: Preset[] = [
  { id: "market", name: "Supply and demand", about: "Two curves and where they meet", words: "equilibrium market price quantity", make: (add) => market(add) },
  { id: "surplus", name: "Who gains from a sale", about: "Consumer and producer surplus", words: "surplus welfare area gains", make: (add) => market(add, { shades: [{ id: "cs", kind: "consumer" }, { id: "ps", kind: "producer" }] }) },
  { id: "ceiling", name: "Price ceiling", about: "A highest price, and the shortage", words: "rent control shortage maximum", make: (add) => market(add, { rule: "ceiling", price: add("Highest price allowed", 40, { min: 0 }), priceName: "Price ceiling" }) },
  { id: "floor", name: "Price floor", about: "A lowest price, and the surplus", words: "minimum surplus support", make: (add) => market(add, { rule: "floor", price: add("Lowest price allowed", 75, { min: 0 }), priceName: "Price floor" }) },
  { id: "tax", name: "Tax on each sale", about: "Who pays it, what it raises, what is lost", words: "wedge deadweight subsidy incidence", make: (add) => market(add, { tax: add("Tax on each one", 15), shades: [{ id: "raised", kind: "tax" }, { id: "lost", kind: "loss" }] }) },
  { id: "ppf", name: "What can be made", about: "Production possibilities and opportunity cost", words: "ppf frontier scarcity tradeoff opportunity cost", make: (add) => { const a = add("Most robots", 100, many), b = add("Most pizzas", 100, many); return {
    across: { name: "Pizzas", hi: 120 }, up: { name: "Robots", hi: 120 }, curves: [{ id: "edge", name: "Everything in use", color: "#244BDA", of: "x", formula: `${a} * (1 - (x / ${b})^2)^0.5` }],
    marks: [{ id: "a", kind: "on", a: "edge", px: 40, name: "A" }, { id: "b", kind: "on", a: "edge", px: 80, name: "B" }, { id: "idle", kind: "spot", px: 62, py: 26, name: "Some unused", drop: false, values: false }], shades: [{ id: "can", kind: "under", a: "edge", name: "Possible" }] }; } },
  { id: "margin", name: "One more unit", about: "Marginal benefit and marginal cost", words: "marginal benefit cost decision", make: (add) => { const b = add("Worth of the first one", 20), c = add("Cost of the first one", 2); return {
    across: { name: "How many", hi: 12 }, up: { name: "For one more", hi: 24, unit: "money" }, curves: [{ id: "mb", name: "Marginal benefit", color: "#244BDA", of: "x", formula: `${b} - 2 * x` }, { id: "mc", name: "Marginal cost", color: "#CA4C2C", of: "x", formula: `${c} + x` }], marks: [{ id: "stop", kind: "cross", a: "mb", b: "mc", name: "Stop here" }] }; } },
  { id: "breakeven", name: "Break-even", about: "Revenue, costs, and where profit begins", words: "revenue cost profit loss fixed variable business", make: (add, work) => { const p = add("Price of one", 12, { min: 0 }), v = add("Cost of making one", 7, { min: 0 }), f = add("Costs before the first sale", 2500, { min: 0 }), q = work("Sales to break even", `${f} / (${p} - ${v})`, { unit: "number" }); return {
    across: { name: "Sold", hi: 1000 }, up: { name: "Dollars", hi: 12000, unit: "money" }, curves: [{ id: "in", name: "Revenue", of: "x", formula: `${p} * x`, color: "#2F7F8C" }, { id: "out", name: "All costs", of: "x", formula: `${f} + ${v} * x`, color: "#CA4C2C" }],
    marks: [{ id: "even", kind: "cross", a: "in", b: "out", name: "Break-even" }], shades: [{ id: "loss", kind: "between", a: "out", b: "in", start: 0, stop: q, name: "Loss", color: "#F0B9A6" }, { id: "profit", kind: "between", a: "in", b: "out", start: q, stop: 1000, name: "Profit", color: "#BFE3D1" }] }; } },
  { id: "spill", name: "Cost to others", about: "An externality, and the quantity that counts it", words: "externality pollution social cost pigou", make: (add) => { const h = add("Harm to others from each one", 30); return {
    across: { name: "Quantity", hi: 100 }, up: { name: "Price", hi: 120, unit: "money" }, demand: "mb", supply: "own", curves: [{ id: "mb", name: "Demand", of: "x", formula: "90 - x" }, { id: "own", name: "Own cost", of: "x", formula: "10 + x" }, { id: "all", name: "Full cost", of: "x", formula: `10 + x + ${h}`, color: "#8A4F7D" }],
    marks: [{ id: "now", kind: "cross", a: "mb", b: "own", name: "Market" }, { id: "best", kind: "cross", a: "mb", b: "all", name: "With the harm" }] }; } },
  { id: "labor", name: "Market for work", about: "Wages, jobs, and a minimum wage", words: "labor wage minimum employment unemployment", make: (add) => ({
    across: { name: "Workers", hi: 200 }, up: { name: "Hourly wage", hi: 30, unit: "money" }, demand: "firms", supply: "people", curves: [{ id: "firms", name: "Employers", formula: "200 - 6 * P" }, { id: "people", name: "Workers", formula: "4 * P" }], marks: [{ id: "settles", kind: "cross", a: "firms", b: "people" }], rule: "floor", price: add("Minimum wage", 24, { min: 0, per: "" }), priceName: "Minimum wage" }) },
  { id: "adas", name: "The whole economy", about: "Aggregate demand and supply", words: "ad as macro price level output recession inflation", make: (add) => ({
    across: { name: "Real output", hi: 100, ticks: false }, up: { name: "Price level", hi: 100, ticks: false }, curves: [{ id: "ad", name: "Total demand", of: "x", formula: "110 - x", shift: add("Extra total demand", 0, plain), color: "#244BDA" }, { id: "sras", name: "Supply, for now", of: "x", formula: "x - 10", shift: add("Extra cost of making things", 0, plain), color: "#CA4C2C" }, { id: "lras", name: "Supply, in the long run", formula: "60", color: "#2F7F8C" }], marks: [{ id: "now", kind: "cross", a: "ad", b: "sras", values: false }] }) },
  { id: "money", name: "Market for money", about: "Interest rate and the amount of money", words: "federal reserve money supply demand interest", make: (add) => ({
    across: { name: "Amount of money", hi: 100, ticks: false }, up: { name: "Interest rate", hi: 0.1, unit: "percent" }, demand: "md", supply: "ms", curves: [{ id: "md", name: "Demand for money", formula: "90 - 800 * P" }, { id: "ms", name: "Money supply", formula: add("Money supply", 50, plain) }], marks: [{ id: "rate", kind: "cross", a: "md", b: "ms" }] }) },
  { id: "loans", name: "Saving and borrowing", about: "Loanable funds", words: "loanable funds interest savings investment crowding", make: (add) => ({
    across: { name: "Amount lent", hi: 100, ticks: false }, up: { name: "Real interest rate", hi: 0.1, unit: "percent" }, demand: "borrow", supply: "save", curves: [{ id: "borrow", name: "Borrowers", formula: "90 - 800 * P", shift: add("Extra borrowing", 0, plain) }, { id: "save", name: "Savers", formula: "10 + 800 * P", shift: add("Extra saving", 0, plain) }], marks: [{ id: "rate", kind: "cross", a: "borrow", b: "save" }] }) },
  { id: "fx", name: "Exchange rate", about: "The price of another currency", words: "currency dollar euro trade foreign exchange", make: (add) => ({
    across: { name: "Euros traded", hi: 100, ticks: false }, up: { name: "Dollars for one euro", hi: 2, unit: "money" }, demand: "buy", supply: "sell", curves: [{ id: "buy", name: "People buying euros", formula: "110 - 50 * P", shift: add("Extra demand for euros", 0, plain) }, { id: "sell", name: "People selling euros", formula: "50 * P", shift: add("Extra supply of euros", 0, plain) }], marks: [{ id: "rate", kind: "cross", a: "buy", b: "sell" }] }) },
  { id: "phillips", name: "Inflation and jobs", about: "Phillips curve, short and long run", words: "phillips unemployment inflation", make: (add) => ({
    across: { name: "Unemployment", hi: 0.1, unit: "percent" }, up: { name: "Inflation", hi: 0.1, unit: "percent" }, curves: [{ id: "short", name: "Short run", of: "x", formula: "0.0015 / x", shift: add("Higher expected inflation", 0, pct), color: "#CA4C2C" }, { id: "long", name: "Long run", formula: add("Unemployment in the long run", 5, pct), color: "#2F7F8C" }], marks: [{ id: "now", kind: "cross", a: "short", b: "long" }] }) },
  { id: "cycle", name: "Ups and downs", about: "The business cycle around its trend", words: "business cycle recession expansion peak trough", make: () => ({
    across: { name: "Time", hi: 10, ticks: false }, up: { name: "Real output", hi: 10, ticks: false }, curves: [{ id: "trend", name: "Trend", of: "x", formula: "3 + 0.45 * x", dash: true, color: "#8A4F7D" }, { id: "real", name: "Output", of: "x", color: "#244BDA", points: Array.from({ length: 61 }, (_, i) => { const x = i / 6; return [Math.round(x * 1000) / 1000, Math.round((3 + 0.45 * x + 1.3 * Math.sin((x * Math.PI) / 2.5)) * 1000) / 1000]; }) }],
    marks: [{ id: "peak", kind: "on", a: "real", px: 1.47, name: "Peak", drop: false, values: false }, { id: "trough", kind: "on", a: "real", px: 3.53, name: "Trough", drop: false, values: false }] }) },
  { id: "advantage", name: "Why people trade", about: "Comparative advantage of two people", words: "comparative advantage specialization trade", make: () => ({
    across: { name: "Loaves in a day", hi: 24 }, up: { name: "Fish in a day", hi: 24 }, curves: [{ id: "one", name: "Ana alone", of: "x", formula: "20 - 2 * x", color: "#244BDA" }, { id: "two", name: "Ben alone", of: "x", formula: "10 - 0.5 * x", color: "#CA4C2C" }] }) },
  { id: "table", name: "Curve from a table", about: "Type the points yourself", words: "schedule points custom data demand", make: () => ({
    across: { name: "Quantity", hi: 100 }, up: { name: "Price", hi: 10, unit: "money" }, curves: [{ id: "demand", name: "Demand", color: "#244BDA", points: [[10, 9], [22, 7], [36, 5], [55, 3], [82, 1]] }] }) },
];

const incomes = [10, 20, 30, 40, 100], bids = [90, 75, 60, 45, 30, 15];
export const peoplePresets: Preset[] = [
  { id: "queue", name: "Queue of buyers", about: "What each would pay, then the demand steps", words: "line customers willingness to pay demand schedule", make: (add) => ({ view: "queue", price: undefined, list: bids.map((v, i) => ({ id: `p${i}`, name: `Buyer ${i + 1}`, value: add(`Buyer ${i + 1} would pay`, v, { min: 0 }) })) }) },
  { id: "schedule", name: "Demand, person by person", about: "The most each would pay, in order", words: "steps demand schedule price", make: (add) => ({ view: "schedule", price: add("Price", 50, { min: 0 }), list: bids.map((v, i) => ({ id: `p${i}`, name: `Buyer ${i + 1}`, value: add(`Buyer ${i + 1} would pay`, v, { min: 0 }) })) }) },
  { id: "ranked", name: "Incomes in order", about: "Mean and median among five people", words: "inequality distribution average mean median", make: (add) => ({ view: "ranked", mean: true, median: true, list: incomes.map((v, i) => ({ id: `p${i}`, name: `Person ${i + 1}`, value: add(`Income of person ${i + 1}`, v) })) }) },
  { id: "share", name: "Shares of all income", about: "One bar, one whole", words: "inequality percent top fifth", make: (add) => ({ view: "share", top: 0.2, h: 0.6, list: incomes.map((v, i) => ({ id: `p${i}`, name: `Person ${i + 1}`, value: add(`Income of person ${i + 1}`, v) })) }) },
  { id: "lorenz", name: "Lorenz curve", about: "The staircase of shares", words: "inequality gini lorenz", make: (add) => ({ view: "lorenz", w: 0.6, h: 0.9, list: incomes.map((v, i) => ({ id: `p${i}`, name: `Person ${i + 1}`, value: add(`Income of person ${i + 1}`, v) })) }) },
];
export const causePresets: Preset[] = [
  { id: "chain", name: "What leads to what", about: "Causes, and how each one works", words: "cause effect diagram because chain", make: () => ({
    nodes: [{ id: "n1", name: "First thing", px: 0.14, py: 0.5 }, { id: "n2", name: "What it changes", px: 0.5, py: 0.5 }, { id: "n3", name: "What follows", px: 0.86, py: 0.5 }], links: [{ id: "l1", from: "n1", to: "n2", how: "say how" }, { id: "l2", from: "n2", to: "n3", how: "say how" }] }) },
  { id: "fork", name: "It depends", about: "One change, two possible answers", words: "branch condition if decision", make: () => ({
    nodes: [{ id: "n1", name: "Something changes", px: 0.16, py: 0.5 }, { id: "n2", name: "One answer", px: 0.82, py: 0.2 }, { id: "n3", name: "The other answer", px: 0.82, py: 0.8 }], links: [{ id: "l1", from: "n1", to: "n2", only: "this is so" }, { id: "l2", from: "n1", to: "n3", only: "that is so" }] }) },
];
const years = [2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008], one = [100, 104, 109, 113, 112, 118, 126, 131], two = [100, 101, 103, 108, 115, 119, 121, 124];
const both = (rows: (v: number, i: number) => unknown = (v) => v) => [{ id: "a", name: "First line", rows: years.map((y, i) => [y, rows(one[i], i)]) }, { id: "b", name: "Second line", rows: years.map((y, i) => [y, rows(two[i], i)]) }];
export const chartPresets: Preset[] = [
  { id: "line", name: "Lines over time", about: "Type, paste or import the numbers", words: "time series data line history", make: () => ({ form: "line", zero: false, across: { name: "Year" }, up: { name: "Made-up index" }, series: both() }) },
  { id: "columns", name: "Bars side by side", about: "Groups of bars", words: "column grouped data", make: () => ({ form: "bars", series: [{ id: "a", name: "Before", rows: [["Food", 420], ["Rent", 900], ["Gas", 160]] }, { id: "b", name: "After", rows: [["Food", 460], ["Rent", 980], ["Gas", 150]] }], up: { unit: "money" } }) },
  { id: "stacked", name: "Stacked bars", about: "Parts that add up", words: "stack total parts data", make: () => ({ form: "stacked", series: [{ id: "a", name: "Food", rows: [["2001", 420], ["2004", 460], ["2007", 520]] }, { id: "b", name: "Rent", rows: [["2001", 800], ["2004", 900], ["2007", 1000]] }], up: { unit: "money" } }) },
  { id: "slope", name: "Then and now", about: "Slopes between two moments", words: "slope change before after", make: () => ({ form: "slope", w: 0.7, zero: false, series: [{ id: "a", name: "Bread", rows: [[2001, 2], [2008, 3]] }, { id: "b", name: "Milk", rows: [[2001, 3], [2008, 3.4]] }, { id: "c", name: "Eggs", rows: [[2001, 1.5], [2008, 2.6]] }], up: { unit: "money" } }) },
  { id: "small", name: "Small charts", about: "One each, on the same scale", words: "small multiples panels facets", make: () => ({ form: "small", zero: false, w: 0.86, h: 0.6, series: [...both(), { id: "c", name: "Third line", rows: years.map((y, i) => [y, 100 + i * 2]) }] }) },
  { id: "dots", name: "Path of two measures", about: "A connected scatter plot", words: "scatter connected path phillips", make: () => ({ form: "dots", zero: false, across: { name: "One measure" }, up: { name: "The other measure" }, series: [{ id: "a", name: "Year by year", rows: [[3, 8], [4, 6.5], [5.5, 5], [5, 4], [4.2, 4.6], [3.4, 6]] }] }) },
];
export const presetsFor = { graph: graphPresets, people: peoplePresets, causes: causePresets, chart: chartPresets } as const;

export function applyPreset(e: Econ, kind: keyof typeof presetsFor, id?: string): [Econ, Record<string, unknown>] {
  const list = presetsFor[kind], p = list.find((x) => x.id === id) ?? list[0];
  let now = e;
  const put = (name: string, more: Omit<Partial<Variable>, "id" | "name">): string => {
    // The same number under the same name is taken up again, not made twice.
    const had = now.variables.find((v) => v.name === name && !v.formula === !more.formula);
    if (had) return had.id;
    const [next, made] = addVariable(now, { name, ...more });
    now = next;
    return made;
  };
  const own = p.make((name, value, more) => put(name, { value, start: value, ...more }), (name, formula, more) => put(name, { formula, ...more }));
  return [now, own];
}
