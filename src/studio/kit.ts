// Saved pieces: some things from an economics scene, or a whole scene, kept to
// use again in any film, with the numbers, data and sources they need. Pure,
// apart from the few lines at the end that keep them in this browser.
import { z } from "zod";
import { keep } from "./keep.ts";
import { copyScene } from "./actions.ts";
import { idsIn, isEcon, withObjects } from "./econ/edit.ts";
import { renamed } from "./econ/formula.ts";
import { dataIn, dependsOn, eachBind, namesIn } from "./econ/model.ts";
import { econSchema, noEcon, objectSchema, type Econ, type Obj } from "./econ/schema.ts";
import { sceneSchema, type Scene, type Storyboard } from "./schema.ts";

export const pieceSchema = z.object({ id: z.string(), name: z.string().max(80), made: z.number().default(0), objects: z.array(objectSchema).default([]), scene: sceneSchema.optional(), econ: econSchema.prefault({}) });
export type Piece = z.infer<typeof pieceSchema>;

// The scenarios and the datasets a thing names outright, beside those in its formulas.
const named = (o: unknown, key: RegExp, found = new Set<string>()): Set<string> => { if (Array.isArray(o)) o.forEach((x) => named(x, key, found)); else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) if (typeof v === "string" && key.test(k)) found.add(v); else named(v, key, found); return found; };
function part(e: Econ, what: unknown): Econ {
  const need = new Set<string>(), tables = new Set([...dataIn(what), ...named(what, /^data$/)]);
  const dig = (id: string) => { const v = e.variables.find((x) => x.id === id); if (!v || need.has(id)) return; need.add(id); dependsOn(v).forEach(dig); dataIn(v).forEach((d) => tables.add(d)); };
  namesIn(what).forEach(dig);
  const variables = e.variables.filter((v) => need.has(v.id)), datasets = e.datasets.filter((d) => tables.has(d.id)), from = new Set([...variables, ...datasets].map((x) => x.source));
  const text = JSON.stringify([what, variables]), used = named(what, /^(scenario|ghost)$/);
  return { code: e.code, variables, datasets, sources: e.sources.filter((s) => from.has(s.id)), scenarios: e.scenarios.filter((s) => used.has(s.id) || text.includes(`@${s.id}`)).map((s) => ({ ...s, set: Object.fromEntries(Object.entries(s.set).filter(([k]) => need.has(k))) })) };
}
export const pieceOf = (sb: Storyboard, scene: Scene, ids: string[], name: string, id: string, made = 0): Piece => {
  const objects = isEcon(scene) && ids.length ? structuredClone(scene.objects.filter((o) => ids.includes(o.id))) : [];
  return ids.length ? { id, name, made, objects, econ: part(sb.econ ?? noEcon, objects) } : { id, name, made, objects: [], scene: structuredClone(scene), econ: isEcon(scene) ? part(sb.econ ?? noEcon, scene) : structuredClone(noEcon) };
};

