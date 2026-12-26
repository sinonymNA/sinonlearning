// Puts classroom materials on the site (/materials). Nothing with answers in it is ever saved in the clear: this repository is public.
//   node scripts/materials-pack.mjs <folder>
// The folder holds, for each unit id (econ-1, apwh-6):
//   open/<id>-slides.pdf, -packet.pdf, -packet.docx, -extra.pdf, -extra.docx   for everybody (no answer slides, no speaker notes)
//   teach/<id>-teacher.pdf, -teacher.docx, -notes.pdf, -answers.pdf            locked
//   cover/<id>.webp, info/<id>.json ([{ id, title }] of every slide in order), info/decks.json (id of the author's own deck)
// The lock is the AP World one (lib/apworld/lock.mjs) with the same teacher words, from APWORLD_PASS or .apworld/pass.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lock, unlock } from "../lib/apworld/lock.mjs";
import { UNITS } from "../lib/materials/catalog.mjs";
import { sealWith, openWith } from "../lib/materials/seal.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), from = process.argv[2], OUT = path.join(ROOT, "public/materials"), PASS = path.join(ROOT, ".apworld/pass");
const pass = (process.env.APWORLD_PASS ?? (fs.existsSync(PASS) ? fs.readFileSync(PASS, "utf8") : "")).trim();
if (!from || !pass) { console.error(from ? "No passphrase: set APWORLD_PASS or write it in .apworld/pass" : "Which folder?"); process.exit(1); }
const at = (...p) => path.join(from, ...p), size = (f) => fs.statSync(f).size, json = (f) => JSON.parse(fs.readFileSync(f, "utf8")), ANSWER = /^ans\d|-ans$/;
fs.mkdirSync(path.join(OUT, "t"), { recursive: true });
const secret = crypto.getRandomValues(new Uint8Array(32)), index = {}, decks = json(at("info/decks.json"));
for (const u of UNITS) {
  const slides = json(at("info", `${u.id}.json`)).filter((s) => !ANSWER.test(s.id)), files = {}, teach = {};
  for (const [kind, ext] of [["slides", "pdf"], ["packet", "pdf"], ["packet", "docx"], ["extra", "pdf"], ["extra", "docx"]]) { const n = `${u.id}-${kind}.${ext}`; if (!fs.existsSync(at("open", n))) continue; fs.copyFileSync(at("open", n), path.join(OUT, n)); files[`${kind}.${ext}`] = size(at("open", n)); }
  for (const [kind, ext] of [["teacher", "docx"], ["teacher", "pdf"], ["notes", "pdf"], ["answers", "pdf"]]) { const n = `${u.id}-${kind}.${ext}`, plain = new Uint8Array(fs.readFileSync(at("teach", n))), shut = await sealWith(secret, plain); if (Buffer.compare(Buffer.from(await openWith(secret, shut)), Buffer.from(plain))) throw new Error(n); fs.writeFileSync(path.join(OUT, "t", `${n}.enc`), shut); teach[`${kind}.${ext}`] = plain.length; }
  fs.copyFileSync(at("cover", `${u.id}.webp`), path.join(OUT, `${u.id}.webp`));
  const lessons = slides.flatMap((s, i) => (/^[sd]\d+$/.test(s.id) ? [{ title: s.title.replace(/^\d+\.\s*/, ""), page: i + 1 }] : []));
  index[u.id] = { slides: slides.length, lessons, files, teach };
}
fs.writeFileSync(path.join(ROOT, "lib/materials/index.json"), JSON.stringify(index, null, 1) + "\n");
const shut = await lock({ secret: Buffer.from(secret).toString("base64"), decks }, pass); fs.writeFileSync(path.join(OUT, "key.enc"), shut);
if ((await unlock(shut, pass))?.decks["econ-1"] !== decks["econ-1"]) throw new Error("the key does not open again");
console.log(`${UNITS.length} units, ${Object.values(index).reduce((n, u) => n + u.slides, 0)} slides`);
