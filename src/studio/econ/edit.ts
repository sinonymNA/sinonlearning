// Edits to an economics scene and to the numbers under it, each a pure
// function on the episode, so each is one step to undo and can be tested.
import type { Scene, SceneOf, Storyboard } from "../schema.ts";
import { withScene } from "../actions.ts";
import { noEcon, objectSchema, type Bind, type Econ, type Key, type Obj, type ObjKind } from "./schema.ts";
import { addScenario, addVariable, BASE, booksOf, ownNumbers } from "./model.ts";
import { withPartsMoved } from "./parts.ts";
import { follow as trail } from "./ledger.ts";
import { applyPreset, presetsFor } from "./presets.ts";
import { arrivesAt, placeOf, stateAt, type EconScene, type Place } from "./stage.ts";

export type EScene = SceneOf<"econ">;
const round = (v: number, n = 1000) => Math.round(v * n) / n;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const econOf = (sb: Storyboard): Econ => sb.econ ?? noEcon;
export const withEcon = (sb: Storyboard, f: (e: Econ) => Econ): Storyboard => ({ ...sb, econ: f(econOf(sb)) });
export const isEcon = (s: Scene | undefined): s is EScene => s?.type === "econ";
export const withObjects = (sb: Storyboard, scene: string, f: (list: Obj[], s: EScene) => Obj[]): Storyboard => withScene(sb, scene, (s) => (isEcon(s) ? { ...s, objects: f(s.objects, s) } : s));
export const withObject = (sb: Storyboard, scene: string, id: string, f: (o: Obj) => Obj): Storyboard => withObjects(sb, scene, (l) => l.map((o) => (o.id === id ? f(o) : o)));
const freeId = (kind: string, taken: Iterable<string>) => { const used = new Set(taken); let n = 1; while (used.has(`${kind}${n}`)) n++; return `${kind}${n}`; };
// An id means "the same thing" across scenes, so a new thing needs one no scene has.
export const idsIn = (sb: Storyboard) => sb.scenes.flatMap((s) => (isEcon(s) ? s.objects.map((o) => o.id) : []));
export const before = (sb: Storyboard, scene: string): EScene | null => { const i = sb.scenes.findIndex((s) => s.id === scene), p = sb.scenes[i - 1], s = sb.scenes[i]; return p && isEcon(p) && isEcon(s) && (s.transition ?? sb.meta.transition) === "auto" ? p : null; };

// ---- Adding -----------------------------------------------------------------
const usual: { [K in ObjKind]: Partial<Obj> } = {
  prop: { w: 0.3, h: 0.45 }, tag: { w: 0.24, h: 0.26 }, figure: { w: 0.4, h: 0.26 }, note: { w: 0.36, h: 0.12 }, breakdown: { w: 0.7, h: 0.82 }, bars: { w: 0.5, h: 0.64 }, graph: { y: 0.54, w: 0.66, h: 0.84 }, people: { w: 0.8, h: 0.8 }, causes: { w: 0.88, h: 0.8 }, chart: { w: 0.76, h: 0.8 },
  cash: { y: 0.53, w: 0.86, h: 0.86 }, loan: { y: 0.53, w: 0.86, h: 0.86 }, grow: { y: 0.53, w: 0.86, h: 0.86 }, plan: { y: 0.53, w: 0.8, h: 0.86 }, xray: { y: 0.53, w: 0.88, h: 0.86 }, choice: { y: 0.53, w: 0.76, h: 0.82 }, flow: { y: 0.52, w: 0.94, h: 0.92, tall: { x: 0.5, y: 0.51, w: 0.94, h: 0.74 } }, world: { y: 0.5, w: 1, h: 1, tall: { x: 0.5, y: 0.5, w: 1, h: 0.7 } }, date: { x: 0.24, y: 0.16, w: 0.4, h: 0.24 },
} as { [K in ObjKind]: Partial<Obj> };
export const make = (o: Record<string, unknown> & { kind: ObjKind; id: string }): Obj => objectSchema.parse({ ...usual[o.kind], ...o });

