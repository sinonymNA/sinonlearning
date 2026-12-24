// The director. A chatbot knows the story and cannot see the picture, so it is
// asked for names and never for places on a screen: "Lisbon to Calicut, by
// sea", "Byzantine Empire, 1025", "find: portrait of Mehmed II". This turns
// that into maps with everything in frame, ships that keep to the water and
// battles that can be followed. `inNames` runs on the raw answer, `staged` on
// the finished storyboard once the world's coastlines are there. What somebody
// placed by hand is left alone. Pure; tested in studioDirect.test.mjs.
import { landIds, landNames, plain, unknown, type Lands, type LonLat } from "./lands.ts";
import { muster } from "./muster.ts";
import { countryAliases, placeNamed, placesIn, type CountryInfo } from "./places.ts";
import { realm } from "./realms.ts";
import type { Area, Scene, SceneOf, Storyboard } from "./schema.ts";
import { searchFor } from "./search.ts";
import { seaWays } from "./table/chart.ts";
import { isNote, todoIn } from "./type.ts";

type Raw = Record<string, unknown>;
export type World = { countries: CountryInfo[]; land?: number[][][][]; lands?: Lands };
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
    v.mediaUrl = searchFor(wanted(words));
    if (isNote(note)) v.caption = "";
    if (!text(v.mediaName) && "find" in v) v.mediaName = words.slice(0, 80);
  }
  delete v.find;
  for (const [k, x] of Object.entries(v)) if (typeof x === "object" && (deep || k !== "own")) pictures(x, true);
}

// --- Names ------------------------------------------------------------------
type Gazette = (v: unknown) => LonLat | null;
function gazette(places: Map<string, LonLat>, countries: CountryInfo[]): Gazette {
  const known = (name: string): LonLat | null => {
    const near = name.replace(/\s*[,(].*$/, "").trim(), there = (n: string) => places.get(plain(n)) ?? placeNamed(n, countries)?.coords ?? null;
    return there(name) ?? (near && near !== name ? there(near) : null) ?? there(name.replace(/^the /i, ""));
  };
  return (v) => {
    if (typeof v === "string") return known(v);
    if (isSpot(v)) return v;
    // Latitude first is the usual slip; it shows when the first number is not a latitude's partner.
    if (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number") && Math.abs(v[1]) > 90 && Math.abs(v[0]) <= 90) return [v[1], v[0]];
    if (isRaw(v)) { const c = v.coords ?? v.coordinates; return (isSpot(c) ? c : null) ?? known(text(v.label ?? v.name ?? v.place)); }
    return null;
  };
}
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

export function inNames(root: Raw, scenes: Raw[], countries: CountryInfo[]): void {
  const meta = isRaw(root.meta) ? root.meta : {}, places = new Map<string, LonLat>();
  for (const [name, c] of Object.entries(isRaw(meta.places) ? meta.places : {})) if (isSpot(c)) places.set(plain(name), c);
  delete meta.places;
  // A place somebody gave coordinates for once is known in every other scene.
  for (const s of scenes) for (const p of some(s.pins)) if (isRaw(p) && isSpot(p.coords) && nameOf(p) && !placeNamed(nameOf(p), countries)) places.set(plain(nameOf(p)), p.coords);
  const at = gazette(places, countries);
  for (const s of scenes) {
    pictures(s);
    if (s.type !== "versus") noteInHand(s);
    if (s.type === "map") mapInNames(s, at);
    if (s.type === "title" && s.globe !== undefined) { const c = at(s.globe); if (c) s.globe = c; else delete s.globe; }
    if (s.type === "battle") {
      const c = at(s.coords ?? (text(s.place) || undefined)); if (c) s.coords = c; else delete s.coords;
      muster(s);
    }
  }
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

export function stagedMap(s: MapScene, world: World): MapScene {
  const lands = world.lands, year = yearSaid(`${s.headline ?? ""} ${s.subtitle ?? ""} ${s.narrationText}`);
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
    highlights = named.filter((p) => p.country).map((p) => ({ country: p.country!, label: p.name }));
  }
  // The last place of several, where the story is going, stands out.
  pins = pins.map((p) => (p.style === "dot" && pins.length > 1 && p === pins.at(-1) ? { ...p, style: "burst" } : p));
  const alone = highlights.length === 1 && !areas.length; // one country, named unless a city in it is
  highlights = highlights.map((h) => (h.label || (alone && pins.length) ? h : { ...h, label: h.country }));

  const routes = s.routes.map((r) => {
    if (r.traveller !== "ship" || !world.land) return r;
    const stops = [r.from, ...r.via, r.to] as LonLat[], legs = seaWays(stops, s.pins.map((p) => p.label), world.land);
    if (!legs.length || legs.some((l) => !l)) return r;
    const way = legs.flatMap((l) => l!), n = Math.min(22, Math.max(4, Math.round(way.length / 3))), via = Array.from({ length: n }, (_, i): LonLat => way[Math.round(((i + 1) * (way.length - 1)) / (n + 1))]).map(([x, y]): LonLat => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
    return { ...r, via, smooth: true, bend: 0.02, takes: r.takes ?? Math.min(5, Math.max(1.6, s.durationInSeconds * 0.42)) };
  });
  const seen = [...pins.map((p) => p.coords), ...routes.flatMap((r) => [r.from, ...r.via, r.to]), ...s.fronts.flatMap((f) => f.points)] as LonLat[];
  const countries = highlights.flatMap((h) => world.countries.find((c) => c.name === h.country) ?? []), big = [...seen, ...countries.map((c) => c.center), ...(lands ? areas.flatMap((a) => [a.lands, ...a.steps.map((k) => k.add)].flatMap((n) => { const ids = landIds(lands, n); return ids.length ? lands.shapeOf(ids).points : []; })) : [])];
  if (!big.length) return { ...s, areas, highlights, pins, routes, zoom: Math.min(s.zoom, 1.6) };
  const { mid, across, down } = reach(big), wide = Math.max(across, down * 1.7);
  // One place by itself is shown in its part of the world, not in its own street.
  const single = seen.length <= 1 && !areas.length, projection = wide > 105 ? "naturalEarth1" : s.projection === "orthographic" && wide < 70 ? "orthographic" : "mercator";
  const near = single ? { camera: "fly" as const, focusCoords: (seen[0] ?? mid) as LonLat, zoom: projection === "orthographic" ? 2.6 : countries.length ? Math.min(6, Math.max(2.2, countries[0].zoom * 0.75)) : 5 } : { camera: "follow" as const, focusCoords: mid, zoom: Math.min(8, Math.max(1.1, 250 / Math.max(20, wide))) };
  return { ...s, ...near, projection, areas, highlights, pins, routes, water: wide < 105, relief: wide < 75, oneHolder: s.oneHolder || areas.length > 1 };
}

export function staged(sb: Storyboard, world: World): Storyboard {
  return { ...sb, scenes: sb.scenes.map((s): Scene => (s.type === "map" ? stagedMap(s, world) : s)) };
}