// Brings a piece's numbers over. A number the film already has under the same
// id, name and unit stays the film's own; one that only shares its id gets another.
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function merged<T>(e: Econ, from: Econ, what: T): [Econ, T] {
  const free = (id: string, had: string[]) => { let k = 2; while (had.includes(`${id}_${k}`)) k++; return `${id}_${k}`; }, to = new Map<string, string>(), tables = new Map<string, string>(), origins = new Map<string, string>();
  const newSources = from.sources.filter((s) => { const has = e.sources.find((x) => x.id === s.id); if (has && !same(has, s)) origins.set(s.id, free(s.id, e.sources.map((x) => x.id))); return !same(has, s); });
  const newData = from.datasets.filter((d) => { const has = e.datasets.find((x) => x.id === d.id); if (has && has.name !== d.name) tables.set(d.id, free(d.id, e.datasets.map((x) => x.id))); return !has || has.name !== d.name; });
  const newOnes = from.variables.filter((v) => { const has = e.variables.find((x) => x.id === v.id); if (!has) return true; if (has.name === v.name && has.unit === v.unit && has.per === v.per) return false; to.set(v.id, free(v.id, [...e.variables, ...from.variables].map((x) => x.id))); return true; });
  const swap = (text: string) => [...to, ...tables].reduce((t, [a, b]) => renamed(t, a, b), text), src = (s?: string) => (s && origins.get(s)) ?? s;
  const variables = newOnes.map((v) => ({ ...v, id: to.get(v.id) ?? v.id, formula: v.formula && swap(v.formula), source: src(v.source) }));
  const fresh = new Set(newOnes.map((v) => v.id)), sets = (s: Record<string, number | null>) => Object.fromEntries(Object.entries(s).filter(([k]) => fresh.has(k)).map(([k, v]) => [to.get(k) ?? k, v]));
  const scenarios = [...e.scenarios.map((s) => { const more = from.scenarios.find((x) => x.id === s.id); return more ? { ...s, set: { ...sets(more.set), ...s.set } } : s; }), ...from.scenarios.filter((s) => !e.scenarios.some((x) => x.id === s.id)).map((s) => ({ ...s, set: { ...Object.fromEntries(Object.entries(s.set).filter(([k]) => !fresh.has(k))), ...sets(s.set) } }))];
  const next = structuredClone(what);
  if (to.size || tables.size) {
    eachBind(next, (text, put, template) => put(template ? text.replace(/\{([^{}|]+)/g, (_, f: string) => "{" + swap(f)) : swap(text)));
    const walk = (o: unknown) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === "object") for (const [k, v] of Object.entries(o as Record<string, unknown>)) if (k === "data" && typeof v === "string" && tables.has(v)) (o as Record<string, unknown>)[k] = tables.get(v); else walk(v); };
    walk(next);
  }
  return [{ code: e.variables.length ? e.code : from.code, variables: [...e.variables, ...variables].slice(0, 300), scenarios: scenarios.slice(0, 20), sources: [...e.sources, ...newSources.map((s) => ({ ...s, id: src(s.id)! }))].slice(0, 100), datasets: [...e.datasets, ...newData.map((d) => ({ ...d, id: tables.get(d.id) ?? d.id, source: src(d.source) }))].slice(0, 30) }, next];
}

// Puts a saved piece into a film: its things onto a scene, or its scene after one.
export function placePiece(sb: Storyboard, scene: string, p: Piece): [Storyboard, string, string[]] {
  const taken = new Set(idsIn(sb)), fresh = (o: Obj) => { let n = 1; while (taken.has(`${o.kind}${n}`)) n++; const id = `${o.kind}${n}`; taken.add(id); return id; };
  if (p.scene) {
    const [econ, s] = merged(sb.econ ?? noEcon, p.econ, copyScene(p.scene)), i = sb.scenes.findIndex((x) => x.id === scene);
    return [{ ...sb, ...(sb.econ || p.econ.variables.length || isEcon(s) ? { econ } : {}), scenes: [...sb.scenes.slice(0, i + 1), s, ...sb.scenes.slice(i + 1)] }, s.id, []];
  }
  const [econ, objects] = merged(sb.econ ?? noEcon, p.econ, p.objects), groups = new Map<string, string>(), made = objects.map((o) => { const id = fresh(o); if (o.group && !groups.has(o.group)) groups.set(o.group, `g-${id}`); return { ...o, id, group: o.group && groups.get(o.group) } as Obj; });
  return [withObjects({ ...sb, econ }, scene, (l) => [...l, ...made]), scene, made.map((o) => o.id)];
}

const files = keep("storystudio-pieces", (d) => void d.createObjectStore("pieces", { keyPath: "id" }));
export async function listPieces(): Promise<Piece[]> {
  if (!(await files.ready())) return [];
  return ((await files.use("pieces", "readonly", (s) => s.getAll())) as unknown[]).flatMap((x) => { const p = pieceSchema.safeParse(x); return p.success ? [p.data] : []; }).sort((a, b) => b.made - a.made);
}
export const savePiece = async (p: Piece) => { if (!(await files.ready())) throw new Error("This browser will not store anything, so nothing can be kept."); await files.use("pieces", "readwrite", (s) => s.put(p)); };
export const dropPiece = (id: string) => files.use("pieces", "readwrite", (s) => s.delete(id));
