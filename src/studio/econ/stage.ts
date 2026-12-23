// Where everything is at any moment of an economics scene. An object keeps
// its id from scene to scene, so the next scene picks it up exactly where the
// last one left it and carries it to its new place, size, form and numbers.
// Depends on the time and nothing else. Pure.
import type { DateStop, Ease, Key, Obj } from "./schema.ts";
import { BASE } from "./model.ts";

export type EconScene = { id: string; durationInSeconds: number; objects: Obj[]; scenario: string; dates?: DateStop[] };
export type Place = { x: number; y: number; w: number; h: number; rotation: number; opacity: number };
export type Part = { o: Obj; scenario: string; apart: number };
export type State = {
  o: Obj; place: Place;
  show: number; // 0 before it arrives, 1 once it is here
  gone: number; // 0 while it is here, 1 once it has left
  from: Part; to: Part; p: number; // its form and numbers, part of the way from one to the other
  swap: boolean; // one kind of thing turning into another
  raw: number; // how far into the entrance, without easing, for things that draw themselves
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
export const eased = (kind: Ease, p: number): number => {
  const t = clamp(p);
  if (kind === "even") return t;
  if (kind === "quick") return 1 - (1 - t) ** 4;
  if (kind === "settle") return 1 - (1 - t) ** 3;
  if (kind === "glide") return t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2;
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
};

// A wide frame has things side by side; a tall one has them one above the
// other. This is where an object goes until it is given a place of its own.
const main = (o: Obj) => ["graph", "chart", "people"].includes(o.kind) && o.w > 0.6 && o.h > 0.65; // the only thing worth looking at
export function recomposed(o: Obj): { x: number; y: number; w: number; h: number } {
  const w = Math.min(0.9, o.w * 1.65), h = "cues" in o ? Math.min(0.66, o.h * 0.76) : main(o) ? Math.min(0.62, o.h * 0.76) : Math.min(0.5, o.h * (o.kind === "prop" || o.kind === "tag" ? 0.52 : 0.6));
  const x = clamp(0.5 + (o.y - 0.5) * 0.35 + (o.x - 0.5) * 0.35, Math.min(0.5, w / 2 + 0.04), Math.max(0.5, 0.96 - w / 2));
  return { x, y: clamp(0.5 + (o.x - 0.5) * 0.72 + (o.y - 0.5) * 0.28, h / 2 + 0.07, 0.86 - h / 2), w, h };
}
export function placeOf(o: Obj, tall: boolean): Place {
  const at = tall ? (o.tall ?? recomposed(o)) : o;
  return { x: at.x, y: at.y, w: at.w, h: at.h, rotation: o.rotation, opacity: o.opacity * (o.faint ? 0.28 : 1) };
}
// Moves are kept as they look in a wide frame; a tall one takes the same steps from its own place.
const target = (o: Obj, k: Key, now: Place, tall: boolean): Place => {
  if (tall && k.tall) return { ...k.tall, rotation: k.rotation ?? now.rotation, opacity: k.opacity ?? now.opacity };
  const home = placeOf(o, tall), side = (v: number | undefined, was: number, own: number, base: number) => (v === undefined ? was : tall ? base + (v - own) * 0.6 : v);
  const size = (v: number | undefined, was: number, own: number, base: number) => (v === undefined ? was : tall ? base * (v / own) : v);
  return { x: side(k.x, now.x, o.x, home.x), y: side(k.y, now.y, o.y, home.y), w: size(k.w, now.w, o.w, home.w), h: size(k.h, now.h, o.h, home.h), rotation: k.rotation ?? now.rotation, opacity: k.opacity ?? now.opacity };
};
const between = (a: Place, b: Place, p: number): Place => ({ x: mix(a.x, b.x, p), y: mix(a.y, b.y, p), w: mix(a.w, b.w, p), h: mix(a.h, b.h, p), rotation: mix(a.rotation, b.rotation, p), opacity: mix(a.opacity, b.opacity, p) });
const inOrder = (keys: Key[]) => [...keys].sort((a, b) => a.at - b.at);

function own(scene: EconScene, o: Obj, t: number, tall: boolean, start?: { place: Place; part: Part }): { place: Place; from: Part; to: Part; p: number } {
  const first: Part = { o, scenario: o.scenario ?? scene.scenario, apart: o.kind === "prop" ? o.apart : 0 };
  let place = placeOf(o, tall), from = first, to = first, p = 1;
  if (start) {
    const at = o.at ?? 0.1, e = eased(o.ease, (t - at) / (o.over ?? 1.1));
    place = between(start.place, place, e);
    if (e < 1) { from = start.part; p = e; }
  }
  for (const k of inOrder(o.keys)) {
    if (t < k.at) break;
    const e = k.over ? eased(k.ease, (t - k.at) / k.over) : 1;
    place = between(place, target(o, k, place, tall), e);
    if (k.scenario !== undefined || k.apart !== undefined) {
      const next: Part = { o, scenario: k.scenario ?? to.scenario, apart: k.apart ?? to.apart };
      if (e < 1) { from = to; to = next; p = e; } else { from = to = next; p = 1; }
    }
  }
  return { place, from, to, p };
}
// Where it has got to when its scene is over: where the next scene finds it.
export const settled = (scene: EconScene, o: Obj, tall: boolean) => { const s = own(scene, o, Infinity, tall); return { place: s.place, part: s.to }; };
const here = (scene: EconScene, o: Obj) => o.until === undefined || o.until >= scene.durationInSeconds;

export const arrivesAt = (scene: EconScene, previous: EconScene | null, o: Obj) => {
  if (o.at !== undefined) return Math.min(o.at, Math.max(0, scene.durationInSeconds - 0.2));
  const fresh = scene.objects.filter((x) => !previous?.objects.some((y) => y.id === x.id && here(previous, y)));
  const i = fresh.indexOf(o);
  return i < 0 ? 0.1 : (previous ? 0.55 : 0.1) + Math.min(i * 0.14, scene.durationInSeconds * 0.3);
};
export const ENTER = 0.6, LEAVE = 0.4;

export function stateAt(scene: EconScene, previous: EconScene | null, o: Obj, t: number, tall: boolean): State {
  const before = previous?.objects.find((x) => x.id === o.id && here(previous, x));
  const start = before && previous ? settled(previous, before, tall) : undefined, s = own(scene, o, t, tall, start);
  const at = arrivesAt(scene, previous, o), raw = clamp((t - at) / (o.over ?? ENTER)), still = o.enter === "none";
  const leaves = o.until === undefined ? Infinity : o.until;
  return {
    o, ...s, swap: s.from.o.kind !== s.to.o.kind,
    show: before ? 1 : still ? (t >= at ? 1 : 0) : eased("settle", raw), raw: before || still ? (t >= at || before ? 1 : 0) : raw,
    gone: t < leaves ? 0 : o.exit === "none" ? 1 : eased("smooth", (t - leaves) / LEAVE),
  };
}
// Everything on stage at this moment, from back to front: first what the last
// scene leaves behind, on its way out.
export function onStage(scene: EconScene, previous: EconScene | null, t: number, tall: boolean): State[] {
  const old: State[] = !previous || t > LEAVE + 0.1 ? [] : previous.objects.filter((x) => here(previous, x) && !scene.objects.some((y) => y.id === x.id)).map((o) => {
    const s = settled(previous, o, tall);
    return { o, place: s.place, from: s.part, to: s.part, p: 1, swap: false, show: 1, raw: 1, gone: o.exit === "none" ? 1 : eased("smooth", t / LEAVE) };
  });
  return [...old, ...scene.objects.map((o) => stateAt(scene, previous, o, t, tall))].filter((s) => s.gone < 1 && (s.show > 0 || s.raw > 0));
}
export const has = (scene: EconScene, id: string) => scene.objects.some((o) => o.id === id);
export const scenariosOf = (scene: EconScene) => [...new Set([scene.scenario, ...scene.objects.flatMap((o) => [o.scenario, ...o.keys.map((k) => k.scenario)])].filter((x): x is string => !!x))];
export { BASE };

// The parts of a breakdown or a chart are named one at a time, in the order
// they are listed, once the thing itself is in place.
export function partTimes(scene: EconScene, previous: EconScene | null, o: Obj, parts: { id: string; at?: number; takes?: number; quick?: boolean }[]): number[] {
  const before = previous?.objects.find((x) => x.id === o.id && here(previous, x)), at = arrivesAt(scene, previous, o);
  const first = at + (o.over ?? (before ? 1.1 : ENTER)) * 0.75, step = Math.min(0.45, Math.max(0.05, (scene.durationInSeconds - first - 0.8) / Math.max(1, parts.length)));
  // What goes on coming in for a while holds back whatever is named after it.
  let held = 0;
  return parts.map((x, i) => { const at = x.at ?? Math.max(0, first + i * step + held); if (x.quick) held -= Math.max(0, step - 0.12); if (x.takes) held = Math.max(held, at + x.takes - first - (i + 1) * step + 0.2); return at; });
}
// Was this part already there, in the same form, when the scene began?
export const wasThere = (previous: EconScene | null, o: Obj, same: (x: Obj) => boolean) => { const b = previous?.objects.find((x) => x.id === o.id && here(previous, x)); return !!b && same(b); };
