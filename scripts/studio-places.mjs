// Builds the list of the world's cities that Movy finds places in:
// public/studio/map/places.txt, one line a city, "Name;Other name|lon|lat|people in thousands".
// Natural Earth's populated places (public domain) with their other names, and
// GeoNames' cities (CC BY 4.0) by way of the npm package all-the-cities.
// node scripts/studio-places.mjs <ne_10m_populated_places.geojson> <cities.pbf>
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const [ne, geonames] = process.argv.slice(2), all = createRequire(import.meta.url)('pbf'), Pbf = all.PbfReader ?? all.default ?? all, key = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '')
const rows = [], near = new Map(), cell = (x, y) => `${Math.floor(x * 4)},${Math.floor(y * 4)}`
const put = (names, lon, lat, pop) => {
  const mine = [...new Set(names.flatMap((n) => String(n ?? '').split('|')).map((n) => n.replace(/[;|\n]/g, ' ').trim()).filter((n) => key(n).length > 1))]
  if (!mine.length) return
  // The same city from the other list, within about 25 km and under the same name.
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const r of near.get(cell(lon + dx / 4, lat + dy / 4)) ?? []) if (r.names.some((a) => mine.some((b) => key(a) === key(b)))) { for (const m of mine) if (!r.names.some((a) => a === m)) r.names.push(m); r.pop = Math.max(r.pop, pop); return }
  const r = { names: mine, lon, lat, pop }, c = cell(lon, lat); rows.push(r); near.set(c, [...(near.get(c) ?? []), r])
}
for (const { properties: p } of JSON.parse(readFileSync(ne, 'utf8')).features) put([p.NAME, p.NAMEALT, p.NAMEASCII, p.NAMEPAR], p.LONGITUDE, p.LATITUDE, p.POP_MAX)
const pbf = new Pbf(readFileSync(geonames)); let x = 0, y = 0
while (pbf.pos < pbf.length) {
  const c = pbf.readMessage((tag, o, b) => { if (tag === 2) o.name = b.readString(); else if (tag === 9) o.pop = b.readVarint(); else if (tag === 10) x += b.readSVarint(); else if (tag === 11) y += b.readSVarint(); else if (tag === 7) o.code = b.readString() }, { pop: 0, code: '' })
  if (c.pop >= 15000 && c.code !== 'PPLX') put([c.name], x / 1e5, y / 1e5, c.pop) // PPLX: a part of a city
}
rows.sort((a, b) => b.pop - a.pop)
writeFileSync(new URL('../public/studio/map/places.txt', import.meta.url), rows.map((r) => `${r.names.slice(0, 5).join(';')}|${+r.lon.toFixed(2)}|${+r.lat.toFixed(2)}|${Math.max(1, Math.round(r.pop / 1000))}`).join('\n') + '\n')
console.log(rows.length, 'places')
