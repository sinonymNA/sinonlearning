// What the economics workspace adds to an episode: its numbers (`econ`, shared
// by the whole episode) and the things drawn from them (the objects of an
// `econ` scene). Every field has a default, so older episodes still open.
import { z } from "zod";
import { perIds, unitIds } from "./units.ts";

const id = z.string().regex(/^[A-Za-z_]\w{0,40}$/);
const words = (max = 200) => z.string().max(max);
// A number on screen is a number written there, or a formula on the shared
// numbers: "price", "price - rent", "profit@after".
export const bind = z.union([z.number().finite(), z.string().max(500)]);
export type Bind = z.infer<typeof bind>;

// Strongest first. A worked-out number is only as good as its weakest part.
export const evidenceIds = ["observed", "estimate", "projection", "illustrative", "unknown"] as const;
export type Evidence = (typeof evidenceIds)[number];

export const variableSchema = z.object({
  id, name: words(80), unit: z.enum(unitIds).default("money"), per: z.enum(perIds).default(""), code: words(3).optional(),
  value: z.number().finite().nullable().default(null), formula: words(500).optional(), // a formula takes the place of the value
  evidence: z.enum(evidenceIds).default("illustrative"), source: words(60).optional(), note: words(500).default(""),
  min: z.number().optional(), max: z.number().optional(), round: z.number().int().min(-6).max(8).optional(),
  start: z.number().nullable().optional(), // what "reset" goes back to
});
export type Variable = z.infer<typeof variableSchema>;
export const scenarioSchema = z.object({ id, name: words(80), set: z.record(z.string(), z.number().finite().nullable()).default({}), note: words(300).default("") });
export type Scenario = z.infer<typeof scenarioSchema>;
export const sourceSchema = z.object({
  id: words(60), title: words(200), publisher: words(120).default(""), series: words(80).default(""), url: words(500).default(""), released: words(40).default(""), got: words(40).default(""),
  units: words(80).default(""), year: words(20).default(""), place: words(80).default(""), adjusted: words(60).default(""), licence: words(120).default(""), edits: words(500).default(""),
});
export type Source = z.infer<typeof sourceSchema>;
const cell = z.union([z.number(), z.string().max(300), z.null()]);
export const datasetSchema = z.object({
  id, name: words(80), columns: z.array(z.object({ id, name: words(80), kind: z.enum(["number", "text", "date"]).default("number"), unit: z.enum(unitIds).default("number"), code: words(3).optional() })).max(40),
  rows: z.array(z.array(cell)).max(5000).default([]), evidence: z.enum(evidenceIds).default("unknown"), source: words(60).optional(),
  original: z.string().max(400_000).default(""), steps: z.array(words(300)).max(60).default([]), // the file as it came, and everything done to it
});
export type Dataset = z.infer<typeof datasetSchema>;

export const econSchema = z.object({
  code: words(3).default("USD"),
  variables: z.array(variableSchema).max(300).default([]),
  scenarios: z.array(scenarioSchema).max(20).default([]), // "base" is always there and never listed
  sources: z.array(sourceSchema).max(100).default([]),
  datasets: z.array(datasetSchema).max(30).default([]),
});
export type Econ = z.infer<typeof econSchema>;
export const noEcon: Econ = { code: "USD", variables: [], scenarios: [], sources: [], datasets: [] };

