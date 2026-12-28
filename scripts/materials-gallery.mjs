// The museum pieces on /materials: 3D scans from Poly Haven (CC0).
//   node scripts/materials-gallery.mjs <cacheDir> get           download the scans (needs api.polyhaven.com + dl.polyhaven.org)
//   node scripts/materials-gallery.mjs <cacheDir> sheet <png>   one picture of every scan, to choose from
//   node scripts/materials-gallery.mjs <cacheDir> art           the still picture for every case: public/materials/art/<id>.webp
//   node scripts/materials-gallery.mjs <cacheDir> glb           the small files the live case turns: public/materials/gallery/<id>.glb
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { ART, HERO, PIECES } from "../components/materials/pieces.mjs";

const require = createRequire(import.meta.url), root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const [cache, what = "art", out] = process.argv.slice(2);
if (!cache) { console.error("usage: node scripts/materials-gallery.mjs <cacheDir> get|sheet|art|glb"); process.exit(1); }
const ids = [...new Set([...Object.keys(PIECES)])];
const get = async (u) => { const r = await fetch(u, { headers: { "User-Agent": "asset-fetch" } }); if (!r.ok) throw new Error(`${u} ${r.status}`); return r; };

async function download(id) {
  const dir = path.join(cache, id); if (fs.existsSync(path.join(dir, "model.gltf"))) return;
  const f = (await (await get(`https://api.polyhaven.com/files/${id}`)).json()).gltf["1k"].gltf;
  for (const [name, v] of Object.entries(f.include ?? {})) { const p = path.join(dir, name); if (!p.startsWith(dir + path.sep)) throw new Error(`bad name ${name}`); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(await (await get(v.url)).arrayBuffer())); }
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "model.gltf"), Buffer.from(await (await get(f.url)).arrayBuffer()));
}

/** A page that draws one scan on nothing, with the gallery light. */
const PAGE = `<!doctype html><body style="margin:0;background:transparent"><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module">
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { galleryLight, centred, clearGlass } from "/light.js";
const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); document.body.append(R.domElement);
window.shoot = async (id, w, h, turn, tip, roll, glow, lift) => {
  R.setSize(w, h, false); const S = new THREE.Scene(); galleryLight(THREE, R, S);
  const g = await new GLTFLoader().loadAsync("/dl/" + id + "/model.gltf");
  g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; for (const m of [o.material].flat()) { if (m.map) m.map.anisotropy = 8; clearGlass(m); m.envMapIntensity = glow; m.color?.multiplyScalar(lift); } } });
  const thing = centred(THREE, g.scene), spin = new THREE.Group(); spin.add(thing); spin.rotation.set(0, turn, roll, "ZXY"); S.add(spin); spin.updateMatrixWorld(true);
  const cam = new THREE.PerspectiveCamera(22, w / h, 0.1, 100), box = new THREE.Box3().setFromObject(spin, true), s = box.getSize(new THREE.Vector3()), t = Math.tan(THREE.MathUtils.degToRad(11));
  const far = Math.max(s.y / 2 / t, Math.hypot(s.x, s.z * 0.35) / 2 / (t * w / h)) * 1.14 + s.z / 2;
  cam.position.set(0, Math.sin(tip) * far, Math.cos(tip) * far); cam.lookAt(0, 0, 0); R.render(S, cam); const url = R.domElement.toDataURL("image/png");
  S.environment.dispose(); return url;
};
window.ready = true;
</script>`;

async function withPage(go) {
  const roots = { "/three/": path.join(root, "node_modules/three/"), "/dl/": path.resolve(cache) + "/" };
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split("?")[0]);
    if (u === "/") return r.writeHead(200, { "content-type": "text/html" }).end(PAGE);
    let file = u === "/light.js" ? path.join(root, "components/materials/light.js") : null;
    for (const [pre, dir] of Object.entries(roots)) if (u.startsWith(pre)) { const p = path.join(dir, u.slice(pre.length)); if (p.startsWith(dir)) file = p; }
    if (!file || !fs.existsSync(file)) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": file.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); fs.createReadStream(file).pipe(r);
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const { chromium } = require("playwright");
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? (fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined), args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const p = await b.newPage(); p.on("pageerror", (e) => console.error(e.message));
    await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.waitForFunction(() => window.ready);
    await go(async (id, w, h) => { const { turn = 0, tip = 0.16, roll = 0, glow = 1, lift = 1 } = PIECES[id]; return Buffer.from((await p.evaluate((a) => window.shoot(...a), [id, w, h, turn, tip, roll, glow, lift])).split(",")[1], "base64"); }, b);
  } finally { await b.close(); server.close(); }
}

