// The example films. Each one is an ordinary project, made of the same scenes,
// objects and numbers as anything built by hand, so each is also a template.
// The figures are invented unless a source is named, and the picture says so.
import { build, guess } from "./data.ts";
import { jobsFile, jobsSource } from "./jobs.ts";
import { creditsOf } from "../credits.ts";
import { parseStoryboard, type Storyboard } from "../schema.ts";

type Loose = Record<string, unknown>;
const at = (x: number, y: number, w: number, h: number, tall?: [number, number, number, number]) => ({ x, y, w, h, ...(tall ? { tall: { x: tall[0], y: tall[1], w: tall[2], h: tall[3] } } : {}) });
const film = (title: string, econ: Loose, scenes: Loose[], meta: Loose = {}): Storyboard => {
  const res = parseStoryboard({ meta: { title, theme: "everyday", fonts: "modern", captions: "bar", grain: true, score: "none", soundEffects: true, ...meta }, econ, scenes: scenes.map((s, i) => ({ id: `s${i + 1}`, type: "econ", ...s })) });
  if (!res.ok) throw new Error(`${title}: ${res.errors.join("; ")}`);
  // A film that ends on its credits names what it used.
  const sb = res.storyboard;
  return { ...sb, scenes: sb.scenes.map((s) => (s.type === "credits" ? { ...s, sources: creditsOf(sb) } : s)) };
};
const money = (id: string, name: string, value: number, more: Loose = {}) => ({ id, name, value, start: value, unit: "money", ...more });

export function burgerFilm(): Storyboard {
  const costs = ["ingredients", "labor", "rent", "utilities", "packaging", "other"];
  const lines = [
    { id: "ingredients", name: "Ingredients", value: "ingredients", prop: "ingredients" }, { id: "labor", name: "Labor", value: "labor", prop: "worker" }, { id: "rent", name: "Rent", value: "rent", prop: "building" },
    { id: "utilities", name: "Utilities", value: "utilities", prop: "power" }, { id: "packaging", name: "Packaging", value: "packaging", prop: "packaging" }, { id: "other", name: "Other operating costs", value: "other", prop: "other" },
  ];
  const sale = (view: string, more: Loose) => ({ id: "sale", kind: "breakdown", name: "Where the money goes", view, title: "Order 0142", item: "Burger", totalName: "Total", total: "price", lines, restName: "Left over", lossName: "Short by", restProp: "shop", ...more });
  const burger = (more: Loose) => ({ id: "burger", kind: "prop", name: "Product", art: "burger", ...more });
  return film("Where a $15 burger goes", {
    variables: [
      money("price", "Price of one burger", 15, { min: 0, note: "Before sales tax and tips." }),
      money("ingredients", "Ingredients", 4.5, { min: 0 }), money("labor", "Labor", 4, { min: 0 }), money("rent", "Rent", 1.5, { min: 0 }), money("utilities", "Utilities", 0.75, { min: 0 }), money("packaging", "Packaging", 0.5, { min: 0 }), money("other", "Other operating costs", 2.25, { min: 0 }),
      { id: "costs", name: "All costs", unit: "money", formula: costs.join(" + "), note: "What this sale is charged with in the accounts. Rent is not handed over burger by burger." },
      { id: "profit", name: "Left over from this sale", unit: "money", formula: "price - costs" },
      { id: "margin", name: "Operating margin", unit: "percent", formula: "profit / price" },
    ],
    scenarios: [{ id: "dearer", name: "Ingredients cost more", set: { ingredients: 5.75 } }],
  }, [
    { headline: "The burger and its price", durationInSeconds: 4, ground: "counter", shots: [{ at: 0, x: 0.5, y: 0.5, zoom: 1.07, glide: 4 }], objects: [
      burger({ ...at(0.41, 0.52, 0.38, 0.58, [0.46, 0.53, 0.76, 0.35]), enter: "none", apart: 0.55, keys: [{ at: 0.1, over: 0.9, ease: "settle", apart: 0 }] }),
      { id: "tag", kind: "tag", name: "Price tag", value: "price", ...at(0.755, 0.38, 0.31, 0.34, [0.68, 0.27, 0.5, 0.19]), rotation: 5, at: 0.9, over: 0.9 },
    ] },
    { headline: "The receipt", durationInSeconds: 5, ground: "counter", objects: [
      burger({ ...at(0.17, 0.61, 0.24, 0.36, [0.24, 0.635, 0.38, 0.17]) }),
      sale("receipt", { ...at(0.455, 0.31, 0.18, 0.34, [0.6, 0.375, 0.34, 0.2]), at: 0.4, over: 1.3, keys: [{ at: 2.5, over: 1, x: 0.79, y: 0.42, w: 0.31, h: 0.54, tall: { x: 0.6, y: 0.3, w: 0.62, h: 0.34 } }] }),
      { id: "register", kind: "prop", name: "Cash register", art: "register", ...at(0.5, 0.6, 0.31, 0.44, [0.68, 0.6, 0.56, 0.25]), at: 0.1, keys: [{ at: 2.5, over: 1, x: 0.45, tall: { x: 0.68, y: 0.6, w: 0.56, h: 0.25 } }] },
      { id: "tag", kind: "tag", name: "Price tag", value: "price", ...at(0.49, 0.4, 0.12, 0.13, [0.68, 0.43, 0.26, 0.09]), rotation: 0, at: 0.9, over: 1, until: 1.9 },
    ] },
    { headline: "What the total covers", durationInSeconds: 7, objects: [
      burger({ ...at(0.12, 0.52, 0.17, 0.28, [0.2, 0.155, 0.28, 0.12]) }),
      sale("split", { ...at(0.61, 0.52, 0.7, 0.86, [0.52, 0.525, 0.86, 0.6]), over: 1.2, lines: lines.map((l, i) => ({ ...l, at: 1.3 + i * 0.75 })) }),
    ] },
    { headline: "What is left", durationInSeconds: 5, shots: [{ at: 0.2, x: 0.6, y: 0.62, zoom: 1.055, glide: 3.4 }], objects: [
      sale("split", { ...at(0.36, 0.55, 0.56, 0.8, [0.52, 0.385, 0.84, 0.5]), over: 1.2, focus: ["rest"], restProp: undefined }),
      { id: "shop", kind: "prop", name: "Restaurant", art: "shop", ...at(0.81, 0.7, 0.28, 0.44, [0.25, 0.735, 0.36, 0.17]), enter: "pop", at: 0.8 },
      { id: "left", kind: "figure", name: "Amount left", value: "profit", label: "left over from this sale", lossLabel: "lost on this sale", tone: "auto", size: 130, ...at(0.81, 0.24, 0.32, 0.24, [0.7, 0.715, 0.54, 0.1]), at: 1.5 },
      { id: "margin", kind: "note", name: "Margin", text: "{margin} operating margin", size: 48, ...at(0.81, 0.4, 0.36, 0.08, [0.7, 0.79, 0.56, 0.05]), at: 2.4 },
    ] },
    { headline: "One cost goes up", durationInSeconds: 7, scenario: "dearer", objects: [
      sale("split", { ...at(0.36, 0.53, 0.58, 0.86, [0.52, 0.38, 0.84, 0.5]), at: 1.5, over: 2, ghost: "base", restProp: "shop" }),
      { id: "change", kind: "note", name: "The change", look: "slip", text: "Ingredients {ingredients@dearer - ingredients@base|sign}", size: 46, ...at(0.81, 0.55, 0.26, 0.12, [0.5, 0.815, 0.7, 0.055]), at: 0.7 },
      { id: "same", kind: "note", name: "What stays", text: "Price and the other costs stay the same", size: 42, ...at(0.81, 0.7, 0.26, 0.14, [0.5, 0.87, 0.84, 0.05]), at: 1.1 },
      { id: "left", kind: "figure", name: "Amount left", value: "profit", label: "left over from this sale", lossLabel: "lost on this sale", tone: "auto", size: 130, ...at(0.81, 0.24, 0.32, 0.24, [0.5, 0.725, 0.84, 0.1]), at: 1.5, over: 2 },
    ] },
    { headline: "Same price, two results", durationInSeconds: 7, ground: "counter", scenario: "dearer", objects: [
      burger({ ...at(0.2, 0.59, 0.29, 0.42, [0.3, 0.67, 0.5, 0.2]), at: 0.4 }),
      { id: "tag", kind: "tag", name: "Price tag", value: "price", ...at(0.39, 0.32, 0.19, 0.22, [0.74, 0.6, 0.4, 0.14]), rotation: 5, at: 0.8, over: 0.8 },
      { id: "both", kind: "bars", name: "Before and after", title: "Left over from one sale", diff: true, diffName: "for the restaurant", items: [{ id: "before", name: "Before", value: "profit@base", tone: "good", at: 1.4 }, { id: "after", name: "Ingredients {ingredients@dearer - ingredients@base|sign}", value: "profit@dearer", tone: "good", at: 2.2 }], ...at(0.73, 0.39, 0.47, 0.64, [0.5, 0.29, 0.84, 0.4]) },
    ] },
  ]);
}

