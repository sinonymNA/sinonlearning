// The Economics questions, from the written lines to the files the site serves.
//
//   node scripts/econprint-build.mjs --keep     lock the written questions into content/econprint.enc (safe to commit)
//   node scripts/econprint-build.mjs --open     put them back into .econprint/ from that file
//   node scripts/econprint-build.mjs            check every question and build public/econprint/bank.json (questions) and key.enc (answers, locked)
//
// The words that open the key are the teacher words of the AP World print room, from ECONPRINT_PASS or .econprint/pass.
// They are never committed: this repository is public, and the written questions hold the answers.
import { randomInt } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { countOf, join, listsOf, parse, split } from "../lib/econprint/bank.mjs";
import { lessonIds } from "../lib/econprint/course.mjs";
import { lock, unlock } from "../lib/apworld/lock.mjs";

const ROOT = path.resolve(import.meta.dirname, ".."), WORK = path.join(ROOT, ".econprint"), KEPT = path.join(ROOT, "content/econprint.enc"), ORDER = path.join(WORK, "order.json"), read = (f) => fs.readFileSync(f, "utf8");
const pass = (process.env.ECONPRINT_PASS ?? (fs.existsSync(path.join(WORK, "pass")) ? read(path.join(WORK, "pass")) : "")).trim(), arg = process.argv[2];
if (!pass) { console.error("No passphrase: set ECONPRINT_PASS or write it in .econprint/pass"); process.exit(1); }
const kept = () => Object.fromEntries(fs.readdirSync(WORK).filter((f) => /^(u\d\.txt|order\.json)$/.test(f)).sort().map((f) => [f, read(path.join(WORK, f))]));

if (arg === "--open") {
  const files = await unlock(fs.readFileSync(KEPT), pass); if (!files) { console.error("Those words do not open it."); process.exit(1); }
  fs.mkdirSync(WORK, { recursive: true });
  for (const [name, text] of Object.entries(files)) { const to = path.join(WORK, path.basename(name)), other = fs.existsSync(to) && read(to) !== text; if (other) console.log(`${name} is here already and differs: written beside it as ${name}.kept`); fs.writeFileSync(other ? `${to}.kept` : to, text); }
  console.log("opened", Object.keys(files).join(" ")); process.exit(0);
}
if (arg === "--keep") {
  fs.writeFileSync(KEPT, await lock(kept(), pass)); if (JSON.stringify(await unlock(fs.readFileSync(KEPT), pass)) !== JSON.stringify(kept())) throw new Error("it does not open again as it was");
  console.log("kept", Object.keys(kept()).join(" ")); process.exit(0);
}

const { questions, wrong } = parse([1, 2, 3, 4, 5, 6, 7].map((u) => read(path.join(WORK, `u${u}.txt`))).join("\n"));
for (const id of lessonIds) { const mine = questions.filter((q) => q.lesson === id), mc = mine.filter((q) => q.type === "mc").length; if (mc < 6 || mine.length - mc < 2) wrong.push(`${id}: ${mc} multiple choice and ${mine.length - mc} others`); }
if (wrong.length) { console.error(wrong.join("\n")); process.exit(1); }
// The order of the answers is drawn once by real chance and kept with the written questions. It never comes from anything public, or the open file would give the key away.
const order = fs.existsSync(ORDER) ? JSON.parse(read(ORDER)) : {};
const draw = (n) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
for (const q of questions) { const lists = listsOf(q), was = order[q.id]; if (was?.length === lists.length && was.every((o, i) => o.length === lists[i])) continue; order[q.id] = lists.map((n) => { let a = draw(n); while (q.type === "order" && a.every((x, i) => x === i)) a = draw(n); return a; }); }
fs.writeFileSync(ORDER, JSON.stringify(order));
const { open, key } = split(questions, order), OUT = path.join(ROOT, "public/econprint"), data = { questions: open, count: countOf(questions) };
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, "bank.json"), JSON.stringify(data)); fs.writeFileSync(path.join(OUT, "key.enc"), await lock(key, pass));
// Read it all back, and see that each answer still points at the words that were written as right.
const back = join(JSON.parse(read(path.join(OUT, "bank.json"))).questions, await unlock(fs.readFileSync(path.join(OUT, "key.enc")), pass));
back.forEach((q, i) => {
  const w = questions[i], ok = q.type === "mc" ? q.choices[q.ok[0]] === w.choices[0] : q.type === "select" ? q.ok.every((k) => w.good.some((g) => w.choices[g] === q.choices[k])) && q.ok.length === w.good.length : q.type === "match" ? q.left.every((_, k) => q.right[q.ok[k]] === w.right[k]) : q.type === "drag" ? q.ok.every((k, g) => q.bank[k] === w.bank[w.fits[g]]) : q.type === "drop" ? q.ok.every((k, g) => q.menus[g][k] === w.menus[g][0]) : q.type === "sort" ? q.items.every((x, k) => w.in[w.items.indexOf(x)] === q.ok[k]) : q.type === "order" ? q.items.every((x, k) => w.items[q.ok[k] - 1] === x) : q.type === "parts" ? q.parts.every((p, k) => p.choices[q.ok[k]] === w.parts[k].choices[0]) : q.ok.length === 1 && q.ok[0] < q.spots;
  if (!ok) throw new Error(`${q.id}: the key does not fit`);
});
console.log(JSON.stringify(data.count), "bank", (fs.statSync(path.join(OUT, "bank.json")).size / 1024).toFixed(0), "KB");
