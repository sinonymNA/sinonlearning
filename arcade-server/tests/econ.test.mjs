import test from "node:test";
import assert from "node:assert/strict";
import * as AB from "../abyss.mjs";
import { ECON_TOPICS } from "../data/themeMeta.mjs";
import { handleAbyss } from "../api.mjs";
import { MemoryStore } from "../store.mjs";
import { studentCtx } from "./helpers.mjs";

const bank = AB.THEME_PROMPTS.filter((p) => /^econ[1-7]$/.test(p.theme));
const byId = (id) => bank.find((p) => p.id === id);
const answers = (p) => AB.TIER_ORDER.flatMap((t) => p.tiers[t].map((e) => e.split("=")[0]));
const tierOf = (p, a) => AB.matchAnswer(p, a)?.tier ?? null;
const A = (c, body) => { c.now += 3000; return handleAbyss(c, body); };
const topicBank = (n) => bank.filter((p) => p.theme === `econ${n}`);

test("econ bank: exactly 100 prompts with stable ids econ-001..econ-100, in order, none missing", () => {
  assert.equal(bank.length, 100);
  assert.deepEqual(bank.map((p) => p.id).sort(), Array.from({ length: 100 }, (_, i) => `econ-${String(i + 1).padStart(3, "0")}`));
  assert.equal(new Set(bank.map((p) => p.id)).size, 100);
  assert.equal(new Set(bank.map((p) => p.prompt)).size, 100, "no duplicate prompts");
  assert.deepEqual(ECON_TOPICS.map((t) => topicBank(t.n).length), [14, 16, 14, 15, 14, 14, 13], "the brief's seven topic groups");
});

test("econ bank: every prompt has several valid answers, no empty entries, no duplicate canonical answers", () => {
  for (const p of bank) {
    const names = answers(p); assert.ok(names.length >= 4, `${p.id} has only ${names.length} answers`);
    const norms = names.map(AB.norm); assert.equal(new Set(norms).size, norms.length, `${p.id} has a duplicate canonical answer`);
    for (const n of names) assert.ok(AB.norm(n).length >= 2 && !/[~|]/.test(n), `${p.id}: bad entry "${n}"`);
    assert.ok(p.single && p.unit >= 1 && p.unit <= 7 && p.cat.startsWith(`Topic ${p.unit}`), `${p.id} carries its topic`);
  }
});

test("econ bank: open prompts are deep enough to have real rarity; small finite sets are kept, not padded", () => {
  const small = bank.filter((p) => answers(p).length < 12).map((p) => p.id);
  for (const id of ["econ-063", "econ-089", "econ-078"]) assert.ok(small.includes(id), `${id} stays a small finite set`);
  for (const p of bank.filter((p) => answers(p).length >= 18)) {
    assert.ok(p.tiers.pearl.length >= 1 && p.tiers.trench.length >= 2 && p.tiers.reef.length >= 3, `${p.id} has real depth`);
  }
  assert.ok(bank.filter((p) => answers(p).length >= 18).length >= 55, "most prompts are deep");
});

test("econ notes and explanations: every prompt has a short explanation, every note belongs to a real answer", () => {
  for (const p of bank) {
    assert.ok(p.why && p.why.length >= 40 && p.why.length <= 230, `${p.id} explanation length ${p.why?.length}`);
    for (const k of Object.keys(p.notes)) { assert.ok(answers(p).some((a) => AB.norm(a) === k), `${p.id}: stray note for ${k}`); assert.ok(p.notes[k].length >= 20 && p.notes[k].length <= 200, `${p.id} note length`); }
  }
  assert.ok(bank.reduce((n, p) => n + Object.keys(p.notes).length, 0) >= 12);
});

test("full course: seven prompts, one from EACH topic in course order, no repeats; reproducible per id; different ids vary", () => {
  const seen = new Set();
  for (let s = 0; s < 40; s++) {
    const ids = AB.themeIds("econ", `seed${s}`); assert.equal(ids.length, 7);
    assert.deepEqual(ids.map((id) => AB.getPrompt(id).unit), [1, 2, 3, 4, 5, 6, 7]); assert.equal(new Set(ids).size, 7);
    seen.add(ids.join()); assert.deepEqual(AB.themeIds("econ", `seed${s}`), ids);
  }
  assert.ok(seen.size > 20, "different runs draw different prompts");
  assert.equal(AB.themeLen("econ"), 7);
});

test("topic dives: seven distinct prompts, all from that topic", () => {
  for (const t of ECON_TOPICS) for (let s = 0; s < 10; s++) {
    const ids = AB.themeIds(`econ${t.n}`, `x${s}`); assert.equal(ids.length, 7); assert.equal(new Set(ids).size, 7);
    assert.ok(ids.every((id) => AB.getPrompt(id).unit === t.n));
  }
});

