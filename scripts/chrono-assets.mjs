// Downloads CHRONO's CC0 assets from Poly Haven and makes them light enough for phones.
//   node scripts/chrono-assets.mjs            (needs api.polyhaven.com + dl.polyhaven.org)
// Textures -> public/chrono/tex/<role>/{d,n,a}.webp (1024) and {d,n,a}-512.webp
//   d = colour, n = OpenGL normal, a = packed AO (r) / roughness (g) / metal (b)
// Models   -> public/chrono/models/<id>.glb (welded, simplified, 512px webp textures, meshopt)
// Credits  -> public/chrono/CREDITS.md (every asset, author and licence)
// Downloads are cached in .cache/chrono-assets so re-runs are offline.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weld, simplify, textureCompress, quantize, meshopt, getBounds } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

// role -> Poly Haven texture id. Roles are what the game asks for, so a texture can be swapped here only.
export const TEXTURES = {
  plaster: "white_plaster_02", // lime-plastered walls and temple faces
  paving: "stone_pavers", // plaza slabs, causeway, stairs
  tezontle: "medieval_blocks_02", // red volcanic rubble for bases and footings
  mud: "brown_mud_dry", // chinampa beds and earth
  planks: "weathered_brown_planks", // beams, lintels, boats, stalls
  bark: "bark_willow_02", // ahuejote willow trunks
  reed: "reed_roof_04", // thatch on market stalls
  concrete: "concrete_floor_worn_001", // garage floor
  blockwall: "concrete_block_wall_02", // garage walls
};
// id -> max triangles after simplification
export const MODELS = {
  // Market and households. Only unglazed earthenware, basketry, wood and foods native to the region
  // (avocado, sweet potato); glazed or porcelain pieces were tried and dropped as anachronistic.
  planter_pot_clay: 900,
  wicker_basket_01: 1500,
  wicker_basket_02: 1500,
  wooden_bowl_01: 700,
  carved_wooden_plate: 500,
  food_avocado_01: 160,
  sweet_potato: 160,
  stone_fire_pit: 1500,
  // Shoreline and gardens
  rock_07: 400,
  rock_09: 300,
  namaqualand_boulder_05: 900,
  fern_02: 1500,
  // Garage (few copies, so more detail is affordable)
  tool_cart: 6000,
  steel_frame_shelves_01: 3000,
  barrel_03: 1500,
  Barrel_01: 2000,
  old_tyre: 2000,
  plastic_crate_02: 3000,
  propane_tank: 2000,
  metal_trash_can: 3000,
  wooden_crate_01: 2000,
  wooden_ladder: 2500,
};

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."),
  cache = path.join(root, ".cache/chrono-assets"),
  pub = path.join(root, "public/chrono");
const api = (p) => fetch("https://api.polyhaven.com/" + p).then((r) => (r.ok ? r.json() : Promise.reject(new Error(p + " " + r.status))));
async function get(url, file) {
  try {
    await fs.access(file);
    return file;
  } catch {}
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " " + r.status);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, Buffer.from(await r.arrayBuffer()));
  return file;
}
const credits = [];
async function credit(id, kind) {
  const info = await api("info/" + id);
  credits.push({ id, kind, name: info.name, authors: Object.keys(info.authors || {}).join(", ") });
}

async function texture(role, id) {
  const files = await api("files/" + id),
    out = path.join(pub, "tex", role);
  await fs.mkdir(out, { recursive: true });
  const maps = { d: files.Diffuse, n: files.nor_gl, a: files.arm };
  for (const [k, m] of Object.entries(maps)) {
    const src = await get(m["1k"].jpg.url, path.join(cache, "tex", id, k + ".jpg"));
    const q = k === "n" ? 88 : 80;
    await sharp(src).resize(1024, 1024).webp({ quality: q }).toFile(path.join(out, k + ".webp"));
    await sharp(src).resize(512, 512).webp({ quality: q }).toFile(path.join(out, k + "-512.webp"));
  }
  await credit(id, "texture");
}

async function model(id, maxTris, io) {
  const files = await api("files/" + id),
    g = files.gltf["1k"].gltf,
    dir = path.join(cache, "models", id);
  const main = await get(g.url, path.join(dir, path.basename(g.url)));
  for (const [rel, f] of Object.entries(g.include)) await get(f.url, path.join(dir, rel));
  const doc = await io.read(main);
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const p of mesh.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3;
  const ratio = Math.min(1, maxTris / tris);
  await doc.transform(
    dedup(),
    prune(),
    weld(),
    ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.03 })] : []),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [512, 512], quality: 82 }),
    quantize(),
    meshopt({ encoder: MeshoptEncoder, level: "medium" }),
  );
  let after = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const p of mesh.listPrimitives()) after += (p.getIndices()?.getCount() ?? 0) / 3;
  const b = getBounds(doc.getRoot().listScenes()[0]);
  await fs.mkdir(path.join(pub, "models"), { recursive: true });
  const file = path.join(pub, "models", id + ".glb");
  await io.write(file, doc);
  const size = (await fs.stat(file)).size;
  console.log(
    id.padEnd(24),
    String(Math.round(tris)).padStart(7) + " -> " + String(Math.round(after)).padStart(5) + " tris",
    (size / 1024).toFixed(0).padStart(5) + " KB",
    "size " + b.max.map((v, i) => (v - b.min[i]).toFixed(2)).join("x"),
  );
  await credit(id, "model");
}

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1].split(",") : null;
for (const [role, id] of Object.entries(TEXTURES)) if (!only || only.includes(role)) await texture(role, id);
for (const [id, n] of Object.entries(MODELS)) if (!only || only.includes(id)) await model(id, n, io);
if (!only) {
  credits.sort((a, b) => a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));
  await fs.writeFile(
    path.join(pub, "CREDITS.md"),
    "# CHRONO asset credits\n\nAll assets below are from [Poly Haven](https://polyhaven.com) and released under **CC0** (public domain). Attribution is not required; we give it anyway. Files were resized, simplified and recompressed by `scripts/chrono-assets.mjs`.\n\n| Kind | Asset | Poly Haven id | Authors |\n| --- | --- | --- | --- |\n" +
      credits.map((c) => `| ${c.kind} | ${c.name} | [${c.id}](https://polyhaven.com/a/${c.id}) | ${c.authors} |`).join("\n") +
      "\n",
  );
}
let total = 0;
for await (const f of (async function* walk(d) {
  for (const e of await fs.readdir(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
})(pub))
  total += (await fs.stat(f)).size;
console.log("public/chrono total", (total / 1048576).toFixed(1), "MB");
