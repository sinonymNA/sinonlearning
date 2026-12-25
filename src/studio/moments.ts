// The moments of a scene: everything that arrives, when, and what it is called.
// Each can be moved by hand, by tapping along with the recording, or onto the
// word in the narration that names it. Pure.
import type { Layer, Scene } from "./schema.ts";
import { thingName } from "./econ/names.ts";
import type { Obj } from "./econ/schema.ts";
import { arriving, withPartAt } from "./econ/parts.ts";
import { arrivesAt, has, partTimes } from "./econ/stage.ts";
import { endsAt, phaseTimes } from "./battle.ts";
import { figuresAt, frontAt, frontTimes } from "./clock.ts";
import { areaAt, bulletTime, diveTimes, eventTimes, HIDDEN, highlightAt, metricTime, photoTimes, pinAt, routeAt, spotTimes, stepTimes, versusTimes, yearName } from "./sound.ts";
import { partsLand, tableTimes, turns } from "./table/acts.ts";
import { lineOf } from "./play/prompt.ts";
import { cutTimes } from "./play/stage.ts";
import { unstar, wordTimes } from "./text.ts";
import { spoken } from "./type.ts";

export type Moment = {
  key: string;
  name: string;
  words: string; // what the narrator might call it
  at: number;
  own: boolean; // set by somebody, rather than by the scene's own rhythm
  first?: boolean; // what the scene opens on: it stays where it is unless moved by hand
  put: (s: Scene, at: number | undefined) => Scene;
};

const tidy = (v: number) => Math.round(v * 100) / 100;
const short = (text: string, n = 34) => (text.length > n ? text.slice(0, n - 1).trim() + "…" : text);
const shapes = { circle: "Circle", underline: "Underline", arrow: "Arrow", curve: "Curved arrow", highlight: "Highlighter", cross: "Cross", box: "Box", scribble: "Scribble" } as const;
const bareName = (l: Extract<Layer, { kind: "image" }>) => (l.mediaName ?? "").replace(/\.\w{2,5}$/, "").replace(/[-_]+/g, " ");
export const layerTitle = (l: Layer) => (l.kind === "text" ? `“${short(l.text, 28)}”` : l.kind === "image" ? short(bareName(l) || "Picture") : l.kind === "mark" ? shapes[l.shape] : l.kind === "host" ? "You" : l.icon[0].toUpperCase() + l.icon.slice(1));

