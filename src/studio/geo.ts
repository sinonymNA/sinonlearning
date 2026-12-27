// World geometry and the map camera. Land comes from the bundled Natural Earth
// data in world-atlas (public domain): no tiles, no API keys. Wide shots use
// the 1:110m set, close shots the 1:50m set.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useDelayRender } from "remotion";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { MultiPolygon } from "geojson";
import type { GeoProjection } from "d3-geo";
import { geoDistance, geoMercator, geoNaturalEarth1, geoOrthographic } from "d3-geo";
import { cutWeb, topoOf, webOf, type Cut } from "./cut";
import { readLands, type Lands } from "./lands";
import { prepare, prepareLand, prepareLines, type Prepared, type Strand, type View } from "./lod";
import { learnPlaces, type CountryInfo } from "./places";
import type { MapScene } from "./schema";

export type Country = CountryInfo & { strands: Strand[][] };
export type World = { prepared: Prepared; countries: Map<string, Country>; land: number[][][][] };
export type Detail = "110m" | "50m";

const loading = new Map<Detail, Promise<World>>();
const loaded = new Map<Detail, World>();

export function loadWorld(detail: Detail): Promise<World> {
  let p = loading.get(detail);
  if (!p) {
    p = (detail === "50m" ? import("world-atlas/countries-50m.json") : import("world-atlas/countries-110m.json"))
      .then((m) => {
        const topo: Topology = m.default;
        const o = topo.objects as { countries: GeometryCollection; land: GeometryCollection };
        const land = feature(topo, o.land).features[0].geometry as MultiPolygon;
        const borders = mesh(topo, o.countries, (a, b) => a !== b);
        const countries = new Map<string, Country>();
        for (const f of feature(topo, o.countries).features) {
          const name = String((f.properties as { name?: string })?.name ?? "");
          if (!name || !f.geometry) continue;
          const shape = f.geometry.type === "Polygon" ? { type: "MultiPolygon" as const, coordinates: [f.geometry.coordinates] } : (f.geometry as MultiPolygon);
          const strands = prepareLand(shape);
          // Framed on the largest part, so Alaska or Réunion does not drag the camera away.
          const main = strands.reduce((a, b) => (Math.abs(b[0].area) > Math.abs(a[0].area) ? b : a))[0];
          const [x, y, z] = main.cap;
          countries.set(name, {
            name,
            center: [Math.round((Math.atan2(y, x) * 1800) / Math.PI) / 10, Math.round((Math.asin(z) * 1800) / Math.PI) / 10],
            zoom: Math.round(Math.min(14, Math.max(1, 0.86 / Math.max(0.05, main.radius))) * 10) / 10,
            strands,
          });
        }
        const world: World = { prepared: prepare(land, borders), countries, land: land.coordinates };
        loaded.set(detail, world);
        return world;
      })
      .catch((e) => {
        loading.delete(detail); // allow a retry after a dropped connection
        throw e;
      });
    loading.set(detail, p);
  }
  return p;
}

export const worldNow = (detail: Detail) => loaded.get(detail) ?? null;
export const detailFor = (zoom: number): Detail => (zoom >= 3 ? "50m" : "110m");

// Returns the world once loaded. An export waits on the delayRender handle, so
// no exported frame is ever missing its land.
export function useWorld(detail: Detail | null): World | null {
  return useLoaded(detail ? (loaded.get(detail) ?? null) : NONE, () => (detail ? loadWorld(detail) : Promise.resolve()), detail ?? "none") as World | null;
}
const NONE = { prepared: null, countries: new Map(), land: [] }; // for a scene without a map: nothing to wait for
function useLoaded<T>(have: T | null, load: () => Promise<unknown>, what: string): T | null {
  const { delayRender, continueRender } = useDelayRender();
  const [, refresh] = useState(0);
  const ready = have !== null, go = useRef(load);
  useLayoutEffect(() => {
    go.current = load;
  });
  useLayoutEffect(() => {
    if (ready) return;
    const handle = delayRender("Loading map data " + what);
    return () => continueRender(handle);
  }, [ready, what, delayRender, continueRender]);
  useEffect(() => {
    if (ready) return;
    let live = true;
    go.current()
      .then(() => live && refresh((n) => n + 1))
      .catch((e) => console.error("Map data failed to load", e));
    return () => {
      live = false;
    };
  }, [ready, what]);
  return have;
}

