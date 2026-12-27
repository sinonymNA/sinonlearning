import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { join, listsOf, parse, split } from "../../lib/econprint/bank.mjs";
import { BLUEPRINT, LESSONS, UNITS, lessonIds, pointsOf } from "../../lib/econprint/course.mjs";
import { allTypes, choose, fillPlan, stock, swap, totals, version } from "../../lib/econprint/packet.mjs";
import { answerOf, packetHtml } from "../../lib/econprint/paper.mjs";
import { unlock } from "../../lib/apworld/lock.mjs";

const bank = JSON.parse(fs.readFileSync("public/econprint/bank.json", "utf8")).questions, at = new Map(bank.map((q) => [q.id, q]));
const plan = (o = {}) => fillPlan(bank, { title: "A test", lessons: lessonIds, count: { mc: 31, tei: 7 }, mix: "test", types: allTypes, seed: "one", two: true, bubble: true, tight: true, big: false, ids: [], ...o });
// A made-up bank for what needs answers: the real ones are locked.
const written = `# 6.3
1 | Where do the lines cross? | At the right place | Left | Up | Down | They cross there.
2 select | Which are fruit? | +Apple | +Pear | Rock | Chair | Shoe | Two grow on trees.
2 match | Match them. | One = 1 | Two = 2 | Three = 3 | = 4 | They are numbers.
2 drag | Finish it. | A {cat} chases a {mouse}. | dog ; house | Cats do that.
2 drop | Choose. | Ice is {cold/hot} and fire is {hot/cold}. | Touch neither.
2 sort | Sort them. | Big: Whale ; House | Small: Ant ; Crumb | By size.
2 order | In order. | First | Second | Third | That is how it goes.
@sd ; spots=surplus,shortage,left
2 hot | Where is too much? | Above.
@table A / B ; 1 / 2 ; *3 / 4
2 hot | Which line? | The second.
@note A note.
3 parts | A story. | Part one? ; Yes ; No ; Maybe | Part two? ; Red ; Blue ; Green | Both.`;
const { questions: made, wrong } = parse(written), last = (n) => Array.from({ length: n }, (_, i) => (i + 1) % n), order = Object.fromEntries(made.map((q) => [q.id, listsOf(q).map(last)])), { open, key } = split(made, order), whole = join(open, key);