if (what === "get") { await Promise.all(ids.map((id) => download(id))); console.log(`${ids.length} scans in ${cache}`); }
else if (what === "sheet") {
  const sharp = (await import("sharp")).default;
  await withPage(async (shoot) => {
    const all = []; for (const id of ids) all.push({ id, png: await shoot(id, 360, 360) });
    const cols = 6, cell = 360, rows = Math.ceil(all.length / cols);
    const label = (t) => Buffer.from(`<svg width="${cell}" height="30"><text x="10" y="20" font-size="18" fill="#ddd" font-family="sans-serif">${t}</text></svg>`);
    await sharp({ create: { width: cols * cell, height: rows * cell, channels: 4, background: "#14120f" } }).composite(all.flatMap((a, i) => [{ input: a.png, left: (i % cols) * cell, top: Math.floor(i / cols) * cell }, { input: label(a.id), left: (i % cols) * cell, top: Math.floor(i / cols) * cell }])).png().toFile(out ?? "sheet.png");
  });
} else if (what === "art") {
  const sharp = (await import("sharp")).default, dir = path.join(root, "public/materials/art"); fs.mkdirSync(dir, { recursive: true });
  await withPage(async (shoot) => {
    for (const [case_, id] of Object.entries(ART)) { const png = await shoot(id, 960, 1080); await sharp(png).resize(640, 720).webp({ quality: 84, alphaQuality: 90 }).toFile(path.join(dir, `${case_}.webp`)); }
    for (const id of HERO) await sharp(await shoot(id, 900, 900)).resize(600, 600).webp({ quality: 84, alphaQuality: 90 }).toFile(path.join(dir, `piece-${id}.webp`));
  });
  console.log("art written");
} else if (what === "glb") {
  const sharp = (await import("sharp")).default, { NodeIO } = await import("@gltf-transform/core"), { ALL_EXTENSIONS } = await import("@gltf-transform/extensions");
  const { dedup, prune, weld, simplify, textureCompress, meshopt } = await import("@gltf-transform/functions"), { MeshoptEncoder, MeshoptSimplifier } = await import("meshoptimizer");
  await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder }), dir = path.join(root, "public/materials/gallery"); fs.mkdirSync(dir, { recursive: true });
  const rows = [];
  for (const id of HERO) {
    const doc = await io.read(path.join(cache, id, "model.gltf")), big = PIECES[id].large;
    await doc.transform(dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0, error: 0.0008 }), prune(), textureCompress({ encoder: sharp, targetFormat: "webp", resize: big ? [1024, 1024] : [512, 512], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
    await io.write(path.join(dir, `${id}.glb`), doc); console.log(id, `${Math.round(fs.statSync(path.join(dir, `${id}.glb`)).size / 1024)} KB`);
  }
  for (const id of ids) { const info = await (await get(`https://api.polyhaven.com/info/${id}`)).json(); if (Object.values(ART).includes(id) || HERO.includes(id)) rows.push(`| ${info.name} | [${id}](https://polyhaven.com/a/${id}) | ${Object.keys(info.authors).join(", ")} |`); }
  fs.writeFileSync(path.join(root, "public/materials/CREDITS.md"), `# The museum pieces on /materials\n\n3D scans from [Poly Haven](https://polyhaven.com), released under **CC0** (public domain). Credit is not required and is given anyway. They are modern scans of objects, not particular historical artifacts, and the page does not claim otherwise. Made into pictures and smaller files by \`scripts/materials-gallery.mjs\`.\n\n| Piece | Poly Haven id | Scanned by |\n| --- | --- | --- |\n${rows.join("\n")}\n`);
}