const count = (id: string, name: string, value: number, more: Loose = {}) => ({ id, name, value, start: value, unit: "count", min: 0, ...more });
const note = (id: string, text: string, place: Loose, more: Loose = {}) => ({ id, kind: "note", text, size: 44, ...place, ...more });

export function sneakerFilm(): Storyboard {
  const graph = (more: Loose) => ({
    id: "market", kind: "graph", name: "The market", across: { name: "Pairs", lo: 0, hi: 200, step: 40 }, up: { name: "Price", lo: 0, hi: 120, unit: "money", step: 20 }, demand: "demand", supply: "supply",
    curves: [{ id: "demand", name: "Demand", formula: "d0 - d_step * P", at: 1.2 }, { id: "supply", name: "Supply", formula: "s0 + s_step * P", at: 2.5 }], marks: [{ id: "settles", kind: "cross", a: "demand", b: "supply", at: 4 }], ...more,
  });
  const shoe = (more: Loose) => ({ id: "shoe", kind: "prop", name: "Product", art: "sneaker", ...more }), tag = (value: string, more: Loose) => ({ id: "tag", kind: "tag", name: "Price tag", value, ...more });
  const side = at(0.845, 0.76, 0.24, 0.28, [0.26, 0.82, 0.38, 0.16]), price = at(0.86, 0.5, 0.17, 0.2, [0.72, 0.82, 0.32, 0.12]), room = at(0.36, 0.54, 0.66, 0.88, [0.5, 0.445, 0.94, 0.56]);
  return film("A sneaker sells out", {
    variables: [
      count("d0", "Pairs wanted if they were free", 200), { id: "d_step", name: "Fewer wanted for each $1", value: 2, start: 2, unit: "number", min: 0 }, { id: "s0", name: "Pairs offered at a price of zero", value: 20, start: 20, unit: "number" }, { id: "s_step", name: "More offered for each $1", value: 1, start: 1, unit: "number", min: 0 },
      { id: "price", name: "Price where the market settles", unit: "money", formula: "$1 * (d0 - s0) / (d_step + s_step)" }, { id: "pairs", name: "Pairs sold there", unit: "count", formula: "s0 + s_step * bare(price)" }, money("asked", "Price asked on release day", 40, { min: 0 }),
    ],
    scenarios: [{ id: "hype", name: "More people want them", set: { d0: 230 } }],
  }, [
    { headline: "The sneaker and its price", durationInSeconds: 4, ground: "counter", objects: [
      shoe({ ...at(0.4, 0.56, 0.52, 0.6, [0.48, 0.54, 0.86, 0.36]), at: 0.1, enter: "rise" }), tag("price", { ...at(0.79, 0.36, 0.28, 0.32, [0.68, 0.27, 0.48, 0.18]), rotation: 5, at: 0.9, over: 0.9 }),
    ] },
    { headline: "Wanted and offered", durationInSeconds: 6.5, objects: [graph({ ...room, at: 0.4 }), shoe({ ...side }), tag("price", { ...price, rotation: 5 })] },
    { headline: "The price is set lower", durationInSeconds: 6.5, objects: [
      graph({ ...room, rule: "price", price: "asked", at: 1.1, over: 1.7 }), shoe({ ...side }), tag("asked", { ...price, rotation: 5, at: 1.1, over: 0.9 }),
      note("why", "The price changes, and the curves stay where they are", at(0.845, 0.2, 0.26, 0.26, [0.5, 0.125, 0.9, 0.07]), { at: 3.2 }),
    ] },
    { headline: "Back to where it settles", durationInSeconds: 3, objects: [graph({ ...room, at: 0.3, over: 1.3 }), shoe({ ...side }), tag("price", { ...price, rotation: 5, at: 0.3, over: 0.9 })] },
    { headline: "More people want them", durationInSeconds: 6.5, scenario: "hype", objects: [
      graph({ ...room, ghost: "base", at: 1.1, over: 1.8 }), shoe({ ...side }), tag("price", { ...price, rotation: 5, at: 1.4, over: 1.2 }),
      note("why", "More are wanted at every price, so the whole curve moves", at(0.845, 0.2, 0.26, 0.26, [0.5, 0.125, 0.9, 0.07]), { at: 3 }),
    ] },
    { headline: "Two different changes", durationInSeconds: 3.5, scenario: "hype", objects: [
      graph({ ...room, ghost: "base" }), shoe({ ...at(0.845, 0.8, 0.2, 0.22, [0.2, 0.79, 0.3, 0.12]) }), tag("price", { ...at(0.86, 0.6, 0.13, 0.15, [0.2, 0.875, 0.22, 0.07]), rotation: 0 }),
      { id: "up", kind: "figure", value: "price", was: "price@base", label: "price", size: 84, ...at(0.845, 0.17, 0.27, 0.16, [0.68, 0.77, 0.54, 0.075]), at: 0.4 }, { id: "sold", kind: "figure", value: "pairs", was: "pairs@base", label: "pairs sold", size: 84, ...at(0.845, 0.37, 0.27, 0.16, [0.68, 0.855, 0.54, 0.075]), at: 0.9 },
    ] },
  ]);
}

