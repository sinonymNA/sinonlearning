import test from "node:test";
import assert from "node:assert/strict";
import { DOMAINS, LESSONS, PREREQS, SKILLS, SKILL_BY_ID } from "../../lib/finalreview/taxonomy.mjs";
import { ITEM, BANK, DIAGNOSTIC } from "../../lib/finalreview/bank.mjs";
import { gradeItem, feedbackFor, answerText, parseNumber, scoreDiagnostic, buildPlan, examWeight, PLAN, skillStatus, lessonStatus, reviewState, pickMixed, lessonIndependentItems } from "../../lib/finalreview/engine.mjs";

// helpers that build right and wrong responses straight from the key
const right = (q) => (q.kind === "mc" ? { choice: q.key } : q.kind === "ms" ? { choices: q.key } : q.kind === "match" ? { rows: q.key } : { value: q.key });
const wrong = (q) => (q.kind === "mc" ? { choice: q.choices.find((c) => c.id !== q.key).id } : q.kind === "ms" ? { choices: q.choices.filter((c) => !q.key.includes(c.id)).map((c) => c.id) } : q.kind === "match" ? { rows: q.key.map((k) => (k + 1) % q.cats.length) } : { value: q.key + 9999 });
const answersFor = (fn, extra = {}) => Object.fromEntries(DIAGNOSTIC.map((q) => [q.id, { resp: fn(q), ...extra }]));

test("grading: single answer, blanks, invalid input and numeric forms", () => {
  const mc = DIAGNOSTIC.find((q) => q.kind === "mc"); assert.deepEqual([gradeItem(mc, right(mc)).correct, gradeItem(mc, right(mc)).earned], [true, mc.pts]); assert.equal(gradeItem(mc, wrong(mc)).earned, 0); assert.ok(gradeItem(mc, {}).blank); assert.ok(gradeItem(mc, null).blank); assert.ok(gradeItem(mc, undefined).blank);
  assert.equal(gradeItem(mc, { choice: "zz" }).correct, false); assert.equal(gradeItem(mc, { choice: ["a"] }).blank, true); assert.doesNotThrow(() => gradeItem(mc, { choice: { x: 1 } })); assert.doesNotThrow(() => gradeItem(mc, "string"));
  const n = ITEM.get("ps-netpay:d"); assert.equal(n.key, 708.5); for (const v of ["708.50", "$708.50", " 708.5 ", 708.5, "$708.5"]) assert.ok(gradeItem(n, { value: v }).correct, String(v)); for (const v of ["708.60", "7085", "abc", "708.5.0"]) assert.equal(gradeItem(n, { value: v }).correct, false, String(v)); assert.ok(gradeItem(n, { value: "" }).blank); assert.ok(gradeItem(n, { value: "abc" }).blank === false);
  const pct = ITEM.get("ind-unemp-rate:d"); assert.ok(gradeItem(pct, { value: "10%" }).correct); assert.ok(gradeItem(pct, { value: 10 }).correct); assert.equal(gradeItem(pct, { value: 7 }).correct, false);
  assert.equal(parseNumber("1,234.5"), 1234.5); assert.equal(parseNumber("−5"), -5); assert.ok(Number.isNaN(parseNumber("x"))); assert.equal(parseNumber(" "), null);
});

test("grading: partial credit for select-all and matching, and feedback for each wrong choice", () => {
  const m = ITEM.get("gov-compare:d"), all = m.key.length, a = gradeItem(m, { choices: m.key }); assert.ok(a.correct && a.earned === m.pts);
  const one = gradeItem(m, { choices: [m.key[0]] }); assert.ok(!one.correct && Math.abs(one.ratio - 1 / all) < 1e-9 && one.earned > 0 && one.earned < m.pts, "one of three right earns a third");
  const wrongOnly = m.choices.find((c) => !m.key.includes(c.id)); const mixed = gradeItem(m, { choices: [m.key[0], m.key[1], wrongOnly.id] }); assert.ok(Math.abs(mixed.ratio - 1 / all) < 1e-9, "a wrong pick cancels a right pick"); assert.equal(gradeItem(m, { choices: [wrongOnly.id] }).earned, 0); assert.equal(gradeItem(m, { choices: [...m.key, wrongOnly.id] }).correct, false);
  const t = ITEM.get("tx-income-sales-property:d"), part = gradeItem(t, { rows: [t.key[0], (t.key[1] + 1) % 3, t.key[2]] }); assert.ok(Math.abs(part.ratio - 2 / 3) < 1e-9 && Math.abs(part.earned - 2) < 1e-9 && !part.correct, "match gives credit per row");
  assert.deepEqual(gradeItem(t, { rows: [null, null, null] }).blank, true); assert.ok(feedbackFor(t, { rows: [t.key[0], (t.key[1] + 1) % 3, t.key[2]] }, part).length === 1);
  for (const q of BANK.filter((x) => x.kind === "mc")) { const w = wrong(q), g = gradeItem(q, w); assert.ok(feedbackFor(q, w, g)[0].length > 10, q.id); }
  for (const q of BANK.filter((x) => x.kind === "num")) { assert.ok(gradeItem(q, right(q)).correct, q.id); assert.ok(feedbackFor(q, wrong(q), gradeItem(q, wrong(q)))[0].length > 10); }
  for (const q of BANK) assert.ok(answerText(q).length > 0, q.id);
});

