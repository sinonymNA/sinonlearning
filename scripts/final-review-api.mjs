// HTTP-level checks for the Final Exam Review against a running server + Postgres.
// usage: DATABASE_URL=... node scripts/final-review-api.mjs --url http://localhost:3210
import assert from "node:assert/strict";
import pg from "pg";
import { DIAGNOSTIC, ITEM } from "../lib/finalreview/bank.mjs";
import { scoreDiagnostic } from "../lib/finalreview/engine.mjs";
const MAX = scoreDiagnostic({}).max;

const ui = process.argv.indexOf("--url"); const BASE = ui > 0 ? process.argv[ui + 1] : "http://localhost:3210";
let passed = 0; const log = (n) => { passed++; console.log("  ok -", n); };
class Jar { constructor() { this.c = {}; } hdr() { return Object.entries(this.c).map(([k, v]) => `${k}=${v}`).join("; "); } eat(res) { for (const s of res.headers.getSetCookie?.() || []) { const [kv] = s.split(";"); const i = kv.indexOf("="); if (/Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(s)) delete this.c[kv.slice(0, i)]; else this.c[kv.slice(0, i)] = kv.slice(i + 1); } } }
async function call(jar, path, body, ip) {
  if (body && path.startsWith("/api/final-review/") && !path.endsWith("/teacher")) { if (body.action === "start" && !body.name) body = { ...body, name: "Test Kid" }; if (body.action === "resume" && !("name" in body)) body = { ...body, name: "test  kid" }; } const res = await fetch(BASE + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", cookie: jar.hdr(), "x-forwarded-for": ip || "10.0.0.1" }, body: body ? JSON.stringify(body) : undefined }); jar.eat(res); let j = null; try { j = await res.json(); } catch {} return { s: res.status, j }; }
const fr = (slug, jar, body, ip) => call(jar, `/api/final-review/${slug}`, body, ip);
const answerKey = (q) => q.kind === "mc" ? { choice: q.key } : q.kind === "ms" ? { choices: q.key } : q.kind === "match" ? { rows: q.key } : { value: String(q.key) };
const wrongKey = (q) => q.kind === "mc" ? { choice: q.choices.find((c) => c.id !== q.key).id } : q.kind === "ms" ? { choices: [q.choices.find((c) => !q.key.includes(c.id)).id] } : q.kind === "match" ? { rows: q.key.map(() => 0).map((_, i) => (q.key[i] === 0 ? 1 : 0)) } : { value: String(q.key + 7777) };

// --- teacher + classes ---
const stamp = Date.now(), T = new Jar();
let r = await call(T, "/api/margins/auth/signup", { email: `t${stamp}@example.test`, password: "teacherpass1", name: "Test Teacher", role: "teacher" }); assert.equal(r.s, 200, JSON.stringify(r.j));
const mkClass = async (jar, n) => { const x = await call(jar, "/api/margins/classes", { name: n }); assert.equal(x.s < 300, true, JSON.stringify(x.j)); return x.j.class?.id || x.j.id; };
const c1 = await mkClass(T, "Period 1"), c2 = await mkClass(T, "Period 2");
const teacher = (jar, b) => call(jar, "/api/final-review/teacher", b);
const L1 = (await teacher(T, { action: "create", classId: c1, title: "Period 1 review" })).j.link, L2 = (await teacher(T, { action: "create", classId: c2 })).j.link;
assert.ok(L1.slug && L2.slug && L1.slug !== L2.slug); log("teacher creates a link per class");
const T2 = new Jar(); await call(T2, "/api/margins/auth/signup", { email: `u${stamp}@example.test`, password: "teacherpass1", name: "Other Teacher", role: "teacher" });
assert.equal((await teacher(T2, { action: "links", classId: c1 })).s, 404); assert.equal((await teacher(T2, { action: "report", linkId: L1.id })).s, 404); assert.equal((await teacher(new Jar(), { action: "links", classId: c1 })).s, 401); log("another teacher and anonymous users cannot see the class");

// --- take the diagnostic ---
const A = new Jar(); assert.equal((await fr(L1.slug, A)).j.open, true);
assert.equal((await fr(L1.slug, A, { action: "form" })).s, 401); log("no session, no form");
assert.equal((await fr(L1.slug, A, { action: "start" })).s, 200);
const f = (await fr(L1.slug, A, { action: "form" })).j; assert.equal(f.items.length, 50);
const raw = JSON.stringify(f); for (const bad of ['"key"', '"explain"', '"feedback"', '"rowFeedback"', '"hints"']) assert.ok(!raw.includes(bad), "leaked " + bad); log("50 questions served with no keys, explanations or feedback");
// answer a mix: first 30 right, 10 wrong, one guessed-correct, rest blank
const ans = {}; DIAGNOSTIC.forEach((q, i) => { if (i < 30) ans[q.id] = { resp: answerKey(q), t: 1000 + i, unsure: i === 3 }; else if (i < 40) ans[q.id] = { resp: wrongKey(q), t: 1000 + i }; });
let sv = await fr(L1.slug, A, { action: "save", answers: ans, index: 12 }); assert.equal(sv.s, 200); assert.equal(sv.j.rev, 1);
const sv2 = await fr(L1.slug, A, { action: "save", answers: { [DIAGNOSTIC[0].id]: { resp: wrongKey(DIAGNOSTIC[0]), t: 5 } }, index: 12 }); assert.equal(sv2.j.answers[DIAGNOSTIC[0].id].t, 1000, "older write from a stale tab is ignored"); log("autosave merges per question; stale tab cannot overwrite newer answer");
const f2 = (await fr(L1.slug, A, { action: "form" })).j; assert.equal(f2.index, 12); assert.equal(Object.keys(f2.answers).length, 40); log("refresh restores answers and position");
const junk = await fr(L1.slug, A, { action: "save", answers: { "nope:x": { resp: { choice: "A" } }, [DIAGNOSTIC[45].id]: { resp: { choice: "x".repeat(500) } } } }); assert.equal(junk.s, 200); log("junk answers are cleaned, not trusted");
const par6 = await Promise.all(Array.from({ length: 6 }, () => fr(L1.slug, A, { action: "submit" }))); const [s1, s2] = par6; assert.ok(par6.every((p) => p.s === 200 && p.j.code === s1.j.code));
assert.equal(s1.s, 200); assert.equal(s2.s, 200); assert.match(s1.j.code, /^\d{4}$/); assert.equal(s1.j.code, s2.j.code); log("double submit gives one result and one four-digit code: " + s1.j.code.replace(/\d/g, "•"));
const rv = s1.j; assert.equal(rv.plan.top.length, 3); assert.ok(rv.result.earned > 0 && rv.result.max === MAX); assert.ok(rv.result.items.every((i) => !("key" in i)));
const again = (await fr(L1.slug, A, { action: "review" })).j; assert.deepEqual(again.plan, rv.plan); assert.equal(again.code, rv.code); log("review is stable and plan has three priority lessons");
assert.equal((await fr(L1.slug, A, { action: "save", answers: ans })).s, 409); assert.equal((await fr(L1.slug, A, { action: "form" })).j.submitted, true); log("no edits after submission");
const code = rv.code, planA = rv.plan;

// --- return by code on another device ---
const B = new Jar(); const ipB = "10.0.0.50";
let x = await fr(L1.slug, B, { action: "resume", code: "0000" }, ipB); if (code !== "0000") assert.equal(x.s, 404);
assert.equal((await fr(L1.slug, B, { action: "review" }, ipB)).s, 401);
x = await fr(L1.slug, B, { action: "resume", code: code.slice(0, 2) + " " + code.slice(2) }, ipB); assert.equal(x.s, 200);
const rb = (await fr(L1.slug, B, { action: "review" }, ipB)).j; assert.deepEqual(rb.plan, planA); assert.equal(rb.code, code); log("new browser session: code reopens the same plan");
for (const bad of ["123", "12345", "abcd", "", null]) assert.equal((await fr(L1.slug, new Jar(), { action: "resume", code: bad }, "10.0.0.51")).s, 404); log("malformed codes get the generic error");

// --- throttling ---
const ipT = "10.0.0.77", wrong = code === "9999" ? "9998" : "9999"; let last;
for (let i = 0; i < 16; i++) last = await fr(L1.slug, new Jar(), { action: "resume", code: wrong }, ipT);
assert.equal(last.s, 429); assert.ok(last.j.retryAfterSec > 600);
const locked = await fr(L1.slug, new Jar(), { action: "resume", code }, ipT); assert.equal(locked.s, 429); log("15 wrong tries lock that source, even for the right code");
const par = await Promise.all(Array.from({ length: 30 }, () => fr(L1.slug, new Jar(), { action: "resume", code: wrong }, "10.0.0.88"))); assert.ok(par.filter((p) => p.s === 429).length >= 12, "parallel guessing is counted"); log("parallel guesses cannot dodge the limit");
const ok2 = await fr(L1.slug, new Jar(), { action: "resume", code }, "10.0.0.99"); assert.equal(ok2.s, 200); log("other sources are unaffected");
assert.ok(!JSON.stringify((await fr(L1.slug, new Jar(), { action: "resume", code: wrong }, "10.0.0.120")).j).match(/expired|locked|exist/i)); log("generic error text");

// --- cross class ---
const X = new Jar(); assert.equal((await fr(L2.slug, X, { action: "resume", code }, "10.0.0.130")).s, 404); // code exists only in class 1 (unless coincidence below)
X.c[`fr_${L2.slug}`] = A.c[`fr_${L1.slug}`]; assert.equal((await fr(L2.slug, X, { action: "review" })).s, 401); log("a code or session from one class link does not open another");

// --- practice, hints, idempotency ---
const first = rv.plan.top[0], lessonResp = await fr(L1.slug, A, { action: "lesson", lesson: first }); assert.equal(lessonResp.s, 200);
const les = lessonResp.j; assert.ok(les.lesson.story && les.lesson.worked && les.guided.length >= 2 && les.independent.length >= 2); assert.ok(!JSON.stringify(les.guided).includes('"key"'));
const g0 = ITEM.get(les.guided[0].id), h = await fr(L1.slug, A, { action: "hint", item: g0.id, lesson: first }); assert.equal(h.s, 200); assert.ok(h.j.hint);
const k1 = "client-key-0001"; const w = await fr(L1.slug, A, { action: "practice", item: g0.id, clientKey: k1, response: wrongKey(g0) }); assert.equal(w.j.correct, false); assert.ok(!w.j.answer, "no answer revealed after first wrong try"); assert.ok(w.j.feedback.length && w.j.hint);
const dupe = await Promise.all([1, 2, 3].map(() => fr(L1.slug, A, { action: "practice", item: g0.id, clientKey: k1, response: wrongKey(g0) }))); assert.ok(dupe.every((d) => d.j.tries === 1)); log("guided: hint, feedback without answer, repeated click counts once");
const rt = await fr(L1.slug, A, { action: "practice", item: g0.id, clientKey: "client-key-0002", response: answerKey(g0) }); assert.equal(rt.j.correct, true); assert.ok(rt.j.explanation); assert.equal((await fr(L1.slug, A, { action: "practice", item: g0.id, clientKey: "client-key-0003", response: answerKey(g0) })).s, 409);
const i0 = ITEM.get(les.independent[0].id), pi = await fr(L1.slug, A, { action: "practice", item: i0.id, clientKey: "client-key-0004", response: wrongKey(i0) }); assert.equal(pi.j.final, true); assert.ok(pi.j.explanation);
const pi2 = await fr(L1.slug, A, { action: "practice", item: i0.id, clientKey: "client-key-0005", response: answerKey(i0) }); assert.equal(pi2.j.correct, false, "an independent question is scored once; a retry returns the first grade"); assert.equal(pi2.j.repeated, true); log("independent: scored once, retry returns first grade");
const diagLeak = await fr(L1.slug, A, { action: "practice", item: DIAGNOSTIC[0].id, clientKey: "client-key-0006", response: answerKey(DIAGNOSTIC[0]) }); assert.equal(diagLeak.s, 404); log("diagnostic items cannot be used as a practice oracle");
const st = (await fr(L1.slug, A, { action: "review" })).j.state; assert.ok(["with_support", "needs_practice", "in_progress"].includes(st.lessons[first].status)); assert.ok(st.lessons[first].label); log("statuses update from practice; diagnostic result unchanged: " + st.lessons[first].label);
assert.equal((await fr(L1.slug, A, { action: "review" })).j.result.earned, rv.result.earned);
const mx = (await fr(L1.slug, A, { action: "mixed", group: ITEM.get(first + "x")?.group || les.lesson.group })).j; assert.ok(mx.items.length >= 1); assert.ok((await fr(L1.slug, A, { action: "followups" })).j.followups.length >= 0); log("mixed practice and follow-up checks load");

// --- tutor without AI, help ---
const tu = await fr(L1.slug, A, { action: "tutor", lesson: first, item: les.guided[1].id, message: "I think it is B because it sounds right" }); assert.equal(tu.s, 200); assert.equal(tu.j.ai, false); assert.ok(tu.j.reply.length > 10); log("tutor falls back to a prewritten hint with no AI");
const open = await fr(L1.slug, A, { action: "tutor", item: DIAGNOSTIC[35].id }); assert.equal(open.j.mode, "reflect"); const di = await fr(L1.slug, A, { action: "diag_item", item: DIAGNOSTIC[35].id }); assert.ok(di.j.explanation && di.j.answer); log("diagnostic answer review: reflection prompt then explanation");
assert.equal((await fr(L1.slug, A, { action: "help", lesson: first, message: "I do not get step 2" })).s, 200);

// --- teacher reporting and recovery ---
const rep = (await teacher(T, { action: "report", linkId: L1.id })).j.report; assert.ok(rep.totals.submitted >= 1 && rep.skills.length > 20); const me = rep.students.find((s) => s.code === code); assert.ok(me && me.help === 1 && me.support); assert.ok(!JSON.stringify(rep).includes("tokenHash")); log("teacher report: needs by skill, progress, student needing support");
const newCode = (await teacher(T, { action: "reset_code", linkId: L1.id, attemptId: me.id })).j.code; assert.match(newCode, /^\d{4}$/); assert.notEqual(newCode, code);
assert.equal((await fr(L1.slug, A, { action: "review" })).s, 401, "old devices are signed out"); assert.equal((await fr(L1.slug, new Jar(), { action: "resume", code }, "10.0.1.1")).s, 404);
const C = new Jar(); assert.equal((await fr(L1.slug, C, { action: "resume", code: newCode }, "10.0.1.2")).s, 200); assert.deepEqual((await fr(L1.slug, C, { action: "review" })).j.plan, planA); log("teacher reset: old code and sessions dead, new code reopens the same plan");
assert.equal((await teacher(T2, { action: "reset_code", linkId: L1.id, attemptId: me.id })).s, 404); log("only the owning teacher can reset");

// --- many students at once: unique codes ---
const N = 40; const outs = await Promise.all(Array.from({ length: N }, async (_, i) => { const j = new Jar(); await fr(L2.slug, j, { action: "start" }, "10.1.0." + i); await fr(L2.slug, j, { action: "save", answers: Object.fromEntries(DIAGNOSTIC.slice(0, 5 + (i % 20)).map((q, k) => [q.id, { resp: i % 2 ? answerKey(q) : wrongKey(q), t: k + 1 }])) }, "10.1.0." + i); return (await fr(L2.slug, j, { action: "submit" }, "10.1.0." + i)).j.code; }));
assert.equal(new Set(outs).size, N); assert.ok(outs.every((c) => /^\d{4}$/.test(c))); log(`${N} simultaneous submissions got ${N} different codes`);
const all = new Set(outs);

// --- all-blank and all-correct ---
const E = new Jar(); await fr(L2.slug, E, { action: "start" }, "10.2.0.1"); const eb = (await fr(L2.slug, E, { action: "submit" }, "10.2.0.1")).j; assert.equal(eb.result.earned, 0); assert.equal(eb.plan.note, "blank"); assert.equal(eb.plan.top.length, 3); log("blank diagnostic still produces a usable plan");
const F = new Jar(); await fr(L2.slug, F, { action: "start" }, "10.2.0.2"); await fr(L2.slug, F, { action: "save", answers: Object.fromEntries(DIAGNOSTIC.map((q, k) => [q.id, { resp: answerKey(q), t: k + 1 }])) }, "10.2.0.2"); const ec = (await fr(L2.slug, F, { action: "submit" }, "10.2.0.2")).j; assert.equal(ec.result.earned, MAX); assert.equal(ec.plan.note, "limited-evidence"); log("all-correct diagnostic is labelled limited evidence, not mastery");

// --- code space exhaustion ---
if (process.env.DATABASE_URL) {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL }); const L3 = (await teacher(T, { action: "create", classId: c1, title: "Full" })).j.link;
  await pool.query(`INSERT INTO fr_attempts (id, link_id, code, bank_version, status) SELECT gen_random_uuid(), $1, lpad(n::text, 4, '0'), 'x', 'in_progress' FROM generate_series(0, 9998) n`, [L3.id]);
  const G = new Jar(); await fr(L3.slug, G, { action: "start" }, "10.3.0.1"); const near = (await fr(L3.slug, G, { action: "submit" }, "10.3.0.1")).j; assert.equal(near.code, "9999"); log("last free code is still found when 9,999 are taken");
  const H = new Jar(); await fr(L3.slug, H, { action: "start" }, "10.3.0.2"); const full = await fr(L3.slug, H, { action: "submit" }, "10.3.0.2"); assert.equal(full.s, 200); assert.equal(full.j.code, null); assert.ok(full.j.codeProblem); assert.equal(full.j.plan.top.length, 3);
  assert.equal((await fr(L3.slug, H, { action: "early_code" }, "10.3.0.2")).s, 503); log("exhausted code space is reported clearly; the plan is still delivered");
  await pool.end();
}