export function basketFilm(): Storyboard {
  const lines = [{ id: "bread", name: "Bread", qty: "breads", each: "bread", value: "breads * bread", prop: "bread" }, { id: "milk", name: "Milk", qty: "milks", each: "milk", value: "milks * milk", prop: "milk" }];
  const basket = (more: Loose) => ({ id: "basket", kind: "breakdown", view: "basket", name: "The basket", totalName: "Same basket", total: "basket", lines, rest: false, ...more });
  return film("The same basket, a year later", {
    variables: [
      count("breads", "Loaves of bread", 2), money("bread", "Price of a loaf", 3, { min: 0 }), count("milks", "Cartons of milk", 1), money("milk", "Price of a carton", 4, { min: 0 }), money("wage", "Pay for an hour of work", 15, { min: 0, per: "hour" }),
      { id: "basket", name: "The basket", unit: "money", formula: "breads * bread + milks * milk" }, { id: "minutes", name: "Work to pay for it", unit: "minutes", formula: "basket / wage" },
      { id: "loaf_up", name: "Rise in the price of a loaf", unit: "percent", formula: "bread / bread@base - 1", round: 4 }, { id: "basket_up", name: "Rise in the cost of the basket", unit: "percent", formula: "basket / basket@base - 1", round: 4 },
    ],
    scenarios: [{ id: "later", name: "A year later", set: { bread: 4 } }],
  }, [
    { headline: "What is bought", durationInSeconds: 4, ground: "counter", objects: [
      { id: "bag", kind: "prop", name: "Basket", art: "basket", ...at(0.4, 0.55, 0.46, 0.66, [0.5, 0.56, 0.8, 0.36]), enter: "rise" }, { id: "cost", kind: "tag", name: "Cost", value: "basket", ...at(0.77, 0.38, 0.28, 0.32, [0.68, 0.27, 0.48, 0.18]), rotation: 5, at: 0.9 },
    ] },
    { headline: "Count it up", durationInSeconds: 7, objects: [basket({ ...at(0.5, 0.47, 0.84, 0.78, [0.5, 0.45, 0.9, 0.62]), at: 0.3 })] },
    { headline: "One price goes up", durationInSeconds: 7, scenario: "later", objects: [basket({ ...at(0.5, 0.47, 0.84, 0.78, [0.5, 0.45, 0.9, 0.62]), at: 1.4, over: 1.6 }), note("same", "Exactly the same things in the basket", at(0.5, 0.925, 0.8, 0.09, [0.5, 0.83, 0.86, 0.06]), { at: 0.9 })] },
    { headline: "One price and the whole basket", durationInSeconds: 6, scenario: "later", objects: [
      { id: "rises", kind: "bars", title: "How much more, in percent", items: [{ id: "a", name: "A loaf", value: "loaf_up", color: "#CA4C2C" }, { id: "b", name: "The basket", value: "basket_up", color: "#244BDA" }], ...at(0.42, 0.5, 0.58, 0.82, [0.5, 0.42, 0.88, 0.58]) },
      note("not", "One basket. It is not an official price index.", at(0.84, 0.5, 0.25, 0.3, [0.5, 0.82, 0.86, 0.09]), { at: 2.2 }),
    ] },
    { headline: "Paid for in minutes", durationInSeconds: 6, scenario: "later", objects: [
      { id: "work", kind: "bars", title: "Work to pay for the basket", diff: true, diffName: "of work", items: [{ id: "a", name: "Before", value: "minutes@base", color: "#83C9AC" }, { id: "b", name: "A year later", value: "minutes", color: "#E7B74A" }], ...at(0.42, 0.5, 0.58, 0.82, [0.5, 0.42, 0.88, 0.58]) },
      { id: "job", kind: "prop", name: "Worker", art: "worker", ...at(0.85, 0.62, 0.17, 0.44, [0.26, 0.83, 0.26, 0.17]) }, note("pay", "At {wage}, before and after", at(0.85, 0.27, 0.25, 0.16, [0.68, 0.83, 0.5, 0.09]), { at: 1 }),
    ] },
  ]);
}