test("aliases count as the SAME answer: same canonical name, same tier, in every spelling", () => {
  const p = byId("econ-050");
  const a = AB.matchAnswer(p, "401(k)"), b = AB.matchAnswer(p, "401k"), c = AB.matchAnswer(p, " 401 K "); assert.ok(a && b && c);
  assert.equal(a.name, b.name); assert.equal(a.tier, b.tier); assert.equal(a.tier, c.tier);
  const ira = byId("econ-050"); assert.equal(tierOf(ira, "Roth IRA"), tierOf(ira, "roth")); assert.equal(AB.matchAnswer(byId("econ-052"), "Johnson & Johnson")?.name, "Johnson & Johnson");
  assert.equal(AB.matchAnswer(byId("econ-052"), "j&j")?.name, "Johnson & Johnson");
  assert.equal(tierOf(byId("econ-096"), "tariff"), tierOf(byId("econ-096"), "TARIFFS"), "plural and caps");
});

test("matching: plurals and punctuation work, but broad substring matching does NOT", () => {
  const p = byId("econ-096");
  assert.ok(AB.matchAnswer(p, "tariffs")); assert.ok(AB.matchAnswer(p, "Tariff!")); assert.ok(AB.matchAnswer(byId("econ-043"), "scholarships"));
  assert.equal(AB.matchAnswer(p, "not a tariff"), null); assert.equal(AB.matchAnswer(p, "tariff free"), null); assert.equal(AB.matchAnswer(p, "a tariff on steel"), null);
  assert.equal(AB.matchAnswer(byId("econ-017"), "tea party"), null); assert.equal(AB.matchAnswer(byId("econ-017"), "teacup"), null);
});

test("typos: a clear one-letter slip is accepted, an ambiguous or short one is not", () => {
  assert.equal(AB.matchAnswer(byId("econ-096"), "tarif")?.fuzzy, true);
  assert.equal(AB.matchAnswer(byId("econ-043"), "scholarshp")?.name, "scholarship");
  assert.equal(AB.matchAnswer(byId("econ-017"), "te"), null, "two letters never fuzzy-match");
  assert.equal(AB.matchAnswer(byId("econ-017"), "xyzzy"), null);
});

test("multi-answer submissions are rejected (no hedging) without costing a guess; real multi-word answers still work", () => {
  for (const hedge of ["tea, coffee", "tea and coffee", "tea or soda", "tea/soda", "tea; soda", "tea + matcha"]) {
    const run = AB.newRun("theme", { id: "m", theme: "econ2" }); run.ids = ["econ-017"]; AB.question(run, 1000);
    const r = AB.submit(run, hedge, run.qStartedAt + 1000); assert.match(r.error, /one answer/i, hedge); assert.equal(run.guesses.length, 0, "no guess consumed"); assert.equal(run.i, 0);
  }
  const ok = (id, text) => { const run = AB.newRun("theme", { id: "m", theme: "econ2" }); run.ids = [id]; AB.question(run, 1000); return AB.submit(run, text, run.qStartedAt + 1000); };
  assert.ok(ok("econ-085", "pump and dump").result.points > 0); assert.ok(ok("econ-052", "Johnson & Johnson").result.points > 0); assert.ok(ok("econ-087", "Truth in Lending Act").result.points > 0);
  assert.ok(ok("econ-052", "S&P").error === undefined);
});

test("blank submissions, junk, and timer expiry behave like the rest of Abyss", () => {
  const run = AB.newRun("theme", { id: "b", theme: "econ" }); AB.question(run, 1000);
  assert.match(AB.submit(run, "   ", run.qStartedAt + 1000).error, /type an answer/i);
  assert.equal(AB.submit(run, "zzz qqq", run.qStartedAt + 1000).retry, true);
  const late = AB.submit(run, "anything", run.qStartedAt + 40_000); assert.equal(late.result.points, 0); assert.equal(late.result.timedOut, true); assert.equal(run.i, 1);
});

test("rarity: a first-thought answer scores low, a deep cut scores high, identical canonical answers always tie", () => {
  assert.equal(tierOf(byId("econ-063"), "payment history"), "bubble");
  assert.equal(tierOf(byId("econ-089"), "consumption"), "bubble");
  const tp = TIER_PTS();
  assert.ok(tp[tierOf(byId("econ-050"), "Roth IRA")] <= tp.clever, "Roth IRA is a first-thought answer");
  assert.ok(tp[tierOf(byId("econ-050"), "Thrift Savings Plan")] > tp[tierOf(byId("econ-050"), "Roth IRA")], "TSP is a deeper cut");
  assert.ok(tp[tierOf(byId("econ-096"), "tariff")] <= tp.clever); assert.ok(tp[tierOf(byId("econ-096"), "Jones Act")] >= tp.trench);
  for (const p of bank) { const names = answers(p); assert.equal(AB.matchAnswer(p, names[0]).tier, "bubble", `${p.id}: the first answer is the most common`); }
});
function TIER_PTS() { return Object.fromEntries(AB.TIER_ORDER.map((t) => [t, AB.TIERS[t].points])); }

