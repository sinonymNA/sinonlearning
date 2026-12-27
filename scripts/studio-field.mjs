// The surfaces of the model battlefields: photographs of real ground, stone
// and tiles from Poly Haven (CC0), made small. Writes public/studio/field.
//   node scripts/studio-field.mjs
import { mkdir, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const OUT = new URL('../public/studio/field/', import.meta.url).pathname
const FILES = [
  ['grass', 'grass_ground', 'Diffuse', 1024], ['turf', 'forrest_ground_01', 'Diffuse', 1024], ['turf-n', 'forrest_ground_01', 'nor_gl', 1024],
  ['dirt', 'dirt_aerial_03', 'Diffuse', 512], ['sand', 'coast_sand_01', 'Diffuse', 512], ['rock', 'aerial_rocks_02', 'Diffuse', 1024],
  ['wall', 'castle_wall_slates', 'Diffuse', 512], ['roof', 'clay_roof_tiles_02', 'Diffuse', 512], ['plaster', 'white_plaster_02', 'Diffuse', 512],
]
const json = async (u) => { const r = await fetch('https://api.polyhaven.com/' + u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json() }
await mkdir(OUT, { recursive: true })
const rows = []
for (const [name, id, map, size] of FILES) {
  const files = await json('files/' + id), src = Buffer.from(await (await fetch(files[map]['1k'].jpg.url)).arrayBuffer())
  await sharp(src).resize(size, size).webp({ quality: map === 'nor_gl' ? 80 : 74 }).toFile(`${OUT}${name}.webp`)
  const info = await json('info/' + id)
  rows.push(`| ${name}.webp | [${info.name}](https://polyhaven.com/a/${id}) | ${Object.keys(info.authors ?? {}).join(', ')} |`)
}
await writeFile(OUT + 'CREDITS.md', `# Surfaces of the model battlefields\n\nFrom [Poly Haven](https://polyhaven.com), CC0 (public domain). Credit is not required; we give it anyway. Made smaller by \`scripts/studio-field.mjs\`. Everything standing on them (people, horses, ships, walls, trees) is original and built in code.\n\n| File | Surface | By |\n| --- | --- | --- |\n${rows.join('\n')}\n`)
