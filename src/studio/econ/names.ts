// What things are called in the editor. Pure.
import { artNames, type ArtId } from "./art.ts";
import type { Ease, Evidence, Obj, ObjKind } from "./schema.ts";

export const kindNames: Record<ObjKind, string> = { prop: "Prop", tag: "Price tag", figure: "Big number", note: "Words", breakdown: "Where the money goes", bars: "Compare amounts" };
export const thingName = (o: Obj): string => o.name || (o.kind === "prop" ? (artNames[o.art as ArtId] ?? "Prop") : o.kind === "note" ? o.text.replace(/\{[^}]*\}/g, "…").slice(0, 30) || "Words" : kindNames[o.kind]);
export const evidenceNames: Record<Evidence, string> = { observed: "Observed, from a source", estimate: "Estimate, from a source", projection: "Projection", illustrative: "Made up for the example", unknown: "Not checked yet" };
export const easeNames: Record<Ease, string> = { smooth: "Smooth", glide: "Slow start and stop", quick: "Quick, then settles", even: "Even", settle: "Eases to a stop" };
export const viewNames = { receipt: "Receipt", split: "Ribbons", waterfall: "Waterfall", stack: "Stack", ranked: "Ranked", basket: "Basket", house: "House" } as const;
export const groundNames = { paper: "Paper", counter: "Counter", table: "Table", street: "Street", grid: "Grid" } as const;