// --- the open route: no class, no login; name + code; teacher code mode ---
const TCODE = process.env.FINAL_REVIEW_TEACHER_CODE; const MAIN = "econfinal";
{
  const S = new Jar(); assert.equal((await fr(MAIN, S)).j.open, true);
  assert.equal((await fr(MAIN, S, { action: "start", name: " " }, "10.5.0.1")).s, 400); assert.equal((await fr(MAIN, S, { action: "start", name: "<b>" }, "10.5.0.1")).s, 400);
  assert.equal((await fr(MAIN, S, { action: "start", name: "Sam K", period: "3rd" }, "10.5.0.1")).s, 200); log("open route: a name is required, no account needed");
  await fr(MAIN, S, { action: "save", answers: Object.fromEntries(DIAGNOSTIC.slice(0, 20).map((q, k) => [q.id, { resp: answerKey(q), t: k + 1 }])) }, "10.5.0.1"); const sub = (await fr(MAIN, S, { action: "submit" }, "10.5.0.1")).j; assert.match(sub.code, /^\d{4}$/);
  assert.equal((await fr(MAIN, new Jar(), { action: "resume", code: sub.code, name: "" }, "10.5.0.2")).s, 404); assert.equal((await fr(MAIN, new Jar(), { action: "resume", code: sub.code, name: "Someone Else" }, "10.5.0.2")).s, 404);
  const back = new Jar(); assert.equal((await fr(MAIN, back, { action: "resume", code: sub.code, name: "  SAM   k " }, "10.5.0.3")).s, 200); assert.deepEqual((await fr(MAIN, back, { action: "review" }, "10.5.0.3")).j.plan, sub.plan); log("code alone does not open a plan; code + the same name does, from another browser");
  const open = (await fr(MAIN, new Jar(), { action: "start", name: "Kid Two", period: "4th" }, "10.5.0.4")); assert.equal(open.s, 200);
  if (TCODE) {
    const TC = new Jar(); assert.equal((await teacher(TC, { action: "teacher_status" })).j.authed, false); assert.equal((await teacher(TC, { action: "report", linkId: sub.linkId || "x" })).s, 401);
    assert.equal((await teacher(TC, { action: "teacher_login", code: "nope-nope" })).s, 401); const li = await teacher(TC, { action: "teacher_login", code: TCODE }); assert.equal(li.s, 200); assert.equal((await teacher(TC, { action: "teacher_status" })).j.authed, true);
    const main = (await teacher(TC, { action: "main" })).j.link; assert.equal(main.slug, MAIN); const rep = (await teacher(TC, { action: "report", linkId: main.id })).j.report;
    const sam = rep.students.find((x) => x.code === sub.code); assert.ok(sam && sam.name === "Sam K" && sam.period === "3rd"); assert.ok(rep.students.some((x) => x.name === "Kid Two" && x.period === "4th")); log("teacher code mode sees everyone on the open route with names and periods");
    const nc = (await teacher(TC, { action: "reset_code", linkId: main.id, attemptId: sam.id })).j.code; assert.match(nc, /^\d{4}$/); assert.equal((await fr(MAIN, new Jar(), { action: "resume", code: nc, name: "Sam K" }, "10.5.0.5")).s, 200); log("teacher resets a lost code; the student returns with the new one");
    assert.equal((await teacher(TC, { action: "report", linkId: L1.id })).s, 404); assert.equal((await teacher(T, { action: "report", linkId: main.id })).s, 404); log("teacher code cannot read class links; a Margins teacher cannot read the open route");
    let lk; for (let i = 0; i < 6; i++) lk = await call(new Jar(), "/api/final-review/teacher", { action: "teacher_login", code: "wrong-code-" + i }, "10.5.9.9"); assert.equal(lk.s, 429); assert.equal((await call(new Jar(), "/api/final-review/teacher", { action: "teacher_login", code: TCODE }, "10.5.9.9")).s, 429); log("teacher code guessing is throttled");
    // the demo class
    assert.equal((await teacher(new Jar(), { action: "demo_load" })).s, 401);
    const demo = await teacher(TC, { action: "demo_load" }); assert.equal(demo.s, 200); assert.ok(demo.j.students >= 20); assert.equal(demo.j.slug, "econdemo");
    const dl = (await teacher(TC, { action: "open_links" })).j.links; assert.ok(dl.some((l) => l.slug === "econdemo") && dl.some((l) => l.slug === "econfinal"));
    const drep = (await teacher(TC, { action: "report", linkId: demo.j.link.id })).j.report; assert.ok(drep.totals.submitted >= 18 && drep.totals.reviewing >= 5 && drep.skills.length > 20 && drep.students.some((x) => x.partial === undefined && x.status === "in_progress")); assert.ok(drep.students.some((x) => x.support));
    const ds = new Jar(); assert.equal((await fr("econdemo", ds, { action: "resume", code: "0427", name: "Demo Student" }, "10.6.0.1")).s, 200); const dr = (await fr("econdemo", ds, { action: "review" }, "10.6.0.1")).j; assert.equal(dr.plan.top.length, 3); assert.equal(dr.code, "0427");
    assert.equal((await fr("econdemo", new Jar(), { action: "resume", code: "0427", name: "Someone" }, "10.6.0.2")).s, 404);
    const again = await teacher(TC, { action: "demo_load" }); assert.equal(again.s, 200); assert.equal((await teacher(TC, { action: "report", linkId: again.j.link.id })).j.report.students.length, drep.students.length); log("demo class: made-up students, reports, and a demo student that opens with name + code 0427; reloading is repeatable");
    assert.equal((await teacher(TC, { action: "demo_remove" })).s, 200); assert.equal((await fr("econdemo", new Jar())).s, 404); log("demo can be removed");
    await teacher(TC, { action: "teacher_logout" }); assert.equal((await teacher(TC, { action: "main" })).s, 401); log("teacher logout");
  } else console.log("  (skipped teacher-code checks: set FINAL_REVIEW_TEACHER_CODE)");
}

// --- closed link ---
await teacher(T, { action: "update", linkId: L2.id, enabled: false }); assert.equal((await fr(L2.slug, new Jar(), { action: "start" }, "10.4.0.1")).s, 403); assert.equal((await fr(L2.slug, F, { action: "review" })).s, 403); log("disabled link refuses students"); await teacher(T, { action: "update", linkId: L2.id, enabled: true });
console.log(`\n${passed} checks passed`);