// A new object that already works: it takes up numbers the episode has, or
// brings the ones it needs.
export function starter(sb: Storyboard, kind: ObjKind, more: Record<string, unknown> = {}): [Storyboard, Obj] {
  let e = econOf(sb);
  const books = booksOf(e), id = freeId(kind, idsIn(sb));
  const number = (name: string, value: number, want: (v: Econ["variables"][number]) => boolean = (v) => v.unit === "money") => {
    const had = e.variables.find((v) => v.name === name) ?? e.variables.find(want);
    if (had) return had.id;
    const [next, made] = addVariable(e, { name, value, start: value });
    e = next;
    return made;
  };
  let own: Record<string, unknown> = {};
  if (kind in presetsFor && (kind !== "breakdown" || more.preset)) {
    const { preset, ...rest } = more;
    [e, own] = applyPreset(e, kind as keyof typeof presetsFor, typeof preset === "string" ? preset : undefined);
    more = rest;
  }
  if (kind === "tag") own = { value: number("Price", 10) };
  if (kind === "figure") own = { value: number("Price", 10), label: "Say what this is" };
  if (kind === "breakdown" && !("total" in own)) {
    const total = number("Price", 10), parts = e.variables.filter((v) => v.id !== total && v.unit === "money" && !v.formula && books.get(v.id).ok).slice(0, 6).map((v) => v.id);
    if (!parts.length) for (const [name, value] of [["Materials", 4], ["Labor", 3]] as const) { const [next, made] = addVariable(e, { name, value, start: value }); e = next; parts.push(made); }
    own = { total, lines: parts.map((p) => ({ id: p, name: e.variables.find((v) => v.id === p)!.name, value: p })) };
  }
  if (kind === "bars") {
    const pick = e.variables.filter((v) => v.unit === "money").slice(0, 3).map((v) => v.id);
    if (pick.length < 2) for (const [name, value] of [["First", 12], ["Second", 8]] as const) { const [next, made] = addVariable(e, { name, value, start: value }); e = next; pick.push(made); }
    own = { items: pick.map((p) => ({ id: p, name: e.variables.find((v) => v.id === p)!.name, value: p })) };
  }
  return [{ ...sb, econ: e }, make({ id, kind, ...own, ...more })];
}
export function addObject(sb: Storyboard, scene: string, kind: ObjKind, more: Record<string, unknown> = {}): [Storyboard, string] {
  const [next, o] = starter(sb, kind, more);
  // A graph over a shop counter cannot be read: with no props there, it brings plain paper.
  const drawn = !["prop", "tag", "note", "figure"].includes(kind) && !(o.kind === "breakdown" && o.view === "receipt");
  return [withScene(next, scene, (s) => (isEcon(s) ? { ...s, objects: [...s.objects, o], ...(kind === "date" && !s.dates.length ? { dates: [{ id: "d1", to: "2000", name: "", at: 0, over: 1 }, { id: "d2", to: "2010", name: "Say what happened", at: 1.5, over: 2 }] } : {}), ground: drawn && !s.objects.some((x) => x.kind === "prop") ? "paper" : s.ground } : s)), o.id];
}
export function duplicateObjects(sb: Storyboard, scene: string, ids: string[]): [Storyboard, string[]] {
  const taken = new Set(idsIn(sb)), made: string[] = [], groups = new Map<string, string>();
  const next = withObjects(sb, scene, (l) => l.flatMap((o) => {
    if (!ids.includes(o.id)) return [o];
    const id = freeId(o.kind, taken);
    taken.add(id);
    made.push(id);
    if (o.group && !groups.has(o.group)) groups.set(o.group, `${o.group}-${id}`);
    return [o, { ...structuredClone(o), id, x: round(o.x + 0.03), y: round(o.y + 0.03), locked: false, group: o.group && groups.get(o.group), ...(o.tall ? { tall: { ...o.tall, x: round(o.tall.x + 0.04), y: round(o.tall.y + 0.02) } } : {}) }];
  }));
  return [next, made];
}
export const removeObjects = (sb: Storyboard, scene: string, ids: string[]) => withObjects(sb, scene, (l) => l.filter((o) => !ids.includes(o.id)));
// Forward and back in the pile.
export const restack = (sb: Storyboard, scene: string, id: string, by: 1 | -1 | "front" | "back") => withObjects(sb, scene, (l) => {
  const i = l.findIndex((o) => o.id === id), rest = l.filter((o) => o.id !== id), to = by === "front" ? rest.length : by === "back" ? 0 : clamp(i + by, 0, rest.length);
  return i < 0 ? l : [...rest.slice(0, to), l[i], ...rest.slice(to)];
});
export const grouped = (sb: Storyboard, scene: string, ids: string[]) => { const group = ids.length > 1 ? `g-${ids[0]}` : undefined; return withObjects(sb, scene, (l) => l.map((o) => (ids.includes(o.id) ? { ...o, group } : o))); };
export const mates = (s: EScene, id: string) => { const g = s.objects.find((o) => o.id === id)?.group; return g ? s.objects.filter((o) => o.group === g).map((o) => o.id) : [id]; };