test("diagnostic scoring: all correct, all incorrect, blank, guessed and partial credit", () => {
  const perfect = scoreDiagnostic(answersFor(right)); assert.equal(perfect.earned, perfect.max); assert.equal(perfect.pct, 100); assert.equal(perfect.blank, 0); assert.ok(perfect.domains.every((d) => d.pct === 100)); assert.ok(perfect.standards.every((s) => s.pct === 100)); assert.equal(perfect.items.length, 50);
  const none = scoreDiagnostic(answersFor(wrong)); assert.equal(none.earned, 0); assert.equal(none.pct, 0); assert.equal(none.answered, 50);
  for (const blank of [{}, undefined, null, { zzz: { resp: { choice: "a" } } }]) { const b = scoreDiagnostic(blank); assert.equal(b.earned, 0); assert.equal(b.blank, 50); assert.equal(b.max, perfect.max); }
  const guessed = scoreDiagnostic(answersFor(right, { unsure: true })); assert.equal(guessed.earned, guessed.max, "an unsure marker does not change the score"); assert.equal(guessed.guessedCorrect, 50); assert.equal(guessed.unsure, 50);
  // domain maxima follow the diagnostic allocation
  assert.deepEqual(perfect.domains.map((d) => d.items), DOMAINS.map((d) => d.diag)); assert.equal(perfect.domains.reduce((a, d) => a + d.max, 0), perfect.max); assert.equal(perfect.dok.reduce((a, d) => a + d.max, 0), perfect.max);
  // partial credit appears in the total
  const answers = answersFor(right), ms = DIAGNOSTIC.find((q) => q.kind === "ms"); answers[ms.id] = { resp: { choices: [ms.key[0]] } }; const part = scoreDiagnostic(answers); assert.ok(part.earned < perfect.earned && part.earned > perfect.earned - ms.pts, "partial item is between"); assert.equal(part.items.find((i) => i.id === ms.id).outcome, "partial");
  // answers sent for ids outside the diagnostic form, or with garbage, change nothing and never throw
  const messy = answersFor(right); messy["nope:x"] = { resp: { choice: "a" } }; messy[DIAGNOSTIC[0].id] = { resp: { choice: { a: 1 } } }; assert.doesNotThrow(() => scoreDiagnostic(messy));
});

