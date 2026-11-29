// The review engine: grading (with partial credit), diagnostic scoring, the deterministic plan, and skill status from practice evidence.
// Pure ESM, no clocks and no randomness, so every result can be recomputed and tested. Nothing here calls an AI.
import { DOMAINS, DOMAIN_BY_ID, STANDARDS, SKILLS, SKILL_BY_ID, LESSONS, LESSON_BY_ID, PREREQS, GROUPS } from "./taxonomy.mjs";
import { ITEM, DIAGNOSTIC, BANK, BANK_VERSION } from "./bank.mjs";

// ---------------- grading ----------------
const clamp01 = (x) => Math.max(0, Math.min(1, x));
export function parseNumber(v) {
  if (v === null || v === undefined) return null; if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  const t = String(v).trim().replace(/[$,\s]/g, "").replace(/%$/, "").replace(/−/g, "-"); if (t === "") return null;
  return /^-?\d*\.?\d+$/.test(t) ? Number(t) : NaN;
}
function isBlank(q, r) {
  if (!r || typeof r !== "object") return true;
  if (q.kind === "mc") return typeof r.choice !== "string" || r.choice === "";
  if (q.kind === "ms") return !Array.isArray(r.choices) || r.choices.length === 0;
  if (q.kind === "match") return !Array.isArray(r.rows) || r.rows.every((x) => x === null || x === undefined || x === "");
  if (q.kind === "num") return parseNumber(r.value) === null;
  return true;
}
/** Grade one response against the key. Returns { earned, max, ratio, correct, blank, detail }. Never throws on bad input. */
export function gradeItem(q, resp) {
  const max = q.pts, base = { earned: 0, max, ratio: 0, correct: false, blank: false, detail: null };
  if (isBlank(q, resp)) return { ...base, blank: true };
  let ratio = 0, correct = false, detail = null;
  if (q.kind === "mc") { const ok = q.choices.some((c) => c.id === resp.choice); correct = ok && resp.choice === q.key; ratio = correct ? 1 : 0; detail = { choice: ok ? resp.choice : null }; }
  else if (q.kind === "ms") {
    const valid = new Set(q.choices.map((c) => c.id)), sel = [...new Set(resp.choices.filter((c) => valid.has(c)))], right = sel.filter((c) => q.key.includes(c)).length, wrong = sel.length - right;
    ratio = clamp01((right - wrong) / q.key.length); correct = right === q.key.length && wrong === 0; detail = { right, wrong, selected: sel };
  } else if (q.kind === "match") {
    const rows = q.key.map((k, i) => resp.rows[i] === k); const n = rows.filter(Boolean).length; ratio = n / q.key.length; correct = n === q.key.length; detail = { rows };
  } else if (q.kind === "num") {
    const v = parseNumber(resp.value); correct = Number.isFinite(v) && Math.abs(v - q.key) <= q.tol + 1e-9; ratio = correct ? 1 : 0; detail = { value: Number.isFinite(v) ? v : null };
  }
  return { earned: Math.round(ratio * max * 100) / 100, max, ratio, correct, blank: false, detail };
}
/** Student-facing feedback for a graded response (reveals only what a finished attempt may show). */
export function feedbackFor(q, resp, g) {
  if (g.blank) return ["You did not answer this one."];
  if (g.correct) return [];
  if (q.kind === "mc") return [q.feedback[resp.choice] || "Check the key idea and try again."];
  if (q.kind === "ms") return (g.detail.selected || []).filter((c) => !q.key.includes(c)).map((c) => `${q.choices.find((x) => x.id === c).text}: ${q.feedback[c]}`).concat(g.detail.right < q.key.length ? ["At least one correct statement is missing."] : []);
  if (q.kind === "match") return g.detail.rows.map((ok, i) => (ok ? null : `${q.rows[i].prompt}: ${q.rowFeedback[i]}`)).filter(Boolean);
  if (q.kind === "num") { const v = g.detail.value; const hit = v === null ? null : q.wrongFeedback.find((w) => Math.abs(w.v - v) <= Math.max(q.tol, 1e-9) + 1e-9); return [hit ? hit.fb : "Check your calculation and the units, then try again."]; }
  return [];
}
/** The correct answer as plain text (used on review screens after an attempt). */
export function answerText(q) {
  if (q.kind === "mc") return q.choices.find((c) => c.id === q.key).text;
  if (q.kind === "ms") return q.choices.filter((c) => q.key.includes(c.id)).map((c) => c.text).join("; ");
  if (q.kind === "match") return q.rows.map((r, i) => `${r.prompt} → ${q.cats[q.key[i]]}`).join("; ");
  return `${q.unit === "$" ? "$" : ""}${q.key.toFixed(q.decimals)}${q.unit === "%" ? "%" : q.unit && q.unit !== "$" ? " " + q.unit : ""}`;
}