// ---- Objects ----------------------------------------------------------------
export const enters = ["auto", "none", "fade", "rise", "drop", "pop", "flip", "draw", "slide"] as const;
export const exits = ["fade", "none", "drop", "shrink"] as const;
export const eases = ["smooth", "glide", "quick", "even", "settle"] as const;
export type Ease = (typeof eases)[number];
const spot = { x: z.number().min(-1).max(2), y: z.number().min(-1).max(2), w: z.number().min(0.01).max(3), h: z.number().min(0.01).max(3) };
// One movement inside a scene. Whatever is left out stays as it was.
export const keySchema = z.object({
  at: z.number().min(0).max(600), over: z.number().min(0).max(30).default(0.8), ease: z.enum(eases).default("smooth"),
  x: spot.x.optional(), y: spot.y.optional(), w: spot.w.optional(), h: spot.h.optional(), rotation: z.number().min(-720).max(720).optional(), opacity: z.number().min(0).max(1).optional(),
  scenario: words(41).optional(), // the numbers move to another scenario
  apart: z.number().min(0).max(1).optional(),
  tall: z.object({ x: spot.x, y: spot.y, w: spot.w, h: spot.h }).optional(), // where it goes in a vertical video
});
export type Key = z.infer<typeof keySchema>;
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const common = {
  id: words(60), name: words(80).default(""),
  x: spot.x.default(0.5), y: spot.y.default(0.5), w: spot.w.default(0.3), h: spot.h.default(0.3), rotation: z.number().min(-720).max(720).default(0), opacity: z.number().min(0).max(1).default(1),
  tall: z.object({ x: spot.x, y: spot.y, w: spot.w, h: spot.h, size: z.number().optional() }).optional(), // its own place in a vertical video
  at: z.number().min(0).max(600).optional(), // when it arrives, or, if the scene before had it too, when it starts to change
  over: z.number().min(0.05).max(20).optional(), ease: z.enum(eases).default("smooth"),
  until: z.number().min(0).max(600).optional(), enter: z.enum(enters).default("auto"), exit: z.enum(exits).default("fade"),
  scenario: words(41).optional(), // this one only; otherwise the scene's
  faint: z.boolean().default(false), locked: z.boolean().default(false), group: words(60).optional(),
  keys: z.array(keySchema).max(40).default([]),
};
export const evidenceField = z.enum(evidenceIds);

export const views = ["receipt", "split", "waterfall", "stack", "ranked", "basket", "house"] as const;
export type BreakdownView = (typeof views)[number];
const lineSchema = z.object({ id: words(60), name: words(80), value: bind.default(0), qty: bind.optional(), each: bind.optional(), prop: words(40).optional(), color: color.optional(), at: z.number().min(0).max(600).optional() });
export type Line = z.infer<typeof lineSchema>;

const prop = z.object({ ...common, kind: z.literal("prop"), art: words(40).default("burger"), apart: z.number().min(0).max(1).default(0), label: words(120).default(""), repeat: bind.optional(), flip: z.boolean().default(false), shadow: z.boolean().default(true) });
const tag = z.object({ ...common, kind: z.literal("tag"), value: bind.default(0), label: words(60).default(""), places: z.number().int().min(0).max(4).optional() });
const figure = z.object({ ...common, kind: z.literal("figure"), value: bind.default(0), label: words(120).default(""), lossLabel: words(120).optional(), was: bind.optional(), as: z.enum(["auto", "percent", "short"]).default("auto"), sign: z.boolean().default(false), size: z.number().min(16).max(300).default(110), tone: z.enum(["ink", "good", "bad", "accent", "auto"]).default("ink"), align: z.enum(["left", "center", "right"]).default("center") });
const note = z.object({ ...common, kind: z.literal("note"), text: words(400).default("Label"), size: z.number().min(16).max(260).default(48), align: z.enum(["left", "center", "right"]).default("center"), look: z.enum(["plain", "headline", "slip", "stamp", "callout"]).default("plain"), to: z.object({ x: z.number(), y: z.number() }).optional() });
const breakdown = z.object({
  ...common, kind: z.literal("breakdown"), view: z.enum(views).default("split"), title: words(80).default(""), totalName: words(60).default("Total"), total: bind.default(0), lines: z.array(lineSchema).max(30).default([]),
  rest: z.boolean().default(true), restName: words(60).default("Left over"), lossName: words(60).default("Short by"), restProp: words(40).optional(), // whatever the lines do not use up
  item: words(80).default(""), // a receipt can show just what was bought, before it is taken apart
  ghost: words(41).optional(), // a scenario kept behind as a faint outline
  focus: z.array(words(60)).max(30).default([]), hidden: z.array(words(60)).max(31).default([]), numbers: z.boolean().default(true), share: z.boolean().default(false),
});
const bars = z.object({
  ...common, kind: z.literal("bars"), items: z.array(z.object({ id: words(60), name: words(80), value: bind.default(0), color: color.optional(), tone: z.enum(["auto", "good", "bad"]).default("auto"), at: z.number().min(0).max(600).optional() })).max(20).default([]),
  sideways: z.boolean().default(false), diff: z.boolean().default(false), diffName: words(80).default("Difference"), max: bind.optional(), title: words(100).default(""),
});