test("plan: deterministic, three priority lessons, exam weighting, repeated errors and prerequisites", () => {
  const rAll = scoreDiagnostic(answersFor(wrong)), p1 = buildPlan(rAll), p2 = buildPlan(scoreDiagnostic(answersFor(wrong))); assert.deepEqual(p1, p2, "same answers, same plan");
  assert.equal(p1.top.length, 3); assert.equal(new Set([...p1.top, ...p1.recommended, ...p1.library]).size, 38, "every lesson appears exactly once"); for (const id of [...p1.top, ...p1.recommended, ...p1.library]) assert.ok(PREREQS[id] !== null);
  // exam weighting: trade has the most points per standard
  const trade = LESSONS.filter((l) => l.domain === "trade").map(examWeight), others = LESSONS.filter((l) => l.domain !== "trade").map(examWeight); assert.ok(Math.min(...trade) > Math.max(...others));
  // one missed item puts that lesson in the top three, even when everything else is right
  for (const missed of ["mb-table", "ps-netpay", "lw-fha", "ca-identify", "fed-tools"]) {
    const q = DIAGNOSTIC.find((d) => d.skill === missed), a = answersFor(right); a[q.id] = { resp: wrong(q) }; const plan = buildPlan(scoreDiagnostic(a)); assert.ok(plan.top.includes(SKILL_BY_ID.get(missed).lesson), `${missed} lesson is a priority`); assert.ok(plan.detail[SKILL_BY_ID.get(missed).lesson].reasons[0].startsWith("You missed"), missed);
  }
  // a correct answer marked unsure is flagged for confirmation, but ranks below a missed one
  const g = answersFor(right), gq = DIAGNOSTIC.find((d) => d.skill === "ps-deductions"); g[gq.id] = { resp: right(gq), unsure: true }; const gp = buildPlan(scoreDiagnostic(g)); assert.ok(gp.detail[SKILL_BY_ID.get("ps-deductions").lesson].reasons.some((r) => /unsure/.test(r))); assert.ok(gp.followups["ps-deductions"] || gp.followups["ps-netpay"] || Object.keys(gp.followups).length > 0);
  const m = answersFor(right), mq = DIAGNOSTIC.find((d) => d.skill === "ps-deductions"); m[mq.id] = { resp: wrong(mq) }; const mp = buildPlan(scoreDiagnostic(m)); assert.ok(mp.detail["L-G22c"].score > gp.detail["L-G22c"].score, "missed outranks guessed");
  // all correct: the plan still gives three lessons and says the evidence is limited
  const perfectPlan = buildPlan(scoreDiagnostic(answersFor(right))); assert.equal(perfectPlan.top.length, 3); assert.equal(perfectPlan.note, "limited-evidence"); assert.ok(Object.keys(perfectPlan.followups).length > 8, "unmeasured skills get optional follow-ups: " + Object.keys(perfectPlan.followups).length);
  assert.equal(buildPlan(scoreDiagnostic({})).note, "blank");
  // prerequisite ordering: wherever a lesson and its prerequisite are both in the top three, the prerequisite is first
  const d = answersFor(right); for (const sk of ["dem-effects", "pc-calc"]) { const q = DIAGNOSTIC.find((x) => x.skill === sk); d[q.id] = { resp: wrong(q) }; } const dp = buildPlan(scoreDiagnostic(d)); const pos = (l) => dp.top.indexOf(l);
  assert.ok(dp.top.includes("L-D32d")); for (const [l, ps] of Object.entries(PREREQS)) for (const p of ps) if (dp.top.includes(l) && dp.top.includes(p)) assert.ok(pos(p) < pos(l), `${p} before ${l}`);
  assert.ok(dp.top.includes("L-D32c") || dp.top.includes("L-D32b"), "a weak prerequisite of a missed lesson is promoted");
  // repeated errors in one review group raise its lessons' scores
  const rep = answersFor(right); for (const sk of ["sup-move", "dem-shifters"]) { const q = DIAGNOSTIC.find((x) => x.skill === sk); if (q) rep[q.id] = { resp: wrong(q) }; } const single = answersFor(right); const sq = DIAGNOSTIC.find((x) => x.skill === "sup-move"); single[sq.id] = { resp: wrong(sq) };
  assert.ok(buildPlan(scoreDiagnostic(rep)).detail["L-D32b"].score >= buildPlan(scoreDiagnostic(single)).detail["L-D32b"].score);
  // the plan never contains answer keys
  assert.ok(!/"key"/.test(JSON.stringify(p1)));
});