// ---------------- scoring the diagnostic ----------------
/** answers: { [itemId]: { resp, unsure?: boolean, flagged?: boolean } }. Unknown ids are ignored; every diagnostic item is scored (blank = 0). */
export function scoreDiagnostic(answers = {}) {
  const items = DIAGNOSTIC.map((q) => {
    const a = (answers && typeof answers === "object" && answers[q.id]) || {}, g = gradeItem(q, a.resp), unsure = !!a.unsure;
    const outcome = g.blank ? "blank" : g.correct ? "correct" : g.ratio > 0 ? "partial" : "incorrect";
    return { id: q.id, skill: q.skill, std: q.std, domain: q.domain, dok: q.dok, kind: q.kind, earned: g.earned, max: g.max, ratio: g.ratio, outcome, unsure, guessedCorrect: outcome === "correct" && unsure, flagged: !!a.flagged };
  });
  const sum = (arr, f) => arr.reduce((t, x) => t + f(x), 0), pct = (e, m) => (m ? Math.round((1000 * e) / m) / 10 : 0);
  const domains = DOMAINS.map((d) => { const xs = items.filter((i) => i.domain === d.id), e = sum(xs, (i) => i.earned), m = sum(xs, (i) => i.max); return { id: d.id, name: d.name, short: d.short, earned: Math.round(e * 100) / 100, max: m, pct: pct(e, m), items: xs.length, blank: xs.filter((i) => i.outcome === "blank").length, weight: d.weight, examPoints: d.points }; });
  const standards = STANDARDS.map((s) => { const xs = items.filter((i) => i.std === s.id), e = sum(xs, (i) => i.earned), m = sum(xs, (i) => i.max); return { std: s.id, code: s.code, name: s.name, domain: s.domain, earned: Math.round(e * 100) / 100, max: m, pct: pct(e, m), items: xs.length }; });
  const dok = [1, 2, 3].map((k) => { const xs = items.filter((i) => i.dok === k), e = sum(xs, (i) => i.earned), m = sum(xs, (i) => i.max); return { dok: k, earned: Math.round(e * 100) / 100, max: m, pct: pct(e, m) }; });
  const earned = Math.round(sum(items, (i) => i.earned) * 100) / 100, max = sum(items, (i) => i.max);
  return { bank: BANK_VERSION, earned, max, pct: pct(earned, max), items, domains, standards, dok, answered: items.filter((i) => i.outcome !== "blank").length, blank: items.filter((i) => i.outcome === "blank").length, unsure: items.filter((i) => i.unsure).length, guessedCorrect: items.filter((i) => i.guessedCorrect).length };
}

// ---------------- the plan ----------------
export const PLAN = {
  need: { missed: 3, partial: 2, guessedCorrect: 1.5, unmeasured: 0.8, secureOne: 0.2 }, // evidence about one skill from the diagnostic
  repeatInGroup: 1.3,      // two or more missed items in the same review group
  repeatInLesson: 1.5,     // two or more missed skills in the same lesson
  prereqBoost: 0.5,        // share of a dependent lesson's score given to its weak prerequisite
  recommendAt: 2.0,
  signalAt: 1.5,           // a lesson is only "recommended" if at least this much of its need comes from a real gap, not from skills the diagnostic did not test
        // lesson need needed to appear in "recommended"
  topCount: 3,
};
const stdCount = Object.fromEntries(DOMAINS.map((d) => [d.id, STANDARDS.filter((s) => s.domain === d.id).length]));
const avgPts = 78 / 38;
export const examWeight = (lesson) => DOMAIN_BY_ID.get(lesson.domain).points / stdCount[lesson.domain] / avgPts;
const lessonIndex = new Map(LESSONS.map((l, i) => [l.id, i]));

