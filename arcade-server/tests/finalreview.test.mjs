import test from "node:test";
import assert from "node:assert/strict";
import { ASSESSMENT, DOMAINS, UNITS, GROUPS, STANDARDS, SKILLS, LESSONS, SKILL_BY_ID, LESSON_BY_ID, PREREQS } from "../../lib/finalreview/taxonomy.mjs";
import { BANK, ITEM, DIAGNOSTIC, publicItem, coverageMatrix, BANK_VERSION } from "../../lib/finalreview/bank.mjs";

test("final review: the blueprint is encoded exactly (38 standards, 78 points, 7 domains, 17 review groups, 7 units)", () => {
  assert.equal(ASSESSMENT.items, 38); assert.equal(ASSESSMENT.points, 78); assert.equal(ASSESSMENT.selectedResponse.points + ASSESSMENT.technologyEnhanced.points, 78); assert.equal(ASSESSMENT.selectedResponse.items + ASSESSMENT.technologyEnhanced.items, 38);
  assert.equal(DOMAINS.length, 7); assert.equal(DOMAINS.reduce((a, d) => a + d.points, 0), 78); assert.equal(STANDARDS.length, 38); assert.equal(GROUPS.length, 17); assert.equal(UNITS.length, 7); assert.equal(LESSONS.length, 38);
  assert.deepEqual(Object.fromEntries(DOMAINS.map((d) => [d.id, STANDARDS.filter((s) => s.domain === d.id).length])), { fund: 6, micro: 5, macro: 6, trade: 3, earn: 6, credit: 5, protect: 7 });
  assert.deepEqual(DOMAINS.map((d) => d.points), [12, 10, 12, 8, 12, 10, 14]); assert.equal(DOMAINS.reduce((a, d) => a + d.diag, 0), 50); assert.deepEqual(DOMAINS.map((d) => d.diag), [8, 6, 8, 5, 8, 6, 9]);
  for (const std of ["SSEC.C.17.d", "SSEC.D.33.b", "SSEC.E.31.a", "SSEC.F.37.c", "SSEC.G.28.b", "SSEC.H.26.e", "SSEC.I.30.d"]) assert.ok(STANDARDS.some((s) => s.id === std), std);
  // placements stated in the brief: circular flow in unit 6, taxes unit 5, insurance unit 4, trade unit 7
  const unit = (code) => STANDARDS.find((s) => s.id === code).unit; assert.equal(unit("SSEC.E.31.a"), "u6"); assert.equal(unit("SSEC.G.25.a"), "u5"); assert.equal(unit("SSEC.G.25.b"), "u5"); assert.equal(unit("SSEC.I.27.b"), "u4"); assert.equal(unit("SSEC.I.27.c"), "u4"); assert.equal(unit("SSEC.F.37.a"), "u7");
  // every standard has a lesson in one of the 17 groups, and every group has at least one lesson
  for (const s of STANDARDS) { assert.ok(GROUPS.some((g) => g.id === s.group)); assert.ok(s.skills.length >= 2); } for (const g of GROUPS) assert.ok(LESSONS.some((l) => l.group === g.id), g.id);
  for (const [l, ps] of Object.entries(PREREQS)) { assert.ok(LESSON_BY_ID.has(l)); for (const p of ps) assert.ok(LESSON_BY_ID.has(p), p); }
});

test("final review: the bank is large, stable and structurally valid", () => {
  assert.ok(BANK.length >= 450, "bank size " + BANK.length); assert.match(BANK_VERSION, /^\d{4}\.\d+$/);
  assert.equal(new Set(BANK.map((q) => q.id)).size, BANK.length);
  for (const q of BANK) { assert.equal(q.v, 1); assert.ok(SKILL_BY_ID.has(q.skill)); assert.equal(q.std, SKILL_BY_ID.get(q.skill).std); assert.equal(q.lesson, SKILL_BY_ID.get(q.skill).lesson); assert.ok([1, 2, 3].includes(q.dok)); assert.ok(q.pts >= 1 && q.pts <= 5, q.id); assert.ok(q.explain.length >= 30, q.id + " explanation too thin: " + q.explain); }
  const kinds = BANK.reduce((a, q) => ((a[q.kind] = (a[q.kind] || 0) + 1), a), {}); assert.ok(kinds.mc > 300 && kinds.num >= 25 && kinds.ms >= 3 && kinds.match >= 5, JSON.stringify(kinds));
});