// ---- Graphs -----------------------------------------------------------------
const real = z.number().finite();
const axis = z.object({ name: words(60).default(""), lo: real.default(0), hi: real.default(100), unit: z.enum(["number", "money", "percent"]).default("number"), ticks: z.boolean().default(true), step: z.number().positive().optional() });
export type Axis = z.infer<typeof axis>;
// A curve is one side worked out from the other: `of: "y"` is a quantity at
// each price ("200 - 2*P"), `of: "x"` a height at each distance. Or a table.
const curveSchema = z.object({
  id: words(60), name: words(80).default(""), of: z.enum(["x", "y"]).default("y"), formula: words(300).default(""), points: z.array(z.tuple([real, real])).max(300).optional(),
  shift: bind.default(0), color: color.optional(), dash: z.boolean().default(false), hidden: z.boolean().default(false), at: z.number().min(0).max(600).optional(),
});
export type Curve = z.infer<typeof curveSchema>;
export const markKinds = ["cross", "on", "spot"] as const;
const markSchema = z.object({
  id: words(60), name: words(80).default(""), kind: z.enum(markKinds).default("cross"), a: words(60).default(""), b: words(60).default(""), px: bind.optional(), py: bind.optional(),
  drop: z.boolean().default(true), values: z.boolean().default(true), stretch: z.boolean().default(false), at: z.number().min(0).max(600).optional(), // stretch: name the elasticity there
});
export type Mark = z.infer<typeof markSchema>;
export const shadeKinds = ["consumer", "producer", "loss", "tax", "receipts", "between", "under"] as const;
const shadeSchema = z.object({ id: words(60), kind: z.enum(shadeKinds).default("consumer"), name: words(80).default(""), a: words(60).default(""), b: words(60).default(""), start: bind.optional(), stop: bind.optional(), color: color.optional(), at: z.number().min(0).max(600).optional() });
export type Shade = z.infer<typeof shadeSchema>;
export const priceRules = ["none", "price", "ceiling", "floor"] as const;
const graph = z.object({
  ...common, kind: z.literal("graph"), title: words(100).default(""), 
  across: axis.prefault({}), up: axis.prefault({}), curves: z.array(curveSchema).max(12).default([]), marks: z.array(markSchema).max(20).default([]), shades: z.array(shadeSchema).max(12).default([]),
  demand: words(60).default(""), supply: words(60).default(""), // which curves are the two sides of a market
  rule: z.enum(priceRules).default("none"), price: bind.optional(), priceName: words(60).default(""), priceAt: z.number().min(0).max(600).optional(),
  tax: bind.optional(), // for each unit; below zero it is a subsidy
  best: z.boolean().default(false), // the author states that whoever values it most, or makes it for least, comes first
  ghost: words(41).optional(), arrows: z.boolean().default(true), measured: z.boolean().default(false),
});

// ---- People -----------------------------------------------------------------
export const peopleViews = ["queue", "schedule", "ranked", "share", "lorenz"] as const;
export type PeopleView = (typeof peopleViews)[number];
const people = z.object({
  ...common, kind: z.literal("people"), view: z.enum(peopleViews).default("queue"), title: words(100).default(""), unit: words(40).default(""),
  list: z.array(z.object({ id: words(60), name: words(60).default(""), value: bind.default(0), color: color.optional(), at: z.number().min(0).max(600).optional() })).max(40).default([]),
  price: bind.optional(), // who would buy at this price
  mean: z.boolean().default(false), median: z.boolean().default(false), meanAt: z.number().min(0).max(600).optional(), medianAt: z.number().min(0).max(600).optional(), top: z.number().min(0).max(1).default(0), focus: z.array(words(60)).max(40).default([]), numbers: z.boolean().default(true),
});

// ---- Causes -----------------------------------------------------------------
export const proofIds = ["shown", "argued", "disputed", "assumed"] as const;
const causes = z.object({
  ...common, kind: z.literal("causes"),
  nodes: z.array(z.object({ id: words(60), name: words(80).default(""), says: words(120).default(""), prop: words(40).optional(), px: z.number().min(0).max(1).default(0.5), py: z.number().min(0).max(1).default(0.5), tallAt: z.tuple([real, real]).optional(), at: z.number().min(0).max(600).optional() })).max(20).default([]),
  links: z.array(z.object({ id: words(60), from: words(60), to: words(60), how: words(120).default(""), only: words(120).default(""), later: words(60).default(""), scene: words(80).default(""), proof: z.enum(proofIds).default("argued"), way: z.enum(["", "more", "less"]).default(""), at: z.number().min(0).max(600).optional() })).max(30).default([]),
  focus: z.array(words(60)).max(50).default([]),
});
export type CauseNode = z.infer<typeof causes>["nodes"][number];
export type CauseLink = z.infer<typeof causes>["links"][number];

