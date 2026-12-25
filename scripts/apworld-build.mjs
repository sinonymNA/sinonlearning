// The AP World bank, from the written units to the locked file the site serves.
//
//   node scripts/apworld-build.mjs --keep     lock the written units into content/apworld.enc (safe to commit)
//   node scripts/apworld-build.mjs --open     put the written units back into .apworld/ from that file
//   node scripts/apworld-build.mjs            check every unit and build public/apworld/bank.json (questions, open to all) and key.enc (answers, locked)
//
// The passphrase comes from APWORLD_PASS or from the file .apworld/pass, which is never committed:
// this repository is public, and the written units and the key hold the answers.
import { randomInt } from "node:crypto";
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
const kept = () => Object.fromEntries(fs.readdirSync(WORK).filter((f) => /^(u\d\.txt|(sources|order)\.json)$/.test(f)).sort().map((f) => [f, fs.readFileSync(path.join(WORK, f), "utf8")]));
if (arg === "--keep") {
  const bytes = await lock(kept(), pass); fs.mkdirSync(path.dirname(KEPT), { recursive: true }); fs.writeFileSync(KEPT, bytes);
  const back = await unlock(fs.readFileSync(KEPT), pass); if (JSON.stringify(back) !== JSON.stringify(kept())) throw new Error("it does not open again as it was");
  console.log("kept", Object.keys(back).join(" "), bytes.length, "bytes"); process.exit(0);
}

// The build. Pictures come from the Smithsonian's own open storage, are cut and made small, and stay on the site.
const { createRequire } = await import("node:module"), req = createRequire(import.meta.url), sharp = req("sharp"), { feature } = req("topojson-client");
const { buildBank, countOf } = await import("../lib/apworld/bank.mjs"), { join, split } = await import("../lib/apworld/key.mjs");
const PICS = path.join(ROOT, "public/apworld/img"), FROM = path.join(WORK, "img"), OUT = path.join(ROOT, "public/apworld/bank.json"), KEY = path.join(ROOT, "public/apworld/key.enc"), ORDER = path.join(WORK, "order.json");
fs.mkdirSync(PICS, { recursive: true }); fs.mkdirSync(FROM, { recursive: true });
const files = kept(), world = (k) => { const c = JSON.parse(fs.readFileSync(path.join(ROOT, `node_modules/world-atlas/countries-${k}.json`), "utf8")), l = JSON.parse(fs.readFileSync(path.join(ROOT, `node_modules/world-atlas/land-${k}.json`), "utf8")); return { countries: feature(c, c.objects.countries).features, land: feature(l, l.objects.land) }; };
const wanted = [...new Set(Object.values(files).flatMap((t) => [...t.matchAll(/\| (?:image|map) \|.*\| ((?:SI|MET):\S+)/g)].map((m) => m[1])))], old = new Set(Object.values(files).flatMap((t) => [...t.matchAll(/\| map \|.*\| ((?:SI|MET):\S+)/g)].map((m) => m[1]))), sizes = new Map(); // `old`: maps made at the time, kept larger because they are full of small names
const unitOf = (id) => id.split("-")[0].toLowerCase();
for (const ref of wanted) {
  const [home, id] = [ref.slice(0, ref.indexOf(":")), ref.slice(ref.indexOf(":") + 1)], met = home === "MET", name = met ? `met-${id}` : id, raw = met ? path.join(WORK, "raw", `${name}.jpg`) : path.join(FROM, `${id}.jpg`);
  if (met && !fs.existsSync(raw)) throw new Error(`${ref} is not here yet: python3 scripts/apworld-met.py .apworld/raw <index folder> ${id}`);
  if (!fs.existsSync(raw)) { const r = await fetch(`https://smithsonian-open-access.s3-us-west-2.amazonaws.com/media/${unitOf(id)}/${id}.jpg`); if (!r.ok) throw new Error(`${id}: ${r.status}`); fs.writeFileSync(raw, Buffer.from(await r.arrayBuffer())); }
  const crop = Object.values(files).map((t) => new RegExp(`${ref.replace(/[.]/g, "\\.")}\\s*\\n[^\\n]*\\ncrop ([^\\n]+)`).exec(t)?.[1]).find(Boolean)?.trim().split(/\s+/).map(Number) ?? null;
  let img = sharp(raw, { limitInputPixels: false }).rotate(); const m = await img.metadata();
  if (crop) img = sharp(await img.toBuffer(), { limitInputPixels: false }).extract({ left: Math.round(m.width * crop[0]), top: Math.round(m.height * crop[1]), width: Math.round(m.width * crop[2]), height: Math.round(m.height * crop[3]) }); // a fifth number makes a dark scan lighter
  if (crop?.[4]) img = img.modulate({ brightness: crop[4] });
  const done = await img.resize({ width: old.has(ref) ? 1600 : 1100, height: 1100, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
  fs.writeFileSync(path.join(PICS, `${name}.webp`), done.data); sizes.set(ref, { src: `/apworld/img/${name}.webp`, w: done.info.width, h: done.info.height });
}
const { units, wrong } = buildBank(Array.from({ length: 9 }, (_, i) => files[`u${i + 1}.txt`]), { pulled: JSON.parse(files["sources.json"]), near: world("50m"), far: world("110m"), picture: (ref) => sizes.get(ref) });
if (wrong.length) { console.error(wrong.join("\n")); process.exit(1); }
// Where each right answer stands is drawn once by real chance and kept with the written units. It must not come from anything public, or the open file would give the key away.
const order = fs.existsSync(ORDER) ? JSON.parse(fs.readFileSync(ORDER, "utf8")) : {}, draw = () => { const a = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
for (const q of units.flatMap((u) => u.sets.flatMap((s) => s.questions))) order[q.id] ??= draw();
fs.writeFileSync(ORDER, JSON.stringify(order));
const count = countOf(units), { open, key } = split(units, order), bytes = await lock(key, pass);
fs.writeFileSync(OUT, JSON.stringify({ units: open, count })); fs.writeFileSync(KEY, bytes);
const back = join(JSON.parse(fs.readFileSync(OUT, "utf8")).units, await unlock(fs.readFileSync(KEY), pass)), was = new Map(units.flatMap((u) => u.sets.flatMap((s) => s.questions.map((q) => [q.id, q]))));
for (const q of back.flatMap((u) => u.sets.flatMap((s) => s.questions))) if (q.choices[q.right] !== was.get(q.id).right.text || q.why[q.right] !== was.get(q.id).right.why) throw new Error(`${q.id}: the key does not fit`);
console.log("built", JSON.stringify(count), `questions ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB, key ${(bytes.length / 1024).toFixed(0)} KB,`, wanted.length, "pictures", "(run --keep as well: the order of the answers is kept there)");