// Provinces for territories, and rivers and lakes: fetched only by a map that uses them.
export type Water = { lakes: Strand[][]; rivers: { rank: number; lines: Strand[] }[] };
const got: { web: ReturnType<typeof webOf> | null; lands: Lands | null; water: Water | null } = { web: null, lands: null, water: null }, asked: { lands?: Promise<Lands>; water?: Promise<Water> } = {};
const json = (file: string) => fetch(`/studio/map/${file}.json`).then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.json() as Promise<Topology>; });
// Every city on Earth, for finding places by name. Asked for by the editor, never by a picture.
let cities: Promise<void> | undefined;
export const loadPlaces = (): Promise<void> => (cities ??= fetch("/studio/map/places.txt").then((r) => { if (!r.ok) throw new Error(`places: ${r.status}`); return r.text(); }).then(learnPlaces).catch((e) => { cities = undefined; throw e; }));
// The land as one map has it: whole, or cut along that map's own lines.
const cutUp = new Map<string, Lands>();
export function landsNow(cuts: Cut[] = []): Lands | null {
  if (!got.lands || !got.web || !cuts.length) return got.lands;
  const key = JSON.stringify(cuts), had = cutUp.get(key);
  if (had) return had;
  const made = readLands(topoOf(cuts.reduce(cutWeb, got.web)));
  if (cutUp.size > 5) cutUp.delete(cutUp.keys().next().value!);
  cutUp.set(key, made);
  return made;
}
export const loadLands = (): Promise<Lands> =>
  (asked.lands ??= json("lands").then((t) => { got.web = webOf(t); return (got.lands = readLands(t)); }).catch((e) => { asked.lands = undefined; throw e; }));
const loadWater = (): Promise<Water> =>
  (asked.water ??= json("water").then((t) => {
    const { lakes, rivers } = t.objects as { lakes: GeometryCollection; rivers: GeometryCollection<{ scalerank: number }> };
    const ranks = [...new Set(rivers.geometries.map((g) => (g.properties as { scalerank: number }).scalerank))];
    return (got.water = {
      lakes: feature(t, lakes).features.flatMap((f) => (f.geometry.type === "Polygon" ? prepareLand({ type: "MultiPolygon", coordinates: [f.geometry.coordinates] }) : prepareLand(f.geometry as MultiPolygon))),
      rivers: ranks.map((rank) => ({ rank, lines: prepareLines({ type: "MultiLineString", coordinates: feature(t, { ...rivers, geometries: rivers.geometries.filter((g) => (g.properties as { scalerank: number }).scalerank === rank) }).features.flatMap((f) => (f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.type === "MultiLineString" ? f.geometry.coordinates : [])) }) })),
    });
  }).catch((e) => { asked.water = undefined; throw e; }));
// The heights of the world as shades of grey, one byte a point.
export type Relief = { data: Uint8Array; w: number; h: number };
const heights: { now: Relief | null; asked?: Promise<Relief> } = { now: null };
const loadRelief = (): Promise<Relief> =>
  (heights.asked ??= (async () => {
    const img = new Image();
    img.src = "/studio/map/relief.webp";
    await img.decode();
    const w = img.naturalWidth, h = img.naturalHeight, data = new Uint8Array(w * h), rows = 240, c = document.createElement("canvas");
    [c.width, c.height] = [w, rows];
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    for (let y = 0; y < h; y += rows) { // in strips: a phone has no room for it all at once
      ctx.drawImage(img, 0, -y);
      const px = ctx.getImageData(0, 0, w, Math.min(rows, h - y)).data;
      for (let i = 0; i < px.length; i += 4) data[y * w + i / 4] = px[i];
    }
    return (heights.now = { data, w, h });
  })().catch((e) => { heights.asked = undefined; throw e; }));
const none = {} as never;
export const useLands = (wanted: boolean, cuts?: Cut[]): Lands | null => { const l = useLoaded(wanted ? got.lands : none, loadLands, "lands"); return wanted && l ? landsNow(cuts) : null; };
export const useWater = (wanted: boolean): Water | null => { const w = useLoaded(wanted ? got.water : none, loadWater, "water"); return wanted ? w : null; };

export const useRelief = (): Relief | null => useLoaded(heights.now, loadRelief, "relief");

export type LonLat = [number, number];
export type Camera = { lon: number; lat: number; zoom: number };