// ---- Charts of data ----------------------------------------------------------
export const chartForms = ["line", "step", "area", "bars", "stacked", "dots", "slope", "small"] as const;
export type ChartForm = (typeof chartForms)[number];
const seriesSchema = z.object({
  id: words(60), name: words(80).default(""), color: color.optional(), at: z.number().min(0).max(600).optional(), dash: z.boolean().default(false),
  rows: z.array(z.tuple([z.union([real, words(40)]), real.nullable()])).max(2000).optional(), // typed or pasted here
  data: words(60).optional(), xs: words(41).optional(), ys: words(41).optional(), // or two columns of a dataset
  scenario: words(41).optional(), ahead: real.optional(), // from here on it is a projection
});
export type Series = z.infer<typeof seriesSchema>;
const free = axis.extend({ lo: real.optional(), hi: real.optional() }); // a chart finds its own limits, unless they are set
const chart = z.object({
  ...common, kind: z.literal("chart"), form: z.enum(chartForms).default("line"), title: words(100).default(""), across: free.prefault({}), up: free.prefault({}),
  series: z.array(seriesSchema).max(12).default([]), events: z.array(z.object({ id: words(60), px: z.number(), name: words(80).default(""), at: z.number().min(0).max(600).optional() })).max(20).default([]),
  since: words(12).optional(), sinceName: words(60).default(""), // an earlier date to compare with
  follow: z.boolean().default(false), // the marker goes where the scene's date goes
  cursor: bind.optional(), upTo: z.boolean().default(false), // a date marker, and whether the lines stop at it
  focus: z.array(words(60)).max(12).default([]), ends: z.boolean().default(true), zero: z.boolean().default(true), evidence: z.enum(evidenceIds).default("illustrative"),
});

