// Builds the land the Story Studio's territories are made of: every province on
// Earth, and rivers and lakes. Natural Earth, public domain.
// npm i --prefix <dir>/tool mapshaper@0.8.25   (once)
// node scripts/studio-lands.mjs <dir for downloads>
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const dir = process.argv[2] ?? '/tmp/studio-lands', out = new URL('../public/studio/map/', import.meta.url).pathname
mkdirSync(dir, { recursive: true }); mkdirSync(out, { recursive: true })
for (const f of ['10m_cultural/ne_10m_admin_1_states_provinces', '50m_physical/ne_50m_rivers_lake_centerlines', '50m_physical/ne_50m_lakes']) {
  const name = f.split('/')[1]
  if (existsSync(join(dir, name, name + '.shp'))) continue
  writeFileSync(join(dir, name + '.zip'), Buffer.from(await (await fetch(`https://naturalearth.s3.amazonaws.com/${f}.zip`)).arrayBuffer()))
  execFileSync('unzip', ['-oq', join(dir, name + '.zip'), '-d', join(dir, name)])
}
const ms = (...a) => execFileSync(join(dir, 'tool/node_modules/.bin/mapshaper'), a, { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1e9 })
const shp = (n) => join(dir, n, n + '.shp'), read = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))

// Countries go by the names on the studio's own map (world-atlas).
const atlas = JSON.parse(readFileSync(new URL('../node_modules/world-atlas/countries-50m.json', import.meta.url), 'utf8')).objects.countries.geometries.map((g) => g.properties.name)
const renamed = { 'United Republic of Tanzania': 'Tanzania', 'Republic of Serbia': 'Serbia', 'Democratic Republic of the Congo': 'Dem. Rep. Congo', 'Republic of the Congo': 'Congo', 'Ivory Coast': "Côte d'Ivoire", 'Dominican Republic': 'Dominican Rep.', 'Central African Republic': 'Central African Rep.', 'South Sudan': 'S. Sudan', 'Equatorial Guinea': 'Eq. Guinea', 'Western Sahara': 'W. Sahara', 'Bosnia and Herzegovina': 'Bosnia and Herz.', 'Solomon Islands': 'Solomon Is.', 'The Bahamas': 'Bahamas', 'East Timor': 'Timor-Leste', Swaziland: 'eSwatini', 'Northern Cyprus': 'N. Cyprus', 'North Macedonia': 'Macedonia', 'São Tomé and Principe': 'São Tomé and Principe', 'Guinea Bissau': 'Guinea-Bissau', 'French Polynesia': 'Fr. Polynesia', 'Falkland Islands': 'Falkland Is.', 'Hong Kong S.A.R.': 'Hong Kong', 'Macao S.A.R': 'Macao', 'Czech Republic': 'Czechia', 'Cape Verde': 'Cabo Verde', 'West Bank': 'Palestine', 'Gaza Strip': 'Palestine', 'French Southern and Antarctic Lands': 'Fr. S. Antarctic Lands',
  Aland: 'Åland', 'Antigua and Barbuda': 'Antigua and Barb.', 'Ashmore and Cartier Islands': 'Ashmore and Cartier Is.', 'British Indian Ocean Territory': 'Br. Indian Ocean Ter.', 'British Virgin Islands': 'British Virgin Is.', 'Cayman Islands': 'Cayman Is.', 'Cook Islands': 'Cook Is.', 'Faroe Islands': 'Faeroe Is.', 'Federated States of Micronesia': 'Micronesia', 'Heard Island and McDonald Islands': 'Heard I. and McDonald Is.', 'Indian Ocean Territories': 'Indian Ocean Ter.', 'Macau S.A.R': 'Macao', 'Marshall Islands': 'Marshall Is.', 'Northern Mariana Islands': 'N. Mariana Is.', 'Pitcairn Islands': 'Pitcairn Is.', 'Saint Barthelemy': 'St-Barthélemy', 'Saint Kitts and Nevis': 'St. Kitts and Nevis', 'Saint Martin': 'St-Martin', 'Saint Pierre and Miquelon': 'St. Pierre and Miquelon', 'Saint Vincent and the Grenadines': 'St. Vin. and Gren.', 'Sao Tome and Principe': 'São Tomé and Principe', 'South Georgia and the Islands': 'S. Geo. and the Is.', 'Turks and Caicos Islands': 'Turks and Caicos Is.', 'United States Virgin Islands': 'U.S. Virgin Is.', 'Wallis and Futuna': 'Wallis and Futuna Is.' }

