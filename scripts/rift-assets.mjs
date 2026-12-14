// Downloads RIFT RUNNER's assets (CC0 from Poly Haven, plus one CC-BY car from the Khronos glTF sample library) and
// makes them light enough for school laptops and phones.
//   NODE_USE_ENV_PROXY=1 node scripts/rift-assets.mjs [--only id,id]   (needs api.polyhaven.com + dl.polyhaven.org)
// Sky      -> public/rift/sky/<id>.hdr (1k, lighting + reflections) and sky.webp / sky-1k.webp (background);
//             the neon world uses only its night HDR (for reflections); its backdrop is drawn in code
// Textures -> public/rift/tex/<role>/{d,n,a}.webp (1024) and {d,n,a}-512.webp   (a = AO / roughness / metal)
// Models   -> public/rift/models/<id>.glb (welded, simplified, webp textures, meshopt)
// Car      -> public/rift/cars/<id>-hi.glb and <id>-lo.glb (logos stripped, hidden parts dropped, two levels of detail)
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
export const NIGHT_SKY = "shanghai_bund"; // neon world (rift gates, Neon Harbor): a city skyline at night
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
  // pit lane dressing
  covered_car: [3000, 512],
  barrel_03: [600, 256],
  tool_cart: [1500, 512],
  metal_toolbox: [800, 256],
  rusted_wheel_rim_01: [600, 256],
  tire_pump: [600, 256],
  // neon world street furniture
  street_lamp_02: [1400, 512],
  metal_trash_can: [700, 256],
  fire_hydrant: [700, 256],
  utility_box_01: [500, 256],
  exterior_aircon_unit: [900, 256],
  modular_street_seating: [1500, 512],
};