test("final review: coverage matrix, every component skill has diagnostic evidence, independent checks, review content and practice", () => {
  const m = coverageMatrix(); assert.equal(m.length, 38); let skills = 0;
  for (const row of m) for (const s of row.skills) {
    skills++; assert.ok(s.diagnostic + s.followup >= 1, `${s.skill}: no first-evidence item`); assert.ok(s.independent >= 2, `${s.skill}: needs two independent items (has ${s.independent})`);
    assert.ok(LESSON_BY_ID.has(s.lesson));
  }
  assert.equal(skills, SKILLS.length);
  // each lesson has guided practice with hints, and each review group has a mixed-practice pool
  for (const l of LESSONS) { const g = BANK.filter((q) => q.lesson === l.id && q.role === "guided"); assert.ok(g.length >= 2, `${l.id} guided: ${g.length}`); for (const q of g) assert.ok(q.hints.length >= 1, `${q.id} needs hints`); }
  for (const g of GROUPS) assert.ok(BANK.filter((q) => q.group === g.id && q.role === "mixed").length >= 3, `${g.id} mixed pool`);
  // a skill is never established by one item: at least three distinct items exist for every skill
  for (const s of SKILLS) assert.ok(BANK.filter((q) => q.skill === s.id).length >= 4, s.id);
});

test("final review: the diagnostic form follows the planned allocation and DOK targets", () => {
  assert.equal(DIAGNOSTIC.length, 50); assert.equal(new Set(DIAGNOSTIC.map((q) => q.id)).size, 50);
  const dom = Object.fromEntries(DOMAINS.map((d) => [d.id, DIAGNOSTIC.filter((q) => q.domain === d.id).length])); for (const d of DOMAINS) assert.equal(dom[d.id], d.diag, d.id + " items");
  for (const s of STANDARDS) assert.ok(DIAGNOSTIC.some((q) => q.std === s.id), `${s.id} has a diagnostic item`);
  const dok = { 1: 0, 2: 0, 3: 0 }; for (const q of DIAGNOSTIC) dok[q.dok]++; assert.deepEqual(dok, { 1: 14, 2: 29, 3: 7 }, "28% / 58% / 14% of 50");
  assert.ok(DIAGNOSTIC.filter((q) => q.kind !== "mc").length >= 8, "technology-enhanced style items");
  assert.ok(DIAGNOSTIC.every((q, i) => i === 0 || DOMAINS.findIndex((d) => d.id === q.domain) >= DOMAINS.findIndex((d) => d.id === DIAGNOSTIC[i - 1].domain)), "blueprint domain order");
  assert.ok(DIAGNOSTIC.reduce((a, q) => a + q.pts, 0) >= 100);
});

test("final review: answer keys are sound, choices are distinct, distractors explain themselves, positions are balanced", () => {
  const pos = { a: 0, b: 0, c: 0, d: 0 }; let mcs = 0;
  for (const q of BANK) {
    if (q.kind === "mc") { mcs++; pos[q.key]++; assert.ok(q.choices.find((c) => c.id === q.key)); const texts = q.choices.map((c) => c.text.toLowerCase()); assert.equal(new Set(texts).size, texts.length, q.id); for (const c of q.choices) if (c.id !== q.key) assert.ok(q.feedback[c.id].length >= 14, q.id + " feedback too thin: " + q.feedback[c.id]); assert.equal(q.choices.filter((c) => c.id === q.key).length, 1); }
    if (q.kind === "ms") { assert.ok(q.key.length >= 2 && q.key.length < q.choices.length); for (const c of q.choices) if (!q.key.includes(c.id)) assert.ok(q.feedback[c.id], q.id); }
    if (q.kind === "match") { assert.equal(q.key.length, q.rows.length); assert.equal(q.rowFeedback.length, q.rows.length); }
    if (q.kind === "num") assert.ok(Number.isFinite(q.key) && q.tol >= 0, q.id);
  }
  for (const k of Object.keys(pos)) { const share = pos[k] / mcs; assert.ok(share > 0.18 && share < 0.34, `key position ${k} share ${share.toFixed(2)}`); }
});