/** What the diagnostic tells us about each skill: correct, incorrect, partial, blank, or nothing (no item). One correct answer is limited evidence, never mastery. */
export function skillEvidenceFromDiagnostic(result) {
  const by = new Map(result.items.map((i) => [i.skill, i]));
  return SKILLS.map((s) => {
    const i = by.get(s.id);
    if (!i) return { skill: s.id, basis: "unmeasured", need: PLAN.need.unmeasured };
    if (i.outcome === "blank" || i.outcome === "incorrect") return { skill: s.id, basis: i.outcome === "blank" ? "skipped" : "missed", need: PLAN.need.missed };
    if (i.outcome === "partial") return { skill: s.id, basis: "partial", need: PLAN.need.partial };
    if (i.unsure) return { skill: s.id, basis: "guessed", need: PLAN.need.guessedCorrect };
    return { skill: s.id, basis: "secure-limited", need: PLAN.need.secureOne };
  });
}
const REASON = {
  missed: (k) => `You missed a question on ${k.name.toLowerCase()}.`, skipped: (k) => `You skipped the question on ${k.name.toLowerCase()}.`, partial: (k) => `You earned part of the credit on ${k.name.toLowerCase()}.`,
  guessed: (k) => `You got ${k.name.toLowerCase()} right but marked it unsure, so it is worth confirming.`, unmeasured: (k) => `The diagnostic did not test ${k.name.toLowerCase()}, so we cannot tell yet.`, "secure-limited": (k) => `One correct answer on ${k.name.toLowerCase()} is a good sign but not proof.`,
};
/** Deterministic plan: priority lessons, other recommended lessons, and optional follow-up checks. Same input, same output. */
export function buildPlan(result) {
  const ev = skillEvidenceFromDiagnostic(result), evBy = new Map(ev.map((e) => [e.skill, e]));
  const missedByGroup = {}; for (const i of result.items) if (i.outcome === "incorrect" || i.outcome === "blank") { const g = SKILL_BY_ID.get(i.skill).group; missedByGroup[g] = (missedByGroup[g] || 0) + 1; }
  const rows = LESSONS.map((l) => {
    const skills = l.skills.map((id) => evBy.get(id)), need = skills.reduce((t, e) => t + e.need, 0), missed = skills.filter((e) => e.basis === "missed" || e.basis === "skipped").length;
    let mult = 1; const why = []; if (missed >= 2) { mult = Math.max(mult, PLAN.repeatInLesson); why.push("repeated errors in this lesson"); } if ((missedByGroup[l.group] || 0) >= 2) { mult = Math.max(mult, PLAN.repeatInGroup); why.push("repeated errors in this review group"); }
    const signal = skills.filter((e) => e.basis === "missed" || e.basis === "skipped" || e.basis === "partial" || e.basis === "guessed").reduce((t, e) => t + e.need, 0); // evidence of a real gap, not just "not tested"
    const ew = examWeight(l), score = need * ew * mult;
    return { lesson: l.id, need, signal, missed, mult, examWeight: Math.round(ew * 100) / 100, score, why, reasons: skills.filter((e) => e.basis !== "secure-limited").sort((a, b) => b.need - a.need).slice(0, 3).map((e) => REASON[e.basis](SKILL_BY_ID.get(e.skill))), weakSkills: skills.filter((e) => e.need >= PLAN.need.guessedCorrect).map((e) => e.skill) };
  });
  const by = new Map(rows.map((r) => [r.lesson, r]));
  // prerequisites: a weak prerequisite of a missed lesson is promoted
  for (const r of rows) if (r.missed > 0) for (const p of PREREQS[r.lesson] || []) { const pr = by.get(p); if (pr && pr.need >= PLAN.recommendAt * 0.6) { pr.score += r.score * PLAN.prereqBoost; pr.why.push(`needed before ${LESSON_BY_ID.get(r.lesson).name.toLowerCase()}`); } }
  const ranked = rows.slice().sort((a, b) => b.score - a.score || lessonIndex.get(a.lesson) - lessonIndex.get(b.lesson));
  let top = ranked.slice(0, PLAN.topCount).map((r) => r.lesson);
  // a prerequisite always comes before the lesson that needs it: if one is missing from the top, swap it in for the weakest top lesson that does not depend on it
  // (only for lessons the student actually missed, and never at the cost of another missed lesson)
  const keep = new Set(top.filter((id) => by.get(id).missed > 0));
  for (const id of [...top]) if (by.get(id).missed > 0) for (const p of PREREQS[id] || []) { if (!top.includes(p) && by.get(p).need >= PLAN.recommendAt * 0.6) { const drop = [...top].reverse().find((t) => !keep.has(t) && t !== p); if (drop) top[top.indexOf(drop)] = p; } }
  top = top.sort((a, b) => { const pa = (PREREQS[b] || []).includes(a), pb = (PREREQS[a] || []).includes(b); return pa ? -1 : pb ? 1 : (by.get(b).score - by.get(a).score) || lessonIndex.get(a) - lessonIndex.get(b); });
  const candidates = ranked.filter((r) => !top.includes(r.lesson) && r.need >= PLAN.recommendAt).map((r) => r.lesson);
  const recommended = ranked.filter((r) => candidates.includes(r.lesson) && r.signal >= PLAN.signalAt).map((r) => r.lesson);
  const library = ranked.filter((r) => !top.includes(r.lesson) && !recommended.includes(r.lesson)).map((r) => r.lesson);
  const detail = Object.fromEntries(rows.map((r) => [r.lesson, { score: Math.round(r.score * 100) / 100, need: Math.round(r.need * 100) / 100, examWeight: r.examWeight, reasons: r.reasons, why: r.why, weakSkills: r.weakSkills }]));
  // optional follow-ups: skills that were guessed, partial, or never measured and sit in a recommended lesson; the item is chosen from the bank, never one already seen
  const followups = {}; const seen = new Set(result.items.map((i) => i.id));
  for (const l of [...top, ...candidates]) for (const sk of LESSON_BY_ID.get(l).skills) { const e = evBy.get(sk); if (e.basis === "guessed" || e.basis === "unmeasured" || e.basis === "partial") { const pick = BANK.find((q) => q.skill === sk && (q.role === "follow") && !seen.has(q.id)) || BANK.find((q) => q.skill === sk && q.role === "indep" && !seen.has(q.id)); if (pick) followups[sk] = pick.id; } }
  const allCorrect = result.items.every((i) => i.outcome === "correct" && !i.unsure);
  return { v: 1, bank: BANK_VERSION, top, recommended, library, detail, followups, note: allCorrect ? "limited-evidence" : result.blank === result.items.length ? "blank" : null };
}