export function incomeFilm(): Storyboard {
  const who = ["Ana", "Ben", "Cleo", "Dev", "Eve"], pay = [10, 20, 30, 40, 100];
  const people = (view: string, more: Loose) => ({ id: "five", kind: "people", name: "Five people", view, list: who.map((name) => ({ id: name.toLowerCase(), name, value: name.toLowerCase() })), ...more }), room = at(0.5, 0.52, 0.84, 0.84, [0.5, 0.46, 0.92, 0.6]);
  return film("Five people, one average", { variables: who.map((name, i) => money(name.toLowerCase(), `What ${name} makes in an hour`, pay[i])) }, [
    { headline: "Five people", durationInSeconds: 4.5, ground: "street", objects: [people("queue", { ...room, at: 0.2, title: "What each makes in an hour" })] },
    { headline: "In order", durationInSeconds: 8, objects: [people("ranked", { ...room, mean: true, meanAt: 2.6, median: true, medianAt: 4.8, title: "What each makes in an hour" })] },
    { headline: "Shares of the whole", durationInSeconds: 5.5, objects: [people("share", { ...room, top: 0.2, title: "Shares of all they make" })] },
    { headline: "The Lorenz curve", durationInSeconds: 7, objects: [people("lorenz", { ...at(0.38, 0.52, 0.6, 0.92, [0.5, 0.42, 0.9, 0.56]) }), note("read", "The first four people, 80%, make half of it", at(0.84, 0.4, 0.27, 0.3, [0.5, 0.8, 0.86, 0.1]), { at: 2.6 })] },
  ]);
}

export function paydayFilm(): Storyboard {
  const month = (view: string, more: Loose) => ({ id: "month", kind: "cash", name: "The month", view, start: "start", days: 30, events: [{ id: "rent", name: "Rent", way: "out", amount: "rent", day: "rent_day" }, { id: "pay1", name: "Pay", way: "in", amount: "pay", day: 5 }, { id: "pay2", name: "Pay", way: "in", amount: "pay", day: 19 }, { id: "bills", name: "Bills", way: "out", amount: "bills", day: 20 }], ...more }), room = at(0.5, 0.53, 0.88, 0.86, [0.5, 0.455, 0.92, 0.62]);
  return film("Same month, different payday", {
    variables: [money("start", "Cash at the start", 100), money("pay", "Each paycheck", 1000, { min: 0 }), money("rent", "Rent", 900, { min: 0 }), { id: "rent_day", name: "Day the rent is due", value: 3, start: 3, unit: "number", min: 1, max: 30 }, money("bills", "Bills later in the month", 800, { min: 0 })],
    scenarios: [{ id: "moved", name: "Rent due on day 6", set: { rent_day: 6 } }],
  }, [
    { headline: "One month", durationInSeconds: 5.4, objects: [month("calendar", { ...room, at: 0.3, cues: { "run!": 1 } })] },
    { headline: "What is there each day", durationInSeconds: 9.1, objects: [month("balance", { ...room, at: 0.4, over: 2.6, cues: { "low!": 3.6 } })] },
    { headline: "One date moves", durationInSeconds: 8, scenario: "moved", objects: [month("balance", { ...room, at: 1.6, over: 2.2, ghost: "base", termsText: "The rent is due later, and nothing else changes. Every payment clears, with no fees." })] },
    { headline: "The same end, two months", durationInSeconds: 7.5, scenario: "moved", objects: [month("ends", { ...room, at: 0.6, over: 1.6, ghost: "base", termsText: "Every payment clears, with no fees.", cues: { "low!": 1.4, "end!": 3.4 } })] },
  ]);
}