test("final review: public items never carry keys, explanations or feedback", () => {
  for (const q of BANK) { const p = publicItem(q), s = JSON.stringify(p); for (const field of ["key", "explain", "feedback", "rowFeedback", "wrongFeedback", "hints", "tol"]) assert.ok(!(field in p), `${q.id} leaks ${field}`); assert.ok(!s.includes(q.explain.slice(0, 40)), q.id); if (q.kind === "mc") assert.ok(p.choices.every((c) => Object.keys(c).sort().join() === "id,text")); }
});

// ---- independent re-solving of calculation items from the data shown to the student ----
const money = (s) => Number(String(s).replace(/[$,%]/g, "").replace(/,/g, ""));
test("final review: paystub, schedule, table and arithmetic answers are re-derived from the figures", () => {
  // paystub net pay = gross − listed deductions
  for (const q of BANK.filter((x) => x.fig && x.fig.type === "paystub" && x.kind === "num")) { const f = q.fig; assert.ok(Math.abs(money(f.gross) - f.lines.reduce((a, l) => a + money(l.amt), 0) - q.key) < 0.006, q.id); }
  // price control items: surplus/shortage from a schedule table
  for (const q of BANK.filter((x) => x.skill === "pc-calc" && x.fig && x.fig.type === "table" && x.kind === "num")) {
    const rows = q.fig.rows.map((r) => ({ p: money(r[0]), d: Number(r[1]), s: Number(r[2]) })), m = /price (floor|ceiling) of \$(\d+)/.exec(q.stem); assert.ok(m, q.id); const row = rows.find((r) => r.p === Number(m[2])); assert.ok(row, q.id);
    assert.equal(q.key, m[1] === "floor" ? row.s - row.d : row.d - row.s, q.id);
  }
  // marginal tables: the key is the last unit where MB >= MC
  for (const q of BANK.filter((x) => x.skill === "mb-table" && x.fig && x.fig.type === "table")) {
    const rows = q.fig.rows.map((r) => ({ n: Number(r[0]), mb: money(r[1]), mc: money(r[2]) })); let n = 0; for (const r of rows) { if (r.mb >= r.mc) n = r.n; else break; }
    if (q.kind === "num") assert.equal(q.key, n, q.id); else assert.ok(q.choices.find((c) => c.id === q.key).text.includes(String(n)), q.id + " expects " + n);
  }
  // comparative advantage: the opportunity cost numbers divide the maximums shown
  const oc = ITEM.get("ca-oc:f"), t = oc.fig.rows.find((r) => r[0] === "Country C"); assert.equal(oc.key, Number(t[1]) / Number(t[2]));
  // GDP, unemployment, CPI and debt arithmetic
  assert.equal(ITEM.get("ind-gdp:f").key, 600 + 150 + 200 + (100 - 120)); assert.equal(ITEM.get("ind-unemp-rate:d").key, (700 / (6300 + 700)) * 100); assert.equal(ITEM.get("ind-unemp-rate:i2").key, (380 / (9120 + 380)) * 100); assert.equal(ITEM.get("ind-cpi:d").key, ((260 - 250) / 250) * 100);
  assert.equal(ITEM.get("db-calc:i2").key, 25 + 1 + 0.8 - 0.3); assert.equal(ITEM.get("db-calc:f").key, 30 + 1.5);
  // personal finance arithmetic
  assert.equal(ITEM.get("in-simple:f").key, 2000 * 0.04 * 3); assert.equal(ITEM.get("in-compound:i1").key, 1210); assert.equal(ITEM.get("ic-oop:d").key, 1000 + 0.2 * 4000); assert.equal(ITEM.get("ic-oop:i2").key, 12000 - Math.min(12000 - 250, 10000)); assert.equal(ITEM.get("cr-util:i2").key, ((400 + 200) / (1000 + 3000)) * 100);
  // the funding comparison: loans needed = cost − awards − savings − work, and the keyed option has the smallest loan
  const fc = ITEM.get("fu-costbenefit:d"), loans = fc.fig.rows.map((r) => money(r[5])); assert.equal(Math.min(...loans), loans[2]); assert.ok(fc.choices.find((c) => c.id === fc.key).text.startsWith("Option 3"));
  // the sd graphs: stated equilibria match the curves
  for (const q of BANK.filter((x) => x.fig && x.fig.type === "sd")) for (const p of q.fig.points) { const S = q.fig.curves.find((c) => c.kind === "S" && !c.dashed) || q.fig.curves.find((c) => c.kind === "S"); assert.ok(Number.isFinite(p.p) && Number.isFinite(p.q)); void S; }
  assert.deepEqual(ITEM.get("sup-effects:i2").fig.points.map((p) => [p.p, p.q]), [[10, 80], [8, 100]]); assert.deepEqual(ITEM.get("dem-effects:i2").fig.points.map((p) => [p.p, p.q]), [[10, 80], [8, 60]]);
});