// ---- Moving -----------------------------------------------------------------
type Spot = { x: number; y: number; w: number; h: number };
const places = (k: Key, tall: boolean) => (tall && k.tall) || k.x !== undefined || k.y !== undefined || k.w !== undefined || k.h !== undefined;
// Which place is being looked at: where the object lives, or where one of its moves has taken it.
export const moveAt = (o: Obj, t: number, tall: boolean) => o.keys.reduce((best, k, i) => (places(k, tall) && k.at <= t && (best < 0 || k.at >= o.keys[best].at) ? i : best), -1);
export function placed(o: Obj, t: number, tall: boolean, to: Partial<Spot> & { rotation?: number }): Obj {
  const i = moveAt(o, t, tall), { rotation, ...box } = to, spot = Object.fromEntries(Object.entries(box).map(([k, v]) => [k, round(clamp(v!, k === "w" || k === "h" ? 0.01 : -0.9, k === "w" || k === "h" ? 3 : 1.9))]));
  if (i >= 0) {
    const now = placeOf(o, tall), k = o.keys[i], base = k.tall ?? { x: now.x, y: now.y, w: now.w, h: now.h };
    return { ...o, keys: o.keys.map((x, n) => (n !== i ? x : tall ? { ...x, tall: { ...base, ...spot } } : { ...x, ...spot, ...(rotation !== undefined ? { rotation: round(rotation, 10) } : {}) })) };
  }
  const turn = rotation !== undefined ? { rotation: round(rotation, 10) } : {};
  if (!tall) return { ...o, ...spot, ...turn };
  const own = o.tall ?? (({ x, y, w, h }) => ({ x: round(x), y: round(y), w: round(w), h: round(h) }))(placeOf(o, true));
  return { ...o, ...turn, tall: { ...own, ...spot } };
}
export const whereNow = (sb: Storyboard, s: EScene, o: Obj, t: number): Place => stateAt(s as EconScene, before(sb, s.id), o, t, sb.meta.height > sb.meta.width).place;

export type Align = "left" | "center" | "right" | "top" | "middle" | "bottom" | "across" | "down";
export function aligned(sb: Storyboard, scene: string, ids: string[], how: Align, t: number): Storyboard {
  const s = sb.scenes.find((x) => x.id === scene), tall = sb.meta.height > sb.meta.width;
  if (!isEcon(s)) return sb;
  const list = s.objects.filter((o) => ids.includes(o.id)).map((o) => ({ o, p: whereNow(sb, s, o, t) }));
  if (!list.length) return sb;
  // One on its own lines up with the frame.
  const alone = list.length === 1, L = alone ? 0.05 : Math.min(...list.map(({ p }) => p.x - p.w / 2)), R = alone ? 0.95 : Math.max(...list.map(({ p }) => p.x + p.w / 2)), T = alone ? 0.07 : Math.min(...list.map(({ p }) => p.y - p.h / 2)), B = alone ? 0.93 : Math.max(...list.map(({ p }) => p.y + p.h / 2));
  const to = new Map<string, Partial<Spot>>();
  if (how === "across" || how === "down") {
    if (list.length < 3) return sb;
    const [c, z] = how === "across" ? (["x", "w"] as const) : (["y", "h"] as const), row = [...list].sort((a, b) => a.p[c] - b.p[c]), room = (how === "across" ? R - L : B - T) - row.reduce((n, { p }) => n + p[z], 0), gap = room / (row.length - 1);
    let at = how === "across" ? L : T;
    for (const { o, p } of row) { to.set(o.id, { [c]: at + p[z] / 2 }); at += p[z] + gap; }
  } else for (const { o, p } of list) to.set(o.id, how === "left" ? { x: L + p.w / 2 } : how === "right" ? { x: R - p.w / 2 } : how === "center" ? { x: (L + R) / 2 } : how === "top" ? { y: T + p.h / 2 } : how === "bottom" ? { y: B - p.h / 2 } : { y: (T + B) / 2 });
  return withObjects(sb, scene, (l) => l.map((o) => (to.has(o.id) && !o.locked ? placed(o, t, tall, to.get(o.id)!) : o)));
}
// A new move for this object from the moment that is on screen.
export function addMove(sb: Storyboard, scene: string, id: string, at: number, more: Partial<Key> = {}): Storyboard {
  const s = sb.scenes.find((x) => x.id === scene), o = isEcon(s) && s.objects.find((x) => x.id === id);
  if (!isEcon(s) || !o) return sb;
  const p = whereNow(sb, s, o, at), spot = { x: round(p.x), y: round(p.y), w: round(p.w), h: round(p.h) }, tall = sb.meta.height > sb.meta.width;
  const key: Key = { at: round(at, 100), over: 0.8, ease: "smooth", ...(Object.keys(more).length ? {} : tall ? { ...{ x: o.x, y: o.y, w: o.w, h: o.h }, tall: spot } : spot), ...more };
  return withObject(sb, scene, id, (x) => ({ ...x, keys: [...x.keys, key].sort((a, b) => a.at - b.at) }));
}