export function carFilm(): Storyboard {
  const loans = (view: string, more: Loose) => ({ id: "loans", kind: "loan", name: "Two loans", view, sides: [{ id: "short", name: "{short} months", amount: "borrowed", rate: "rate", months: "short", color: "#244BDA" }, { id: "long", name: "{long} months", amount: "borrowed", rate: "rate", months: "long", color: "#CA4C2C" }], ...more }), room = at(0.5, 0.53, 0.88, 0.86, [0.5, 0.455, 0.92, 0.64]);
  const car = (more: Loose) => ({ id: "car", kind: "prop", name: "Car", art: "car", ...more });
  return film("Two loans for one car", {
    variables: [
      money("borrowed", "Amount borrowed", 30000, { min: 0 }), { id: "rate", name: "Yearly interest rate", value: 6, start: 6, unit: "percent", per: "year", min: 0, note: "Nominal, worked out each month." },
      { id: "short", name: "Months of the short loan", value: 48, start: 48, unit: "number", min: 1 }, { id: "long", name: "Months of the long loan", value: 72, start: 72, unit: "number", min: 1 },
      { id: "pay_short", name: "Monthly payment, short loan", unit: "money", formula: "payment(borrowed, rate, short)" }, { id: "pay_long", name: "Monthly payment, long loan", unit: "money", formula: "payment(borrowed, rate, long)" },
      { id: "int_short", name: "All interest, short loan", unit: "money", formula: "interest(borrowed, rate, short)" }, { id: "int_long", name: "All interest, long loan", unit: "money", formula: "interest(borrowed, rate, long)" },
      { id: "eased", name: "Less to pay each month", unit: "money", formula: "pay_short - pay_long" }, { id: "dearer", name: "More interest in all", unit: "money", formula: "int_long - int_short" },
    ],
  }, [
    { headline: "The car and the amount", durationInSeconds: 5, ground: "street", objects: [car({ ...at(0.42, 0.6, 0.56, 0.5, [0.5, 0.6, 0.9, 0.3]), at: 0.1, enter: "slide" }), { id: "tag", kind: "tag", name: "Borrowed", value: "borrowed", label: "borrowed", ...at(0.8, 0.32, 0.29, 0.32, [0.68, 0.32, 0.5, 0.18]), rotation: 5, at: 1 }] },
    { headline: "A square for each month", durationInSeconds: 11, objects: [loans("calendar", { ...room, at: 0.3, sides: [{ id: "short", name: "{short} months", amount: "borrowed", rate: "rate", months: "short", color: "#244BDA", at: 1 }, { id: "long", name: "{long} months", amount: "borrowed", rate: "rate", months: "long", color: "#CA4C2C", at: 4.8 }] })] },
    { headline: "What each payment pays", durationInSeconds: 10, objects: [loans("payments", { ...room, at: 0.6, over: 2.8, cues: { "done!": 4.6 } })] },
    { headline: "Interest adding up", durationInSeconds: 11, objects: [loans("interest", { ...room, at: 0.6, over: 2.6, cues: { "gap!": 5.2 } })] },
    { headline: "Less each month, more in all", durationInSeconds: 8, objects: [
      car({ ...at(0.5, 0.29, 0.34, 0.34, [0.5, 0.2, 0.7, 0.24]), at: 0.4 }),
      { id: "less", kind: "figure", name: "Less each month", value: "eased", label: "less to pay each month with the longer loan", size: 120, tone: "good", ...at(0.27, 0.7, 0.42, 0.34, [0.5, 0.45, 0.84, 0.2]), at: 1.2 },
      { id: "more", kind: "figure", name: "More in all", value: "dearer", label: "more interest by the time it is paid off", size: 120, tone: "bad", ...at(0.73, 0.7, 0.42, 0.34, [0.5, 0.71, 0.84, 0.2]), at: 2.8 },
    ] },
  ]);
}

