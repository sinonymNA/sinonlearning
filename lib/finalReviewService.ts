/* eslint-disable @typescript-eslint/no-explicit-any */
// Student-facing logic for the Final Exam Review, kept separate from the HTTP route so it reads as plain functions.
// The server grades everything. The browser only ever receives questions without keys, and explanations only after the student has answered.
import { z } from "zod";
import * as db from "./finalReviewDb";
import { callKoraStructured, KoraConfigError } from "./koraServer";
import { getClassById, isStudentInClass, type MarginsUser } from "./marginsDb";
import { BANK_VERSION, DIAGNOSTIC, DIAG_IDS, ITEM, publicItem } from "./finalreview/bank.mjs";
import { LESSON_CONTENT, ideaFigure, figureInWorked } from "./finalreview/lessons.mjs";
import { LESSON_BY_ID, LESSONS, SKILL_BY_ID, GROUPS } from "./finalreview/taxonomy.mjs";
import { buildPlan, scoreDiagnostic, gradeItem, feedbackFor, answerText, reviewState, pickMixed, lessonIndependentItems, lessonGuidedItems, STATUS } from "./finalreview/engine.mjs";
import { normalizeCode, GENERIC_LOOKUP_ERROR, CodeSpaceExhausted, THROTTLE, cleanName, cleanPeriod, nameKey } from "./finalreview/code.mjs";
import { TUTOR_SYSTEM, tutorPolicy, tutorContext, checkTutorReply, fallbackHint, OPENING } from "./finalreview/tutor.mjs";
import { isClean } from "../arcade-server/moderation.mjs";

export type Ctx = { ip: string; token: string; user?: MarginsUser };
export type Out = { status: number; body: unknown; setToken?: { token: string; expires: Date }; clearToken?: boolean };
const ok = (body: unknown, extra: Partial<Out> = {}): Out => ({ status: 200, body, ...extra });
const err = (status: number, message: string, extra: Record<string, unknown> = {}): Out => ({ status, body: { error: message, ...extra } });
const SESSION_MS = 90 * 864e5;
const secret = () => process.env.FINAL_REVIEW_SECRET || process.env.DATABASE_URL || "final-review-dev";

// ---------- input cleaning ----------
const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
/** Keep only the response shapes the grader understands, with sane sizes. */
export function cleanResp(q: any, r: any): unknown {
  if (!r || typeof r !== "object") return null;
  if (q.kind === "mc") return { choice: str(r.choice, 8) };
  if (q.kind === "ms") return { choices: Array.isArray(r.choices) ? r.choices.slice(0, 12).map((c: unknown) => str(c, 8)) : [] };
  if (q.kind === "match") return { rows: Array.isArray(r.rows) ? r.rows.slice(0, 12).map((c: unknown) => (typeof c === "number" && Number.isInteger(c) && c >= 0 && c < 20 ? c : null)) : [] };
  if (q.kind === "num") return { value: str(typeof r.value === "number" ? String(r.value) : r.value, 24) };
  return null;
}
const slimResult = (r: any) => ({ ...r, items: r.items.map((i: any) => ({ id: i.id, skill: i.skill, std: i.std, domain: i.domain, dok: i.dok, outcome: i.outcome, unsure: i.unsure, flagged: i.flagged, earned: i.earned, max: i.max })) });

// ---------- link and attempt resolution ----------
async function linkFor(slug: string) { if (slug === db.MAIN_SLUG) return db.ensureMainLink(); return db.getLinkBySlug(slug); }
async function currentAttempt(link: db.Link, ctx: Ctx) { return ctx.token ? db.attemptForSession(ctx.token, link.id) : undefined; }
/** A signed-in class member opening the link gets their own attempt back on any device; nobody else can use that attempt. */
async function accountAttempt(link: db.Link, ctx: Ctx) {
  if (!ctx.user || ctx.user.role !== "student") return undefined;
  if (!link.class_id) return undefined;
  const cls = await getClassById(link.class_id); if (!cls || !(await isStudentInClass(cls.id, ctx.user.id))) return undefined;
  return db.latestAttemptForStudent(link.id, ctx.user.id);
}
async function newSession(attempt: db.Attempt, extra: Record<string, unknown> = {}): Promise<Out> {
  const expires = new Date(Date.now() + SESSION_MS), token = await db.createFrSession(attempt.id, expires);
  return ok({ ok: true, ...extra }, { setToken: { token, expires } });
}