// ---- Time -------------------------------------------------------------------
// Everything from `t` on waits `by` seconds longer: room to explain.
export function hold(s: EScene, t: number, by: number, previous: EScene | null): EScene {
  const later = (v: number) => (v >= t ? round(v + by, 100) : v), opt = (v: number | undefined) => (v === undefined ? undefined : later(v));
  return {
    ...s, durationInSeconds: round(clamp(s.durationInSeconds + by, 1, 120), 100), dates: s.dates.map((d) => ({ ...d, at: later(d.at) })), shots: s.shots.map((c) => ({ ...c, at: later(c.at) })), layers: s.layers.map((l) => ({ ...l, start: later(l.start), end: opt(l.end) })),
    objects: s.objects.map((o) => {
      const at = o.at ?? (arrivesAt(s, previous, o) >= t ? arrivesAt(s, previous, o) : undefined);
      return { ...withPartsMoved(o, later), at: opt(at), until: opt(o.until), keys: o.keys.map((k) => ({ ...k, at: later(k.at) })) } as Obj;
    }),
  };
}
// Taking hold of an object in the timeline: its own times go with it.
export const shifted = (o: Obj, from: number, to: number): Obj => {
  const by = to - from, go = (v: number) => round(Math.max(0, v + by), 100);
  return { ...withPartsMoved(o, go), at: round(Math.max(0, to), 100), keys: o.keys.map((k) => ({ ...k, at: go(k.at) })) } as Obj;
};

