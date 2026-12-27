// Borders from a file the author downloaded (GeoJSON). Each entry becomes the
// provinces that lie inside it, so that it moves, joins and is taken like any
// other territory. The file is read here and goes nowhere. Pure.
import { landNames, plain, within, type Lands, type LonLat } from "./lands.ts";
import type { Area } from "./schema.ts";

export type Entry = { name: string; from?: number; to?: number; polygons: LonLat[][][]; box: [number, number, number, number] };
const FROM = ["fromyear", "from", "start", "startyear", "start year", "gwsyear", "year", "begin", "valid from", "start date"], TO = ["toyear", "to", "end", "endyear", "end year", "gweyear", "valid to", "end date"], NAME = ["name", "cntry name", "title", "label", "country", "state", "polity", "subjecto", "name en"];
const pick = (p: Map<string, unknown>, keys: string[]) => keys.map((k) => p.get(k)).find((v) => v !== undefined && v !== null && v !== "");
const yearOf = (v: unknown) => { const n = typeof v === "number" ? v : typeof v === "string" ? Number(/^-?\d{1,4}(?=$|\D)/.exec(v.trim())?.[0] ?? NaN) : NaN; return Number.isFinite(n) && n >= -5000 && n <= 2100 ? Math.trunc(n) : undefined; };

export function readBorders(text: string): Entry[] {
  const file = JSON.parse(text) as { type?: string; features?: unknown[] }, out: Entry[] = [];
  for (const f of file.type === "FeatureCollection" && Array.isArray(file.features) ? file.features : [file]) {
    const { properties, geometry: g } = (f ?? {}) as { properties?: Record<string, unknown>; geometry?: { type?: string; coordinates?: unknown } };
    const polygons = (g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : []) as LonLat[][][];
    if (!Array.isArray(polygons)) continue;
    const good = polygons.filter((p) => Array.isArray(p) && Array.isArray(p[0]) && p[0].length > 3 && Number.isFinite(p[0][0]?.[0]));
    const props = new Map(Object.entries(properties ?? {}).map(([k, v]) => [plain(k.replace(/_/g, " ")), v]));
    const name = pick(props, NAME);
    if (!good.length || typeof name !== "string") continue;
    let [w, s, e, n] = [180, 90, -180, -90];
    for (const p of good) for (const [x, y] of p[0]) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
    out.push({ name: name.replace(/^\((.*)\)$/, "$1").trim().slice(0, 120), from: yearOf(pick(props, FROM)), to: yearOf(pick(props, TO)), polygons: good, box: [w, s, e, n] });
  }
  return out;
}

export type Found = { name: string; entries: Entry[]; from?: number; to?: number };
export function findBorders(all: Entry[], text: string, limit = 8): Found[] {
  const q = plain(text), names = new Map<string, Entry[]>();
  if (q.length < 2) return [];
  for (const e of all) if (plain(e.name).includes(q)) names.set(e.name, [...(names.get(e.name) ?? []), e]);
  return [...names].sort((a, b) => a[0].length - b[0].length).slice(0, limit).map(([name, entries]) => {
    const list = [...entries].sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
    return { name, entries: list, from: list[0].from, to: list.reduce<number | undefined>((n, e) => (e.to === undefined ? n : Math.max(n ?? e.to, e.to)), undefined) };
  });
}

// A province belongs to it when most of it lies inside.
export function insideOf(lands: Lands, e: Entry): number[] {
  const boxes = e.polygons.map((p) => p[0].reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90]));
  const holds = (at: LonLat) => e.polygons.some((p, i) => at[0] >= boxes[i][0] && at[0] <= boxes[i][2] && at[1] >= boxes[i][1] && at[1] <= boxes[i][3] && within(at, p[0]) && !p.slice(1).some((h) => within(at, h)));
  return lands.all.filter((l) => {
    if (l.box[0] > e.box[2] || l.box[2] < e.box[0] || l.box[1] > e.box[3] || l.box[3] < e.box[1]) return false;
    // Points spread over the land itself: a coast in the file never quite follows ours.
    const pts: LonLat[] = [l.center];
    for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) { const p: LonLat = [l.box[0] + ((l.box[2] - l.box[0]) * i) / 6, l.box[1] + ((l.box[3] - l.box[1]) * j) / 6]; if (l.shape.some((s) => within(p, s[0]))) pts.push(p); }
    return pts.filter(holds).length / pts.length > 0.5;
  }).map((l) => l.i);
}

// All it was between two years, as one territory: how it began, then each change.
export function areaFrom(lands: Lands, found: Found, source: string, span: [number, number] = [-9999, 9999]): Area | null {
  const list = found.entries.filter((e) => (e.from ?? -9999) <= span[1] && (e.to ?? 9999) >= span[0]);
  const kept: { year?: number; ids: number[] }[] = [];
  for (const e of list) {
    const ids = insideOf(lands, e), last = kept[kept.length - 1];
    if (!last ? !ids.length : ids.length === last.ids.length && ids.every((x, i) => x === last.ids[i])) continue;
    const year = e.from === undefined ? undefined : Math.max(e.from, span[0]);
    if (last && last.year === year) last.ids = ids; else kept.push({ year, ids });
  }
  if (!kept.length) return null;
  // Too many to show: the largest changes stay.
  const size = (k: number) => { const a = new Set(kept[k - 1].ids), b = new Set(kept[k].ids); return kept[k].ids.filter((x) => !a.has(x)).length + kept[k - 1].ids.filter((x) => !b.has(x)).length; };
  while (kept.length > 25) { let least = 1; for (let k = 2; k < kept.length; k++) if (size(k) < size(least)) least = k; kept.splice(least, 1); }
  const steps = kept.slice(1).map(({ year, ids }, k) => { const had = new Set(kept[k].ids), has = new Set(ids); return { year, add: landNames(lands, ids.filter((x) => !had.has(x))), drop: landNames(lands, kept[k].ids.filter((x) => !has.has(x))) }; });
  return { label: found.name, lands: landNames(lands, kept[0].ids), points: [], year: kept[0].year, steps, style: "held", overSea: false, source: source.slice(0, 200) };
}
