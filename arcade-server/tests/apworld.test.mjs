// AP World: the way a unit is written, the locked bank, packets, the paper and the study guides.
// The real questions are not in this repository in plain text, so these tests use a made-up bank; with .apworld/pass or APWORLD_PASS the real one is checked as well.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { DISCLAIMER, REASONS, SKILLS, topicIds, topicName, UNITS } from "../../lib/apworld/course.mjs";
import { faults, parseUnit } from "../../lib/apworld/parse.mjs";
import { lock, plainPass, unlock } from "../../lib/apworld/lock.mjs";
import { chooseItems, chooseSets, fillPlan, keyOf, nameOf, readPlan, stock, swapPick, version } from "../../lib/apworld/packet.mjs";
import { columns, cuts } from "../../lib/apworld/sheetpdf.ts";
import { bubbles, esc, guideHtml, packetHtml } from "../../lib/apworld/paper.mjs";
import { GUIDES, guideFaults, guideOf, topicOf } from "../../lib/apworld/guide.mjs";
import { ART } from "../../lib/apworld/art.mjs";
import { PICTURES } from "../../lib/apworld/pictures.mjs";
import { chartSvg } from "../../lib/apworld/draw.mjs";
import { countOf } from "../../lib/apworld/bank.mjs";
import { join, split } from "../../lib/apworld/key.mjs";
import { stampOf } from "../../lib/apworld/stamp.mjs";

const ROOT = path.resolve(import.meta.dirname, "../.."), MARK = "SECRETWHY";
const whole = UNITS.map((u) => { const ts = u.topics.map((_, i) => `${u.n}.${i + 1}`), t = (i) => ts[i % ts.length], src = (id) => ({ id, kind: "text", title: `Writer ${id}`, book: "A book", text: `Words of ${id}`, gloss: [["vex", "annoy"]] });
  return { unit: u.n,
    sets: Array.from({ length: 24 }, (_, i) => { const id = `${u.n}.${String(i + 1).padStart(2, "0")}`; return { id, source: src(id), questions: Array.from({ length: 3 + (i % 2) }, (_, k) => ({ id: `${id}.${k + 1}`, topic: t(i), skill: "CLM", stem: `Question ${id}.${k + 1}?`, right: { text: `right ${id}.${k + 1}`, why: `${MARK} yes` }, wrong: [1, 2, 3].map((w) => ({ text: `wrong${w} ${id}.${k + 1}`, why: `${MARK} no` })) })) }; }),
    saq: Array.from({ length: 12 }, (_, i) => ({ id: `S${u.n}.${i + 1}`, topics: [t(i)], about: "x", source: i % 2 ? src(`S${u.n}.${i + 1}s`) : null, parts: ["A", "B", "C"].map((letter) => ({ letter, ask: `Do ${letter} of S${u.n}.${i + 1}`, earns: [MARK, MARK] })), full: [MARK, MARK, MARK], weak: { text: [MARK, "b", "c"], why: MARK } })),
    leq: Array.from({ length: 12 }, (_, i) => ({ id: `L${u.n}.${i + 1}`, topics: [t(i)], reason: "CAUS", ask: `Essay L${u.n}.${i + 1}`, context: MARK, thesis: MARK, weak: { text: MARK, why: MARK }, evidence: [MARK], reasoning: MARK, complex: MARK, model: [MARK] })),
    dbq: Array.from({ length: 2 }, (_, i) => ({ id: `D${u.n}.${i + 1}`, topics: ts, reason: "CAUS", ask: `Weigh D${u.n}.${i + 1}`, context: MARK, thesis: MARK, outside: [MARK], groups: MARK, complex: MARK, model: [MARK], docs: Array.from({ length: i ? 6 : 7 }, (_, k) => ({ ...src(`D${u.n}.${i + 1}${k}`), use: MARK, who: MARK })) })) }; });