export function savingFilm(): Storyboard {
  const jars = (view: string, more: Loose) => ({ id: "jars", kind: "grow", name: "Two savers", view, steps: "months", sides: [{ id: "now", name: "Starts in month {first_now}", start: "start", monthly: "each", rate: "rate", first: "first_now", color: "#244BDA" }, { id: "later", name: "Starts in month {first_later}", start: "start", monthly: "each", rate: "rate", first: "first_later", color: "#CA4C2C" }], ...more }), room = at(0.5, 0.53, 0.88, 0.86, [0.5, 0.455, 0.92, 0.64]);
  return film("Start now, start later", {
    variables: [
      money("start", "Cash both begin with", 1000, { min: 0 }), money("each", "Put in each month", 100, { min: 0 }), { id: "rate", name: "Supposed return each year", value: 12, start: 12, unit: "percent", per: "year", note: "1% a month, chosen to be easy to follow. Nobody can promise it." }, { id: "months", name: "Months shown", value: 60, start: 60, unit: "number", min: 1 },
      { id: "first_now", name: "First month, early saver", value: 1, start: 1, unit: "number", min: 1 }, { id: "first_later", name: "First month, late saver", value: 25, start: 25, unit: "number", min: 1 },
    ],
    scenarios: [{ id: "none", name: "No return at all", set: { rate: 0 } }],
  }, [
    { headline: "The same start", durationInSeconds: 4, ground: "table", objects: [{ id: "pig", kind: "prop", name: "Piggy bank", art: "piggy", ...at(0.4, 0.57, 0.42, 0.56, [0.48, 0.56, 0.8, 0.34]), at: 0.1, enter: "rise" }, { id: "tag", kind: "tag", name: "Cash", value: "start", ...at(0.77, 0.36, 0.28, 0.32, [0.68, 0.28, 0.48, 0.18]), rotation: 5, at: 0.9 }] },
    { headline: "No return at all", durationInSeconds: 8, scenario: "none", objects: [jars("stack", { ...room, at: 0.3 })] },
    { headline: "With a supposed return", durationInSeconds: 7, objects: [jars("stack", { ...room, at: 1.2, over: 2.2 })] },
    { headline: "What was put in, what it earned", durationInSeconds: 11, objects: [jars("ends", { ...room, at: 0.6, over: 2.2, diff: true, cues: { "gap!": 5.2 } })] },
  ]);
}

// ---- One product, many places -----------------------------------------------
export function productFilm(): Storyboard {
  const lines = [{ id: "stuff", name: "Cotton and rubber", value: "stuff", prop: "other" }, { id: "making", name: "Making it", value: "making", prop: "factory" }, { id: "ship", name: "Shipping", value: "ship", prop: "container" }, { id: "store", name: "Running the store", value: "store", prop: "shop" }];
  const shoe = (more: Loose) => ({ id: "shoe", kind: "prop", name: "Product", art: "sneaker", ...more });
  const sale = (view: string, more: Loose) => ({ id: "sale", kind: "breakdown", name: "What the price covers", view, title: "Order 0207", item: "Shoes", totalName: "Total", total: "price", lines, restName: "Left over", lossName: "Short by", ...more });
  const room = at(0.6, 0.52, 0.72, 0.84, [0.52, 0.55, 0.88, 0.6]);
  const globe = { id: "map", kind: "world", projection: "naturalEarth1", ...at(0.5, 0.5, 1, 1, [0.5, 0.5, 1, 0.56]) }, made = { id: "made", name: "Factory", says: "Example factory", lon: 113, lat: 32, side: "above" };
  return film("One product, many places", {
    variables: [
      money("price", "Price of one pair", 60, { min: 0 }), money("stuff", "Cotton and rubber for one pair", 11, { min: 0 }), money("making", "Making one pair", 14, { min: 0 }), money("ship", "Shipping one pair", 6, { min: 0 }), money("store", "Running the store, for one pair", 20, { min: 0 }),
      { id: "left", name: "Left over from one pair", unit: "money", formula: "price - stuff - making - ship - store" },
      { id: "days_in", name: "Days to the factory", value: 12, start: 12, unit: "days", min: 0 }, { id: "days_out", name: "Days to the port", value: 30, start: 30, unit: "days", min: 0 },
    ],
    scenarios: [{ id: "absorb", name: "The store takes it", set: { ship: 10 } }, { id: "pass", name: "The buyer pays it", set: { ship: 10, price: 64 } }],
  }, [
    { headline: "One pair of shoes", durationInSeconds: 4, ground: "counter", objects: [
      shoe({ ...at(0.4, 0.57, 0.48, 0.5, [0.47, 0.55, 0.84, 0.32]), enter: "rise", at: 0.1 }), { id: "tag", kind: "tag", name: "Price tag", value: "price", ...at(0.78, 0.36, 0.28, 0.32, [0.68, 0.26, 0.48, 0.18]), rotation: 5, at: 0.9 },
    ] },
    { headline: "What it is made of", durationInSeconds: 5, objects: [{ ...globe, lon: 96, lat: 17, zoom: 3.4, tallZoom: 4.6, enter: "fade", at: 0,
      stops: [{ id: "cotton", name: "Cotton", says: "Example farm", lon: 76, lat: 21, at: 0.7 }, { id: "rubber", name: "Rubber", says: "Example farm", lon: 102, lat: 1, side: "below", at: 1.2 }, { ...made, at: 2 }],
      legs: [{ id: "in1", from: "cotton", to: "made", name: "Cloth", what: "goods", by: "sea", days: "days_in", bend: 0.35, at: 2.3, takes: 1.4 }, { id: "in2", from: "rubber", to: "made", name: "Soles", what: "goods", by: "sea", bend: -0.35, at: 2.6, takes: 1.2 }],
    }] },
    { headline: "The long way to the shelf", durationInSeconds: 5, objects: [{ ...globe, lon: 12, lat: 22, zoom: 1.12, tallZoom: 1.5, at: 0,
      stops: [made, { id: "port", name: "Port", says: "Example town", lon: -81, lat: 32, side: "above", at: 0.9 }],
      legs: [{ id: "out", from: "made", to: "port", name: "Shoes", what: "goods", by: "sea", prop: "ship", days: "days_out", bend: 0.24, at: 1.1, takes: 1.6 }, { id: "paid", from: "port", to: "made", name: "Payment", what: "pay", by: "wire", bend: 0.42, at: 2.8, takes: 1.1 }],
    }] },
    { headline: "Into the neighborhood", durationInSeconds: 8, objects: [{
      id: "town", kind: "flow", view: "town", name: "The neighborhood", ...at(0.5, 0.52, 0.94, 0.94, [0.5, 0.51, 0.94, 0.74]), at: 0.1,
      places: [{ id: "port", name: "Port", is: "port", px: 1, py: 0 }, { id: "depot", name: "Warehouse", is: "warehouse", px: 0.5, py: 0 }, { id: "shop", name: "Shoe store", is: "shop", px: 0.5, py: 1, cash: 2000 }, { id: "home", name: "Household", is: "home", px: 0, py: 1, cash: 500 }],
      moves: [{ id: "a", name: "Shoes", from: "port", to: "depot", what: "goods", amount: 40, units: "pairs", day: 1, at: 1.4, takes: 1.4 }, { id: "b", name: "Shoes", from: "depot", to: "shop", what: "goods", amount: 40, units: "pairs", day: 2, at: 3, takes: 1.4 }, { id: "c", name: "Payment", from: "home", to: "shop", what: "pay", amount: "price", day: 5, at: 4.7, takes: 1.3 }, { id: "d", name: "Shoes", from: "shop", to: "home", what: "goods", amount: 1, units: "pair", day: 5, at: 6.1, takes: 1.2 }],
    }] },
    { headline: "Back on the receipt", durationInSeconds: 6, objects: [shoe({ ...at(0.13, 0.54, 0.2, 0.26, [0.26, 0.17, 0.36, 0.13]), at: 0.2 }), sale("split", { ...room, at: 0.3, over: 1.2, lines: lines.map((l, i) => ({ ...l, at: 1.1 + i * 0.6 })) })] },
    { headline: "Shipping costs {ship - ship@base} more", durationInSeconds: 5, scenario: "absorb", objects: [shoe({ ...at(0.13, 0.54, 0.2, 0.26, [0.26, 0.17, 0.36, 0.13]) }), sale("split", { ...room, at: 1.2, over: 1.6, ghost: "base", focus: ["ship", "rest"] })] },
    { headline: "What the store can do", durationInSeconds: 7, scenario: "absorb", objects: [
      { id: "ways", kind: "causes", name: "Two ways to go", ...at(0.5, 0.48, 0.94, 0.8, [0.5, 0.46, 0.92, 0.66]), at: 0.2,
        nodes: [{ id: "up", name: "Shipping costs more", says: "{ship@base} to {ship@absorb}", prop: "container", px: 0.06, py: 0.5, tallAt: [0.5, 0], at: 0.3 }, { id: "take", name: "The store takes it", says: "Price {price@absorb}, left over {left@absorb}", prop: "shop", px: 1, py: 0.06, tallAt: [0, 1], at: 2.4 }, { id: "ask", name: "The buyer pays it", says: "Price {price@pass}, left over {left@pass}", prop: "bill", px: 1, py: 0.94, tallAt: [1, 1], at: 4 }],
        links: [{ id: "l1", from: "up", to: "take", only: "if the price stays", proof: "assumed", at: 1.7 }, { id: "l2", from: "up", to: "ask", only: "if buyers still come", proof: "assumed", at: 3.3 }] },
      note("either", "Two possible answers. Neither one has to follow.", at(0.5, 0.93, 0.8, 0.09, [0.5, 0.86, 0.86, 0.06]), { at: 5.1 }),
    ] },
  ]);
}

