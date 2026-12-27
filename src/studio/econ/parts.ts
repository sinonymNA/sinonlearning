// The parts of a thing that come in one at a time, in the order they come.
// The drawing, the timeline, the narration cues and the sounds all ask here.
// Pure.
import { cuesOf, isDiagram } from "./diagram.ts";
import type { CauseLink, CauseNode, Obj } from "./schema.ts";

export type PartIn = { id: string; name: string; at?: number; takes?: number; quick?: boolean }; // takes: how long it goes on coming in
export const PRICE = "price!", MEAN = "mean!", MEDIAN = "median!";
const listsOf = (o: Obj): string[] => (o.kind === "breakdown" ? ["lines"] : o.kind === "bars" ? ["items"] : o.kind === "graph" ? ["curves", "marks", "shades"] : o.kind === "people" ? ["list"] : o.kind === "causes" ? ["nodes", "links"] : o.kind === "chart" ? ["series", "events"] : o.kind === "loan" || o.kind === "grow" || o.kind === "plan" ? ["sides"] : o.kind === "xray" ? ["items"] : o.kind === "choice" ? ["options"] : o.kind === "flow" ? ["places", "moves"] : o.kind === "world" ? ["lands", "stops", "legs"] : []);
const rows = (o: Obj, k: string) => ((o as unknown as Record<string, PartIn[]>)[k] ?? []) as (PartIn & { kind?: string; how?: string })[];
// A cause comes before its arrow, and the arrow before what it leads to.
export function causeOrder(nodes: CauseNode[], links: CauseLink[]): (CauseNode | CauseLink)[] {
  const order: (CauseNode | CauseLink)[] = [], done = new Set<string>(), put = (x: CauseNode | CauseLink) => { if (!done.has(x.id)) { done.add(x.id); order.push(x); } };
  for (const n of nodes) { put(n); for (const l of links.filter((x) => x.from === n.id)) { put(l); const to = nodes.find((x) => x.id === l.to); if (to) put(to); } }
  return order;
}
// What arrives in this scene, given the same thing in the scene before.
export function arriving(o: Obj, back: Obj | null | undefined): PartIn[] {
  const same = back?.kind === o.kind ? back : null, had = new Set(same ? listsOf(o).flatMap((k) => rows(same, k).map((x) => x.id)) : []);
  if (o.kind === "breakdown") return o.view === "receipt" || (same && "view" in same && same.view === o.view) ? [] : o.lines;
  if (o.kind === "bars") return same ? [] : o.items;
  if (o.kind === "causes") return causeOrder(o.nodes, o.links).filter((x) => !had.has(x.id)).map((x) => ({ id: x.id, at: x.at, name: "how" in x ? x.how || "Leads to" : x.name }));
  if (o.kind === "flow") return [...o.places.map((p): PartIn => ({ id: p.id, at: p.at, name: p.name || "Place", quick: true })), ...o.moves.map((m): PartIn => ({ id: m.id, at: m.at, name: m.name || "Move", takes: m.takes }))].filter((x) => !had.has(x.id));
  if (o.kind === "world") { // a stop, the way from it, and where that leads
    const order: PartIn[] = o.lands.map((l) => ({ id: l.id, at: l.at, name: l.name || l.country, quick: true })), put = (x: PartIn) => { if (!order.some((y) => y.id === x.id)) order.push(x); }, stop = (id: string) => { const s = o.stops.find((x) => x.id === id); if (s) put({ id: s.id, at: s.at, name: s.name || "Stop", quick: true }); };
    if (!o.legs.length) o.stops.forEach((s) => stop(s.id));
    for (const l of o.legs) { stop(l.from); put({ id: l.id, at: l.at, name: l.name || "Way", takes: l.takes }); stop(l.to); }
    o.stops.forEach((s) => stop(s.id));
    return order.filter((x) => !had.has(x.id));
  }
  if (isDiagram(o)) { const old = new Set(same && isDiagram(same) ? cuesOf(same).map((x) => x.id) : []); return cuesOf(o).filter((x) => !old.has(x.id)); }
  const all = listsOf(o).flatMap((k) => rows(o, k).filter((x) => !had.has(x.id)).map((x) => ({ id: x.id, at: x.at, name: x.name || (k === "marks" ? "Point" : k === "shades" ? "Shaded area" : "") })));
  if (o.kind === "people" && o.view === "ranked") {
    const was = same?.kind === "people" && same.view === "ranked" ? same : null;
    if (o.mean && !was?.mean) all.push({ id: MEAN, at: o.meanAt, name: "Mean" });
    if (o.median && !was?.median) all.push({ id: MEDIAN, at: o.medianAt, name: "Median" });
  }
  if (o.kind === "graph" && o.rule !== "none" && !same) all.splice(o.curves.length, 0, { id: PRICE, at: o.priceAt, name: o.priceName || "The set price" });
  return all;
}
export const withPartAt = (o: Obj, id: string, at: number | undefined): Obj => {
  if (id === PRICE && o.kind === "graph") return { ...o, priceAt: at };
  if (o.kind === "people" && (id === MEAN || id === MEDIAN)) return { ...o, [id === MEAN ? "meanAt" : "medianAt"]: at };
  if (isDiagram(o) && id.endsWith("!")) { const cues = { ...o.cues }; if (at === undefined) delete cues[id]; else cues[id] = at; return { ...o, cues } as Obj; }
  const next = { ...o } as Record<string, unknown>;
  for (const k of listsOf(o)) next[k] = rows(o, k).map((x) => (x.id === id ? { ...x, at } : x));
  return next as unknown as Obj;
};
export const withPartsMoved = (o: Obj, f: (at: number) => number | undefined): Obj => {
  const next = { ...o } as Record<string, unknown>;
  for (const k of listsOf(o)) next[k] = rows(o, k).map((x) => (x.at === undefined ? x : { ...x, at: f(x.at) }));
  if (o.kind === "graph" && o.priceAt !== undefined) next.priceAt = f(o.priceAt);
  if (o.kind === "people") for (const k of ["meanAt", "medianAt"] as const) if (o[k] !== undefined) next[k] = f(o[k]);
  if (isDiagram(o)) next.cues = Object.fromEntries(Object.entries(o.cues).flatMap(([k, v]) => { const at = f(v); return at === undefined ? [] : [[k, at]]; }));
  return next as unknown as Obj;
};