// ---------------- skill status from practice evidence ----------------
export const STATUS = { recommended: "Recommended", in_progress: "In progress", needs_practice: "Needs more practice", with_support: "Demonstrated with support", independent: "Demonstrated independently", library: "Not recommended", secure_limited: "Looks secure (limited evidence)" };
const INDEP = new Set(["diag", "follow", "indep", "mixed"]);
/**
 * events: [{ item, role, correct, ratio, hints, tries, unsure, t }] for ONE skill, oldest first (the diagnostic items count as the first evidence).
 * Rules (also in FINAL_REVIEW.md):
 *  - Independent evidence = a first try without hints on a diagnostic, follow-up, independent or mixed item. A correct answer marked unsure is counted as uncertain, not as proof.
 *  - Demonstrated independently: at least two DIFFERENT items answered correctly and confidently on independent evidence, and the latest independent attempt was correct.
 *  - Needs more practice: the latest independent attempt was wrong after practice began, or two or more wrong attempts in a row.
 *  - Demonstrated with support: a guided item solved (with or without hints), or one confident independent success, but not yet two.
 *  - In progress: the student has worked on it with no clear result yet, or opened the lesson.
 *  - Recommended: the plan flagged the skill and there is no practice yet. Library: not flagged and no practice. Looks secure: one confident correct diagnostic answer only.
 */
