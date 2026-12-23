// What things are called in the editor. Pure.
import { artNames, type ArtId } from "./art.ts";
import type { Ease, Evidence, Obj, ObjKind } from "./schema.ts";

export const kindNames: Record<ObjKind, string> = { prop: "Prop", tag: "Price tag", figure: "Big number", note: "Words", breakdown: "Where the money goes", bars: "Compare amounts", graph: "Graph", people: "People", causes: "Causes", chart: "Chart of data", cash: "A month of money", loan: "Loan", grow: "Savings over time", plan: "Two versions of a life", xray: "What it really costs", choice: "What is given up" };
export const peopleNames = { queue: "Queue", schedule: "Demand steps", ranked: "In order", share: "Shares", lorenz: "Lorenz curve" } as const;
export const cashNames = { calendar: "Calendar", balance: "Balance each day", ends: "Lowest day and last day" } as const;
export const loanNames = { calendar: "Calendar of payments", payments: "Payment by payment", owed: "What is still owed", interest: "Interest adding up", own: "What is yours" } as const;
export const growNames = { stack: "Put in and earned", lines: "Lines", ends: "How it ends" } as const;
export const planNames = { worth: "Owned and owed", cash: "Cash month by month", net: "All of it, month by month" } as const;
export const xrayNames = { apart: "Taken apart", sums: "The two sums" } as const;
export const formNames = { line: "Lines", step: "Steps", area: "Areas", bars: "Bars", stacked: "Stacked bars", dots: "Path of two measures", slope: "Slopes", small: "Small charts" } as const;
export const proofNames = { shown: "Shown by evidence", argued: "What I argue", disputed: "Disputed", assumed: "Assumed in this example" } as const;
export const thingName = (o: Obj): string => o.name || (o.kind === "prop" ? (artNames[o.art as ArtId] ?? "Prop") : o.kind === "note" ? o.text.replace(/\{[^}]*\}/g, "…").slice(0, 30) || "Words" : kindNames[o.kind]);
export const evidenceNames: Record<Evidence, string> = { observed: "Observed, from a source", estimate: "Estimate, from a source", projection: "Projection", illustrative: "Made up for the example", unknown: "Not checked yet" };
export const easeNames: Record<Ease, string> = { smooth: "Smooth", glide: "Slow start and stop", quick: "Quick, then settles", even: "Even", settle: "Eases to a stop" };
export const viewNames = { receipt: "Receipt", split: "Ribbons", waterfall: "Waterfall", stack: "Stack", ranked: "Ranked", basket: "Basket", house: "House" } as const;
export const groundNames = { paper: "Paper", counter: "Counter", table: "Table", street: "Street", grid: "Grid" } as const;
