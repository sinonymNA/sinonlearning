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

export const objectSchema = z.discriminatedUnion("kind", [prop, tag, figure, note, breakdown, bars]);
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
};