ms('-i', shp('ne_10m_admin_1_states_provinces'), 'encoding=utf8', '-each', 'km=this.area/1e6', '-filter-fields', 'name,name_en,admin,region,geonunit,adm1_code,km', '-o', join(dir, 'attr.json'), 'format=json')
const rows = read('attr.json'), byCountry = Map.groupBy(rows, (r) => r.admin), group = {}, used = new Set()
for (const [admin, list] of byCountry) {
  const country = renamed[admin] ?? admin, sizes = list.map((r) => r.km).sort((a, b) => a - b), middle = sizes[sizes.length >> 1]
  // Towns and parishes are too small to colour in: they go by region.
  const small = list.length > 30 && middle < 2700, regions = new Set(list.map((r) => r.region).filter(Boolean)).size
  for (const r of list) {
    let name = small ? (regions > 1 ? r.region || r.geonunit : country) : r.name_en || r.name || 'Unnamed'
    if (!small && r.name && used.has(`${name}|${country}`)) name = r.name // two that share an English name: Washington, and the District of Columbia
    if (!small) while (used.has(`${name}|${country}`)) name += ' (2)'
    if (!small) used.add(`${name}|${country}`)
    group[r.adm1_code] = [name.trim(), country, r.geonunit !== admin && r.geonunit ? r.geonunit : '']
  }
}
// Leased bases and a launch site would be holes in the land around them.
for (const r of rows) {
  const into = { 'Baykonur Cosmodrome': ['Kyzylorda', 'Kazakhstan'], 'US Naval Base Guantanamo Bay': ['Guantánamo Province', 'Cuba'], 'Dhekelia Sovereign Base Area': ['Cyprus', 'Cyprus'], 'Akrotiri Sovereign Base Area': ['Cyprus', 'Cyprus'] }[r.admin]
  if (into) group[r.adm1_code] = [...into, '']
}
writeFileSync(join(dir, 'group.json'), JSON.stringify(Object.entries(group).map(([adm1_code, [n, c, u]]) => ({ adm1_code, n, c, u }))))
ms('-i', shp('ne_10m_admin_1_states_provinces'), 'encoding=utf8', '-filter-fields', 'adm1_code', '-join', join(dir, 'group.json'), 'keys=adm1_code,adm1_code', '-dissolve2', 'n,c,u', '-simplify', 'visvalingam', 'weighted', '8%', 'keep-shapes', '-clean', '-rename-layers', 'lands', '-o', join(out, 'lands.json'), 'format=topojson', 'quantization=60000')
ms('-i', shp('ne_50m_lakes'), 'encoding=utf8', '-filter', 'scalerank <= 4', '-filter-fields', 'name', '-simplify', '45%', 'keep-shapes', '-rename-layers', 'lakes', '-o', join(dir, 'lakes.json'), 'format=topojson')
ms('-i', shp('ne_50m_rivers_lake_centerlines'), 'encoding=utf8', '-filter', 'scalerank <= 6', '-filter-fields', 'name,scalerank', '-simplify', '40%', '-rename-layers', 'rivers', '-o', join(dir, 'rivers.json'), 'format=topojson')
ms('-i', join(dir, 'lakes.json'), join(dir, 'rivers.json'), 'combine-files', '-o', join(out, 'water.json'), 'format=topojson', 'quantization=20000')
for (const f of ['lands.json', 'water.json']) {
  const topo = JSON.parse(readFileSync(join(out, f), 'utf8'))
  for (const o of Object.values(topo.objects)) o.geometries = o.geometries.filter((g) => g.type) // specks that came to nothing
  writeFileSync(join(out, f), JSON.stringify(topo))
}
const made = JSON.parse(readFileSync(join(out, 'lands.json'), 'utf8')).objects.lands.geometries, names = new Set(made.map((g) => g.properties.c))
console.log(made.length, 'lands', names.size, 'countries', ['lands', 'water'].map((f) => `${f} ${Math.round(statSync(join(out, f + '.json')).size / 1024)} KB`).join(', '))
console.log('on the map but not here:', atlas.filter((a) => !names.has(a)).join(', '))
console.log('here but not on the map:', [...names].filter((a) => !atlas.includes(a)).join(', '))