// zoom 1 shows the whole world. `focusAt` is where the camera's target sits on
// screen, as fractions, so a headline card never covers it.
export function makeProjection(
  kind: MapScene["projection"],
  cam: Camera,
  width: number,
  height: number,
  focusAt: LonLat = [0.5, 0.5],
): GeoProjection {
  const at: LonLat = [width * focusAt[0], height * focusAt[1]];
  if (kind === "orthographic")
    return geoOrthographic()
      .rotate([-cam.lon, -cam.lat])
      .scale(Math.min(width, height) * 0.42 * cam.zoom)
      .translate(at)
      .clipAngle(90)
      .clipExtent([[-20, -20], [width + 20, height + 20]])
      .precision(0.4);
  // Both flat projections are about 2π (Mercator) or 5.5 units wide.
  const fit = kind === "mercator" ? width / (2 * Math.PI) : width / 5.5;
  return (kind === "mercator" ? geoMercator() : geoNaturalEarth1())
    .rotate([-cam.lon, 0])
    .center([0, cam.lat])
    .scale(fit * cam.zoom)
    .translate(at)
    .clipExtent([[-20, -20], [width + 20, height + 20]])
    .precision(0.4);
}

// The part of the globe a shot can see, for the level of detail.
export function viewOf(kind: MapScene["projection"], proj: GeoProjection, cam: Camera, width: number, height: number): View {
  const mid = proj.invert?.([width / 2, height / 2]);
  const center: LonLat = mid && mid.every(Number.isFinite) ? mid : [cam.lon, cam.lat];
  let radius = 0;
  for (const fx of [-0.03, 0.25, 0.5, 0.75, 1.03])
    for (const fy of [-0.03, 0.5, 1.03]) {
      const p: LonLat = [width * fx, height * fy];
      const c = proj.invert?.(p);
      const back = c && c.every(Number.isFinite) ? proj(c) : null;
      // Past the edge of the map the inverse makes no sense: see everything.
      if (!c || !back || Math.hypot(back[0] - p[0], back[1] - p[1]) > 1) return { center, radius: Math.PI, pixel: 1 / proj.scale(), flat: kind !== "orthographic" };
      radius = Math.max(radius, geoDistance(center, c));
    }
  return { center, radius, pixel: 1 / proj.scale(), flat: kind !== "orthographic" };
}

export const DRIFT = 1.05; // slow push-in left running after the camera arrives

export const settled = (s: MapScene): Camera => ({ lon: s.focusCoords[0], lat: s.focusCoords[1], zoom: s.zoom });

// Camera at eased progress t (0..1). The opening shot is a wide view to one
// side of the target; after another map scene it flies on from that view.
export function cameraAt(scene: MapScene, previous: MapScene | null, t: number, drift: number): Camera {
  const to = settled(scene);
  const chained = previous && previous.projection === scene.projection;
  const from: Camera = chained
    ? { ...settled(previous), zoom: previous.zoom * DRIFT }
    : {
        lon: to.lon - 38,
        lat: to.lat * 0.45,
        zoom: Math.min(to.zoom, scene.projection === "orthographic" ? 0.95 : 1.1),
      };
  // Shortest way round the globe.
  const dLon = ((((to.lon - from.lon) % 360) + 540) % 360) - 180;
  // Pull back mid-flight on long hops between two close-ups.
  const hop = chained ? geoDistance([from.lon, from.lat], [to.lon, to.lat]) : 0;
  const rise = Math.min(1.6, Math.max(0, Math.log(Math.max(1, hop * Math.min(from.zoom, to.zoom) * 0.5))));
  const logZoom = Math.log(from.zoom) + (Math.log(to.zoom) - Math.log(from.zoom)) * t - rise * Math.sin(Math.PI * t);
  return {
    lon: from.lon + dLon * t,
    lat: from.lat + (to.lat - from.lat) * t,
    zoom: Math.exp(logZoom) * (1 + (DRIFT - 1) * drift),
  };
}

// A projected point, or null when it is on the far side of the globe.
export function screenPoint(kind: MapScene["projection"], proj: GeoProjection, cam: Camera, c: LonLat): LonLat | null {
  if (kind === "orthographic" && geoDistance(c, [cam.lon, cam.lat]) > Math.PI / 2 - 0.02) return null;
  return proj(c);
}