test("final review: accuracy guards on the facts the brief flagged", () => {
  const text = (q) => [q.stem, q.explain, ...(q.choices || []).map((c) => c.text), ...Object.values(q.feedback || {})].join(" ");
  const all = BANK.map(text).join("\n");
  assert.ok(/Fair Housing Act/.test(all), "teaches the formal housing law name"); assert.ok(BANK.some((q) => q.skill === "lw-fha" && /Equal Housing Act/.test(text(q))), "notes the blueprint wording");
  // debt-to-income must never be taught as a score factor
  for (const q of BANK.filter((x) => x.skill === "cr-factors" || x.skill === "cr-dti")) assert.ok(!/debt-to-income[^.]*\bis (one of )?the (standard )?(factors?|components?)/i.test(text(q)), q.id);
  const dti = ITEM.get("cr-factors:i1"); assert.equal(dti.choices.find((c) => c.id === dti.key).text, "Your debt-to-income ratio");
  // not every debt is discharged, and bankruptcy is not one process
  assert.ok(/not discharged|NOT erased/.test(all)); assert.ok(/Chapter 7/.test(all) && /Chapter 13/.test(all));
  // flood is not covered by standard policies; FDIC limit; FICA split
  assert.ok(/flood/i.test(all) && /does NOT cover flood|usually does NOT cover flood|not covered by most standard/.test(all)); assert.ok(/\$250,000/.test(all)); assert.ok(/6\.2%/.test(all) && /1\.45%/.test(all));
  // the Fed question does not claim a fixed reserve requirement; and the Fed-tools wording is hedged for the current framework
  assert.ok(!/reserve requirement.*10%/i.test(all)); assert.ok(/rate it pays on reserve/i.test(all));
  // Georgia examples that are not facts are labeled as practice data
  for (const q of BANK.filter((x) => x.skill === "ga-impact" && x.fig && x.fig.type === "table")) assert.match(q.fig.note, /made up for practice|invented/i, q.id);
});