// Cars: the Khronos "Car Concept" (CC-BY 4.0, Eric Chadwick / Darmstadt Graphics Group, from a CC0 model by
// "Unity Fan"). It carries Khronos and 3D Commerce logos, which its licence excludes: every logo is removed below.
export const CARS = {
  concept: {
    url: "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb",
    name: "Car Concept",
    license: "CC-BY 4.0",
    authors: "Eric Chadwick, Darmstadt Graphics Group GmbH (2024); based on a CC0 model by Unity Fan",
    source: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept",
    // never shown at race distance (and the plate/emblem carry logos)
    drop: [/^License Plate$/, /^InteriorSteeringEmblem$/, /^InteriorPedal/, /^InteriorDoor[LR]0[2-6]$/, /^InteriorFloormats$/, /^BodyHoodInterior/, /^BodyHoodUnder$/, /^Engine$/, /^BodyWindshieldWipersBase$/],
    dropLo: [/^Interior/, /^BodyWindshieldWipers$/, /^BodyWindshieldGasket$/, /^Body.*Gasket$/, /^BodyDoor[LR]Handle/, /BrakePad$/, /^Axles$/],
    lod: { hi: [70000, 1024], lo: [18000, 512] },
  },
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

async function sky(id, backdrop = true) {
  const files = await api("files/" + id),
    out = path.join(pub, "sky");
  await fs.mkdir(out, { recursive: true });
  const hdr = await get(files.hdri["1k"].hdr.url, path.join(cache, "sky", id + "-1k.hdr"));
  await fs.copyFile(hdr, path.join(out, id + ".hdr"));
  await credit(id, "sky");
  if (!backdrop) return;
  const jpg = await get(files.tonemapped.url, path.join(cache, "sky", id + ".jpg"));
  await sharp(jpg).resize(4096, 2048).webp({ quality: 82 }).toFile(path.join(out, "sky.webp"));
  await sharp(jpg).resize(2048, 1024).webp({ quality: 80 }).toFile(path.join(out, "sky-1k.webp"));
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

const triCount = (doc) => {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3;
  return n;
};
async function car(id, spec, io) {
  const src = await get(spec.url, path.join(cache, "cars", id + ".glb"));
  for (const [lod, [maxTris, size]] of Object.entries(spec.lod)) {
    const doc = await io.read(src);
    const r = doc.getRoot();
    // 1. Drop hidden or logo-bearing parts.
    const drop = [...spec.drop, ...(lod === "lo" ? spec.dropLo : [])];
    for (const n of r.listNodes()) if (drop.some((re) => re.test(n.getName()))) n.dispose();
    // 2. Logos: the plate texture (also reused as decals on rims, calipers and mirrors) and the tyre sidewall art.
    const plate = r.listMaterials().find((m) => m.getName() === "License")?.getBaseColorTexture();
    const tyre = r.listMaterials().find((m) => m.getName() === "Tireside");
    const logos = new Set([plate, tyre?.getBaseColorTexture(), tyre?.getNormalTexture()].filter(Boolean));
    for (const m of r.listMaterials()) {
      for (const [get_, set_] of [
        ["getBaseColorTexture", "setBaseColorTexture"],
        ["getEmissiveTexture", "setEmissiveTexture"],
        ["getNormalTexture", "setNormalTexture"],
        ["getMetallicRoughnessTexture", "setMetallicRoughnessTexture"],
        ["getOcclusionTexture", "setOcclusionTexture"],
      ])
        if (logos.has(m[get_]())) {
          m[set_](null);
          // The plate art doubled as an emissive decal map (factor 1,1,1): without it the whole part would glow white.
          if (set_ === "setEmissiveTexture") m.setEmissiveFactor([0, 0, 0]);
        }
      for (const ext of m.listExtensions()) for (const t of ext.listChildren?.() ?? []) if (logos.has(t)) ext.dispose?.();
    }
    if (tyre) tyre.setBaseColorFactor([0.045, 0.045, 0.045, 1]).setRoughnessFactor(0.85);
    for (const t of logos) t.dispose();
    // 3. Material variants, transmission and iridescence: the game swaps in its own paint and glass.
    for (const e of r.listExtensionsUsed()) if (/variants|transmission|iridescence/.test(e.extensionName)) e.dispose();
    // 4. Weld, simplify to the LOD budget, compress.
    const tris = triCount(doc);
    const ratio = Math.min(1, maxTris / tris);
    await doc.transform(
      prune(),
      dedup(),
      weld(),
      ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error: lod === "hi" ? 0.004 : 0.012 })] : []),
      prune(),
      textureCompress({ encoder: sharp, targetFormat: "webp", resize: [size, size], quality: 84 }),
      meshopt({ encoder: MeshoptEncoder, level: "medium" }),
    );
    await fs.mkdir(path.join(pub, "cars"), { recursive: true });
    const file = path.join(pub, "cars", `${id}-${lod}.glb`);
    await io.write(file, doc);
    console.log(`car ${id}-${lod}`.padEnd(26), String(Math.round(tris)).padStart(7) + " -> " + String(Math.round(triCount(doc))).padStart(6) + " tris", ((await fs.stat(file)).size / 1024).toFixed(0).padStart(5) + " KB");
  }
  carCredits.push(spec);
}
const carCredits = [];

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1].split(",") : null;
const want = (k) => !only || only.includes(k);
if (want("sky")) await sky(SKY);
if (want("sky") || want("night")) await sky(NIGHT_SKY, false);
for (const [role, id] of Object.entries(TEXTURES)) if (want(role)) await texture(role, id);
for (const [id, spec] of Object.entries(MODELS)) if (want(id)) await model(id, spec, io);
for (const [id, spec] of Object.entries(CARS)) if (want(id) || want("cars")) await car(id, spec, io);
if (!only) {
  credits.sort((a, b) => a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));
  await fs.writeFile(
    path.join(pub, "CREDITS.md"),
    "# RIFT RUNNER asset credits\n\nThe sky, textures and models below are from [Poly Haven](https://polyhaven.com) and released under **CC0** (public domain). Attribution is not required; we give it anyway. Files were resized, simplified and recompressed by `scripts/rift-assets.mjs`. The track, kerbs, particles, sound and interface are made in code for this game.\n\n| Kind | Asset | Poly Haven id | Authors |\n| --- | --- | --- | --- |\n" +
      credits.map((c) => `| ${c.kind} | ${c.name} | [${c.id}](https://polyhaven.com/a/${c.id}) | ${c.authors} |`).join("\n") +
      "\n\n## Cars\n\n| Car | Licence | Source | Authors |\n| --- | --- | --- | --- |\n" +
      carCredits.map((c) => `| ${c.name} | ${c.license} | [Khronos glTF Sample Assets](${c.source}) | ${c.authors} |`).join("\n") +
      "\n\nThe car model was simplified, its interior and hidden parts trimmed, and **all Khronos and 3D Commerce logos removed** (the licence excludes them). In the game it is repainted with team liveries. The procedural GT body is made in code for this game.\n",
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
