// Puts the sets of /materials on the site: node scripts/materials-sets.mjs <folder> [set id ...]
// The folder holds open/ (files for everybody), teach/ (locked with the key that is already in key.enc), cover/<set id>.webp and starters-lessons.json.
// The words of the starters are kept, locked, in content/starters.enc; `node scripts/materials-sets.mjs --words` puts them back into .apworld/starters.
import fs from "node:fs"; import path from "node:path"; import { unlock } from "../lib/apworld/lock.mjs"; import { SETS } from "../lib/materials/catalog.mjs"; import { sealWith, openWith } from "../lib/materials/seal.mjs";
const ROOT = path.resolve(import.meta.dirname, ".."), OUT = path.join(ROOT, "public/materials"), PASS = path.join(ROOT, ".apworld/pass"), WORDS = path.join(ROOT, ".apworld/starters"), KEPT = path.join(ROOT, "content/starters.enc"), LIST = path.join(ROOT, "lib/materials/sets.json");
const pass = (process.env.APWORLD_PASS ?? (fs.existsSync(PASS) ? fs.readFileSync(PASS, "utf8") : "")).trim(), key = pass && (await unlock(new Uint8Array(fs.readFileSync(path.join(OUT, "key.enc"))), pass)); if (!key) { console.error("The teacher words are missing or do not open key.enc"); process.exit(1); }
const secret = new Uint8Array(Buffer.from(key.secret, "base64")), [from, ...only] = process.argv.slice(2);
if (from === "--words") { const all = JSON.parse(new TextDecoder().decode(await openWith(secret, fs.readFileSync(KEPT)))); fs.mkdirSync(WORDS, { recursive: true }); for (const [f, t] of Object.entries(all)) fs.writeFileSync(path.join(WORDS, f), t); console.log(Object.keys(all).join(", ")); process.exit(); }
if (!from || only.some((id) => !SETS.some((s) => s.id === id))) { console.error("Which folder, and which sets?"); process.exit(1); }
const was = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, "utf8")) : { open: {}, teach: {}, lessons: {} }, now = { open: { ...was.open }, teach: { ...was.teach }, lessons: { ...was.lessons } }; fs.mkdirSync(path.join(OUT, "x"), { recursive: true });
for (const s of SETS.filter((x) => !only.length || only.includes(x.id))) {
  for (const [f] of s.open.flatMap((r) => r.files)) { fs.copyFileSync(path.join(from, "open", f), path.join(OUT, "x", f)); now.open[f] = fs.statSync(path.join(OUT, "x", f)).size; }
  for (const [f] of (s.teach ?? []).flatMap((r) => r.files)) { const plain = new Uint8Array(fs.readFileSync(path.join(from, "teach", f))), shut = await sealWith(secret, plain); if (Buffer.compare(Buffer.from(await openWith(secret, shut)), Buffer.from(plain))) throw new Error(f); fs.writeFileSync(path.join(OUT, "t", `x-${f}.enc`), shut); now.teach[f] = plain.length; }
  fs.copyFileSync(path.join(from, "cover", `${s.id}.webp`), path.join(OUT, `${s.id}.webp`));
  if (s.slides) now.lessons[s.id] = JSON.parse(fs.readFileSync(path.join(from, "starters-lessons.json"), "utf8"))[s.course];
}
if (fs.existsSync(WORDS)) fs.writeFileSync(KEPT, await sealWith(secret, new TextEncoder().encode(JSON.stringify(Object.fromEntries(fs.readdirSync(WORDS).filter((f) => f.endsWith(".txt")).map((f) => [f, fs.readFileSync(path.join(WORDS, f), "utf8")]))))));
const live = (side) => new Set(SETS.flatMap((s) => (s[side] ?? []).flatMap((r) => r.files.map(([f]) => f)))); for (const side of ["open", "teach"]) { const ok = live(side); now[side] = Object.fromEntries(Object.entries(now[side]).filter(([f]) => ok.has(f))); }
fs.writeFileSync(LIST, JSON.stringify(now, null, 1) + "\n"); console.log(`${SETS.length} sets, ${Object.keys(now.open).length} open files, ${Object.keys(now.teach).length} locked`);