export async function info(slug: string, ctx: Ctx): Promise<Out> {
  const link = await linkFor(slug); if (!link) return err(404, "That review link was not found.");
  const open = db.linkOpen(link); const a = await currentAttempt(link, ctx);
  const linkedAvail = !a && (await accountAttempt(link, ctx));
  return ok({ title: link.title, open, ai: link.ai_enabled && !!process.env.ANTHROPIC_API_KEY, items: DIAGNOSTIC.length, signedIn: !!ctx.user, attempt: a ? { status: a.status, answered: Object.values(a.answers).filter((x) => x && x.resp).length } : null, accountAttempt: linkedAvail ? { status: linkedAvail.status } : null });
}

export async function start(slug: string, ctx: Ctx, body: any = {}): Promise<Out> {
  const link = await linkFor(slug); if (!link) return err(404, "That review link was not found.");
  if (!db.linkOpen(link)) return err(403, "This review is closed. Ask your teacher if you need it reopened.");
  const cur = await currentAttempt(link, ctx); if (cur) return ok({ ok: true, status: cur.status });
  const linked = await accountAttempt(link, ctx); if (linked) return newSession(linked, { status: linked.status });
  const name = cleanName(body?.name); if (!name || !isClean(name)) return err(400, "Please type your name or ID (at least 2 letters) so your teacher can see your progress.", { needName: true });
  // a whole school can share one network address, so this limit is generous; it only stops a script from creating thousands of attempts
  const key = `new:${db.hashSource(secret(), ctx.ip, link.id)}`; const t = await db.throttleTake(key, { max: 600, lockMs: 60 * 60 * 1000, longLockMs: 60 * 60 * 1000 });
  if (!t.allowed) return err(429, "Too many new reviews were started from this network. Please wait a bit and try again.", { retryAfterSec: t.retryAfterSec });
  let studentId: string | null = null;
  if (ctx.user && ctx.user.role === "student" && link.class_id) { const cls = await getClassById(link.class_id); if (cls && (await isStudentInClass(cls.id, ctx.user.id))) studentId = ctx.user.id; }
  const a = await db.createAttempt(link.id, BANK_VERSION, studentId, { nickname: name, period: cleanPeriod(body?.period), nameKey: nameKey(name) }); return newSession(a, { status: a.status, linked: !!studentId });
}

async function need(slug: string, ctx: Ctx): Promise<{ link: db.Link; a: db.Attempt } | Out> {
  const link = await linkFor(slug); if (!link) return err(404, "That review link was not found.");
  const a = await currentAttempt(link, ctx); if (!a) return err(401, "Your session ended. Start again or enter your four-digit code.", { signedOut: true });
  if (!db.linkOpen(link)) return err(403, "This review is closed.");
  return { link, a };
}
const isOut = (x: any): x is Out => typeof x.status === "number";

// ---------- diagnostic ----------
export async function form(slug: string, ctx: Ctx): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; const a = n.a;
  if (a.status === "submitted") return ok({ submitted: true });
  return ok({ submitted: false, items: DIAGNOSTIC.map(publicItem), answers: a.answers, rev: a.rev, index: a.current_index, code: a.code });
}
export async function save(slug: string, ctx: Ctx, body: any): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n;
  const incoming: Record<string, db.AnswerRec> = {}; const given = body && typeof body.answers === "object" && body.answers ? body.answers : {};
  for (const [id, v] of Object.entries<any>(given).slice(0, 80)) { const q = ITEM.get(id); if (!q || q.role !== "diag") continue; incoming[id] = { resp: cleanResp(q, v?.resp), unsure: !!v?.unsure, flagged: !!v?.flagged, t: Number.isFinite(v?.t) ? v.t : Date.now() }; }
  const idx = Number.isInteger(body?.index) ? Math.max(0, Math.min(DIAGNOSTIC.length - 1, body.index)) : null;
  const r = await db.saveAnswers(n.a.id, incoming, idx);
  if (r.submitted) return err(409, "This diagnostic was already submitted.", { submitted: true });
  return ok({ ok: true, rev: r.rev, answers: r.answers });
}
/** Optional: take the code before finishing so a student can stop and continue later. */
export async function earlyCode(slug: string, ctx: Ctx): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n;
  try { return ok({ code: await db.ensureAttemptCode(n.a) }); } catch (e) { if (e instanceof CodeSpaceExhausted) return err(503, "This class has used every four-digit code. Ask your teacher to archive old attempts.", { exhausted: true }); throw e; }
}
export async function submit(slug: string, ctx: Ctx): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; let a = n.a;
  if (a.status !== "submitted") { const result = scoreDiagnostic(a.answers); a = await db.submitAttempt(a.id, result, buildPlan(result)); }
  return reviewOut(n.link, a, true);
}