test("the explanation is returned with a correct answer: the answer's own note when it has one, else the prompt's lesson", () => {
  const run = AB.newRun("theme", { id: "n", theme: "econ4" }); run.ids = ["econ-050", "econ-051"]; AB.question(run, 1000);
  const r1 = AB.submit(run, "Roth IRA", run.qStartedAt + 1000); assert.equal(r1.result.noteKind, "answer"); assert.match(r1.result.note, /after-tax/i);
  AB.question(run, 9000); const r2 = AB.submit(run, "time", run.qStartedAt + 1000); assert.equal(r2.result.noteKind, "unit"); assert.equal(r2.result.note, AB.getPrompt("econ-051").why);
  assert.ok(r2.result.examples.length >= 0);
});

test("the answer bank, notes and explanations never reach a client before the prompt is answered", async () => {
  const store = new MemoryStore(); const ctx = { ...studentCtx(store, "diver-econ"), now: Date.UTC(2033, 2, 3, 12) };
  const st = await handleAbyss(ctx, { type: "start", mode: "theme", theme: "econ" });
  assert.equal(st.run.total, 7); assert.equal(st.question.unit, 1);
  const text = JSON.stringify(st); assert.ok(!/"tiers"|"notes"|"note"|"why"|"single"/.test(text), "no key in the start payload");
  const miss = await A(ctx, { type: "answer", mode: "theme", theme: "econ", answer: "zzzz not an answer" });
  assert.equal(miss.retry, true); assert.ok(!/"note"|"tiers"|"why"/.test(JSON.stringify(miss)));
  await assert.rejects(A(ctx, { type: "answer", mode: "theme", theme: "econ", answer: "time, money" }), /one answer/i);
});

test("a full course session completes: seven prompts, seven results, no repeats, points add up", () => {
  const run = AB.newRun("theme", { id: "full", theme: "econ" }); let t = 7_000_000;
  for (let i = 0; i < 7; i++) {
    const q = AB.question(run, t); assert.equal(q.total, 7);
    const p = AB.getPrompt(run.ids[i]); const r = AB.submit(run, answers(p)[0], run.qStartedAt + 1000); assert.ok(r.result.points > 0); t += 40_000;
  }
  assert.equal(run.done, true); assert.equal(run.results.length, 7); assert.equal(new Set(run.results.map((r) => r.promptId)).size, 7);
  assert.equal(run.points, run.results.reduce((n, r) => n + r.points, 0));
});

test("API home lists Economics & Personal Finance and its seven topic dives with prompt counts", async () => {
  const store = new MemoryStore(); const ctx = { ...studentCtx(store, "diver-econ2"), now: Date.UTC(2033, 2, 3, 12) };
  const home = await handleAbyss(ctx, { type: "home" });
  const ec = home.themes.filter((t) => t.group === "econ"); assert.equal(ec.length, 8);
  assert.equal(ec[0].id, "econ"); assert.equal(ec[0].name, "Economics & Personal Finance"); assert.equal(ec[0].blurb, "Dive deeper by finding the rarest correct answer in economics and money.");
  assert.equal(ec[0].count, 100); assert.deepEqual(ec.slice(1).map((t) => t.count), [14, 16, 14, 15, 14, 14, 13]);
  assert.equal(home.themes.filter((t) => !t.group).length, 5, "the original themes are untouched"); assert.equal(home.themes.filter((t) => t.group === "apwh").length, 10);
});

test("guest runs are sanitised: only economics prompts survive in a full-course run, capped at seven", () => {
  const r = AB.newRun("theme", { id: "g", theme: "econ" });
  const dirty = { ...r, ids: [...r.ids, ...r.ids, AB.newRun("theme", { id: "g", theme: "movies" }).ids[0]] };
  const clean = AB.sanitizeRun(dirty); assert.equal(clean.ids.length, 7); assert.ok(clean.ids.every((id) => /^econ-\d{3}$/.test(id)));
  const t3 = AB.sanitizeRun({ ...AB.newRun("theme", { id: "g", theme: "econ3" }), ids: [...AB.themeIds("econ3", "g"), "econ-001"] }); assert.ok(t3.ids.every((id) => AB.getPrompt(id).unit === 3));
});

test("existing modes are unaffected: movies, apwh and the daily still build and score", () => {
  assert.equal(AB.themeIds("movies", "s").length, 7); assert.equal(AB.themeIds("apwh", "s").length, 9); assert.equal(AB.themeLen("apwh"), 9);
  const run = AB.newRun("daily", { date: "2033-03-03" }); assert.ok(run.ids.length > 0);
  const hedgeOk = AB.newRun("theme", { id: "f", theme: "movies" }); AB.question(hedgeOk, 1000);
  const p = AB.getPrompt(hedgeOk.ids[0]); assert.ok(!p.single, "multi-answer rejection is limited to economics prompts");
});