// ---- What a teacher asks for ------------------------------------------------
const nextScene = (sb: Storyboard, s: EScene, more: Partial<EScene>, objects: Obj[]): [Storyboard, string] => {
  const id = freeId("scene", sb.scenes.map((x) => x.id)), i = sb.scenes.indexOf(s);
  // The same things in the same places: only what is said to change will move.
  const calm = objects.map((o) => ({ ...withPartsMoved(o, () => undefined), enter: "auto", at: undefined, until: undefined, keys: [] })) as Obj[];
  const made = { ...s, id, narrationText: "", voiceUrl: undefined, voiceBy: undefined, voiceSeconds: undefined, speech: undefined, hushAt: undefined, layers: [], shots: [], effects: s.effects, transition: undefined, durationInSeconds: 6, objects: calm, ...more } as EScene;
  return [{ ...sb, scenes: [...sb.scenes.slice(0, i + 1), made, ...sb.scenes.slice(i + 1)] }, id];
};
// The end of a scene, as fixed places: where the next scene can start from.
const atEnd = (sb: Storyboard, s: EScene): Obj[] => {
  const tall = sb.meta.height > sb.meta.width;
  return s.objects.filter((o) => o.until === undefined || o.until >= s.durationInSeconds).map((o) => {
    if (!o.keys.length) return o;
    const wide = stateAt(s, null, o, 1e6, false).place, high = stateAt(s, null, o, 1e6, true).place, spot = (p: Place) => ({ x: round(p.x), y: round(p.y), w: round(p.w), h: round(p.h) }), last = stateAt(s, null, o, 1e6, tall).to;
    return { ...o, ...spot(wide), rotation: wide.rotation, tall: spot(high), scenario: last.scenario === s.scenario ? o.scenario : last.scenario, ...(o.kind === "prop" ? { apart: last.apart } : {}) } as Obj;
  });
};
export const CHANGE_AT = 1.2;
// The same scene again with one number different. The original stays behind as an outline.
export function changeOne(sb: Storyboard, scene: string, variable: string, value: number, name: string): [Storyboard, string, string] {
  const s = sb.scenes.find((x) => x.id === scene);
  if (!isEcon(s)) return [sb, scene, BASE];
  const [e, made] = addScenario(econOf(sb), name, s.scenario), set = { ...e, scenarios: e.scenarios.map((x) => (x.id === made ? { ...x, set: { ...x.set, [variable]: value } } : x)) };
  const objects = atEnd(sb, s).map((o) => ({ ...o, ...(o.kind === "breakdown" || o.kind === "graph" || o.kind === "cash" ? { ghost: s.scenario } : {}) }) as Obj);
  const [next, id] = nextScene({ ...sb, econ: set }, s, { scenario: made, headline: name }, objects);
  // A beat to look at the original before anything moves.
  return [withObjects(next, id, (l) => l.map((o) => (o.kind === "prop" || o.kind === "note" ? o : { ...o, at: CHANGE_AT, over: 1.6 }))), id, made];
}
// The next scene lights one part and lets the rest go quiet.
export function follow(sb: Storyboard, scene: string, id: string, part: string): [Storyboard, string] {
  const s = sb.scenes.find((x) => x.id === scene), o = isEcon(s) && s.objects.find((x) => x.id === id);
  if (!isEcon(s) || !o || !("focus" in o)) return [sb, scene];
  return nextScene(sb, s, { headline: "Follow one payment", durationInSeconds: 5 }, atEnd(sb, s).map((x) => (x.id === id ? ({ ...x, focus: o.kind === "flow" ? trail(o.moves, part) : [part] } as Obj) : x)));
}
export function turnInto(sb: Storyboard, scene: string, id: string, view: string): [Storyboard, string] {
  const s = sb.scenes.find((x) => x.id === scene);
  if (!isEcon(s)) return [sb, scene];
  return nextScene(sb, s, { headline: "The same numbers, drawn another way" }, atEnd(sb, s).map((x) => (x.id === id && "view" in x ? ({ ...x, view } as Obj) : x)));
}
// Closer to one place in the town, or back out to all of it.
export function comeCloser(sb: Storyboard, scene: string, id: string, near: string): [Storyboard, string] {
  const s = sb.scenes.find((x) => x.id === scene);
  if (!isEcon(s)) return [sb, scene];
  return nextScene(sb, s, { headline: near ? "Closer to one place" : "The whole town" }, atEnd(sb, s).map((x) => (x.id === id && x.kind === "flow" ? { ...x, near } : x)));
}
// A chain of causes, one arrow at a time. Each arrow comes just before the scene that shows it, if there is one.
export function stepThrough(sb: Storyboard, scene: string, id: string): [Storyboard, string] {
  const s = sb.scenes.find((x) => x.id === scene), c = isEcon(s) && s.objects.find((x) => x.id === id);
  if (!isEcon(s) || !c || c.kind !== "causes" || !c.links.length) return [sb, scene];
  let next = sb, last = scene, first = "";
  for (const l of c.links) {
    const [made, at] = nextScene(next, s, { headline: l.how || "One step", durationInSeconds: 4 }, atEnd(sb, s).map((x) => (x.id === id ? ({ ...x, focus: [l.from, l.id, l.to] } as Obj) : x)));
    const own = made.scenes.find((x) => x.id === at)!, rest = made.scenes.filter((x) => x.id !== at), shown = rest.findIndex((x) => x.id === l.scene), to = shown >= 0 && l.scene !== scene ? shown : rest.findIndex((x) => x.id === last) + 1;
    next = { ...made, scenes: [...rest.slice(0, to), own, ...rest.slice(to)] };
    if (!(shown >= 0 && l.scene !== scene)) last = at;
    first ||= at;
  }
  return [next, first];
}
// A movement along the curves: the price changes, and neither curve does.
export function moveAlong(sb: Storyboard, scene: string, id: string, price: number): [Storyboard, string] {
  const s = sb.scenes.find((x) => x.id === scene), g = isEcon(s) && s.objects.find((x) => x.id === id);
  if (!isEcon(s) || !g || g.kind !== "graph") return [sb, scene];
  const had = g.rule !== "none" && typeof g.price === "string" && econOf(sb).variables.find((v) => v.id === (g.price as string).trim() && !v.formula);
  if (had) return changeOne(sb, scene, had.id, price, "The price changes").slice(0, 2) as [Storyboard, string];
  const [e, made] = addVariable(econOf(sb), { name: "Price charged", unit: g.up.unit === "money" ? "money" : g.up.unit === "percent" ? "percent" : "number", value: g.up.unit === "percent" ? price * 100 : price, start: price });
  return nextScene({ ...sb, econ: e }, s, { headline: "The price changes" }, atEnd(sb, s).map((o) => (o.id === id ? ({ ...o, rule: g.rule === "none" ? "price" : g.rule, price: made, at: CHANGE_AT, over: 1.6 } as Obj) : o)));
}
// A shift: everybody would buy, or offer, more or less at every price.
export function shiftCurve(sb: Storyboard, scene: string, id: string, curve: string, by: number, name: string): [Storyboard, string] {
  const s = sb.scenes.find((x) => x.id === scene), g = isEcon(s) && s.objects.find((x) => x.id === id), c = g && g.kind === "graph" && g.curves.find((x) => x.id === curve);
  if (!isEcon(s) || !g || g.kind !== "graph" || !c) return [sb, scene];
  const own = typeof c.shift === "string" && econOf(sb).variables.find((v) => v.id === (c.shift as string).trim() && !v.formula), now = booksOf(econOf(sb)).n(c.shift, s.scenario), axis = c.of === "y" ? g.across : g.up;
  let next = sb, key = own ? own.id : "";
  if (!own) {
    const [e, made] = addVariable(econOf(sb), { name: `Shift of ${(c.name || "the curve").toLowerCase()}`, unit: axis.unit === "money" ? "money" : axis.unit === "percent" ? "percent" : "number", value: axis.unit === "percent" ? now * 100 : now, start: now });
    key = made;
    next = everywhere({ ...sb, econ: e }, id, (o) => (o.kind === "graph" ? { ...o, curves: o.curves.map((x) => (x.id === curve ? { ...x, shift: made } : x)) } : o));
  }
  return changeOne(next, scene, key, (now + by) * (axis.unit === "percent" ? 100 : 1), name).slice(0, 2) as [Storyboard, string];
}
// Two results from one number, side by side.
export function beforeAfter(sb: Storyboard, scene: string, value: Bind, from: string, to: string, names: [string, string] = ["Before", "After"]): [Storyboard, string] {
  const s = sb.scenes.find((x) => x.id === scene);
  if (!isEcon(s)) return [sb, scene];
  const at = (sc: string) => (typeof value === "number" ? value : value.replace(/(?<![\w@])([A-Za-z_]\w*)(?![\w(@])/g, `$1@${sc}`));
  const bars = make({ id: freeId("bars", idsIn(sb)), kind: "bars", x: 0.5, y: 0.52, w: 0.62, h: 0.7, diff: true, items: [{ id: "before", name: names[0], value: at(from), tone: "good" }, { id: "after", name: names[1], value: at(to), tone: "good" }] });
  return nextScene(sb, s, { headline: "Before and after", ground: "paper" }, [bars]);
}
// Copies a scene. It shares its numbers, unless it is asked to bring its own.
export function copyWithOwnNumbers(sb: Storyboard, scene: string): [Storyboard, string] {
  const s = sb.scenes.find((x) => x.id === scene);
  if (!isEcon(s)) return [sb, scene];
  const [econ, objects] = ownNumbers(econOf(sb), s.objects), [next, id] = nextScene(sb, s, {}, []);
  return [{ ...withScene(next, id, (x) => (isEcon(x) ? { ...structuredClone(s), id, voiceUrl: undefined, voiceSeconds: undefined, speech: undefined, voiceBy: undefined, objects } : x)), econ }, id];
}

// The first moment from `t` on when this thing is fully here and standing still.
export function restTime(sb: Storyboard, s: EScene, o: Obj, t: number): number {
  const prev = before(sb, s.id), tall = sb.meta.height > sb.meta.width, look = (k: number) => stateAt(s, prev, o, k, tall), end = s.durationInSeconds - 0.05;
  const still = (k: number) => { const a = look(k), b = look(Math.min(end, k + 0.12)); return a.show >= 1 && a.gone <= 0 && Math.abs(a.place.x - b.place.x) + Math.abs(a.place.y - b.place.y) + Math.abs(a.place.w - b.place.w) + Math.abs(a.place.h - b.place.h) < 1e-4; };
  for (let k = t; k <= end; k += 0.05) if (still(k)) return round(k, 100);
  for (let k = t; k >= 0; k -= 0.05) if (still(k)) return round(k, 100);
  return t;
}
// The same thing appears in several scenes under one id. Some changes belong to all of them.
export const everywhere = (sb: Storyboard, id: string, f: (o: Obj) => Obj): Storyboard => ({ ...sb, scenes: sb.scenes.map((s) => (isEcon(s) && s.objects.some((o) => o.id === id) ? { ...s, objects: s.objects.map((o) => (o.id === id ? f(o) : o)) } : s)) });
export const scenesWith = (sb: Storyboard, id: string) => sb.scenes.filter((s) => isEcon(s) && s.objects.some((o) => o.id === id)).length;
// Another product in every scene, with its name changed wherever it was written.
export function swapProduct(sb: Storyboard, id: string, art: string, was: string, name: string): Storyboard {
  const word = new RegExp(`(?<![\\w{])${was.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w}])`, "gi");
  const say = (t: string) => (was.trim() ? t.replace(word, (m) => (m[0] === m[0].toLowerCase() ? name.toLowerCase() : name)) : t);
  const dig = <T,>(o: T): T => (Array.isArray(o) ? (o.map(dig) as T) : o && typeof o === "object" ? (Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" && ["text", "label", "item", "title", "name", "headline", "narrationText", "basisText"].includes(k) ? say(v) : typeof v === "object" ? dig(v) : v])) as T) : o);
  const next = everywhere(sb, id, (o) => (o.kind === "prop" ? { ...o, art } : o));
  return { ...next, meta: { ...next.meta, title: say(next.meta.title) }, econ: next.econ && { ...next.econ, variables: next.econ.variables.map((v) => ({ ...v, name: say(v.name) })) }, scenes: next.scenes.map((s) => (isEcon(s) ? { ...s, headline: say(s.headline), objects: dig(s.objects) } : s)) };
}
// Cutting a scene in two: the second half opens exactly as the first one stood.
export function splitObjects(sb: Storyboard, s: EScene, cut: number): [Obj[], Obj[]] {
  const prev = before(sb, s.id), first: Obj[] = [], second: Obj[] = [], late = (v: number | undefined) => (v === undefined ? undefined : round(Math.max(0, v - cut), 100));
  for (const o of s.objects) {
    const at = arrivesAt(s, prev, o), had = prev?.objects.find((x) => x.id === o.id);
    if (at >= cut) {
      // It has not come yet, or not changed yet.
      if (had) first.push(...atEnd({ ...sb, scenes: [prev!] }, { ...prev!, objects: [had] }).map((x) => ({ ...x, at: undefined, enter: "auto" as const, keys: [], until: undefined })));
      second.push({ ...withPartsMoved(o, late), at: late(at), until: late(o.until), keys: o.keys.map((k) => ({ ...k, at: late(k.at)! })) } as Obj);
      continue;
    }
    const done = { ...o, at: o.at ?? round(at, 100), keys: o.keys.filter((k) => k.at < cut), until: o.until !== undefined && o.until < cut ? o.until : undefined } as Obj;
    first.push(done);
    if (o.until !== undefined && o.until <= cut) continue;
    const [stood] = atEnd(sb, { ...s, durationInSeconds: cut, objects: [done] });
    second.push({ ...withPartsMoved(stood ?? o, () => undefined), at: undefined, enter: "auto", until: late(o.until), keys: o.keys.filter((k) => k.at >= cut).map((k) => ({ ...k, at: late(k.at)! })) } as Obj);
  }
  return [first, second];
}
// What arrives first, second and third, without touching any times.
export function reordered(sb: Storyboard, scene: string, id: string, by: 1 | -1): Storyboard {
  const s = sb.scenes.find((x) => x.id === scene);
  if (!isEcon(s)) return sb;
  const prev = before(sb, scene), list = s.objects.map((o) => ({ id: o.id, at: arrivesAt(s, prev, o) })).sort((a, b) => a.at - b.at), i = list.findIndex((x) => x.id === id), j = i + by;
  if (i < 0 || j < 0 || j >= list.length) return sb;
  const [a, b] = [list[i], list[j]], same = Math.abs(a.at - b.at) < 0.05 ? 0.2 * by : 0;
  return withObjects(sb, scene, (l) => l.map((o) => (o.id === a.id ? shifted(o, a.at, b.at + same) : o.id === b.id ? shifted(o, b.at, a.at) : o)));
}