// ---------- review ----------
async function reviewOut(link: db.Link, a: db.Attempt, trySubmitCode: boolean): Promise<Out> {
  let code = a.code, codeProblem: string | null = null;
  if (!code && trySubmitCode) { try { code = await db.ensureAttemptCode(a); } catch (e) { if (e instanceof CodeSpaceExhausted) codeProblem = "This class has used all of its four-digit codes, so no code could be made. Your plan below is still saved while this page stays open. Ask your teacher for help."; else throw e; } }
  const events = await db.listEvents(a.id), opened = await db.openedLessons(a.id), state = reviewState(a.plan, a.result, events, opened);
  return ok({ submitted: true, title: link.title, code, codeProblem, linked: !!a.student_id, expires: link.archive_at, result: slimResult(a.result), plan: a.plan, state, ai: link.ai_enabled && !!process.env.ANTHROPIC_API_KEY, help: await db.openHelpCount(a.id) });
}
export async function review(slug: string, ctx: Ctx): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; if (n.a.status !== "submitted") return ok({ submitted: false });
  return reviewOut(n.link, n.a, true);
}
/** One diagnostic question after submission: the student's answer, the key and the explanation. The reflection (optional) is stored so the tutor can build on it. */
export async function diagItem(slug: string, ctx: Ctx, body: any): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; if (n.a.status !== "submitted") return err(409, "Submit the diagnostic first.");
  const q = ITEM.get(String(body?.item)); if (!q || q.role !== "diag") return err(404, "Question not found.");
  const mine: any = n.a.answers[q.id]; const g = gradeItem(q, mine?.resp);
  if (typeof body?.reflection === "string" && body.reflection.trim() && isClean(body.reflection)) await db.logTutor(n.a.id, null, q.id, "student", body.reflection.trim().slice(0, 500));
  return ok({ item: publicItem(q), response: mine?.resp ?? null, correct: g.correct, blank: g.blank, earned: g.earned, max: g.max, answer: answerText(q), explanation: q.explain, feedback: feedbackFor(q, mine?.resp, g), lesson: q.lesson, opening: q.kind === "mc" && mine?.resp?.choice ? OPENING(q, q.choices.find((c: any) => c.id === mine.resp.choice)?.text || "") : "What were you thinking when you answered this one?" });
}

