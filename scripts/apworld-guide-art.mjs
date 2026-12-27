// Draws the maps and charts of the study guides: node --no-warnings scripts/apworld-guide-art.mjs [topic,topic,...]
// Reads lib/apworld/guides, writes public/apworld/guide/<topic>.svg and lib/apworld/art.mjs. The old states come from Movy (src/studio/realms.ts): rough outlines made of today's provinces, for telling a story and not for measuring.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
import { GUIDES } from "../lib/apworld/guide.mjs"; import { barArt, mapArt, readMap } from "../lib/apworld/atlas.mjs";
import { readLands, landIds, unknown } from "../src/studio/lands.ts"; import { realm } from "../src/studio/realms.ts"; import { learnPlaces, placeNamed } from "../src/studio/places.ts"; import { seaWays, spanOf } from "../src/studio/table/chart.ts";
const ROOT = path.resolve(import.meta.dirname, ".."), read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8"), json = (f) => JSON.parse(read(f)), { feature } = createRequire(import.meta.url)("topojson-client"), only = process.argv[2]?.split(",");
const lands = readLands(json("public/studio/map/lands.json")), atlas = (k) => { const l = json(`node_modules/world-atlas/land-${k}.json`); return feature(l, l.objects.land); }, near = atlas("50m"), far = atlas("110m"); learnPlaces(read("public/studio/map/places.txt"));
const rings = (g) => (g.type === "FeatureCollection" ? g.features : [g]).flatMap((f) => { const s = f.geometry ?? f; return s.type === "Polygon" ? [s.coordinates] : s.coordinates; }), wet = { near: rings(near), far: rings(far) };
const world = new Map(); for (const l of lands.all) { if (!world.has(l.country)) world.set(l.country, { name: l.country, center: l.center, zoom: 4 }); }
const tools = {
  near, far, place: (n) => placeNamed(n, [...world.values()])?.coords ?? null,
  shape(list) { const missing = [], less = list.filter((x) => x.startsWith("-")).map((x) => x.slice(1)), names = list.filter((x) => !x.startsWith("-")).flatMap((x) => { const [n, y] = x.split("@"), r = realm(n, y ? +y : undefined); if (r) return r; if (unknown(lands, [n]).length) { missing.push(n); return []; } return [n]; }); missing.push(...unknown(lands, [...names, ...less])); const off = new Set(landIds(lands, less)), s = lands.shapeOf(landIds(lands, names).filter((i) => !off.has(i))); return { shape: s.fill.length ? { type: "MultiPolygon", coordinates: s.fill.map((p) => p.map((r) => r.pts)) } : null, missing }; },
  sea(stops, names, lost) { const ways = seaWays(stops, names, spanOf(stops) > 75 ? wet.far : wet.near), out = []; ways.forEach((w, i) => { if (!w) lost.push(`no way by sea from ${names[i]} to ${names[i + 1]}`); const p = w ?? [stops[i], stops[i + 1]]; out.push(...(i ? p.slice(1) : p)); }); return out; },
};
// Points closer together than a printer can show are left out.
const thin = (svg) => svg.replace(/ d="(M[^"]{400,})"/g, (_, d) => ` d="${d.replace(/M([\d.,-]+)((?:L[\d.,-]+)*)(Z?)/g, (m, a, rest, z) => { let last = a.split(",").map(Number), out = `M${a}`; const pts = rest.split("L").slice(1); pts.forEach((q, i) => { const c = q.split(",").map(Number); if (i === pts.length - 1 || Math.hypot(c[0] - last[0], c[1] - last[1]) >= 0.9) { out += `L${q}`; last = c; } }); return pts.length > 2 || !z ? (out.split("L").length < 3 && z ? "" : out + z) : m; })}"`);
const font = fs.readFileSync(path.join(ROOT, "public/fonts/apworld/map.woff2")).toString("base64"), OUT = path.join(ROOT, "public/apworld/guide"), LIST = path.join(ROOT, "lib/apworld/art.mjs"); fs.mkdirSync(OUT, { recursive: true });
const had = fs.existsSync(LIST) ? (await import(LIST)).ART : {}, art = {}; let bad = 0;
for (const t of GUIDES.flatMap((g) => g.topics)) {
  if (!t.art) continue; if (only && !only.includes(t.id)) { if (had[t.id]) art[t.id] = had[t.id]; continue; }
  const r = t.art.kind === "map" ? mapArt(readMap(t.art.spec), tools, t.art.title, `m${t.id.replace(".", "_")}`) : { ...barArt(t.art.bars, t.art.unit, t.art.max), lost: [] };
  for (const l of r.lost) { bad++; console.log(`${t.id}: not found: ${l}`); }
  const file = `${t.id}.svg`; fs.writeFileSync(path.join(OUT, file), thin(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r.w} ${r.h}" width="${r.w}" height="${r.h}" font-family="Map,Helvetica,Arial,sans-serif"><style>@font-face{font-family:Map;font-weight:500 700;src:url(data:font/woff2;base64,${font})}</style>${r.svg}</svg>`)); art[t.id] = { src: `/apworld/guide/${file}`, w: r.w, h: r.h, alt: r.alt };
}
fs.writeFileSync(LIST, `// Made by scripts/apworld-guide-art.mjs. Do not change it by hand.\nexport const ART = {\n${Object.entries(art).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join("\n")}\n};\n`);
console.log(`${Object.keys(art).length} maps and charts,`, `${(fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0) / 1e6).toFixed(1)} MB${bad ? `, ${bad} things not found` : ""}`); process.exit(bad ? 1 : 0);