// ---- Economic history --------------------------------------------------------
export function historyFilm(): Storyboard {
  const { grid, plan } = guess(jobsFile, "jobs.csv"), jobs = build(jobsFile, grid, plan, { id: "jobs", name: "Jobs by month", evidence: "observed", source: "bls" }).dataset;
  const series = [{ id: "build", name: "Construction", data: "jobs", xs: "month", ys: "construction", color: "#CA4C2C" }, { id: "make", name: "Manufacturing", data: "jobs", xs: "month", ys: "manufacturing", color: "#244BDA" }];
  const chart = (more: Loose) => ({ id: "lines", kind: "chart", name: "The chart", form: "line", evidence: "observed", follow: true, upTo: true, across: { name: "", lo: 2006, hi: 2016 }, up: { name: "Thousands of jobs", unit: "number", lo: 0, hi: 16000 }, series, ...more });
  const clock = (place: Loose, more: Loose = {}) => ({ id: "clock", kind: "date", name: "Date", size: 84, names: true, ...place, ...more });
  const states = { id: "us", kind: "world", name: "The map", projection: "mercator", lon: -96, lat: 39, zoom: 5.2, tallZoom: 4.4, valueName: "", lands: [{ id: "usa", country: "United States of America" }], stops: [{ id: "ny", name: "New York", says: "Lehman Brothers", lon: -74, lat: 40.7, side: "left", since: "2008-09-15", till: "2009" }] };
  return film("Two kinds of work, month by month", {
    datasets: [jobs], sources: [jobsSource],
    variables: [
      { id: "most", name: "Construction jobs in April 2006, in thousands", unit: "number", formula: 'look(jobs, construction, "2006-04")' }, { id: "fewest", name: "Construction jobs in January 2011, in thousands", unit: "number", formula: 'look(jobs, construction, "2011-01")' },
      { id: "kept", name: "Share of construction jobs left", unit: "percent", formula: "fewest / most", round: 0 }, money("wage", "Pay each month, example household", 3200, { min: 0 }),
    ],
  }, [
    { headline: "Two kinds of work", durationInSeconds: 5.5, dates: [{ id: "d0", to: "2006-01", name: "", at: 0, over: 0 }, { id: "d1", to: "2008-08", name: "", at: 1, over: 3.8 }], objects: [chart({ ...at(0.5, 0.57, 0.94, 0.74, [0.5, 0.55, 0.94, 0.6]), at: 0.2, enter: "fade" }), clock(at(0.25, 0.15, 0.4, 0.12, [0.45, 0.17, 0.8, 0.08]))] },
    { headline: "September 15, 2008", durationInSeconds: 6.5, dates: [{ id: "d2", to: "2008-09-15", name: "Lehman Brothers files for bankruptcy", at: 1, over: 0.6 }], objects: [
      { ...states, ...at(0.27, 0.6, 0.5, 0.68, [0.5, 0.36, 1, 0.3]), at: 0.2, enter: "fade" }, chart({ ...at(0.755, 0.6, 0.47, 0.7, [0.5, 0.72, 0.94, 0.36]) }), clock(at(0.4, 0.165, 0.7, 0.17, [0.48, 0.155, 0.88, 0.1])),
    ] },
    { headline: "The months after", durationInSeconds: 8, dates: [{ id: "d3", to: "2011-01", name: "Fewest construction jobs in these ten years", at: 0.8, over: 5 }], objects: [
      { ...states, ...at(0.27, 0.6, 0.5, 0.68, [0.5, 0.36, 1, 0.3]) }, chart({ ...at(0.755, 0.6, 0.47, 0.7, [0.5, 0.72, 0.94, 0.36]) }), clock(at(0.4, 0.165, 0.7, 0.17, [0.48, 0.155, 0.88, 0.1])),
    ] },
    { headline: "Against April 2006", durationInSeconds: 8, dates: [{ id: "d4", to: "2011-01", name: "", at: 0, over: 0 }], objects: [chart({ ...at(0.5, 0.55, 0.94, 0.8, [0.5, 0.52, 0.94, 0.64]), since: "2006-04", sinceName: "April 2006", focus: ["build"], at: 0.8, over: 1.4 }), note("why", "Jobs counted by month. The chart does not say what caused the change.", at(0.5, 0.965, 0.86, 0.06, [0.5, 0.89, 0.88, 0.06]), { size: 34, at: 3.4 })] },
    { headline: "Back to one household", durationInSeconds: 8, basisText: "The town is made up. The share is real: U.S. Bureau of Labor Statistics", dates: [{ id: "d5", to: "2011-01", name: "", at: 0, over: 0 }], objects: [
      { id: "town", kind: "flow", view: "town", name: "The neighborhood", ...at(0.37, 0.53, 0.68, 0.9, [0.5, 0.4, 0.94, 0.5]), at: 0.2, places: [{ id: "builder", name: "Builder", is: "employer", px: 1, py: 0, cash: 20000 }, { id: "home", name: "Household", is: "home", px: 0, py: 1, cash: 500 }, { id: "shop", name: "Store", is: "shop", px: 1, py: 1 }],
        moves: [{ id: "pay", name: "Pay", from: "builder", to: "home", what: "wage", amount: "wage", day: 1, at: 2, takes: 1.8 }] },
      { id: "tenth", kind: "note", name: "The share", look: "slip", text: "{kept} of the construction jobs of April 2006 were still there in January 2011", size: 48, ...at(0.83, 0.5, 0.28, 0.4, [0.5, 0.75, 0.86, 0.12]), at: 4.2 },
    ] },
    { type: "credits", sourcesTitle: "Where the numbers and the map come from", durationInSeconds: 4 },
  ]);
}