// ---------- lessons and practice ----------
export async function lesson(slug: string, ctx: Ctx, body: any): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; if (n.a.status !== "submitted") return err(409, "Submit the diagnostic first.");
  const id = String(body?.lesson); const meta = LESSON_BY_ID.get(id), content = (LESSON_CONTENT as any)[id]; if (!meta || !content) return err(404, "Lesson not found.");
  await db.openLesson(n.a.id, id);
  const events = await db.listEvents(n.a.id); const done = new Map<string, any>(); for (const e of events) done.set(e.item + ":" + e.role, e);
  const view = (q: any) => { const evs = events.filter((e) => e.item === q.id); const last = evs[evs.length - 1]; return { ...publicItem(q), hintCount: (q.hints || []).length, done: !!last && (q.role !== "guided" || evs.some((e) => e.correct) || evs.length >= 3), lastCorrect: last ? last.correct : null, tries: evs.length }; };
  const orderIds = [...lessonGuidedItems(id)], indep = lessonIndependentItems(id);
  const st: any = reviewState(n.a.plan, n.a.result, events, await db.openedLessons(n.a.id));
  return ok({ lesson: { id, name: meta.name, group: meta.group, unit: meta.unit, domain: meta.domain, skills: meta.skills.map((s: string) => ({ id: s, name: SKILL_BY_ID.get(s).name, status: st.skills[s] })), ...content, ideaFig: ideaFigure(content), figInWorked: figureInWorked(content) }, guided: orderIds.map(view), independent: indep.map(view), status: st.lessons[id], why: n.a.plan.detail[id]?.reasons || [], ai: n.link.ai_enabled && !!process.env.ANTHROPIC_API_KEY });
}
const allowedRoles = new Set(["guided", "indep", "mixed", "follow"]);
export async function hint(slug: string, ctx: Ctx, body: any): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; if (n.a.status !== "submitted") return err(409, "Submit the diagnostic first.");
  const q = ITEM.get(String(body?.item)); if (!q || !allowedRoles.has(q.role)) return err(404, "Question not found.");
  const done = (await db.listEvents(n.a.id)).some((e) => e.item === q.id && (q.role !== "guided" || e.correct)); if (done) return err(409, "That question is already finished.");
  const level = await db.bumpHint(n.a.id, q.lesson, q.id) - 1; return ok({ hint: fallbackHint(q, level), level: level + 1, total: Math.max(q.hints?.length || 0, 3) });
}
export async function practice(slug: string, ctx: Ctx, body: any): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; if (n.a.status !== "submitted") return err(409, "Submit the diagnostic first.");
  const q = ITEM.get(String(body?.item)); if (!q || !allowedRoles.has(q.role)) return err(404, "Question not found.");
  const clientKey = str(body?.clientKey, 64); if (clientKey.length < 8) return err(400, "Missing request key.");
  const resp = cleanResp(q, body?.response), g = gradeItem(q, resp); if (g.blank) return err(400, "Answer the question first.");
  const prior = (await db.listEvents(n.a.id)).filter((e) => e.item === q.id);
  if (q.role === "guided" && prior.some((e) => e.correct)) return err(409, "You already solved this one.");
  const hints = await db.hintsUsed(n.a.id, q.lesson, q.id), tries = prior.length + 1;
  const rec = await db.recordPractice(n.a.id, { clientKey, item: q.id, role: q.role, response: resp, correct: g.correct, ratio: g.ratio, hints, tries, unsure: !!body?.unsure });
  const e = rec.row; // a repeated request returns the first stored grade
  const final = q.role !== "guided" || e.correct || e.tries >= 3;
  const out: Record<string, unknown> = { correct: e.correct, ratio: e.ratio, final, repeated: !rec.inserted, tries: e.tries };
  if (!e.correct) out.feedback = feedbackFor(q, e.response, gradeItem(q, e.response));
  if (final) { out.answer = answerText(q); out.explanation = q.explain; }
  if (!final) out.hint = fallbackHint(q, Math.min(e.tries - 1, 2));
  return ok(out);
}
export async function mixed(slug: string, ctx: Ctx, body: any): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; if (n.a.status !== "submitted") return err(409, "Submit the diagnostic first.");
  const gid = String(body?.group); if (!GROUPS.some((g: any) => g.id === gid)) return err(404, "Group not found.");
  const events = await db.listEvents(n.a.id), st = reviewState(n.a.plan, n.a.result, events, await db.openedLessons(n.a.id));
  const answered = [...new Set(events.map((e) => e.item))], items = pickMixed(gid, answered, st.skills, 4);
  const mine = events.filter((e) => ITEM.get(e.item)?.group === gid && (e.role === "mixed" || e.role === "follow")).map((e) => e.item);
  return ok({ items: items.map(publicItem), answeredHere: mine.length });
}
export async function followups(slug: string, ctx: Ctx): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; if (n.a.status !== "submitted") return err(409, "Submit the diagnostic first.");
  const events = await db.listEvents(n.a.id), done = new Set(events.map((e) => e.item));
  const rows = Object.entries<string>(n.a.plan.followups || {}).map(([skill, item]) => ({ skill, name: SKILL_BY_ID.get(skill)?.name, done: done.has(item), q: done.has(item) ? null : publicItem(ITEM.get(item)) }));
  return ok({ followups: rows.slice(0, 12) });
}

// ---------- help ----------
export async function help(slug: string, ctx: Ctx, body: any): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; if (n.a.status !== "submitted") return err(409, "Submit the diagnostic first.");
  if ((await db.openHelpCount(n.a.id)) >= 3) return ok({ ok: true, already: true });
  const msg = str(body?.message, 300).trim(); if (msg && !isClean(msg)) return err(400, "Please keep your note about the lesson. Your teacher will check in with you.");
  await db.createHelp(n.a.id, ITEM.has(String(body?.item)) ? ITEM.get(String(body.item)).lesson : LESSON_BY_ID.has(String(body?.lesson)) ? String(body.lesson) : null, ITEM.has(String(body?.item)) ? String(body.item) : null, msg);
  return ok({ ok: true });
}