// ---- Money over time ----------------------------------------------------------
// Each of these is worked out step by step and drawn from the steps, so the
// same day or month is the same mark in every view. `cues` times what arrives.
const drawnOut = { title: words(100).default(""), cues: z.record(z.string(), z.number().min(0).max(600)).default({}), terms: z.boolean().default(true), termsText: words(200).default(""), ghost: words(41).optional() };
const when = z.number().min(0).max(600).optional();
export const cashViews = ["calendar", "balance", "ends"] as const;
const cash = z.object({
  ...common, ...drawnOut, kind: z.literal("cash"), view: z.enum(cashViews).default("calendar"), start: bind.default(0), days: z.number().int().min(1).max(62).default(30),
  // in: money that arrives. out: a bill. aside: moved to savings, which is not spending.
  events: z.array(z.object({ id: words(60), name: words(60).default(""), way: z.enum(["in", "out", "aside"]).default("out"), amount: bind.default(0), day: bind.default(1), every: z.number().int().min(1).max(62).optional(), at: when })).max(40).default([]),
});
export type CashEvent = z.infer<typeof cash>["events"][number];
export const loanViews = ["calendar", "payments", "owed", "interest", "own"] as const;
export const loanTypes = ["level", "card", "student"] as const;
const loanSide = z.object({
  id: words(60), name: words(80).default(""), type: z.enum(loanTypes).default("level"), color: color.optional(), scenario: words(41).optional(), at: when,
  amount: bind.default(0), rate: bind.default(0), months: bind.default(12), extra: bind.optional(), fee: bind.optional(), // fee: taken out of the loan at the start
  payment: bind.optional(), part: bind.default(0.01), least: bind.default(25), // a card's minimum: a part of what is owed, and the interest, but never less than this
  wait: bind.default(0), covered: z.boolean().default(false), // a student loan: months before the first payment, and whether somebody else pays that interest
});
export type LoanSide = z.infer<typeof loanSide>;
const loan = z.object({ ...common, ...drawnOut, kind: z.literal("loan"), view: z.enum(loanViews).default("payments"), sides: z.array(loanSide).max(3).default([]), month: bind.optional(), worth: bind.optional(), growth: bind.optional(), diff: z.boolean().default(true) });
export const growViews = ["stack", "lines", "ends"] as const;
const growSide = z.object({
  id: words(60), name: words(80).default(""), color: color.optional(), scenario: words(41).optional(), at: when,
  start: bind.default(0), monthly: bind.default(0), rate: bind.default(0), first: bind.default(1), last: bind.optional(), begins: z.boolean().default(false), // monthly: put in each step, from the first to the last; begins: at the start of a step
  fee: bind.optional(), tax: bind.optional(), draw: bind.optional(), drawFrom: bind.optional(), path: z.array(real).max(600).optional(), // path: a return for each step, in percent
});
export type GrowSide = z.infer<typeof growSide>;
const grow = z.object({ ...common, ...drawnOut, kind: z.literal("grow"), view: z.enum(growViews).default("stack"), sides: z.array(growSide).max(3).default([]), steps: bind.default(12), every: z.enum(["month", "year"]).default("month"), rateBy: z.enum(["step", "year"]).default("year"), inflation: bind.optional(), real: z.boolean().default(false), diff: z.boolean().default(false) });
export const planViews = ["worth", "cash", "net"] as const;
const plan = z.object({
  ...common, ...drawnOut, kind: z.literal("plan"), view: z.enum(planViews).default("worth"), sides: z.array(z.object({ id: words(60), name: words(80).default(""), scenario: words(41).default("base"), color: color.optional(), at: when })).max(3).default([]),
  months: bind.default(60), month: bind.optional(), cash: bind.default(0), pay: bind.default(0), spend: bind.default(0), rent: bind.optional(), rentRise: bind.optional(),
  price: bind.optional(), down: bind.optional(), rate: bind.optional(), term: bind.optional(), growth: bind.optional(), upkeep: bind.optional(), fee: bind.optional(), selling: bind.optional(), returns: bind.optional(), shock: bind.optional(), shockMonth: bind.optional(),
});
export const xrayViews = ["apart", "sums"] as const;
// cost: paid and gone. kept: paid, and still owned. back: got back at the end.
// wear: value lost, which nobody pays a bill for. forgone: what the money would have made elsewhere.
export const roles = ["cost", "kept", "back", "wear", "forgone"] as const;
const xray = z.object({ ...common, ...drawnOut, kind: z.literal("xray"), view: z.enum(xrayViews).default("apart"), art: words(40).default("car"), items: z.array(z.object({ id: words(60), name: words(60).default(""), value: bind.default(0), times: bind.optional(), role: z.enum(roles).default("cost"), color: color.optional(), at: when })).max(16).default([]) });
const choice = z.object({ ...common, ...drawnOut, kind: z.literal("choice"), options: z.array(z.object({ id: words(60), name: words(80).default(""), says: words(120).default(""), value: bind.optional(), prop: words(40).optional(), can: z.boolean().default(true), at: when })).max(8).default([]), chosen: words(60).default("") });

// ---- A town, and the money and goods that move through it ------------------------
export const placeKinds = ["home", "employer", "shop", "bank", "government", "factory", "port", "farm", "warehouse", "investor", "abroad"] as const;
export type PlaceKind = (typeof placeKinds)[number];
// What a move is decides how it is counted: a loan is never income, and paying
// it back is never spending. `goods` and `work` carry no money of their own.
export const moveKinds = ["pay", "wage", "tax", "transfer", "own", "loan", "repay", "interest", "dividend", "goods", "work"] as const;
export type MoveKind = (typeof moveKinds)[number];
const share = z.number().min(0).max(1);
const townPlace = z.object({
  id: words(60), name: words(60).default(""), is: z.enum(placeKinds).default("home"), px: share.default(0.5), py: share.default(0.5), tallAt: z.tuple([share, share]).optional(), at: when,
  owner: words(60).default(""), cash: bind.default(0), // two places of one owner: money between them is nobody's income
  shutAt: when, shutWords: words(60).default("Closed"), // only the author can close a building
  // Something counted there. `measured` reads data; `supposed` is a link the author states, and the picture says so.
  gauge: z.object({ name: words(60).default(""), value: bind.default(0), max: bind.default(100), how: z.enum(["measured", "supposed"]).default("supposed"), says: words(120).default("") }).optional(),
});
export type TownPlace = z.infer<typeof townPlace>;
const move = z.object({ id: words(60), name: words(60).default(""), from: words(60), to: words(60), what: z.enum(moveKinds).default("pay"), amount: bind.default(0), units: words(30).default(""), day: bind.default(1), every: z.number().int().min(1).max(366).optional(), of: words(60).default(""), color: color.optional(), at: when, takes: z.number().min(0.2).max(20).default(1.5) });
export type Move = z.infer<typeof move>;
export const flowViews = ["town", "web", "accounts"] as const;
const flow = z.object({
  ...common, kind: z.literal("flow"), view: z.enum(flowViews).default("town"), title: words(100).default(""), days: z.number().int().min(1).max(366).default(30),
  places: z.array(townPlace).max(16).default([]), moves: z.array(move).max(40).default([]), focus: z.array(words(60)).max(60).default([]), near: words(60).default(""), net: z.boolean().default(false), names: z.boolean().default(true),
});