export const blankEcon = (): Storyboard => film("Untitled economics film", {}, [{ headline: "First scene", durationInSeconds: 6, ground: "counter" }]);

export type Film = { id: string; name: string; about: string; seconds: number; make: () => Storyboard };
export const films: Film[] = [
  { id: "burger", name: "Where a $15 burger goes", about: "One sale, its costs, and what a dearer ingredient does", seconds: 35, make: burgerFilm },
  { id: "sneaker", name: "A sneaker sells out", about: "A price set too low, then more people who want it", seconds: 30, make: sneakerFilm },
  { id: "basket", name: "The same basket, a year later", about: "One price goes up: the basket, and the work to pay for it", seconds: 30, make: basketFilm },
  { id: "income", name: "Five people, one average", about: "Mean, median, shares and the Lorenz curve", seconds: 25, make: incomeFilm },
  { id: "payday", name: "Same month, different payday", about: "One due date moves, and a shortfall is gone", seconds: 30, make: paydayFilm },
  { id: "car", name: "Two loans for one car", about: "Less each month, and more in all", seconds: 45, make: carFilm },
  { id: "saving", name: "Start now, start later", about: "What was put in, and what it earned", seconds: 30, make: savingFilm },
  { id: "product", name: "One product, many places", about: "From farm to factory to store, and a cost that somebody pays", seconds: 40, make: productFilm },
  { id: "history", name: "Two kinds of work, month by month", about: "Real jobs data, one date in September 2008, and one household", seconds: 40, make: historyFilm },
];
