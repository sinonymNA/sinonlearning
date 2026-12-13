// Downloads RIFT RUNNER's CC0 assets from Poly Haven and makes them light enough for school laptops and phones.
//   NODE_USE_ENV_PROXY=1 node scripts/rift-assets.mjs [--only id,id]   (needs api.polyhaven.com + dl.polyhaven.org)
// Sky      -> public/rift/sky/<id>.hdr (1k, lighting + reflections) and sky.webp / sky-1k.webp (background)
// Textures -> public/rift/tex/<role>/{d,n,a}.webp (1024) and {d,n,a}-512.webp   (a = AO / roughness / metal)
// Models   -> public/rift/models/<id>.glb (welded, simplified, webp textures, meshopt)
// Credits  -> public/rift/CREDITS.md
// Downloads are cached in .cache/rift-assets so re-runs are offline.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weld, simplify, textureCompress, quantize, meshopt, getBounds } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

export const SKY = "evening_road_01_puresky";
// role -> Poly Haven texture id
export const TEXTURES = {
  asphalt: "asphalt_track", // racing surface
  shoulder: "dry_ground_01", // run-off and dirt verges
  sand: "terrain_red_01", // canyon floor
  rock: "cliff_side", // canyon walls (terrain triplanar)
  concrete: "concrete_floor_worn_001", // barrier walls and pit apron
};
// id -> [max triangles, texture size]. Big hero pieces keep 1k textures.
export const MODELS = {
  namaqualand_boulder_02: [1400, 512],
  namaqualand_boulder_03: [1200, 512],
  namaqualand_boulder_05: [1200, 512],
  quiver_tree_01: [3500, 512],
  dead_quiver_trunk: [1500, 512],
  wild_rooibos_bush: [1500, 512],
  concrete_road_barrier_02: [700, 512],
  old_tyre: [600, 256],
  flood_lights: [2500, 512],
};

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."),
  cache = path.join(root, ".cache/rift-assets"),
  pub = path.join(root, "public/rift");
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

async function sky(id) {
  const files = await api("files/" + id),
    out = path.join(pub, "sky");
  await fs.mkdir(out, { recursive: true });
  const hdr = await get(files.hdri["1k"].hdr.url, path.join(cache, "sky", id + "-1k.hdr"));
  await fs.copyFile(hdr, path.join(out, id + ".hdr"));
  const jpg = await get(files.tonemapped.url, path.join(cache, "sky", id + ".jpg"));
  await sharp(jpg).resize(4096, 2048).webp({ quality: 82 }).toFile(path.join(out, "sky.webp"));
  await sharp(jpg).resize(2048, 1024).webp({ quality: 80 }).toFile(path.join(out, "sky-1k.webp"));
  await credit(id, "sky");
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

async function model(id, [maxTris, size], io) {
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
    ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.05 })] : []),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [size, size], quality: 82 }),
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
  const kb = (await fs.stat(file)).size / 1024;
  console.log(
    id.padEnd(26),
    String(Math.round(tris)).padStart(7) + " -> " + String(Math.round(after)).padStart(5) + " tris",
    kb.toFixed(0).padStart(5) + " KB",
    "size " + b.max.map((v, i) => (v - b.min[i]).toFixed(2)).join("x"),
  );
  await credit(id, "model");
}

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1].split(",") : null;
const want = (k) => !only || only.includes(k);
if (want("sky")) await sky(SKY);
for (const [role, id] of Object.entries(TEXTURES)) if (want(role)) await texture(role, id);
for (const [id, spec] of Object.entries(MODELS)) if (want(id)) await model(id, spec, io);
if (!only) {
  credits.sort((a, b) => a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));
  await fs.writeFile(
    path.join(pub, "CREDITS.md"),
    "# RIFT RUNNER asset credits\n\nThe sky, textures and models below are from [Poly Haven](https://polyhaven.com) and released under **CC0** (public domain). Attribution is not required; we give it anyway. Files were resized, simplified and recompressed by `scripts/rift-assets.mjs`. The car, track, kerbs, particles, sound and interface are made in code for this game.\n\n| Kind | Asset | Poly Haven id | Authors |\n| --- | --- | --- | --- |\n" +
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
console.log("public/rift total", (total / 1048576).toFixed(1), "MB");
