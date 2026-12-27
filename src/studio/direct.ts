// The director. A chatbot knows the story and cannot see the picture, so it is
// asked for names and never for places on a screen: "Lisbon to Calicut, by
// sea", "Byzantine Empire, 1025", "find: portrait of Mehmed II". This turns
// that into maps with everything in frame, ships that keep to the water and
// battles that can be followed. `inNames` runs on the raw answer, `staged` on
// the finished storyboard once the world's coastlines are there. What somebody
// placed by hand is left alone. Pure; tested in studioDirect.test.mjs.
import { landAt, landIds, landNames, plain, unknown, type Lands, type LonLat } from "./lands.ts";
import { muster } from "./muster.ts";
import { countryAliases, onlyPlace, placeNamed, placesIn, type CountryInfo } from "./places.ts";
import { realm, turnsOf } from "./realms.ts";
import { HIDDEN, mapArrival } from "./clock.ts";
import type { Area, Scene, SceneOf, Storyboard } from "./schema.ts";
import { searchFor } from "./search.ts";
import { seaWays } from "./table/chart.ts";
import { isNote, todoIn } from "./type.ts";

type Raw = Record<string, unknown>;
export type World = { countries: CountryInfo[]; land?: number[][][][]; lands?: Lands; places?: Record<string, LonLat> }; // places: looked up on the way, by name
const isRaw = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const some = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : [v]);
const isSpot = (v: unknown): v is LonLat => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n)) && Math.abs(v[0]) <= 180 && Math.abs(v[1]) <= 90;

// --- Pictures ---------------------------------------------------------------
// Words to look for, as the address of a search: links.ts opens it, takes the
// best free picture and credits it.
// Not a word to search with.
const wanted = (s: string) => s.replace(/^["“]|["”]$/g, "").replace(/\b(my own|clip|video|footage) of\b/gi, " ").replace(/\([^)]*\)/g, " ");
function pictures(v: unknown, deep = false): void {
  if (Array.isArray(v)) return v.forEach((x) => pictures(x, true));
  if (!isRaw(v)) return;
  const note = text(v.caption), words = text(v.find) || (isNote(note) ? (todoIn(note) ?? "").replace(/^[^:]*:\s*/, "") : ""), url = text(v.mediaUrl);
  if (words && !/https?:|^\/studio\/|^media:/.test(url)) {
    const about = isNote(note) ? "" : note || text(v.label);
    v.mediaUrl = searchFor(wanted(words), { article: text(v.article), about });
    if (isNote(note)) v.caption = "";
    if (!text(v.mediaName) && "find" in v) v.mediaName = words.slice(0, 80);
  }
  delete v.find; delete v.article;
  for (const [k, x] of Object.entries(v)) if (typeof x === "object" && (deep || k !== "own")) pictures(x, true);
}