test("every kind of question is read, and its key points at the right words after the answers move", () => {
  assert.deepEqual(wrong, []); assert.equal(made.length, 10); const by = (t) => whole.find((q) => q.type === t);
  assert.equal(by("mc").choices[by("mc").ok[0]], "At the right place"); assert.deepEqual(by("select").ok.map((i) => by("select").choices[i]).sort(), ["Apple", "Pear"]); assert.deepEqual(by("match").left.map((_, i) => by("match").right[by("match").ok[i]]), ["1", "2", "3"]);
  assert.deepEqual(by("drag").ok.map((i) => by("drag").bank[i]), ["cat", "mouse"]); assert.equal(answerOf(by("drop")), "cold, hot"); assert.deepEqual(by("sort").items.filter((_, i) => by("sort").ok[i] === 0).sort(), ["House", "Whale"]);
  assert.deepEqual([...by("order").items].sort((a, b) => by("order").ok[by("order").items.indexOf(a)] - by("order").ok[by("order").items.indexOf(b)]), ["First", "Second", "Third"]); assert.deepEqual(by("parts").parts.map((p, i) => p.choices[by("parts").ok[i]]), ["Yes", "Red"]);
  assert.equal(answerOf(whole.filter((q) => q.type === "hot")[1]), "B");
  for (const bad of ["1 | No answers | why", "9 | x | a | b | c | d | w", "2 huh | x | a | b | w", "2 hot | No picture | w", "1 | Twice | a | b | c | w"]) assert.equal(parse(`# 1.1\n${bad}`).wrong.length, 1, bad);
});
test("the open questions say nothing about the answers", () => {
  const text = fs.readFileSync("public/econprint/bank.json", "utf8"); assert.ok(!/"(ok|why|good|fits|in|star|fig)":/.test(text)); assert.ok(!/spots=|"\*/.test(text));
  assert.ok(!/"(ok|why)":/.test(JSON.stringify(open))); for (const f of ["public/econprint/key.enc", "content/econprint.enc"]) assert.ok(!/scarcity|opportunity/i.test(fs.readFileSync(f, "latin1")), f);
  for (const q of bank) if (q.type === "drag") assert.ok(q.text.includes("{}") && !/\{[^}]/.test(q.text)); assert.match(fs.readFileSync(".gitignore", "utf8"), /^\/\.econprint\/$/m);
});
test("the bank: eight questions for each lesson, all kinds, nothing twice", () => {
  assert.equal(LESSONS.length, 70); assert.equal(bank.length, 560); for (const l of lessonIds) { const s = stock(bank, [l], allTypes); assert.deepEqual([s.mc, s.tei], [6, 2], l); }
  for (const t of allTypes) assert.ok(bank.filter((q) => q.type === t).length >= 10, t); assert.equal(new Set(bank.map((q) => JSON.stringify([q.stem, q.choices, q.svg, q.table, q.text, q.items, q.left]))).size, bank.length);
  for (const q of bank) { if (q.type === "mc") assert.equal(new Set(q.choices).size, 4, q.id); assert.ok(!/NaN|undefined|><\/text>/.test(JSON.stringify(q)), q.id); for (const s of (q.stem + (q.note ?? "")).split(/(?<=[.?!]) /)) assert.ok(s.split(" ").length <= 34, `${q.id}: ${s}`); }
});
test("a practice final is the blueprint: 31 and 7 questions, 78 points, 22, 46 and 10 by level", () => {
  for (let i = 0; i < 60; i++) { const qs = plan({ seed: `s${i}` }).ids.map((id) => at.get(id)), t = totals(qs); assert.deepEqual([t.mc, t.n - t.mc, t.points, t.dok[1], t.dok[2], t.dok[3]], [BLUEPRINT.mc, BLUEPRINT.tei, 78, 22, 46, 10]); assert.equal(Object.keys(t.unit).length, 7); assert.ok(new Set(qs.filter((q) => q.type !== "mc").map((q) => q.type)).size >= 4); assert.equal(new Set(qs.map((q) => q.id)).size, 38); }
});
test("choosing: the same seed gives the same test, a swap stays close, what was printed can be left out", () => {
  const a = plan(); assert.deepEqual(a.ids, plan().ids); assert.notDeepEqual(a.ids, plan({ seed: "two" }).ids); const id = a.ids[4], b = swap(bank, a, id, 0); assert.equal(b.ids.length, 38); assert.ok(!b.ids.includes(id)); assert.equal(b.ids.find((x) => !a.ids.includes(x)).split(".")[0], id.split(".")[0]);
  const skip = new Set(a.ids); assert.ok(!choose(bank, { ...a, seed: "x" }, skip).some((x) => skip.has(x)));
  for (const u of UNITS) { const p = plan({ lessons: u.lessons.map((l) => l.id), count: { mc: 25, tei: 5 }, seed: `u${u.n}` }); assert.equal(p.ids.length, 30); assert.ok(p.ids.every((x) => x.startsWith(`${u.n}.`))); }
  for (const mix of ["easy", "hard"]) { const t = totals(plan({ mix, count: { mc: 20, tei: 0 } }).ids.map((x) => at.get(x))); assert.equal(t.dok[mix === "easy" ? 3 : 1], 0, mix); }
});
test("versions A and B hold the same questions, and each key fits its own sheet", () => {
  const a = version(whole, "s", "A"), b = version(whole, "s", "B"); assert.deepEqual(a.mc.concat(a.tei).map((q) => q.id).sort(), b.mc.concat(b.tei).map((q) => q.id).sort());
  for (const v of [a, b]) for (const q of v.mc) assert.equal(q.choices[q.ok[0]], "At the right place"); for (const v of [a, b]) for (const q of v.tei.filter((x) => x.type === "select")) assert.deepEqual(q.ok.map((i) => q.choices[i]).sort(), ["Apple", "Pear"]);
});
test("the students' sheet is the same with the key open, and never holds a reason", () => {
  const p = { ...plan(), ids: whole.map((q) => q.id) }, shut = packetHtml(open, p), full = packetHtml(whole, p); assert.equal(shut.student, full.student); assert.equal(shut.key, ""); for (const q of made) { assert.ok(!full.student.includes(q.why), q.id); assert.ok(full.key.includes(q.why), q.id); }
  assert.ok([...full.student.matchAll(/ class="([^"]+)"/g)].every((m) => m[1].split(" ").every((c) => c.startsWith("p-")))); assert.equal(pointsOf(whole.find((q) => q.type === "parts")), 3);
});
test("the sheets' sizes hang on one length, as Safari needs", () => {
  const css = fs.readFileSync("app/econ/econ.css", "utf8").split("The Economics sheets")[1]; assert.ok(!/\d(pt|in|cm)\b/.test(css)); assert.ok(!/\dpx/.test(css.replace("max-width:640px", "")));
});
const pass = process.env.ECONPRINT_PASS ?? (fs.existsSync(".econprint/pass") ? fs.readFileSync(".econprint/pass", "utf8").trim() : "");
test("with the teacher words: every question has a key, and the longest answer is no clue", { skip: !pass && "no teacher words here" }, async () => {
  const k = await unlock(fs.readFileSync("public/econprint/key.enc"), pass), qs = join(bank, k), kept = await unlock(fs.readFileSync("content/econprint.enc"), pass); assert.ok(qs.every((q) => q.ok?.length && q.why)); const mc = qs.filter((q) => q.type === "mc");
  const long = mc.filter((q) => q.choices.every((c, i) => i === q.ok[0] || c.length < q.choices[q.ok[0]].length)).length / mc.length; assert.ok(long < 0.3, String(long)); for (let i = 0; i < 4; i++) { const n = mc.filter((q) => q.ok[0] === i).length / mc.length; assert.ok(n > 0.18 && n < 0.32, `${i}: ${n}`); }
  assert.equal(await unlock(fs.readFileSync("public/econprint/key.enc"), "wrong words"), null); const now = parse([1, 2, 3, 4, 5, 6, 7].map((u) => kept[`u${u}.txt`]).join("\n")).questions; assert.deepEqual(now.map((q) => [q.id, q.stem, q.why]), qs.map((q) => [q.id, q.stem, q.why]));
});