test("skill status: the five learner statuses are defined by practice evidence, and one correct answer never proves mastery", () => {
  const ev = (role, correct, o = {}) => ({ item: o.item || role + Math.random(), role, correct, ratio: correct ? 1 : 0, hints: o.hints || 0, tries: o.tries || 1, unsure: !!o.unsure });
  const S = (events, flags) => skillStatus(events, flags).status;
  assert.equal(S([], { flagged: true }), "recommended"); assert.equal(S([], {}), "library"); assert.equal(S([ev("diag", true)], {}), "secure_limited"); assert.notEqual(S([ev("diag", true)], {}), "independent", "one correct answer is not mastery");
  assert.equal(S([ev("diag", false)], { flagged: true }), "recommended"); assert.equal(S([ev("diag", false)], { flagged: true, lessonOpened: true }), "in_progress");
  assert.equal(S([ev("diag", false), ev("guided", false, { hints: 1 })], { flagged: true }), "in_progress"); assert.equal(S([ev("diag", false), ev("guided", true, { hints: 1 })], { flagged: true }), "with_support");
  assert.equal(S([ev("diag", false), ev("indep", true)], { flagged: true }), "with_support"); assert.equal(S([ev("diag", false), ev("indep", true), ev("indep", true)], { flagged: true }), "independent");
  assert.equal(S([ev("diag", false), ev("indep", false)], { flagged: true }), "needs_practice"); assert.equal(S([ev("diag", false), ev("indep", true), ev("indep", false)], { flagged: true }), "needs_practice");
  assert.equal(S([ev("diag", false), ev("indep", true), ev("indep", false), ev("indep", true), ev("indep", true)], { flagged: true }), "independent", "recovery counts");
  assert.equal(S([ev("diag", true, { unsure: true }), ev("indep", true)], { flagged: true }), "with_support", "a guessed diagnostic answer is not proof");
  assert.equal(S([ev("diag", true, { unsure: true }), ev("indep", true), ev("indep", true)], { flagged: true }), "independent");
  assert.equal(S([ev("diag", false), ev("indep", true, { hints: 1 }), ev("indep", true, { hints: 2 })], { flagged: true }), "in_progress", "hints mean it was not independent");
  assert.equal(S([ev("diag", true), ev("indep", true), ev("indep", true, { item: "same" }), ev("indep", true, { item: "same" })], {}), "independent");
  assert.equal(S([ev("diag", false, { item: "x" }), ev("indep", true, { item: "x" })], { flagged: true }), "with_support", "the same item twice is one piece of evidence");
  assert.equal(lessonStatus([{ status: "independent" }, { status: "with_support" }]).status, "with_support"); assert.equal(lessonStatus([{ status: "independent" }, { status: "needs_practice" }]).status, "needs_practice"); assert.equal(lessonStatus([{ status: "library" }, { status: "library" }]).status, "library"); assert.equal(lessonStatus([{ status: "library" }, { status: "secure_limited" }]).status, "secure_limited");
});

test("review state: original scores stay separate from learning progress and statuses move with evidence", () => {
  const result = scoreDiagnostic((() => { const a = answersFor(right), q = DIAGNOSTIC.find((d) => d.skill === "tx-structure"); a[q.id] = { resp: wrong(q) }; return a; })()), plan = buildPlan(result), before = JSON.stringify(result);
  let st = reviewState(plan, result, []); assert.equal(st.skills["tx-structure"].status, "recommended"); assert.equal(st.lessons["L-G25b"].status, "recommended");
  const items = lessonIndependentItems("L-G25b").filter((q) => q.skill === "tx-structure"), ev = (q, c) => ({ item: q.id, role: "indep", correct: c, ratio: +c, hints: 0, tries: 1, unsure: false });
  st = reviewState(plan, result, [ev(items[0], true)]); assert.equal(st.skills["tx-structure"].status, "with_support");
  st = reviewState(plan, result, [ev(items[0], true), ev(items[1], true)]); assert.equal(st.skills["tx-structure"].status, "independent"); assert.equal(JSON.stringify(result), before, "the diagnostic result is never modified");
  st = reviewState(plan, result, [ev(items[0], false)]); assert.equal(st.skills["tx-structure"].status, "needs_practice");
  assert.ok((st.counts.library || 0) + (st.counts.secure_limited || 0) > 30, JSON.stringify(st.counts));
});

test("mixed practice: deterministic, unseen items first, weakest skills first", () => {
  const a = pickMixed("g12", [], {}, 4), b = pickMixed("g12", [], {}, 4); assert.deepEqual(a.map((q) => q.id), b.map((q) => q.id)); assert.ok(a.length === 4 && a.every((q) => q.group === "g12"));
  const rest = pickMixed("g12", [a[0].id], {}, 4); assert.ok(!rest.some((q) => q.id === a[0].id)); const weak = pickMixed("g12", [], { "tb-evidence": { status: "needs_practice" }, "ga-mnc": { status: "independent" } }, 4); assert.equal(weak[0].skill, "tb-evidence");
  assert.ok(pickMixed("g12", BANK.filter((q) => q.group === "g12").map((q) => q.id), {}, 4).length === 0, "nothing left when everything was seen");
});
