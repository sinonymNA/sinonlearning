// The AP World bank, from the written units to the locked file the site serves.
//
//   node scripts/apworld-build.mjs --keep     lock the written units into content/apworld.enc (safe to commit)
//   node scripts/apworld-build.mjs --open     put the written units back into .apworld/ from that file
//   node scripts/apworld-build.mjs            check every unit and build public/apworld/bank.enc
//
// The passphrase comes from APWORLD_PASS or from the file .apworld/pass, which is never committed:
// this repository is public, and the bank holds the answers.
import fs from "node:fs";
import path from "node:path";
import { lock, unlock } from "../lib/apworld/lock.mjs";

const ROOT = path.resolve(import.meta.dirname, ".."), WORK = path.join(ROOT, ".apworld"), KEPT = path.join(ROOT, "content/apworld.enc");
const pass = (process.env.APWORLD_PASS ?? (fs.existsSync(path.join(WORK, "pass")) ? fs.readFileSync(path.join(WORK, "pass"), "utf8") : "")).trim();
if (!pass) { console.error("No passphrase: set APWORLD_PASS or write it in .apworld/pass"); process.exit(1); }
const arg = process.argv[2];

if (arg === "--open") {
  const files = await unlock(fs.readFileSync(KEPT), pass); if (!files) { console.error("That passphrase does not open it."); process.exit(1); }
  fs.mkdirSync(WORK, { recursive: true });
  for (const [name, text] of Object.entries(files)) { const to = path.join(WORK, path.basename(name)); if (fs.existsSync(to) && fs.readFileSync(to, "utf8") !== text) { console.log(`${name} is here already and differs: written beside it as ${name}.kept`); fs.writeFileSync(`${to}.kept`, text); } else fs.writeFileSync(to, text); }
  console.log("opened", Object.keys(files).join(" ")); process.exit(0);
}
const kept = () => Object.fromEntries(fs.readdirSync(WORK).filter((f) => /^(u\d\.txt|sources\.json)$/.test(f)).sort().map((f) => [f, fs.readFileSync(path.join(WORK, f), "utf8")]));
if (arg === "--keep") {
  const bytes = await lock(kept(), pass); fs.mkdirSync(path.dirname(KEPT), { recursive: true }); fs.writeFileSync(KEPT, bytes);
  const back = await unlock(fs.readFileSync(KEPT), pass); if (JSON.stringify(back) !== JSON.stringify(kept())) throw new Error("it does not open again as it was");
  console.log("kept", Object.keys(back).join(" "), bytes.length, "bytes"); process.exit(0);
}

// The build. Pictures come from the Smithsonian's own open storage, are cut and made small, and stay on the site.
const { createRequire } = await import("node:module"), req = createRequire(import.meta.url), sharp = req("sharp"), { feature } = req("topojson-client");
const { buildBank, countOf } = await import("../lib/apworld/bank.mjs");
const PICS = path.join(ROOT, "public/apworld/img"), FROM = path.join(WORK, "img"), OUT = path.join(ROOT, "public/apworld/bank.enc");
fs.mkdirSync(PICS, { recursive: true }); fs.mkdirSync(FROM, { recursive: true });
const files = kept(), world = (k) => { const c = JSON.parse(fs.readFileSync(path.join(ROOT, `node_modules/world-atlas/countries-${k}.json`), "utf8")), l = JSON.parse(fs.readFileSync(path.join(ROOT, `node_modules/world-atlas/land-${k}.json`), "utf8")); return { countries: feature(c, c.objects.countries).features, land: feature(l, l.objects.land) }; };
const wanted = [...new Set(Object.values(files).flatMap((t) => [...t.matchAll(/\| image \|.*\| SI:(\S+)/g)].map((m) => m[1])))], sizes = new Map();
const unitOf = (id) => (id.startsWith("FS-") ? "fs" : id.startsWith("NMAfA-") ? "nmafa" : "chsdm");
for (const id of wanted) {
  const raw = path.join(FROM, `${id}.jpg`);
  if (!fs.existsSync(raw)) { const r = await fetch(`https://smithsonian-open-access.s3-us-west-2.amazonaws.com/media/${unitOf(id)}/${id}.jpg`); if (!r.ok) throw new Error(`${id}: ${r.status}`); fs.writeFileSync(raw, Buffer.from(await r.arrayBuffer())); }
  const crop = Object.values(files).map((t) => new RegExp(`SI:${id.replace(/[.]/g, "\\.")}\\s*\\n[^\\n]*\\ncrop ([^\\n]+)`).exec(t)?.[1]).find(Boolean)?.trim().split(/\s+/).map(Number) ?? null;
  let img = sharp(raw, { limitInputPixels: false }).rotate(); const m = await img.metadata();
  if (crop) img = sharp(await img.toBuffer(), { limitInputPixels: false }).extract({ left: Math.round(m.width * crop[0]), top: Math.round(m.height * crop[1]), width: Math.round(m.width * crop[2]), height: Math.round(m.height * crop[3]) });
  const done = await img.resize({ width: 1100, height: 1100, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
  fs.writeFileSync(path.join(PICS, `${id}.webp`), done.data); sizes.set(id, { src: `/apworld/img/${id}.webp`, w: done.info.width, h: done.info.height });
}
const { units, wrong } = buildBank(Array.from({ length: 9 }, (_, i) => files[`u${i + 1}.txt`]), { pulled: JSON.parse(files["sources.json"]), near: world("50m"), far: world("110m"), picture: (id) => sizes.get(id) });
if (wrong.length) { console.error(wrong.join("\n")); process.exit(1); }
const count = countOf(units), bytes = await lock({ units, count }, pass);
fs.writeFileSync(OUT, bytes); const back = await unlock(fs.readFileSync(OUT), pass); if (back?.count.mcq !== count.mcq) throw new Error("the built bank does not open");
console.log("built", JSON.stringify(count), `${(bytes.length / 1024).toFixed(0)} KB,`, wanted.length, "pictures");