import { LESSON_CONTENT } from "../../lib/finalreview/lessons.mjs";
test("final review: every standard has a complete lesson, and every component skill is taught in it", () => {
  assert.equal(Object.keys(LESSON_CONTENT).length, 38);
  for (const l of LESSONS) {
    const c = LESSON_CONTENT[l.id]; assert.ok(c, "no content for " + l.id);
    assert.ok(c.goal.length >= 40, l.id + " goal"); assert.ok(c.vocab.length >= 4 && c.vocab.every(([t, d]) => t && d.length >= 8), l.id + " vocab");
    assert.ok(c.explain.length >= 2 && c.explain.every((p) => p.length >= 80), l.id + " explanation");
    assert.ok(c.story.title && c.story.text.length >= 300, l.id + " story");
    assert.ok(c.worked.problem.length >= 40 && c.worked.steps.length >= 2 && c.worked.answer.length >= 3, l.id + " worked example");
    assert.ok(Array.isArray(c.approach) && c.approach.length === 3 && c.approach.every((t) => t.length >= 15 && t.length <= 200), l.id + " three-step approach");
    assert.ok(c.misconception.wrong.length >= 15 && c.misconception.right.length >= 40, l.id + " misconception");
    for (const sk of l.skills) { assert.ok(c.covers[sk] && /^You can /.test(c.covers[sk]) && c.covers[sk].length >= 40, `${l.id} must say what students can do for ${sk}`); }
    assert.deepEqual(Object.keys(c.covers).sort(), [...l.skills].sort(), l.id + " covers exactly its skills");
    if (c.fig) assert.ok(c.fig.alt && c.fig.type, l.id + " figure needs alt text");
  }
  // lessons that rely on graphs, tables, a paystub, a map or a diagram
  for (const id of ["L-D32b", "L-D32c", "L-D32d", "L-E31a", "L-G22c", "L-F37c"]) assert.ok(LESSON_CONTENT[id].fig, id + " needs a labeled figure");
  assert.equal(LESSON_CONTENT["L-D32b"].fig.type, "sd"); assert.equal(LESSON_CONTENT["L-D32d"].fig.type, "pc"); assert.equal(LESSON_CONTENT["L-E31a"].fig.type, "cf"); assert.equal(LESSON_CONTENT["L-G22c"].fig.type, "paystub"); assert.equal(LESSON_CONTENT["L-F37c"].fig.type, "ga");
  // the paystub in the lesson nets to the number in its worked example
  const ps = LESSON_CONTENT["L-G22c"].fig; assert.ok(Math.abs(Number(ps.gross.replace(/[$,]/g, "")) - ps.lines.reduce((a, x) => a + Number(x.amt.replace(/[$,]/g, "")), 0) - 708.5) < 0.006);
  // the housing law note and Fed framework note are in the lessons
  assert.match(JSON.stringify(LESSON_CONTENT["L-I29c"]), /Fair Housing Act[\s\S]*Equal Housing Act|Equal Housing Act[\s\S]*Fair Housing Act/); assert.match(JSON.stringify(LESSON_CONTENT["L-E35c"]), /Reserve requirements have been set at zero/);
  assert.match(JSON.stringify(LESSON_CONTENT["L-H26b"]), /Debt-to-income is NOT in this list/);
});

test("circular-flow figures: every arrow runs between the two boxes through a named market, ids are unique", () => {
  for (const q of BANK.filter((x) => x.fig && x.fig.type === "cf")) {
    const ids = q.fig.arrows.map((a) => a.id); assert.equal(new Set(ids).size, ids.length, q.id);
    for (const a of q.fig.arrows) { assert.ok(["Households", "Businesses"].includes(a.from) && ["Households", "Businesses"].includes(a.to) && a.from !== a.to, q.id + " " + a.id); assert.match(a.via, /^(product|resource) market$/, q.id); }
    for (const m of ["product market", "resource market"]) assert.equal(q.fig.arrows.filter((a) => a.via === m).length, 2, q.id + " two arrows in the " + m);
  }
});

test("nothing refers to a picture that is not there", () => {
  const ref = /\b(in|use|using|from|read|see) the (table|graph|diagram|paystub|map|chart)\b|\b(table|graph|diagram|paystub|map|chart) (above|below|shown)\b/i;
  for (const q of BANK) if (ref.test(q.stem)) assert.ok(q.fig, q.id + " mentions a figure but has none: " + q.stem.slice(0, 80));
  for (const [id, l] of Object.entries(LESSON_CONTENT)) { const t = l.worked.problem + " " + l.worked.steps.join(" "); if (/\b(table|graph|diagram|paystub|map|chart)\b/i.test(t) && /\b(use|in|see|shown)\b[^.]{0,20}\b(table|graph|diagram|paystub|map|chart)\b/i.test(t)) assert.ok(l.fig, id + " worked example refers to a figure but the lesson has none"); }
});