// --- Names ------------------------------------------------------------------
type Gazette = ((v: unknown) => LonLat | null) & { lost: Set<string> };
function gazette(places: Map<string, LonLat>, { countries, lands }: World, around: LonLat[]): Gazette {
  const lost = new Set<string>(), had = new Map<string, LonLat | null>();
  // A region is where its land is: Manchuria has no dot, and Bavaria is no city.
  const region = (n: string): LonLat | null => { const ids = lands ? landIds(lands, tidyNames(lands, [n])) : []; return ids.length && ids.length < 60 ? reach(lands!.shapeOf(ids).points as LonLat[]).mid : null; };
  const find = (name: string): LonLat | null => {
    const near = name.replace(/\s*[,(].*$/, "").trim(), core = near.replace(/^(the|port of|city of|harbou?r of|near|outside) /i, "").replace(/ (harbou?r|port|city|area|region|perimeter|coast|front)$/i, "");
    const there = (n: string) => places.get(plain(n)) ?? placeNamed(n, countries, around)?.coords ?? region(n);
    for (const n of new Set([name, near, core])) { const at = n ? there(n) : null; if (at) return at; }
    return null;
  };
  const known = (name: string): LonLat | null => {
    if (!name.trim()) return null;
    if (!had.has(name)) had.set(name, find(name));
    const at = had.get(name)!; if (!at) lost.add(name.trim());
    return at;
  };
  return Object.assign((v: unknown): LonLat | null => {
    if (typeof v === "string") return known(v);
    if (isSpot(v)) return v;
    // Latitude first is the usual slip; it shows when the first number is not a latitude's partner.
    if (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number") && Math.abs(v[1]) > 90 && Math.abs(v[0]) <= 90) return [v[1], v[0]];
    if (isRaw(v)) { const c = v.coords ?? v.coordinates; return (isSpot(c) ? c : null) ?? known(text(v.label ?? v.name ?? v.place)); }
    return null;
  }, { lost });
}
// Every name of a place in the answer, to tell where on Earth the story is.
const placeNames = (s: Raw): string[] => (s.type === "map" ? [...some(s.pins ?? s.places), ...some(s.routes).filter(isRaw).flatMap((r) => [r.from, r.to, ...some(r.via), ...some(r.stops)]), ...some(s.highlights)] : s.type === "tabletop" && /voyage|journey|sail|travel|route/i.test(text(s.act)) ? some(s.parts ?? s.stops) : []).map((v) => (isRaw(v) ? text(v.country) || nameOf(v) : nameOf(v))).filter(Boolean);
const nameOf = (v: unknown) => (typeof v === "string" ? v : isRaw(v) ? text(v.label ?? v.name ?? v.place) : "");
const byWay: [string, RegExp][] = [["ship", /ship|boat|sea|sail|fleet|caravel|junk|galley|navy|dhow/], ["train", /train|rail/], ["plane", /plane|air|flight/], ["truck", /truck|road|car\b/], ["swords", /sword|army|soldier/], ["coins", /coin|money|gold|silver/], ["wheat", /wheat|grain|food/], ["scroll", /scroll|letter|idea|news/]];

function mapInNames(s: Raw, at: Gazette): void {
  // Coordinates given the wrong way round, found out by the place's own name.
  const righted = (name: string, c: unknown): LonLat | null => {
    const known = name ? at(name) : null, given = at(c);
    if (!given || !known) return known ?? given;
    const off = (p: LonLat) => Math.hypot(p[0] - known[0], p[1] - known[1]);
    return off([given[1], given[0]]) < 3 && off(given) > 4 ? known : given;
  };
  const pins = some(s.pins ?? s.places).flatMap((p): Raw[] => { const name = nameOf(p), coords = righted(name, isRaw(p) ? p.coords : undefined); return coords ? [{ ...(isRaw(p) ? p : {}), label: name, coords }] : []; });
  const routes = some(s.routes).filter(isRaw).flatMap((r): Raw[] => {
    const stops = some(r.stops ?? r.through), from = at(r.from ?? stops[0]), to = at(r.to ?? stops.at(-1)), via = [...some(r.via), ...(r.stops ? stops.slice(1, -1) : [])];
    if (!from || !to || (from[0] === to[0] && from[1] === to[1])) return [];
    // A place that a line starts from or goes to is named on the map.
    for (const [v, c] of [[r.from ?? stops[0], from], [r.to ?? stops.at(-1), to], ...via.map((x) => [x, at(x)])] as [unknown, LonLat | null][]) {
      const name = nameOf(v);
      if (name && c && !pins.some((p) => Math.hypot((p.coords as LonLat)[0] - c[0], (p.coords as LonLat)[1] - c[1]) < 0.3)) pins.push({ label: name, coords: c });
    }
    const said = `${text(r.by)} ${text(r.traveller)}`.toLowerCase(), way = byWay.find(([, w]) => w.test(said))?.[0], army = /army|soldier|troop/.test(said) || r.style === "army", next: Raw = { ...r, from, to, via: via.map(at).filter(Boolean), traveller: way === "swords" ? "none" : way ?? "none" };
    if (army) { next.style = "army"; if (way !== "ship") next.traveller = "none"; }
    delete next.by; delete next.stops; delete next.through;
    return [next];
  });
  Object.assign(s, { pins, routes });
  delete s.places;
  s.highlights = some(s.highlights).flatMap((h): Raw[] => (typeof h === "string" ? [{ country: h }] : isRaw(h) ? [{ ...h, country: text(h.country ?? h.name ?? h.label) }] : [])).map((h) => ({ ...h, country: countryAliases[text(h.country).toLowerCase().replace(/^the /, "")] ?? h.country }));
  // "empires": [{ "name": "Ottoman Empire", "years": [1300, 1450] }]
  const areas = [...some(s.areas), ...some(s.empires)].flatMap((a): Raw[] => (typeof a === "string" ? [{ label: a }] : isRaw(a) ? [a] : [])).map((a) => {
    const years = some(a.years).map((y) => parseFloat(text(y))).filter(Number.isFinite), label = text(a.label ?? a.name), next: Raw = { ...a, label, lands: some(a.lands) };
    // A leap from its first year to its last would miss what happened in between.
    const all = years.flatMap((y, i) => [...(i ? turnsOf(label, years[i - 1], y) : []), y]);
    if (years.length && !a.steps && all.length <= 6) years.splice(0, years.length, ...all);
    if (years.length) { next.year ??= years[0]; next.steps = [...some(a.steps), ...(a.steps ? [] : years.slice(1).map((year) => ({ year })))]; }
    delete next.years; delete next.name;
    return next;
  });
  s.areas = areas;
  s.focusCoords = at(s.focusCoords ?? s.focus) ?? (pins[0]?.coords as LonLat | undefined) ?? [0, 20];
  if (typeof s.zoom !== "number") delete s.zoom;
}

// A few words written by hand beside the picture, where that kind of scene has room.
const room: Record<string, [x: number, y: number, w: number]> = { framedClip: [0.83, 0.2, 0.26], document: [0.84, 0.2, 0.24], dataCallout: [0.24, 0.8, 0.34], map: [0.78, 0.74, 0.28], quote: [0.82, 0.2, 0.28], tabletop: [0.82, 0.24, 0.26], dive: [0.83, 0.2, 0.24] };
function noteInHand(s: Raw): void {
  const said = isRaw(s.note) ? s.note : { text: s.note, when: s.noteWhen }, words = text(said.text).trim(), spot = room[text(s.type)];
  delete s.note; delete s.noteWhen;
  if (!words || !spot || words.length > 48) return;
  s.layers = [...some(s.layers), { kind: "text", font: "hand", text: words, x: spot[0], y: spot[1], w: spot[2], size: 0.07, rotation: -4, fill: "tape", enter: "stamp", ...(said.when ? { when: said.when } : {}) }];
}

// The middle of a face-off says what is compared. Where a chatbot wrote the name
// of a side there, it says nothing, and stands on the wrong side of the sheet.
function sidesAsRows(s: Raw): void {
  const words = (v: unknown) => plain(isRaw(v) ? text(v.label) : text(v)).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(the|and|for|most|before|after|side)$/.test(w)), sides = new Set([...words(s.left), ...words(s.right)]);
  s.rows = some(s.rows).filter(isRaw).map((r) => (words(r.label).some((w) => sides.has(w)) ? { ...r, label: "" } : r));
}

// Gives back the names of places that nobody knows.
export function inNames(root: Raw, scenes: Raw[], world: World): string[] {
  const { countries } = world, meta = isRaw(root.meta) ? root.meta : {}, places = new Map<string, LonLat>();
  for (const [name, c] of Object.entries(isRaw(meta.places) ? meta.places : {})) if (isSpot(c)) places.set(plain(name), c);
  delete meta.places;
  // A place somebody gave coordinates for once is known in every other scene.
  for (const s of scenes) for (const p of some(s.pins)) if (isRaw(p) && isSpot(p.coords) && nameOf(p) && !placeNamed(nameOf(p), countries)) places.set(plain(nameOf(p)), p.coords);
  for (const [name, c] of Object.entries(world.places ?? {})) if (!places.has(plain(name))) places.set(plain(name), c);
  // Names that mean one place only say which of several Cambridges is meant.
  const around = [...new Set(scenes.flatMap(placeNames))].flatMap((n): LonLat[] => { const p = places.get(plain(n)) ?? onlyPlace(n, countries)?.coords; return p ? [p] : []; });
  const at = gazette(places, world, around);
  let shown = 0;
  for (const s of scenes) {
    // One picture scene with several things to look for is several pictures.
    const several = s.type === "framedClip" ? [s.find, s.pictures, s.items].find((x) => Array.isArray(x) && x.length) as unknown[] | undefined : undefined;
    if (several) {
      s.items = several.map((x): Raw => (isRaw(x) ? x : { find: text(x) })).slice(0, 12); s.type = "photos"; s.layout ??= "pile";
      delete s.find; delete s.pictures; delete s.frameStyle; delete s.caption; delete s.fit; delete s.move;
    }
    // Pictures that all creep closer in the same way look like one long picture.
    if (s.type === "framedClip" && s.move === undefined) s.move = ["in", "left", "out", "right"][shown++ % 4];
    if (s.type === "versus") sidesAsRows(s);
    pictures(s);
    if (s.type !== "versus") noteInHand(s);
    if (s.type === "map") mapInNames(s, at);
    if (s.type === "title" && s.globe !== undefined) { const c = at(s.globe); if (c) s.globe = c; else delete s.globe; }
    if (s.type === "battle") {
      const c = at(s.coords ?? (text(s.place) || undefined)); if (c) s.coords = c; else delete s.coords;
      muster(s);
    }
    // Where a stop is goes into the film, so that the table never has to ask.
    if (s.type === "tabletop" && placeNames(s).length) {
      const key = s.parts === undefined && s.stops !== undefined ? "stops" : "parts";
      s[key] = some(s[key]).map((p) => { const part: Raw = isRaw(p) ? p : { label: text(p) }, c = isSpot(part.coords) ? part.coords : at(nameOf(part)); return c ? { ...part, coords: c } : part; });
    }
  }
  return [...at.lost];
}

// --- With the coastlines ----------------------------------------------------
type MapScene = SceneOf<"map">;
const tidyNames = (lands: Lands, names: string[], year?: number) => names.flatMap((n) => {
  if (!unknown(lands, [n]).length) return [n];
  const old = realm(n, year); if (old) return old;
  // "Virginia" for "Virginia, United States of America", when only one land has that name.
  const only = lands.all.filter((l) => plain(l.name) === plain(n)); return only.length === 1 ? [only[0].full] : [];
});
function withLand(a: Area, lands: Lands): Area | null {
  const starts = tidyNames(lands, a.lands.length ? a.lands : realm(a.label, a.year) ? [a.label] : [a.label], a.year);
  let now = new Set(landIds(lands, starts));
  const steps = a.steps.flatMap((st) => {
    // Only a year: the realm as it was then.
    if (!st.add.length && !st.drop.length) {
      const then = realm(a.label, st.year); if (!then || st.year === undefined) return [];
      const next = new Set(landIds(lands, then)), names = (ids: number[]) => landNames(lands, ids);
      const add = names([...next].filter((i) => !now.has(i))), drop = names([...now].filter((i) => !next.has(i)));
      now = next;
      return add.length || drop.length ? [{ ...st, add, drop }] : [];
    }
    const add = tidyNames(lands, st.add, st.year), drop = tidyNames(lands, st.drop, st.year);
    landIds(lands, add).forEach((i) => now.add(i)); landIds(lands, drop).forEach((i) => now.delete(i));
    return add.length || drop.length ? [{ ...st, add, drop }] : [];
  });
  return starts.length || steps.length || a.points.length > 2 ? { ...a, lands: starts, steps } : null;
}
const yearSaid = (s: string) => { const m = /\b(\d{3,4})\b\s*(BCE|BC)?/.exec(s); return m ? Number(m[1]) * (m[2] ? -1 : 1) : undefined; };
// How much of the world a set of places takes up, the short way round.
function reach(points: LonLat[]): { mid: LonLat; across: number; down: number } {
  let was = points[0][0]; const xs = points.map(([x]) => { let v = x; while (v - was > 180) v -= 360; while (was - v > 180) v += 360; was = v; return v; }), ys = points.map((p) => p[1]);
  const [w, e, s, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], x = (w + e) / 2;
  return { mid: [((((x + 180) % 360) + 360) % 360) - 180, (s + n) / 2], across: e - w, down: n - s };
}

// How far a country reaches, without its far islands.
const spanOf = (lands: Lands, name: string): number => { const ids = landIds(lands, [name]); if (!ids.length) return Infinity; const { across, down } = reach(lands.shapeOf(ids).points as LonLat[]); return Math.max(across, down); };
export function stagedMap(s: MapScene, world: World, about?: number): MapScene {
  const lands = world.lands, year = yearSaid(`${s.headline ?? ""} ${s.subtitle ?? ""} ${s.narrationText}`) ?? about;
  let { areas, highlights, pins } = s;
  if (lands) {
    areas = areas.flatMap((a) => withLand(a, lands) ?? []);
    // An empire that was asked for as a country becomes land of its own.
    highlights = highlights.filter((h) => {
      if (!unknown(lands, [h.country]).length) return true;
      const old = realm(h.country, year);
      if (old && areas.length < 24) areas = [...areas, { label: h.label || h.country, lands: old, points: [], steps: [], style: "held", overSea: false, source: "", at: h.at }];
      return false;
    });
  }
  if (!pins.length && !s.routes.length && !areas.length && !highlights.length && !s.fronts.length) {
    // Nothing to look at: whatever the words name is on the map.
    const named = placesIn(`${s.narrationText} ${s.headline ?? ""}`, world.countries).slice(0, 5);
    pins = named.filter((p) => !p.country).map((p) => ({ label: p.name, coords: p.coords, style: "dot" }));
    highlights = named.filter((p) => p.country).map((p) => ({ country: p.country!, label: p.name, quiet: false }));
  }
  if (lands && highlights.length) {
    // Countries of about the size of the story are part of it: each gets a
    // colour of its own and the camera takes them in. A far larger one is
    // only tinted, or China would hide a march through Korea.
    const places = [...pins.map((p) => p.coords), ...s.routes.flatMap((r) => [r.from, r.to]), ...s.fronts.flatMap((f) => f.points)] as LonLat[], r = places.length > 1 ? reach(places) : null, size = r ? Math.max(12, 3.5 * Math.max(r.across, r.down)) : Infinity, few = highlights.length <= 8;
    const part = highlights.filter((h) => !h.quiet && few && (r || highlights.length > 1) && spanOf(lands, h.country) <= size), alone1 = highlights.length === 1 && !areas.length;
    areas = [...areas, ...part.map((h): Area => ({ label: h.label || (alone1 && pins.length ? "" : h.country), lands: [h.country], points: [], steps: [], style: "held", overSea: false, source: "", at: h.at, ...(h.color ? { color: h.color } : {}) }))].slice(0, 24);
    highlights = highlights.filter((h) => !part.includes(h)).map((h) => (r && spanOf(lands, h.country) > size ? { ...h, quiet: true, label: h.label || h.country } : h));
  }
  if (lands && !areas.length && year !== undefined && year >= 1950) {
    // The ground it happens on: who has not seen this coast before learns where they are.
    // Only for a time whose borders were today's.
    const spots = [...pins.map((p) => p.coords), ...s.routes.flatMap((r) => [r.from, r.to])] as LonLat[], homes = [...new Set(spots.flatMap((p) => landAt(lands, p)?.country ?? []))], far = spots.length ? reach(spots) : null;
    if (far && homes.length <= 3) highlights = [...highlights, ...homes.filter((c) => !highlights.some((h) => h.country === c) && world.countries.some((x) => x.name === c) && spanOf(lands, c) <= Math.max(14, 5 * Math.max(far.across, far.down))).map((c) => ({ country: c, label: c, quiet: true, at: 0 }))];
  }
  // The last place of several, where the story is going, stands out.
  pins = pins.map((p) => (p.style === "dot" && pins.length > 1 && p === pins.at(-1) ? { ...p, style: "burst" } : p));
  const alone = highlights.length === 1 && !highlights[0].quiet && !areas.length; // one country, named unless a city in it is
  highlights = highlights.map((h) => (h.label || (alone && pins.length) ? h : { ...h, label: h.country }));

  const routes = s.routes.map((r) => {
    if (r.traveller !== "ship" || !world.land) return r;
    const stops = [r.from, ...r.via, r.to] as LonLat[], legs = seaWays(stops, s.pins.map((p) => p.label), world.land);
    if (!legs.length || legs.some((l) => !l)) return r;
    const way = legs.flatMap((l) => l!), n = Math.min(22, Math.max(4, Math.round(way.length / 3))), via = Array.from({ length: n }, (_, i): LonLat => way[Math.round(((i + 1) * (way.length - 1)) / (n + 1))]).map(([x, y]): LonLat => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
    return { ...r, via, smooth: true, bend: 0.02, takes: r.takes ?? Math.min(5, Math.max(1.6, s.durationInSeconds * 0.42)) };
  });
  const seen = [...pins.map((p) => p.coords), ...routes.flatMap((r) => [r.from, ...r.via, r.to]), ...s.fronts.flatMap((f) => f.points)] as LonLat[];
  const countries = highlights.filter((h) => !h.quiet).flatMap((h) => world.countries.find((c) => c.name === h.country) ?? []), big = [...seen, ...countries.map((c) => c.center), ...(lands ? areas.flatMap((a) => [a.lands, ...a.steps.map((k) => k.add)].flatMap((n) => { const ids = landIds(lands, n); return ids.length ? lands.shapeOf(ids).points : []; })) : [])];
  if (!big.length) return { ...s, areas, highlights, pins, routes, zoom: Math.min(s.zoom, 1.6) };
  const { mid, across, down } = reach(big), wide = Math.max(across, down * 1.7);
  // One place by itself is shown in its part of the world, not in its own street.
  const single = seen.length <= 1 && !areas.length, projection = wide > 105 ? "naturalEarth1" : s.projection === "orthographic" && wide < 70 ? "orthographic" : "mercator";
  const near = single && !(pins.length === 1 && !countries.length && projection !== "orthographic") ? { camera: "fly" as const, focusCoords: (seen[0] ?? mid) as LonLat, zoom: projection === "orthographic" ? 2.6 : countries.length ? Math.min(6, Math.max(2.2, countries[0].zoom * 0.75)) : 5 } : single ? { camera: "follow" as const, focusCoords: seen[0] ?? mid, zoom: 5 } : { camera: "follow" as const, focusCoords: mid, zoom: Math.min(8, Math.max(1.1, 250 / Math.max(20, wide))) };
  return clearNote({ ...s, ...near, projection, areas, highlights, pins, routes, water: wide < 105, relief: wide < 75, oneHolder: s.oneHolder || areas.length > 1 }, big);
}

// A few words by hand go where nothing else is, and not over the last city.
function clearNote(s: MapScene, points: LonLat[]): MapScene {
  if (!s.layers.some((l) => l.kind === "text" && l.font === "hand" && l.fill === "tape") || !points.length) return s;
  const { mid, across, down } = reach(points), side = (x: number) => (((x - mid[0] + 540) % 360) - 180) / Math.max(1, across);
  const low = s.pins.map((p) => p.coords as LonLat).filter((p) => p[1] < mid[1] + down * 0.12), right = low.filter((p) => side(p[0]) > 0.08).length, left = low.filter((p) => side(p[0]) < -0.08).length;
  return { ...s, layers: s.layers.map((l) => (l.kind === "text" && l.font === "hand" && l.fill === "tape" ? { ...l, x: right > left ? 0.22 : 0.78, y: 0.75, w: 0.3, size: 0.058 } : l)) };
}

// The pace. A chatbot times things to words, and the word may come in the last
// second of the scene, or the third row's before the first's. Things keep to
// their words as long as nobody has to look at an empty picture for it.
export function paced(given: Scene): Scene {
  // A joke that lands on the last word is gone before it is read.
  const s: Scene = { ...given, layers: given.layers.map((l) => (l.kind === "text" && l.font === "hand" ? { ...l, start: Math.min(l.start, Math.max(0.3, given.durationInSeconds - 2.4)) } : l)) };
  const d = s.durationInSeconds, r2 = (n: number) => Math.round(n * 100) / 100, cap = (at: number | undefined, most: number) => (at === undefined || at >= HIDDEN ? at : r2(Math.min(at, most)));
  if (s.type === "versus") {
    const n = s.rows.length, late = d * 0.55;
    // Rows come one under the other, from the first to the last.
    const first = Math.min(1.2, d * 0.15), gap = Math.max(0.5, (d * 0.72 - first) / Math.max(1, n)), rows = s.rows.map((r, i) => ({ ...r, at: r2(first + i * gap) }));
    return { ...s, rows: s.layout === "tape" ? rows : s.rows, left: { ...s.left, at: cap(s.left.at, d * 0.3) }, right: { ...s.right, at: cap(s.right.at, late) } };
  }
  if (s.type === "map") {
    const n = s.routes.length, open = mapArrival(s) * 0.75, dated = [...s.pins, ...s.routes, ...s.areas].some((x) => x.year !== undefined);
    // A journey needs time to be watched.
    const routes = s.routes.map((r, i) => { const at = dated ? r.at : cap(r.at, d * (n > 1 ? 0.3 + (0.35 * i) / (n - 1) : 0.34)); return { ...r, at, ...(at !== undefined && r.takes !== undefined ? { takes: r2(Math.max(1.2, Math.min(d * 0.55, d - at - 0.7))) } : {}) }; });
    const near = (a: LonLat, b: LonLat) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3;
    const pins = s.pins.map((p) => {
      const out = routes.find((r) => near(r.from as LonLat, p.coords as LonLat)), start = out && (out.at ?? open);
      return { ...p, at: start !== undefined && (p.at ?? open) > start - 0.5 ? r2(Math.max(0.4, start - 0.5)) : cap(p.at, d * 0.62) };
    });
    const areas = s.areas.map((a, i) => ({ ...a, at: a.year === undefined || a.at !== undefined ? cap(a.at, i ? d * 0.6 : d * 0.22) : a.at }));
    // Named in the headline already: the land needs no second tag.
    if (areas.length === 1 && plain(s.headline ?? "").includes(plain(areas[0].label))) areas[0] = { ...areas[0], label: "" };
    const next = { ...s, routes, pins, areas, highlights: s.highlights.map((h) => ({ ...h, at: cap(h.at, d * 0.6) })) };
    // The first thing is there when the camera arrives.
    const opens = [...next.pins, ...next.areas, ...next.highlights].map((x) => x.at ?? 0), first = Math.min(...opens);
    return next.pins.length && opens.length && first > d * 0.3 ? { ...next, pins: next.pins.map((p, i) => (i ? p : { ...p, at: r2(open) })) } : next;
  }
  if (s.type === "tabletop") {
    if (s.act !== "voyage" && s.act !== "pass") return { ...s, parts: s.parts.map((p, i) => ({ ...p, at: cap(p.at, d * (0.3 + 0.4 * ((i + 1) / s.parts.length))) })) };
    const n = s.parts.length, even = (i: number) => (d * 0.78 * i) / Math.max(1, n - 1);
    return { ...s, parts: s.parts.map((p, i) => ({ ...p, at: i ? cap(p.at, even(i)) : p.at === undefined ? undefined : r2(Math.min(p.at, 0.6)) })) };
  }
  if (s.type === "dataCallout") return { ...s, metricAt: cap(s.metricAt, d * 0.45) };
  if (s.type === "timeline") return { ...s, events: s.events.map((e, i) => ({ ...e, at: i ? cap(e.at, d * (0.2 + (0.6 * i) / Math.max(1, s.events.length - 1))) : e.at })) };
  if (s.type === "photos") return { ...s, items: s.items.map((x, i) => ({ ...x, at: i ? cap(x.at, 0.4 + (d * 0.85 * i) / s.items.length) : undefined })) };
  return s;
}

export function staged(sb: Storyboard, world: World): Storyboard {
  // The year of the story carries on from scene to scene until another is said.
  const words = (s: Scene) => `${"kicker" in s ? s.kicker : ""} ${"headline" in s ? s.headline : ""} ${s.narrationText}`, modern = (s: string) => { const m = /\b(1[0-9]{3}|20[0-2][0-9])\b/.exec(s); return m ? Number(m[1]) : undefined; };
  let year = sb.scenes.map((s) => modern(words(s))).find((y) => y !== undefined);
  return { ...sb, scenes: sb.scenes.map((s): Scene => { year = modern(words(s)) ?? year; return s.type === "map" ? stagedMap(s, world, year) : s; }) };
}