// ---------- return code ----------
export async function resume(slug: string, ctx: Ctx, body: any): Promise<Out> {
  const link = await linkFor(slug); if (!link || !db.linkOpen(link)) return err(404, GENERIC_LOOKUP_ERROR);
  const src = `code:${db.hashSource(secret(), ctx.ip, link.id)}`, glob = `codeglob:${link.id}`;
  const a1 = await db.throttleTake(src, { max: 15 }), a2 = await db.throttleTake(glob, { max: THROTTLE.globalMaxFails, lockMs: THROTTLE.globalLockMs, longLockMs: THROTTLE.globalLockMs });
  if (!a1.allowed || !a2.allowed) return err(429, "Too many tries. Please wait a few minutes, then try again.", { retryAfterSec: Math.max(a1.retryAfterSec, a2.retryAfterSec) });
  const code = normalizeCode(body?.code), who = nameKey(cleanName(body?.name) || ""); const a = code ? await db.findAttemptByCode(link.id, code) : undefined;
  // an attempt linked to a class account only opens for that signed-in account; to anyone else it looks like a wrong code
  // the code alone is not enough: the name typed at the start must match too, so guessing a classmate's four digits gets nowhere
  if (!a || (a.student_id ? a.student_id !== ctx.user?.id : !who || a.name_key !== who)) return err(404, GENERIC_LOOKUP_ERROR);
  await db.throttleRelease(src); await db.throttleRelease(glob);
  return newSession(a, { status: a.status });
}
export async function signOut(): Promise<Out> { return ok({ ok: true }, { clearToken: true }); }

// ---------- AI tutor ----------
const TutorSchema = z.object({ reply: z.string().min(1).max(900) });
export async function tutor(slug: string, ctx: Ctx, body: any): Promise<Out> {
  const n = await need(slug, ctx); if (isOut(n)) return n; const { link, a } = n; if (a.status !== "submitted") return err(409, "Submit the diagnostic first.");
  const lessonId = LESSON_BY_ID.has(String(body?.lesson)) ? String(body.lesson) : null, q = ITEM.get(String(body?.item));
  const item = q || null, lid = item ? item.lesson : lessonId; if (!lid) return err(404, "Lesson not found.");
  const aiOn = link.ai_enabled && !!process.env.ANTHROPIC_API_KEY, content = (LESSON_CONTENT as any)[lid];
  const events = await db.listEvents(a.id), mine = item ? events.filter((e) => e.item === item.id) : [];
  const message = str(body?.message, 600).trim();
  // opening turn for a diagnostic question: invite reflection first (no model needed)
  if (item && item.role === "diag" && !message) { const r: any = a.answers[item.id]?.resp; return ok({ reply: OPENING(item, r?.choice ? item.choices?.find((c: any) => c.id === r.choice)?.text || "that answer" : "your answer"), mode: "reflect", ai: aiOn }); }
  if (!message) return err(400, "Write a message first.");
  if (!isClean(message)) return ok({ reply: "Let's keep this about the lesson. If something else is going on, the Ask my teacher button sends your teacher a note.", mode: "redirect", ai: aiOn });
  if (!aiOn) return ok({ reply: item ? fallbackHint(item, Math.min(2, await db.hintsUsed(a.id, item.lesson, item.id))) : "The tutor is not turned on for this class. Re-read the lesson goal and the worked example, then try the guided practice. You can also use Ask my teacher.", mode: "hint", ai: false });
  if ((await db.tutorTurns(a.id)) >= 60) return ok({ reply: "That is a lot of questions for one sitting. Try the practice with what you have learned, or use Ask my teacher for more help.", mode: "limit", ai: true });
  await db.logTutor(a.id, lid, item?.id || null, "student", message);
  const answered = item ? (item.role === "diag" ? true : mine.some((e) => e.correct) || (item.role !== "guided" && mine.length > 0) || mine.length >= 3) : false;
  const reflected = item ? await db.reflectedOn(a.id, item.id) : false;
  const policy = item ? tutorPolicy({ role: item.role, answered, reflected, hintsUsed: await db.hintsUsed(a.id, lid, item.id), tries: mine.length }) : { mode: "hint", reveal: false };
  const history: any[] = await db.recentTutor(a.id, lid, item?.id || null, 6); history.pop(); // the newest row is the message we are answering now
  let reply = "", used = "ai";
  try {
    const r = await callKoraStructured({ model: "claude-sonnet-4-6", maxTokens: 400, system: TUTOR_SYSTEM, cacheSystemPrompt: false, messages: [{ role: "user", content: (tutorContext as any)({ lesson: content, item, policy, studentMessage: message, history }) + "\n\nReturn JSON: {\"reply\": \"your next message to the student\"}." }], schema: TutorSchema });
    reply = r.data.reply.trim(); const chk = checkTutorReply(reply, { item, reveal: policy.reveal, maxWords: 140 }); if (!chk.ok) { reply = ""; used = "checked"; }
  } catch (e) { if (!(e instanceof KoraConfigError)) console.error("final-review tutor failed"); reply = ""; used = "fallback"; }
  if (!reply) reply = item ? (policy.reveal ? item.explain : fallbackHint(item, Math.min(2, await db.hintsUsed(a.id, lid, item.id)))) : "Let's go back to the lesson goal. Which part of it feels least clear?";
  await db.logTutor(a.id, lid, item?.id || null, "tutor", reply);
  return ok({ reply, mode: policy.mode, ai: used === "ai" });
}