// ---- The world, and what travels over it --------------------------------------------
export const carriers = ["sea", "air", "land", "wire"] as const;
export const cargoes = ["goods", "pay", "news", "people"] as const;
const lon = z.number().min(-180).max(180), lat = z.number().min(-90).max(90), year = words(12).optional();
const stop = z.object({ id: words(60), name: words(60).default(""), says: words(80).default(""), lon, lat, prop: words(40).optional(), value: bind.optional(), side: z.enum(["auto", "left", "right", "above", "below"]).default("auto"), color: color.optional(), since: year, till: year, at: when });
export type WorldStop = z.infer<typeof stop>;
const leg = z.object({
  id: words(60), from: words(60), to: words(60), name: words(60).default(""), what: z.enum(cargoes).default("goods"), by: z.enum(carriers).default("sea"), amount: bind.optional(), units: words(30).default(""), days: bind.optional(),
  known: z.boolean().default(false), via: z.array(z.tuple([lon, lat])).max(30).default([]), bend: z.number().min(-1).max(1).default(0.2), prop: words(40).optional(), // known: the way it really went. Otherwise it only joins two places.
  since: year, till: year, at: when, takes: z.number().min(0.2).max(20).default(1.6), color: color.optional(),
});
export type WorldLeg = z.infer<typeof leg>;
const world = z.object({
  ...common, kind: z.literal("world"), projection: z.enum(["naturalEarth1", "mercator", "orthographic"]).default("naturalEarth1"), lon: lon.default(0), lat: lat.default(20), zoom: z.number().min(0.6).max(60).default(1), tallZoom: z.number().min(0.6).max(60).optional(), frame: z.boolean().default(false), title: words(100).default(""),
  stops: z.array(stop).max(24).default([]), legs: z.array(leg).max(24).default([]), lands: z.array(z.object({ id: words(60), country: words(60), name: words(60).default(""), color: color.optional(), value: bind.optional(), since: year, till: year, at: when })).max(40).default([]),
  valueName: words(80).default(""), max: bind.optional(), focus: z.array(words(60)).max(60).default([]), past: z.boolean().default(true), names: z.boolean().default(true), // past: what is over stays, faintly
});

// The date the scene is at, and what happened then.
const date = z.object({ ...common, kind: z.literal("date"), size: z.number().min(16).max(300).default(120), show: z.enum(["auto", "year", "month", "day"]).default("auto"), names: z.boolean().default(true), line: z.boolean().default(false), align: z.enum(["left", "center", "right"]).default("left") });

export const objectSchema = z.discriminatedUnion("kind", [prop, tag, figure, note, breakdown, bars, graph, people, causes, chart, cash, loan, grow, plan, xray, choice, flow, world, date]);
export type Obj = z.infer<typeof objectSchema>;
export type ObjKind = Obj["kind"];
export type ObjOf<K extends ObjKind> = Extract<Obj, { kind: K }>;

export const grounds = ["paper", "counter", "table", "street", "grid"] as const;
export const econSceneFields = {
  headline: words(120).default(""), // the scene's name in the timeline; never drawn
  objects: z.array(objectSchema).max(80).default([]),
  scenario: words(41).default("base"),
  ground: z.enum(grounds).default("paper"),
  basis: z.enum(["auto", "off"]).default("auto"), // the small line that says what kind of numbers these are
  basisText: words(120).default(""),
  // The dates this scene is about. Each is held until the next one starts; film
  // time and economic time are joined here and nowhere else.
  dates: z.array(z.object({ id: words(60), to: words(12), name: words(80).default(""), at: z.number().min(0).max(600).default(0), over: z.number().min(0).max(60).default(1) })).max(20).default([]),
};
export type DateStop = { id: string; to: string; name: string; at: number; over: number };
