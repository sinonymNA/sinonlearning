import test from "node:test";
import assert from "node:assert/strict";
import * as AB from "../abyss.mjs";
import { APWH_UNITS } from "../data/themeMeta.mjs";
import { handleAbyss } from "../api.mjs";
import { MemoryStore } from "../store.mjs";
import { studentCtx } from "./helpers.mjs";

const bank = AB.THEME_PROMPTS.filter((p) => String(p.theme).startsWith("apwh"));
const unitBank = (n) => bank.filter((p) => p.theme === `apwh${n}`);
const answers = (p) => AB.TIER_ORDER.flatMap((t) => p.tiers[t].map((e) => e.split("=")[0]));
const A = (c, body) => { c.now += 3000; return handleAbyss(c, body); };

test("apwh bank: nine units, at least 8 prompts each, every prompt deep enough that it cannot be exhausted by five guesses", () => {
  assert.equal(APWH_UNITS.length, 9);
  for (const u of APWH_UNITS) assert.ok(unitBank(u.n).length >= 8, `unit ${u.n} has ${unitBank(u.n).length}`);
  assert.ok(bank.length >= 70);
  for (const p of bank) {
    const n = answers(p).length;
    assert.ok(n >= 30, `${p.id} only has ${n} answers`);
    for (const t of AB.TIER_ORDER) assert.ok(p.tiers[t].length >= 1, `${p.id} has no ${t} tier`);
    assert.ok(p.tiers.pearl.length >= 2 && p.tiers.trench.length >= 4, `${p.id} needs real depth`);
    assert.ok(p.unit >= 1 && p.unit <= 9);
  }
});

test("apwh bank: entries are clean (no note markers or blanks left in answers), first forms are unique per prompt", () => {
  for (const p of bank) {
    const seen = new Set();
    for (const t of AB.TIER_ORDER) for (const e of p.tiers[t]) {
      assert.ok(!e.includes("~") && !e.includes("|") && e.trim() === e && e.length > 0, `${p.id}: bad entry "${e}"`);
      for (const f of e.split("=")) { const k = AB.norm(f); assert.ok(k, `${p.id}: blank alias in "${e}"`); assert.ok(!seen.has(k), `${p.id}: "${f}" is listed twice`); seen.add(k); }
    }
  }
});

test("apwh notes: every note belongs to a real answer of its prompt and is a short plain sentence", () => {
  let n = 0;
  for (const p of bank) for (const [key, text] of Object.entries(p.notes)) {
    n++;
    assert.ok(AB.matchAnswer(p, key), `${p.id}: note for "${key}" has no answer`);
    assert.ok(text.length >= 8 && text.length <= 140, `${p.id}: note length for "${key}"`);
  }
  assert.ok(n >= 120, `only ${n} notes`);
});

test("every apwh prompt has a big-idea line, so any correct answer can teach something", () => {
  for (const p of bank) { assert.ok(p.why && p.why.length >= 40 && p.why.length <= 200, `${p.id} why`); }
  const p = AB.getPrompt("t-apwh9-companies");
  const run = AB.newRun("theme", { id: "why", theme: "apwh9" }); run.ids[0] = p.id; AB.question(run, 1_000_000);
  const r = AB.submit(run, "Google", run.qStartedAt + 500); assert.ok(r.result.note && ["answer", "unit"].includes(r.result.noteKind));
});

test("apwh: the rarity ladder holds (a household name scores low, a deep cut scores high)", () => {
  const s = AB.getPrompt("t-apwh3-sultans");
  assert.equal(AB.matchAnswer(s, "suleiman the magnificent").tier, "bubble");
  assert.ok(["trench", "pearl"].includes(AB.matchAnswer(s, "mustafa iv").tier));
  const g = AB.getPrompt("t-apwh9-glossary");
  assert.ok(["bubble", "clever", "shoal"].includes(AB.matchAnswer(g, "strike").tier), "common words must not be deep cuts");
  assert.ok(["bubble", "clever", "shoal"].includes(AB.matchAnswer(g, "minimum wage").tier));
});

test("apwh rule: every -isms answer really ends in -ism", () => {
  const p = AB.getPrompt("t-apwh6-isms");
  for (const a of answers(p)) assert.match(AB.norm(a).replace(/ /g, ""), /ism$/, a);
});