export function skillStatus(events, { flagged = false, lessonOpened = false } = {}) {
  const ev = events || [], indep = ev.filter((e) => INDEP.has(e.role) && (e.hints || 0) === 0 && (e.tries || 1) === 1);
  const confident = new Set(indep.filter((e) => e.correct && !e.unsure).map((e) => e.item)), lastIndep = indep[indep.length - 1];
  const practice = ev.filter((e) => e.role === "guided" || e.role === "indep" || e.role === "mixed" || e.role === "follow"), guidedOk = ev.some((e) => e.role === "guided" && e.correct);
  if (confident.size >= 2 && lastIndep && lastIndep.correct) return { status: "independent", label: STATUS.independent, reason: `${confident.size} different questions answered correctly with confidence.` };
  const recentWrong = indep.slice(-2).filter((e) => !e.correct).length;
  if (practice.length > 0 && ((lastIndep && !lastIndep.correct && lastIndep.role !== "diag") || recentWrong >= 2)) return { status: "needs_practice", label: STATUS.needs_practice, reason: "A recent question without hints was missed." };
  if (practice.length > 0 && (guidedOk || confident.size >= 1)) return { status: "with_support", label: STATUS.with_support, reason: guidedOk ? "Solved guided practice; two independent successes are still needed." : "One independent success; one more different question will confirm it." };
  if (practice.length > 0 || lessonOpened) return { status: "in_progress", label: STATUS.in_progress, reason: "Started, with no clear result yet." };
  if (flagged) return { status: "recommended", label: STATUS.recommended, reason: "Recommended by the diagnostic." };
  if (confident.size === 1) return { status: "secure_limited", label: STATUS.secure_limited, reason: "One confident correct answer is a good sign, not proof." };
  return { status: "library", label: STATUS.library, reason: "Not flagged. Review it any time." };
}
const RANK = { needs_practice: 0, recommended: 1, in_progress: 2, with_support: 3, independent: 4 };
/** A lesson's status is that of its weakest tracked skill (flagged by the plan or practiced). */
export function lessonStatus(skillStatuses) {
  const tracked = skillStatuses.filter((s) => s.status in RANK); if (!tracked.length) return { status: skillStatuses.some((s) => s.status === "secure_limited") ? "secure_limited" : "library", label: skillStatuses.some((s) => s.status === "secure_limited") ? STATUS.secure_limited : STATUS.library };
  const worst = tracked.reduce((a, s) => (RANK[s.status] < RANK[a.status] ? s : a)); return { status: worst.status, label: STATUS[worst.status] };
}
/** All statuses for an attempt. events: every scored answer ({ item, role, correct, ratio, hints, tries, unsure, t }); opened: lesson ids the student has opened. */
export function reviewState(plan, result, events, opened = []) {
  const bySkill = new Map(); for (const i of result.items) bySkill.set(i.skill, [{ item: i.id, role: "diag", correct: i.outcome === "correct", ratio: i.ratio, hints: 0, tries: 1, unsure: i.unsure }]);
  for (const e of events) { const q = ITEM.get(e.item); if (!q) continue; if (!bySkill.has(q.skill)) bySkill.set(q.skill, []); bySkill.get(q.skill).push(e); }
  const planned = new Set([...plan.top, ...plan.recommended]), flaggedSkill = (lesson, sk) => planned.has(lesson) && plan.detail[lesson].weakSkills.includes(sk);
  const skills = {}; for (const s of SKILLS) skills[s.id] = skillStatus(bySkill.get(s.id) || [], { flagged: flaggedSkill(s.lesson, s.id), lessonOpened: opened.includes(s.lesson) && flaggedSkill(s.lesson, s.id) });
  const lessons = {}; for (const l of LESSONS) lessons[l.id] = lessonStatus(l.skills.map((id) => skills[id]));
  const counts = {}; for (const l of LESSONS) counts[lessons[l.id].status] = (counts[lessons[l.id].status] || 0) + 1;
  return { skills, lessons, counts };
}

// ---------------- practice selection ----------------
/** Fresh independent questions for a lesson, in skill order (never the diagnostic or guided items). */
export const lessonIndependentItems = (lessonId) => BANK.filter((q) => q.lesson === lessonId && q.role === "indep");
export const lessonGuidedItems = (lessonId) => BANK.filter((q) => q.lesson === lessonId && q.role === "guided");
/** The later mixed-practice check for a review group: up to n unseen mixed items, weakest skills first, then a fill from unseen follow-ups. Deterministic. */
export function pickMixed(groupId, answeredIds, skillStatuses, n = 4) {
  const done = new Set(answeredIds), rank = (sk) => (skillStatuses[sk] && RANK[skillStatuses[sk].status] !== undefined ? RANK[skillStatuses[sk].status] : 5);
  const pool = BANK.filter((q) => q.group === groupId && q.role === "mixed" && !done.has(q.id)).sort((a, b) => rank(a.skill) - rank(b.skill) || a.id.localeCompare(b.id));
  const fill = BANK.filter((q) => q.group === groupId && q.role === "follow" && !done.has(q.id)).sort((a, b) => rank(a.skill) - rank(b.skill) || a.id.localeCompare(b.id));
  return [...pool, ...fill].slice(0, n);
}
export const groupName = (id) => GROUPS.find((g) => g.id === id)?.name || id;