const unit = (n) => topicIds.filter((t) => t.startsWith(`${n}.`)), ask = (o) => ({ title: "A test", topics: topicIds, seed: "abc", two: true, bubble: true, words: true, lines: true, ...o, count: { mcq: 0, saq: 0, dbq: 0, leq: 0, ...o.count } });
const secret = process.env.APWORLD_PASS ?? (fs.existsSync(path.join(ROOT, ".apworld/pass")) ? fs.readFileSync(path.join(ROOT, ".apworld/pass"), "utf8").trim() : "");
const orders = (units) => Object.fromEntries(units.flatMap((u) => u.sets.flatMap((s) => s.questions)).map((q, i) => [q.id, [[0, 1, 2, 3], [2, 0, 3, 1], [3, 1, 0, 2], [1, 3, 2, 0]][i % 4]])), parted = split(whole, orders(whole)), made = join(parted.open, parted.key);
const printed = JSON.parse(fs.readFileSync(path.join(ROOT, "public/apworld/bank.json"), "utf8")).units, key = secret ? await unlock(fs.readFileSync(path.join(ROOT, "public/apworld/key.enc")), secret) : null, real = key ? join(printed, key) : null, banks = real ? [["made-up", made], ["real", real]] : [["made-up", made]];

test("the course has nine units and 71 topics", () => { assert.equal(UNITS.length, 9); assert.equal(topicIds.length, 71); assert.equal(topicName("2.2"), "The Mongol Empire and the Making of the Modern World"); assert.match(DISCLAIMER, /College Board/); });

test("a written unit is read, and what is wrong with it is said", () => {
  const good = `@@ 1.01 | text | A traveler, 1300 | A book | G:1\n<< one ... two\n^^ vex: annoy\n${[1, 2, 3].map((n) => `?? 1.1 CLM Question ${n}?\n+ yes ${n} || because it is so\n- no a${n} || because it is not\n- no b${n} || because it is not\n- no c${n} || because it is not`).join("\n")}`, u = parseUnit(good, 1);
  assert.equal(u.sets[0].questions.length, 3); assert.equal(u.sets[0].questions[0].right.text, "yes 1"); assert.deepEqual(faults(u, unit(1)), []);
  assert.match(faults(parseUnit(good.replace("- no c1 || because it is not\n", ""), 1), unit(1)).join(), /three wrong/); assert.match(faults(parseUnit(good.replace("no c2", "yes 2"), 1), unit(1)).join(), /the same/); assert.match(faults(parseUnit(good.replaceAll("1.1 CLM", "1.99 CLM"), 1), unit(1)).join(), /no topic/);
  assert.match(faults(parseUnit(good.replace("| text |", "| practice |"), 1), unit(1)).join(), /written for practice/); assert.throws(() => parseUnit(good.replace(" || because it is so", ""), 1), /no reason/);
});

test("the lock opens with the words, however they are typed, and with nothing else", async () => {
  const b = await lock({ a: [1, "two"] }, "north-legume"); assert.deepEqual(await unlock(b, "  North legume "), { a: [1, "two"] }); assert.equal(await unlock(b, "north-legumes"), null); b[40] ^= 1; assert.equal(await unlock(b, "north-legume"), null); assert.equal(plainPass("A  b-C"), "a-b-c");
});

test("no answers or teacher words are in the repository in plain text", () => {
  const list = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "--", "content", "lib/apworld", "public/apworld", "components/apworld", "app/apworld", ".apworld"], { cwd: ROOT }).toString().trim().split("\n");
  assert.ok(!list.some((f) => f.startsWith(".apworld/")), "the working folder is not kept");
  for (const f of list.filter((x) => x.endsWith(".enc"))) { const b = fs.readFileSync(path.join(ROOT, f)); assert.ok(!/passage|\?\? /.test(b.toString("latin1")), f); }
  if (secret) for (const f of execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: ROOT, maxBuffer: 1e8 }).toString().trim().split("\n").filter((x) => /\.(m?[jt]sx?|md|css|json|txt|html)$/.test(x) && fs.existsSync(path.join(ROOT, x)))) { const t = fs.readFileSync(path.join(ROOT, f), "utf8"); assert.ok(!t.includes(secret), `the teacher words are in ${f}`); }
});