export function momentsOf(scene: Scene, previous: Scene | null = null): Moment[] {
  const list: Moment[] = [];
  // An entry of a list inside the scene, such as the third pin.
  const entry = (field: string, i: number, name: string, words: string, at: number, own: boolean, first = false) =>
    list.push({ key: `${field}:${i}`, name: short(name), words, at, own, first,
      put: (s, v) => ({ ...s, [field]: (s as unknown as Record<string, object[]>)[field].map((x, k) => (k === i ? { ...x, at: v } : x)) }) as unknown as Scene });
  const field = (key: string, name: string, words: string, at: number, own: boolean, first = false) => list.push({ key, name: short(name), words, at, own, first, put: (s, v) => ({ ...s, [key]: v }) as Scene });

  if (scene.type === "map") {
    scene.highlights.forEach((h, i) => entry("highlights", i, h.label || h.country, `${h.label ?? ""} ${h.country}`, highlightAt(scene, i), h.at !== undefined));
    scene.pins.forEach((p, i) => entry("pins", i, p.label || `Pin ${i + 1}`, p.label, pinAt(scene, i), p.at !== undefined));
    scene.routes.forEach((r, i) => entry("routes", i, r.label ? `Route: ${r.label}` : `Route ${i + 1}`, r.label ?? "", routeAt(scene, i), r.at !== undefined));
    scene.areas.forEach((r, i) => entry("areas", i, r.label ? `Land: ${r.label}` : `Territory ${i + 1}`, r.label, areaAt(scene, i), r.at !== undefined));
    scene.fronts.forEach((r, i) => entry("fronts", i, r.label ? `Front: ${r.label}` : `Front line ${i + 1}`, r.label, frontAt(scene, i), r.at !== undefined));
    if (scene.figures?.items.length) list.push({ key: "figures", name: short(scene.figures.label || "The figures"), words: scene.figures.label, at: figuresAt(scene), own: scene.figures.at !== undefined, put: (s, at) => (s.type === "map" && s.figures ? { ...s, figures: { ...s.figures, at } } : s) });
    // Each dated change of a territory or a front.
    const changes = (field: "areas" | "fronts", i: number, name: string, steps: { year?: number; at?: number }[], t: number[]) =>
      steps.forEach((x, k) => list.push({ key: `${field}:${i}:${k}`, name: short(`${name}, ${x.year === undefined ? `step ${k + 1}` : yearName(x.year)}`), words: x.year === undefined ? "" : String(Math.abs(Math.floor(x.year))), at: t[k], own: x.at !== undefined,
        put: (s, v) => (s.type !== "map" ? s : { ...s, [field]: s[field].map((b, j) => (j !== i ? b : { ...b, steps: b.steps.map((y, m) => (m === k ? { ...y, at: v } : y)) })) }) as Scene }));
    scene.areas.forEach((a, i) => changes("areas", i, a.label || `Territory ${i + 1}`, a.steps, stepTimes(scene, i)));
    scene.fronts.forEach((a, i) => changes("fronts", i, a.label || `Front line ${i + 1}`, a.steps, frontTimes(scene, i)));
  } else if (scene.type === "document") {
    const t = spotTimes(scene);
    scene.spots.forEach((x, i) => entry("spots", i, x.words || x.plain || `Line ${i + 1}`, `${x.words} ${x.plain}`, t[i], x.at !== undefined));
  } else if (scene.type === "battle") {
    const t = phaseTimes(scene);
    scene.phases.forEach((p, i) => entry("phases", i, [p.time, p.title].filter(Boolean).join(": ") || `Phase ${i + 1}`, p.title.trim() ? `${p.time} ${p.title}` : `${p.time} ${p.focus.map((id) => scene.units.find((u) => u.id === id)?.name ?? "").join(" ")}`, t[i], p.at !== undefined));
    const end = endsAt(scene);
    if (end !== null) field("outcomeAt", scene.outcome || scene.outcomeNote, `${scene.outcome} ${scene.outcomeNote}`, end, scene.outcomeAt !== undefined);
  } else if (scene.type === "timeline") {
    const t = eventTimes(scene);
    scene.events.forEach((e, i) => entry("events", i, `${e.date} ${spoken(e.label)}`, `${e.date} ${spoken(e.label)}`, t[i], e.at !== undefined, i === 0));
  } else if (scene.type === "photos") {
    const t = photoTimes(scene);
    scene.items.forEach((p, i) => entry("items", i, p.caption || p.mediaName?.replace(/\.\w{2,5}$/, "") || `Picture ${i + 1}`, `${p.caption} ${p.mediaName?.replace(/\.\w{2,5}$/, "") ?? ""}`, t[i], p.at !== undefined, i === 0));
  } else if (scene.type === "versus") {
    const v = versusTimes(scene), side = (k: "left" | "right", first: boolean) => {
      const s = scene[k];
      list.push({ key: k, name: short(s.label || (first ? "First side" : "Second side")), words: s.label, at: k === "right" && scene.layout === "myth" ? v.truth : k === "right" && scene.layout === "reveal" ? v.sweep : v[k], own: s.at !== undefined, first, put: (x, at) => (x.type === "versus" ? { ...x, [k]: { ...x[k], at } } : x) });
    };
    if (scene.layout !== "myth" && scene.layout !== "reveal") side("left", true);
    if (scene.layout === "tape") scene.rows.forEach((r, i) => entry("rows", i, r.label || `Row ${i + 1}`, r.label, v.row(i), r.at !== undefined));
    side("right", false);
    const turn = scene.layout === "myth" ? ["The myth is struck out", v.strike] as const : scene.layout === "scale" ? ["The scale tips", v.tip] as const : scene.layout === "bars" ? ["The columns rise", v.tip] as const : scene.layout === "accounts" ? (scene.verdict.trim() ? ["What we can say", v.agree] as const : null) : scene.winner !== "none" && scene.layout !== "reveal" ? ["The winner stays", v.verdict] as const : null;
    if (turn) field("turnAt", turn[0], "", turn[1], scene.turnAt !== undefined);
  } else if (scene.type === "dataCallout") {
    if (scene.metric?.trim()) field("metricAt", scene.metric, scene.metric, metricTime(scene), scene.metricAt !== undefined);
    scene.bulletPoints?.forEach((b, i) =>
      list.push({ key: `bullet:${i}`, name: short(b), words: b, at: bulletTime(scene, i), own: scene.bulletTimes?.[i] !== undefined,
        put: (s, at) => (s.type === "dataCallout" ? { ...s, bulletTimes: at === undefined ? undefined : (s.bulletPoints ?? []).map((_, k) => (k === i ? at : bulletTime(s, k))).map((x) => Math.min(x, HIDDEN)) } : s) }));
  } else if (scene.type === "econ") {
    const back = previous?.type === "econ" ? previous : null;
    scene.dates.forEach((d) => list.push({ key: `date:${d.id}`, name: short(`${d.to}${d.name ? `: ${d.name}` : ""}`), words: d.name || d.to, at: d.at, own: true, put: (s, at) => (at === undefined || s.type !== "econ" ? s : { ...s, dates: s.dates.map((x) => (x.id === d.id ? { ...x, at } : x)).sort((a, b) => a.at - b.at) }) }));
    for (const o of scene.objects) {
      const had = !!back && has(back, o.id), put = (f: (x: Obj) => Obj) => (s: Scene) => (s.type === "econ" ? { ...s, objects: s.objects.map((x) => (x.id === o.id ? f(x) : x)) } : s);
      list.push({ key: `object:${o.id}`, name: short(`${thingName(o)}${had ? " changes" : ""}`), words: thingName(o), at: arrivesAt(scene, back, o), own: o.at !== undefined, put: (s, at) => put((x) => ({ ...x, at }))(s) });
      const parts = arriving(o, back?.objects.find((x) => x.id === o.id)), t = partTimes(scene, back, o, parts);
      parts.forEach((l, i) => list.push({ key: `part:${o.id}:${l.id}`, name: short(l.name.replace(/\{[^}]*\}/g, "").trim() || `Part ${i + 1}`), words: l.name.replace(/\{[^}]*\}/g, ""), at: t[i], own: l.at !== undefined, put: (s, at) => put((x) => withPartAt(x, l.id, at))(s) }));
      o.keys.forEach((k, i) => list.push({ key: `move:${o.id}:${i}`, name: short(`${thingName(o)} moves`), words: "", at: k.at, own: true, put: (s, at) => (at === undefined ? s : put((x) => ({ ...x, keys: x.keys.map((y, n) => (n === i ? { ...y, at } : y)) }))(s)) }));
    }
  } else if (scene.type === "play") {
    const t = cutTimes(scene);
    scene.cuts.forEach((c, i) => entry("cuts", i, lineOf(c) || `Shot ${i + 1}`, "", t[i], c.at !== undefined, i === 0));
  } else if (scene.type === "tabletop") {
    const t = tableTimes(scene);
    if (partsLand(scene)) scene.parts.forEach((p, i) => entry("parts", i, p.label || `Part ${i + 1}`, `${p.label} ${p.note}`, t.parts[i], p.at !== undefined, scene.act === "pass" && i === 0));
    if (turns(scene)) field("turnAt", scene.act === "price" ? "The price moves" : scene.act === "scale" ? "The scale tips" : scene.act === "clash" ? "They collide" : "The crowd changes", "", t.turn, scene.turnAt !== undefined);
  } else if (scene.type === "dive") field("diveAt", "Into the screen", "", diveTimes(scene).go, true);

  for (const l of scene.layers)
    list.push({ key: `layer:${l.id}`, name: layerTitle(l), words: l.kind === "text" ? l.text : l.kind === "image" ? bareName(l) : "", at: l.start, own: true,
      put: (s, at) => (at === undefined ? s : { ...s, layers: s.layers.map((x) => (x.id !== l.id ? x : { ...x, start: at, ...(x.end !== undefined && x.end < at + 0.6 && at < HIDDEN ? { end: at + Math.max(0.6, x.end - x.start) } : {}) })) }) });
  scene.shots.forEach((c, i) => entry("shots", i, c.zoom > 1.01 ? "Camera closes in" : "Camera pulls back", "", c.at, true));
  if (scene.hushAt !== undefined) field("hushAt", "The big line, in silence", "", scene.hushAt, true);
  return list.sort((a, b) => a.at - b.at);
}

