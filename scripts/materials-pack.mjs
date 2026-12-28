// Puts classroom materials on the site (/materials). Nothing with answers in it is ever saved in the clear: this repository is public.
//   node scripts/materials-pack.mjs <folder>              every unit, with a new key
//   node scripts/materials-pack.mjs <folder> apwh-6       only the units named; the key and the other units stay as they are
// The folder holds, for each unit id (econ-1, apwh-6):
//   open/<id>-slides.pdf, -packet.pdf, -packet.docx, -extra.pdf, -extra.docx   for everybody (no answer slides, no speaker notes)
//   teach/<id>-teacher.pdf, -teacher.docx, -notes.pdf, -answers.pdf, -plan.pdf locked (answers and plan only if there are any)
//   cover/<id>.webp, info/<id>.json ([{ id, title, notes }] of every slide in order), info/decks.json (id of the author's own deck, or [name, id] for each lesson)
//   layout/<id>.json (scripts/materials-layout.mjs): what "Google Slides" is built from. Without it that unit loses the button.
// The lock is the AP World one (lib/apworld/lock.mjs) with the same teacher words, from APWORLD_PASS or .apworld/pass.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lock, unlock } from "../lib/apworld/lock.mjs";
import { UNITS } from "../lib/materials/catalog.mjs";
import { sealWith, openWith } from "../lib/materials/seal.mjs";
import { writeDeck } from "./materials-deck.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), from = process.argv[2], OUT = path.join(ROOT, "public/materials"), PASS = path.join(ROOT, ".apworld/pass");
const pass = (process.env.APWORLD_PASS ?? (fs.existsSync(PASS) ? fs.readFileSync(PASS, "utf8") : "")).trim();
if (!from || !pass) { console.error(from ? "No passphrase: set APWORLD_PASS or write it in .apworld/pass" : "Which folder?"); process.exit(1); }
const at = (...p) => path.join(from, ...p), size = (f) => fs.statSync(f).size, json = (f) => JSON.parse(fs.readFileSync(f, "utf8")), ANSWER = /^ans\d|-ans$/;
fs.mkdirSync(path.join(OUT, "t"), { recursive: true });
const only = process.argv.slice(3), INDEX = path.join(ROOT, "lib/materials/index.json"), was = only.length ? await unlock(new Uint8Array(fs.readFileSync(path.join(OUT, "key.enc"))), pass) : null;
if (only.length && (!was || only.some((id) => !UNITS.some((u) => u.id === id)))) { console.error(was ? "No such unit" : "The passphrase does not open key.enc"); process.exit(1); }
const secret = was ? new Uint8Array(Buffer.from(was.secret, "base64")) : crypto.getRandomValues(new Uint8Array(32)), index = was ? json(INDEX) : {}, decks = { ...was?.decks, ...json(at("info/decks.json")) };
for (const u of UNITS.filter((x) => !was || only.includes(x.id))) {
  for (const [dir, start] of [[OUT, `${u.id}-`], [path.join(OUT, "t"), `${u.id}-`]]) for (const f of fs.readdirSync(dir)) if (f.startsWith(start)) fs.rmSync(path.join(dir, f)); // files the unit no longer has
  const slides = json(at("info", `${u.id}.json`)).filter((s) => !ANSWER.test(s.id)), files = {}, teach = {};
  for (const [kind, ext] of [["slides", "pdf"], ["packet", "pdf"], ["packet", "docx"], ["extra", "pdf"], ["extra", "docx"]]) { const n = `${u.id}-${kind}.${ext}`; if (!fs.existsSync(at("open", n))) continue; fs.copyFileSync(at("open", n), path.join(OUT, n)); files[`${kind}.${ext}`] = size(at("open", n)); }
  for (const [kind, ext] of [["teacher", "docx"], ["teacher", "pdf"], ["notes", "pdf"], ["answers", "pdf"], ["plan", "pdf"]]) { const n = `${u.id}-${kind}.${ext}`; if (["answers", "plan"].includes(kind) && !fs.existsSync(at("teach", n))) continue; const plain = new Uint8Array(fs.readFileSync(at("teach", n))), shut = await sealWith(secret, plain); if (Buffer.compare(Buffer.from(await openWith(secret, shut)), Buffer.from(plain))) throw new Error(n); fs.writeFileSync(path.join(OUT, "t", `${n}.enc`), shut); teach[`${kind}.${ext}`] = plain.length; }
  fs.copyFileSync(at("cover", `${u.id}.webp`), path.join(OUT, `${u.id}.webp`));
  const lessons = slides.flatMap((s, i) => (/^[sd]\d+$/.test(s.id) ? [{ title: s.title.replace(/^\d+\.\s+/, ""), page: i + 1 }] : []));
  const deck = fs.existsSync(at("layout", `${u.id}.json`));
  if (deck) await writeDeck(u.id, json(at("layout", `${u.id}.json`)), json(at("info", `${u.id}.json`)), secret);
  index[u.id] = { slides: slides.length, lessons, files, teach, ...(deck && { deck }) };
}
fs.writeFileSync(INDEX, JSON.stringify(Object.fromEntries(UNITS.filter((u) => index[u.id]).map((u) => [u.id, index[u.id]])), null, 1) + "\n");
const shut = await lock({ secret: Buffer.from(secret).toString("base64"), decks }, pass); fs.writeFileSync(path.join(OUT, "key.enc"), shut);
if ((await unlock(shut, pass))?.decks["econ-1"] !== decks["econ-1"] || !decks["econ-1"]) throw new Error("the key does not open again");
console.log(`${UNITS.length} units, ${Object.values(index).reduce((n, u) => n + u.slides, 0)} slides`);