for (const [name, units] of banks) {
  test(`${name} bank: a packet has as many questions as were asked for`, () => {
    for (const [topics, mcq] of [[unit(1), 30], [unit(3), 10], [topicIds, 55], [["2.2"], 6], [[...unit(4), ...unit(7)], 40]]) for (const seed of ["a", "b", "c"]) { const s = chooseSets(units.flatMap((u) => u.sets), topics, mcq, seed), n = s.reduce((a, x) => a + x.qs.length, 0); assert.ok(Math.abs(n - Math.min(mcq, stock(units, topics).mcq)) <= 0, `${topics.length} topics, ${mcq} asked, ${n} given`); assert.equal(new Set(s.map((x) => x.id)).size, s.length); const all = new Map(units.flatMap((u) => u.sets.flatMap((x) => x.questions.map((q) => [q.id, q.topic])))); assert.ok(s.every((x) => x.qs.every((q) => topics.includes(all.get(q))))); }
  });
  test(`${name} bank: the same seed gives the same packet, and what was printed can be left out`, () => {
    const a = ask({ topics: unit(5), count: { mcq: 20, saq: 2, leq: 2, dbq: 1 } }), p = fillPlan(units, a); assert.deepEqual(fillPlan(units, a), p); assert.notDeepEqual(fillPlan(units, { ...a, seed: "zzz" }).sets, p.sets);
    const skip = new Set([...p.sets.map((s) => s.id), ...p.saq, ...p.leq]), q = fillPlan(units, a, skip); assert.ok(q.sets.every((s) => !skip.has(s.id)) && q.saq.every((x) => !skip.has(x)) && q.leq.every((x) => !skip.has(x)));
    const w = swapPick(units, p, "sets", p.sets[0].id, 1); assert.notEqual(w.sets[0].id, p.sets[0].id); assert.deepEqual(w.sets.slice(1), p.sets.slice(1)); const e = swapPick(units, p, "leq", p.leq[0], 1); assert.ok(!p.leq.includes(e.leq[0]) && e.leq[1] === p.leq[1]);
  });
  test(`${name} bank: versions A and B ask the same, and each letter in the key is the right answer`, () => {
    const p = fillPlan(units, ask({ count: { mcq: 55 } })), { sets } = readPlan(units, p), a = version(sets, p.seed, "A"), b = version(sets, p.seed, "B"), right = new Map(sets.flatMap((s) => s.questions.map((q) => [q.id, q.choices[q.right]]))), ids = (v) => v.flatMap((s) => s.questions.map((q) => q.id));
    assert.deepEqual([...ids(a)].sort(), [...ids(b)].sort()); assert.notDeepEqual(ids(a), ids(b));
    for (const v of [a, b]) { const qs = v.flatMap((s) => s.questions); assert.deepEqual(qs.map((q) => q.n), qs.map((_, i) => i + 1)); for (const q of qs) { assert.equal(q.answers.length, 4); assert.equal(q.answers["ABCD".indexOf(q.key)].text, right.get(q.id)); } const k = keyOf(v).map((x) => x.key); for (const l of "ABCD") { const n = k.filter((x) => x === l).length; assert.ok(n >= 5 && n <= 24, `${l} is right ${n} times of 55`); } }
    const bare = version(readPlan(units.map((u) => ({ ...u, sets: u.sets.map((s) => ({ ...s, questions: s.questions.map((q) => ({ ...q, why: undefined, right: undefined })) })) })), p).sets, p.seed, "B"); assert.deepEqual(bare.flatMap((s) => s.questions.map((q) => q.answers.map((x) => x.text))), b.flatMap((s) => s.questions.map((q) => q.answers.map((x) => x.text))), "a sheet made without the key has its answers in the same places");
  });
  test(`${name} bank: nothing on the students' paper gives an answer away`, () => {
    const p = fillPlan(units, ask({ topics: [...unit(1), ...unit(2)], count: { mcq: 30, saq: 3, leq: 3, dbq: 1 } })), r = packetHtml(units, p), got = readPlan(units, p);
    const hidden = [...got.sets.flatMap((s) => s.questions.flatMap((q) => q.why)), ...got.saq.flatMap((x) => [...x.parts.flatMap((y) => y.earns), ...x.full]), ...got.leq.flatMap((x) => [x.thesis, x.context, ...x.evidence]), ...got.dbq.flatMap((x) => [x.thesis, x.context, x.groups, ...x.docs.flatMap((d) => [d.use, d.who])])].filter((x) => x.length > 8);
    const shown = [...[...got.saq.map((x) => x.source).filter(Boolean), ...got.dbq.flatMap((x) => x.docs)].map((s) => s.text ?? ""), ...got.leq.map((x) => x.ask), ...got.saq.flatMap((x) => x.parts.map((y) => y.ask)), ...got.sets.flatMap((s) => [s.source.text ?? "", ...s.questions.flatMap((q) => [q.stem, ...q.choices])])].map(esc).join("\n"); for (const h of hidden.map(esc)) assert.ok(shown.includes(h) || !r.student.includes(h), `on the students' paper: ${h}`);
    for (const h of hidden.map(esc)) assert.ok(r.key.includes(h), `not in the key: ${h}`); assert.ok(!/p-(rubric|kone|kq|kset|on)[" ]/.test(r.student)); assert.equal((r.student.match(/class="p-stem"/g) ?? []).length, 60); assert.ok(r.student.includes("Version A") && r.student.includes("Version B") && r.student.includes("College Board"));
    assert.ok(!packetHtml(units, { ...p, two: false }).student.includes("Version B")); assert.ok(!packetHtml(units, { ...p, bubble: false }).student.includes("p-bubble"));
  });
}

test("the open part holds no answer, no reason and no rubric, and both parts fit together again", () => {
  assert.ok(!JSON.stringify(parted.open).includes(MARK)); assert.equal(packetHtml(parted.open, fillPlan(parted.open, ask({ count: { mcq: 10, saq: 1, leq: 1, dbq: 1 } }))).key, "");
  const a = made[2].sets[3].questions[1], b = whole[2].sets[3].questions[1]; assert.equal(a.choices[a.right], b.right.text); assert.deepEqual([...a.choices].sort(), [b.right, ...b.wrong].map((x) => x.text).sort()); assert.throws(() => split(whole, {}), /no order/);
  const names = new Set(); JSON.stringify(printed, (k, v) => { names.add(k); return v; }); for (const k of ["right", "wrong", "why", "earns", "full", "weak", "thesis", "context", "evidence", "reasoning", "complex", "model", "outside", "groups", "use", "who"]) assert.ok(!names.has(k), `${k} is in the open file`);
});
test("every document question has six or seven documents, and never only text", () => {
  const all = printed.flatMap((u) => u.dbq); assert.equal(all.length, 22); let maps = 0;
  for (const x of all) {
    assert.ok(x.docs.length === 6 || x.docs.length === 7, `${x.id}: ${x.docs.length} documents`); const seen = x.docs.filter((d) => !d.text); assert.ok(seen.length, `${x.id} has only text`); if (seen.some((d) => d.kind === "map")) maps++;
    for (const d of seen) { assert.ok(d.svg || d.rows || (d.img && d.alt?.length > 40), `${d.id} shows nothing, or does not say what it shows`); if (d.img) assert.ok(fs.existsSync(path.join(ROOT, "public", d.img.src)), d.img.src); }
  }
  assert.ok(maps >= 4, `${maps} with a map`);
  const written = (n, kind) => parseUnit(`== DBQ D1.09 | 1.1 | CAUS\n${[..."PCTOGXM"].map((k) => `${k}: words`).join("\n").replace("\nG:", `\n${Array.from({ length: n }, (_, i) => `@@ D1.09${"abcdefgh"[i]} | ${i ? "text" : kind} | Writer | Book | G:1\n<< a ... b\nH: use\nS: why`).join("\n")}\nG:`)}`, 1), say = (n, kind) => faults(written(n, kind), unit(1)).join();
  for (const n of [5, 8]) assert.match(say(n, "image"), /instead of six or seven/); for (const n of [6, 7]) assert.doesNotMatch(say(n, "image"), /six or seven|needs a picture/); assert.match(say(7, "text"), /needs a picture/);
});
test("a packet with only writing starts on its first question, with the name line and the legal line once", () => {
  for (const count of [{ dbq: 1 }, { leq: 3 }, { saq: 2 }, { mcq: 10 }]) { const h = packetHtml(made, fillPlan(made, ask({ two: false, count }))), n = (s, w) => s.split(w).length - 1; for (const w of ['class="p-names"', "registered trademark"]) assert.equal(n(h.student, w), count.mcq && w.includes("names") ? 2 : 1, `${JSON.stringify(count)} ${w}`); if (!count.mcq) { assert.equal(n(h.student, "<section"), count.saq ?? 1); assert.equal(n(h.key, "For the teacher"), 1); } }
});
test("an answer sheet has a row of four for every question", () => { const h = bubbles(55), k = bubbles(55, Array(55).fill("B")); assert.equal((h.match(/>[ABCD]</g) ?? []).length, 220); assert.ok(!/class="on"/.test(h)); assert.equal((k.match(/class="on"/g) ?? []).length, 55); });
test("choosing essays does not repeat, and stops when there are no more", () => { const all = made.flatMap((u) => u.leq); assert.equal(new Set(chooseItems(all, unit(2), 12, "x")).size, 12); assert.equal(chooseItems(all, unit(2), 40, "x").length, 12); assert.deepEqual(chooseItems(all, unit(2), 0, "x"), []); });
test("a packet names itself", () => { assert.equal(nameOf(unit(3), "test"), "Unit 3 test"); assert.equal(nameOf([...unit(1), ...unit(2)], "quiz"), "Units 1–2 quiz"); assert.equal(nameOf([...unit(1), ...unit(4)], "quiz"), "Units 1 and 4 quiz"); assert.equal(nameOf(["2.2"], "quiz"), "Topic 2.2 quiz"); assert.equal(nameOf(topicIds, "exam"), "AP World exam"); });

test("study guides: every topic is there and complete", () => {
  assert.deepEqual(guideFaults(), []); assert.equal(GUIDES.length, 9);
  for (const id of topicIds) { const t = topicOf(id); assert.ok(t && t.name === topicName(id) && t.tell.length === 3 && t.terms.length >= 6 && t.facts.length >= 3 && t.mc.length === 4 && t.sa.parts.length === 3, id); }
  assert.equal(topicOf("1.99"), null); assert.equal(guideOf(12), null); const h = guideHtml(unit(2)); assert.equal((h.match(/<article/g) ?? []).length, unit(2).length + 1); assert.ok(!/undefined|NaN|\[object/.test(h));
});
test("study guides are plain to read", () => {
  const words = GUIDES.flatMap((g) => g.topics.flatMap((t) => [t.open, ...t.tell.map((x) => x.text), t.short])).join(" "), sentences = words.split(/(?<=[.!?]"?)\s+/), long = sentences.filter((s) => s.split(/\s+/).length > 34); assert.deepEqual(long, []);
  const mean = words.split(/\s+/).length / sentences.length; assert.ok(mean < 17, `${mean.toFixed(1)} words to a sentence`);
});
test("a topic can be understood by somebody who knows nothing about it", () => {
  for (const id of topicIds) {
    const t = topicOf(id), story = [t.open, ...t.tell.map((x) => x.text)], count = (s) => s.split(/\s+/).length, all = story.join(" ");
    assert.ok(count(t.open) >= 30 && count(t.short) >= 20, `${id}: opens slowly and ends with the answer`); assert.ok(count(all) >= 260, `${id}: ${count(all)} words are too few to explain it`);
    for (const s of story) assert.equal((s.match(/\*/g) ?? []).length % 2, 0, `${id}: a star without its partner`); assert.ok(!/\*/.test(t.short + t.ask), id); assert.ok((all.match(/\*[^*]+\*/g) ?? []).length >= 2, `${id}: new words are marked where they are explained`);
    const h = guideHtml([id], false); assert.ok(!h.includes("*"), id); assert.ok(h.includes(esc(t.short)), id);
  }
});
test("every topic has a picture and a map or chart, with words for whoever can't see them", () => {
  for (const id of topicIds) for (const x of [PICTURES[id], ART[id]]) { assert.ok(x?.w > 100 && x.h > 100 && x.alt.length > 20, id); assert.ok(fs.statSync(path.join(ROOT, "public", x.src)).size > 1000, x.src); } assert.ok(topicIds.every((id) => PICTURES[id].credit.length > 10));
});
test("maps and charts have no colour, so that a copier can print them", () => {
  for (const id of topicIds) { const svg = fs.readFileSync(path.join(ROOT, "public", ART[id].src), "utf8").replace(/base64,[A-Za-z0-9+/=]+/g, ""); assert.ok(!/undefined|NaN|<pattern/.test(svg), id); for (const [, v] of svg.matchAll(/(?:fill|stroke|color)(?:=|:)"?([^";}>\s]+)/g)) { const h = /^#([0-9a-f]{3,8})$/i.exec(v)?.[1], p = h && (h.length < 6 ? [...h.slice(0, 3)] : h.slice(0, 6).match(/../g)); assert.ok(p ? p.every((c) => c === p[0]) : /^(none|white|black|url\(#[^)]*\)|currentColor)$/.test(v), `${id}: ${v}`); } }
});
test("the length of an answer in the guides does not give it away", () => {
  const qs = GUIDES.flatMap((g) => g.topics.flatMap((t) => t.mc)), place = [0, 0, 0, 0]; for (const q of qs) { place[q.choices.filter((c, i) => i !== q.right && c.length >= q.choices[q.right].length).length]++; assert.ok(q.why.length > 15 && q.stem.length > 15, q.stem); }
  assert.equal(qs.length, 284); place.forEach((n, i) => assert.ok(n / qs.length > 0.1 && n / qs.length < 0.45, `place ${i + 1} by length: ${n}`)); for (const i of [0, 1, 2, 3]) assert.equal(qs.filter((q) => q.right === i).length, 71);
});
test("a topic prints on two sides, with its answers upside down at the end", () => {
  const h = guideHtml(["2.2"], false); assert.equal((h.match(/class="p-leaf/g) ?? []).length, 2); assert.equal((h.match(/<img /g) ?? []).length, 2); const t = topicOf("2.2"), foot = h.slice(h.indexOf("p-flip")); for (const q of t.mc) { assert.ok(foot.includes(esc(q.why))); assert.ok(!h.slice(0, h.indexOf("p-flip")).includes(esc(q.why))); }
});
test("the finished PDF files hold the words of today", () => {
  const made = JSON.parse(fs.readFileSync(path.join(ROOT, "public/apworld/pdf/made.json"), "utf8")); for (const u of UNITS) { assert.equal(made[u.n], stampOf(u.n), `unit ${u.n}: run node scripts/apworld-files.mjs`); assert.equal(fs.readFileSync(path.join(ROOT, `public/apworld/pdf/unit-${u.n}.pdf`)).subarray(0, 5).toString(), "%PDF-"); }
});
test("every size on the paper is counted from one length, so that Safari can draw it to fit its own page", () => {
  const css = fs.readFileSync(path.join(ROOT, "app/apworld/paper.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/@page\{[^}]*\}/, "").replace("--p:1pt", ""); assert.deepEqual(css.match(/(?<![\w#.-])\d*\.?\d+(?:pt|in|cm|mm)\b/g), null); const safari = css.slice(css.indexOf("@supports (font:-apple-system-body)")); assert.match(safari, /container-type:inline-size/); assert.match(safari, /--p:calc\(100cqi\//);
  assert.match(css, /\.p-duo \.p-qs\{columns:auto\}/); assert.equal((guideHtml(["2.2"], false).match(/<ol class="p-qs"/g) ?? []).length, 2);
});
test("a chart names its axis, its places and its amounts", () => { const svg = chartSvg({ bars: [["Here", 1], ["There", 2]], max: 2, unit: "Millions" }, "Two places", "t"); assert.ok(svg.includes("<svg") && !/NaN|undefined/.test(svg)); for (const x of ["Here", "There", "Millions", "Two places"]) assert.ok(svg.includes(x), x); });

test("the real bank is whole", { skip: !real && "no teacher words here" }, () => {
  assert.deepEqual(countOf(real), { mcq: 1000, sets: 276, saq: 108, leq: 108, dbq: 22 });
  for (const t of topicIds) assert.ok(stock(real, [t]).mcq >= 4, `${t}: ${stock(real, [t]).mcq} questions`); for (const u of UNITS) { const s = stock(real, unit(u.n)); assert.ok(s.saq >= 12 && s.leq >= 12 && s.dbq >= 2, `unit ${u.n}`); }
  const qs = real.flatMap((u) => u.sets.flatMap((s) => s.questions)), n = qs.filter((q) => q.choices.every((c, i) => i === q.right || c.length < q.choices[q.right].length)).length / qs.length; for (const i of [0, 1, 2, 3]) { const k = qs.filter((q) => q.right === i).length; assert.ok(k > 200 && k < 300, `the right answer stands in place ${i + 1} ${k} times`); }
  const shown = JSON.stringify(printed); for (const u of real) for (const h of [...u.sets.flatMap((s) => s.questions.flatMap((q) => q.why)), ...u.saq.flatMap((x) => x.full), ...u.leq.map((x) => x.thesis), ...u.dbq.map((x) => x.groups)]) if (h.length > 40) assert.ok(!shown.includes(JSON.stringify(h).slice(1, -1)), `open to all: ${h}`); assert.ok(n < 0.4, `the longest answer is right ${(n * 100).toFixed(0)}% of the time`);
  assert.equal(new Set(qs.map((q) => q.id)).size, 1000); assert.ok(qs.every((q) => SKILLS[q.skill])); assert.ok(real.every((u) => [...u.leq, ...u.dbq].every((x) => REASONS[x.reason]))); assert.ok(!/undefined|NaN|\[object/.test(packetHtml(real, fillPlan(real, ask({ count: stock(real, topicIds) }))).student));
  for (const u of real) for (const s of [...u.sets.map((x) => x.source), ...u.saq.map((x) => x.source).filter(Boolean), ...u.dbq.flatMap((x) => x.docs)]) { assert.ok(s.text?.length || s.rows || s.img || s.svg, `${s.id} has something to look at`); if (s.img) assert.ok(fs.existsSync(path.join(ROOT, "public", s.img.src)) && s.alt, s.id); if (s.kind === "practice") assert.match(s.title, /written for (this|practice)/i, s.id); else assert.ok(s.book || s.kind !== "text", `${s.id} says where it is from`); }
});

test("Save as PDF: pages end between things, and questions fill two columns", () => {
  const b = (top, bottom) => ({ top, bottom });
  assert.deepEqual(cuts(250, 100, [b(0, 60), b(60, 120), b(130, 200), b(200, 250)], []), [b(0, 60), b(60, 130), b(130, 200), b(200, 250)]);
  assert.deepEqual(cuts(90, 100, [b(0, 30), b(40, 90)], [40]), [b(0, 40), b(40, 90)], "a part starts on a page of its own");
  const long = cuts(350, 100, [b(0, 350)], []); assert.equal(long.length, 4, "what is taller than a page is cut"); assert.equal(long.at(-1).bottom, 350);
  assert.deepEqual(columns([10, 10, 10], 100), { n: 3, left: 2 }); assert.deepEqual(columns([10, 10, 10, 10], 100), { n: 4, left: 2 }); assert.deepEqual(columns([30, 10, 10, 10], 100), { n: 4, left: 1 }); assert.deepEqual(columns([10, 10, 10], 10), { n: 2, left: 1 }); assert.equal(columns([50], 10).n, 0);
  // A letter the font does not have is drawn as a small picture, which can't be searched. Hanken has no ḥ; nothing else may be missing.
  const faces = JSON.parse(fs.readFileSync(path.join(ROOT, "public/fonts/apworld/pdf/faces.json"), "utf8")), want = [...JSON.stringify(printed).normalize("NFC")].filter((c) => c > " "); for (const [n, f] of Object.entries(faces)) { assert.ok(fs.existsSync(path.join(ROOT, "public/fonts/apworld/pdf", f.file))); for (const c of new Set(want)) assert.ok(f.map[c.codePointAt(0)] !== undefined || (c === "ḥ" && n.startsWith("sans")), `${n} has no ${c}`); }
});