test("Time Dive: nine prompts, one per unit, running from today (unit 9) back to 1200 (unit 1); reproducible per id", () => {
  const r = AB.newRun("theme", { id: "td-1", theme: "apwh" });
  assert.equal(r.ids.length, 9);
  assert.deepEqual(r.ids.map((id) => AB.getPrompt(id).unit), [9, 8, 7, 6, 5, 4, 3, 2, 1]);
  assert.deepEqual(AB.newRun("theme", { id: "td-1", theme: "apwh" }).ids, r.ids);
  assert.notDeepEqual(AB.newRun("theme", { id: "td-2", theme: "apwh" }).ids, r.ids);
  assert.equal(AB.themeLen("apwh"), 9); assert.equal(AB.themeLen("apwh3"), 7);
});

test("unit dives: seven distinct prompts from that unit only", () => {
  for (const u of APWH_UNITS) {
    const r = AB.newRun("theme", { id: "u", theme: `apwh${u.n}` });
    assert.equal(r.ids.length, 7); assert.equal(new Set(r.ids).size, 7);
    for (const id of r.ids) assert.equal(AB.getPrompt(id).unit, u.n);
  }
});

test("a Time Dive question carries its unit, and a correct answer returns the why-it-matters note", () => {
  const run = AB.newRun("theme", { id: "td-note", theme: "apwh" }); let t = 5_000_000;
  const q = AB.question(run, t); assert.equal(q.total, 9); assert.equal(q.unit, 9);
  const p = AB.getPrompt(run.ids[0]);
  const withNote = answers(p).find((a) => p.notes[AB.norm(a)]);
  assert.ok(withNote, "unit-9 prompt has at least one note");
  const r = AB.submit(run, withNote, run.qStartedAt + 1000);
  assert.ok(r.result.points > 0); assert.equal(r.result.note, p.notes[AB.norm(withNote)]);
  const miss = AB.submit(run, "zzzz not real", run.qStartedAt + 1000, Math.random, { expired: false });
  assert.ok(miss.retry === undefined || miss.result === undefined || miss.result.note === null);
});

test("the note and the answer key stay server-side until the prompt is answered", async () => {
  const store = new MemoryStore(); const ctx = { ...studentCtx(store, "diver-apwh"), now: Date.UTC(2033, 2, 3, 12) };
  const st = await handleAbyss(ctx, { type: "start", mode: "theme", theme: "apwh" });
  assert.equal(st.run.total, 9); assert.equal(st.question.unit, 9);
  const text = JSON.stringify(st);
  assert.ok(!/"tiers"|"notes"|"note"/.test(text), "no answer key or note before answering");
  const p = AB.getPrompt(AB.newRun("theme", { id: "x", theme: "apwh" }).ids[0]);
  assert.ok(p); // (id differs per run; only the shape matters here)
  const bad = await A(ctx, { type: "answer", mode: "theme", theme: "apwh", answer: "zzzz not an answer" });
  assert.equal(bad.retry, true); assert.ok(!/"note"|"tiers"/.test(JSON.stringify(bad)));
});

test("API home lists Time Dive and the nine unit dives with prompt counts", async () => {
  const store = new MemoryStore(); const ctx = { ...studentCtx(store, "diver-apwh2"), now: Date.UTC(2033, 2, 3, 12) };
  const home = await handleAbyss(ctx, { type: "home" });
  const ap = home.themes.filter((t) => t.group === "apwh"); assert.equal(ap.length, 10);
  assert.equal(ap[0].id, "apwh"); assert.ok(ap[0].count >= 70); assert.ok(ap.slice(1).every((t) => t.count >= 8));
});

test("guest Time Dive run is sanitised: only apwh prompts survive, capped at nine", () => {
  const r = AB.newRun("theme", { id: "g", theme: "apwh" });
  const dirty = { ...r, ids: [...r.ids, ...r.ids, AB.newRun("theme", { id: "g", theme: "movies" }).ids[0]] };
  const clean = AB.sanitizeRun(dirty);
  assert.equal(clean.ids.length, 9); assert.ok(clean.ids.every((id) => AB.getPrompt(id).unit));
});