const limits: Record<string, [number, number]> = { diveAt: [0.6, 20] };
// Puts moments where they are asked for. Anything not named stays put.
export function retime(scene: Scene, times: Record<string, number | undefined>): Scene {
  return momentsOf(scene).reduce((s, m) => {
    if (!(m.key in times)) return s;
    const at = times[m.key], [lo, hi] = limits[m.key] ?? [0, HIDDEN];
    return m.put(s, at === undefined ? undefined : tidy(Math.min(hi, Math.max(lo, at))));
  }, scene);
}

// Seen just as it is said: things take a moment to spring up.
export const EARLY = 0.12;
export const narrationTimes = (s: Scene) => wordTimes(s.narrationText, s.voiceUrl && s.voiceSeconds ? s.voiceSeconds : s.durationInSeconds * 0.96, s.voiceUrl ? s.speech : undefined);

const SMALL = new Set("the a an and or of in on at to for from with by is was were are be been it its this that these those they them their there then than as but not no his her him she he we you your our who what when where why how had has have did does do into over under out up down about after before one two all some very more most just".split(" "));
const key = (w: string) => w.toLowerCase().normalize("NFKD").replace(/[’']s$/, "").replace(/[^a-z0-9]/g, "");
const stem = (w: string) => (w.length > 4 ? w.replace(/(ies|es|s)$/, "") : w);
// Where in the narration something is named: the spot with most of its words.
export function namedAt(words: string, spokenWords: { text: string; from: number }[]): { at: number; word: string } | null {
  const mine = new Set(unstar(words).split(/[\s/,–—-]+/).map(key).filter((w) => w && !SMALL.has(w) && (w.length > 2 || /\d/.test(w))).map(stem));
  if (!mine.size) return null;
  const said = spokenWords.map((w) => stem(key(w.text)));
  let best = 0, at = -1;
  said.forEach((w, i) => {
    if (!mine.has(w)) return;
    const near = new Set(said.slice(i, i + mine.size + 2).filter((x) => mine.has(x)));
    const score = [...near].reduce((n, x) => n + x.length, 0);
    if (score > best) [best, at] = [score, i];
  });
  return at < 0 ? null : { at: spokenWords[at].from, word: spokenWords[at].text.replace(/[^\p{L}\p{N}]+$/u, "") };
}

// Everything the narrator names appears as it is named. What the scene opens
// on stays, so that nobody looks at an empty stage.
export function landOnWords(scene: Scene): { scene: Scene; landed: string[] } {
  const said = narrationTimes(scene), landed: string[] = [], times: Record<string, number> = {}, taken: number[] = [];
  let told = -1; // a battle is told in order: a phase is never named before the one it follows
  for (const m of momentsOf(scene)) {
    const next = scene.type === "battle" && (m.key.startsWith("phases:") || m.key === "outcomeAt");
    const hit = !m.first && namedAt(m.words, next ? said.filter((w) => w.from > told) : said);
    if (!hit) continue;
    let at = Math.max(0, hit.at - EARLY);
    while (taken.some((t) => Math.abs(t - at) < 0.12)) at += 0.15; // named in one breath: one after another
    if (at > scene.durationInSeconds - 0.6) continue; // it would hardly be seen
    if (next) told = hit.at;
    taken.push(at);
    times[m.key] = at;
    landed.push(m.name);
  }
  return { scene: landed.length ? retime(scene, times) : scene, landed };
}

// On a map with dates everything has its time from the clock, and a shorter
// scene has a faster clock. Before a cut, each time is written down.
export function fixDates(s: Scene): Scene {
  if (s.type !== "map" || ![...s.pins, ...s.routes, ...s.areas, ...s.fronts].some((x) => x.year !== undefined)) return s;
  return retime(s, Object.fromEntries(momentsOf(s).filter((m) => /^(pins|routes|areas|fronts):/.test(m.key)).map((m) => [m.key, m.at])));
}

// The part of a scene after a cut keeps its moments, that much earlier.
export function shiftMoments(scene: Scene, by: number): Scene {
  const times: Record<string, number> = {};
  for (const m of momentsOf(scene)) if (m.own && !m.key.startsWith("layer:") && !m.key.startsWith("shots:") && m.key !== "diveAt") times[m.key] = Math.max(0, m.at - by);
  return retime(scene, times);
}

// A new take: the scene is as long as the take, whatever is named lands on its
// word, and the silent line stays on its own words.
export function fitTake(s: Scene, voiceUrl: string, seconds: number, speech?: [number, number][]): { scene: Scene; landed: string[] } {
  const length = seconds ? Math.min(120, Math.max(1, Math.ceil((seconds + 0.35) * 10) / 10)) : s.durationInSeconds;
  const old = narrationTimes(s), line = s.hushAt === undefined ? -1 : old.reduce((m, w, i) => (Math.abs(w.from - s.hushAt!) < Math.abs(old[m].from - s.hushAt!) ? i : m), 0);
  const layers = s.layers.map((l) => ({ ...l, start: Math.min(l.start, Math.max(0, length - 1)), end: l.end !== undefined && l.end >= length ? undefined : l.end }));
  const taken: Scene = { ...s, voiceBy: undefined, voiceUrl, voiceSeconds: seconds || undefined, speech, durationInSeconds: length, layers, shots: s.shots.map((c) => ({ ...c, at: Math.min(c.at, Math.max(0, length - 0.8)) })) };
  const words = narrationTimes(taken);
  // Until now the pace was a guess. What was timed by it, such as a circle or a
  // close-up, moves with the words it was timed to; the opening stays put.
  if (!s.voiceUrl && old.length === words.length && old.length) {
    const moved = (at: number) => {
      if (at < 0.6) return at;
      const i = old.reduce((m, w, k) => (Math.abs(w.from - at) < Math.abs(old[m].from - at) ? k : m), 0);
      return tidy(Math.min(Math.max(0, length - 0.8), Math.max(0, at + words[i].from - old[i].from)));
    };
    taken.layers = taken.layers.map((l, i) => ({ ...l, start: moved(s.layers[i].start) }));
    taken.shots = taken.shots.map((c, i) => ({ ...c, at: moved(s.shots[i].at) }));
  }
  return landOnWords(line >= 0 && words[line] ? { ...taken, hushAt: tidy(words[line].from) } : taken);
}