// ---------- teacher ----------
export async function teacherReport(link: db.Link) {
  const rows = await db.attemptsForLink(link.id), events = await db.eventsForLink(link.id), openedAll = await db.openedForLink(link.id);
  const evBy = new Map<string, any[]>(), opBy = new Map<string, string[]>();
  for (const e of events) { (evBy.get(e.attempt) ?? evBy.set(e.attempt, []).get(e.attempt)!).push(e); }
  for (const o of openedAll) { (opBy.get(o.attempt) ?? opBy.set(o.attempt, []).get(o.attempt)!).push(o.lesson); }
  const bySkill: Record<string, { missed: number; tested: number; independent: number; needs: number }> = {};
  const students = rows.map((r) => {
    if (r.status !== "submitted") return { id: r.id, label: r.label, name: r.nickname || r.student_name, period: r.period, linked: !!r.student_id, code: r.code, status: r.status, answered: Object.values(r.answers).filter((x: any) => x && x.resp).length, started: r.started_at, support: r.open_help > 0, help: r.open_help };
    const st = reviewState(r.plan, r.result, evBy.get(r.id) || [], opBy.get(r.id) || []);
    for (const i of r.result.items) { const b = (bySkill[i.skill] ??= { missed: 0, tested: 0, independent: 0, needs: 0 }); b.tested++; if (i.outcome !== "correct") b.missed++; }
    for (const [sk, s] of Object.entries<any>(st.skills)) { const b = (bySkill[sk] ??= { missed: 0, tested: 0, independent: 0, needs: 0 }); if (s.status === "independent") b.independent++; if (s.status === "needs_practice") b.needs++; }
    const needsPractice = Object.values<any>(st.lessons).filter((l) => l.status === "needs_practice").length, practised = (evBy.get(r.id) || []).length;
    const stale = Date.now() - new Date(r.last_seen_at).getTime() > 3 * 864e5 && practised === 0;
    return { id: r.id, label: r.label, name: r.nickname || r.student_name, period: r.period, linked: !!r.student_id, code: r.code, status: r.status, score: r.result.pct, earned: r.result.earned, max: r.result.max, counts: st.counts, top: r.plan.top, practised, opened: (opBy.get(r.id) || []).length, needsPractice, help: r.open_help, support: r.open_help > 0 || needsPractice >= 2 || stale, reason: r.open_help > 0 ? "Asked for help" : needsPractice >= 2 ? "Missed recent practice in two or more lessons" : stale ? "Has not started the review" : null, started: r.started_at, submitted: r.submitted_at };
  });
  const skills = Object.entries(bySkill).map(([id, b]) => ({ id, name: SKILL_BY_ID.get(id)?.name, lesson: SKILL_BY_ID.get(id)?.lesson, ...b })).sort((a, b) => b.missed - a.missed || b.needs - a.needs);
  const submitted = students.filter((s) => s.status === "submitted").length;
  return { students, skills, totals: { started: rows.length, submitted, reviewing: students.filter((s: any) => s.practised > 0).length, support: students.filter((s: any) => s.support).length }, lessons: LESSONS.map((l: any) => ({ id: l.id, name: l.name })), statusLabels: STATUS };
}
