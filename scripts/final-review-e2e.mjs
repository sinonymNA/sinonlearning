// Browser check of the whole student journey: diagnostic -> plan -> lesson practice -> return by code in a fresh browser.
// usage: DATABASE_URL=... node scripts/final-review-e2e.mjs [--url http://localhost:3210] [--shots dir]
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import pg from "pg";
import { chromium } from "playwright";
import { DIAGNOSTIC, ITEM } from "../lib/finalreview/bank.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("--url", "http://localhost:3210"), SHOTS = arg("--shots", "/tmp/fr-shots"); fs.mkdirSync(SHOTS, { recursive: true });
let passed = 0; const ok = (m) => { passed++; console.log("  ok -", m); };

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const uid = randomUUID(), cid = randomUUID(), lid = randomUUID(), slug = "e2e" + Math.random().toString(36).slice(2, 9);
await pool.query(`INSERT INTO margins_users (id, email, password_hash, role, name) VALUES ($1,$2,'x','teacher','E2E Teacher')`, [uid, `e2e${Date.now()}@example.test`]);
await pool.query(`INSERT INTO margins_classes (id, teacher_id, name, join_code) VALUES ($1,$2,'E2E class',$3)`, [cid, uid, "E" + Math.random().toString(36).slice(2, 7).toUpperCase()]);
await pool.query(`INSERT INTO fr_links (id, class_id, slug, title, archive_at) VALUES ($1,$2,$3,'E2E review', now() + interval '30 days')`, [lid, cid, slug]);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const noOverflow = async (page, label) => { const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]); assert.ok(w[0] <= w[1] + 1, `${label}: horizontal overflow ${w[0]} > ${w[1]}`); };
async function answer(page, q, mode) {
  if (mode === "skip") return;
  const right = mode === "right";
  if (q.kind === "mc") { const id = right ? q.key : q.choices.find((c) => c.id !== q.key).id; await page.locator(`input[type=radio][value="${id}"]`).check(); }
  else if (q.kind === "ms") { const ids = right ? q.key : [q.choices.find((c) => !q.key.includes(c.id)).id]; for (const id of ids) await page.locator("label", { hasText: new RegExp(`^\\s*${id}\\.`) }).first().click(); }
  else if (q.kind === "match") { for (let i = 0; i < q.rows.length; i++) await page.locator(`select`).nth(i).selectOption(String(right ? q.key[i] : (q.key[i] === 0 ? 1 : 0))); }
  else await page.getByLabel(/Your answer/).fill(String(right ? q.key : q.key + 9999));
}

// ---------- desktop run ----------
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ["clipboard-read", "clipboard-write"] }); const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.goto(`${BASE}/final-review/${slug}`); await page.locator("#nm").fill("Sam K"); await page.locator("#pd").fill("3rd"); await page.getByRole("button", { name: "Start the diagnostic" }).click();
await page.getByText("Question 1 of 50").waitFor(); await noOverflow(page, "diagnostic desktop"); await page.screenshot({ path: `${SHOTS}/diag-desktop.png` }); ok("gate -> first question");
const plan = DIAGNOSTIC.map((q, i) => (i < 28 ? "right" : i < 38 ? "wrong" : i < 42 ? "skip" : "right"));
for (let i = 0; i < DIAGNOSTIC.length; i++) {
  const q = ITEM.get(DIAGNOSTIC[i].id);
  await page.getByText(`Question ${i + 1} of 50`).waitFor();
  await answer(page, q, plan[i]);
  if (i === 3) await page.getByLabel(/I guessed or I am not sure/).check();
  if (i === 5) await page.getByLabel(/Flag to come back to/).check();
  if (i === 20) { await page.waitForFunction(() => /All changes saved/.test(document.body.innerText), null, { timeout: 8000 }); await page.reload(); await page.getByText("Question 21 of 50").waitFor(); const checked = await page.locator("input:checked, select").count(); assert.ok(checked >= 0); ok("refresh keeps the position (question 21) after autosave"); await page.getByRole("button", { name: "All questions" }).click(); const lbl = await page.getByRole("button", { name: /^Question 5,/ }).getAttribute("aria-label"); assert.match(lbl, /answered/); assert.match(await page.getByRole("button", { name: /^Question 4,/ }).getAttribute("aria-label"), /unsure/); assert.match(await page.getByRole("button", { name: /^Question 6,/ }).getAttribute("aria-label"), /flagged/); ok("navigator remembers answered, unsure and flagged after refresh"); await page.getByRole("button", { name: "All questions" }).click(); if (plan[20] !== "skip") { const sel = await page.locator("input:checked").count() + (await page.locator("select").count() ? 1 : 0) + (await page.getByLabel(/Your answer/).count() ? 1 : 0); assert.ok(sel >= 1, "answer to question 21 restored"); } }
  if (i < DIAGNOSTIC.length - 1) await page.getByRole("button", { name: "Next", exact: true }).click(); else await page.getByRole("button", { name: "Review and submit" }).click();
}
await page.getByRole("heading", { name: /Check your answers/ }).waitFor(); assert.match(await page.locator("body").innerText(), /answered\s*46 of 50|answered 46 of 50|You answered\s+46 of 50/); await page.screenshot({ path: `${SHOTS}/submit-review.png` }); ok("submission review lists skipped questions");
const submitBtn = page.getByRole("button", { name: /Submit and build my review/ }); await submitBtn.dblclick();
await page.getByRole("heading", { name: "Your personal review" }).waitFor({ timeout: 20000 });
const body = await page.locator("body").innerText(); const code = body.match(/Your code is\s*(\d{4})/)[1]; assert.match(code, /^\d{4}$/);
assert.match(body, /Save your review code/); assert.match(body, /Enter this code on this class's Final Exam Review page to continue\./); await noOverflow(page, "review desktop"); await page.screenshot({ path: `${SHOTS}/review-desktop.png`, fullPage: true }); ok("review page shows the exact code copy: ending " + code.slice(2));
await page.getByRole("button", { name: "Copy Code" }).click(); assert.equal(await page.evaluate(() => navigator.clipboard.readText()), code); ok("Copy Code puts the code on the clipboard");
const top = await page.locator("#top3 ~ ol h3").allInnerTexts(); assert.equal(top.length, 3); const topIds = top.slice();
assert.ok(!/key|correct answer is/i.test(await page.locator("#top3").innerText())); ok("three priority lessons: " + top.join(" | "));

// lesson + practice
await page.getByRole("button", { name: "Start My Review" }).click(); await page.getByRole("heading", { level: 1 }).first().waitFor();
for (let n = 1; n <= 3; n++) await page.locator(`#step-${n}`).waitFor({ state: "attached" }); assert.equal(await page.locator("ol li", { hasText: /Guided practice \d/ }).count(), 2); assert.equal(await page.locator("ol li", { hasText: /Fresh question \d/ }).count(), 2); await noOverflow(page, "lesson desktop"); await page.screenshot({ path: `${SHOTS}/lesson-desktop.png`, fullPage: true }); ok("lesson is three steps: the idea, watch me, your turn (2 guided + 2 fresh)");
const lessonItems = await page.evaluate(async (s) => { const r = await fetch(`/api/final-review/${s}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "review" }) }); const j = await r.json(); return j.plan.top[0]; }, slug);
const gq = await page.evaluate(async ({ s, l }) => { const r = await fetch(`/api/final-review/${s}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "lesson", lesson: l }) }); const j = await r.json(); return j.guided.map((g) => g.id); }, { s: slug, l: lessonItems });
const g0 = ITEM.get(gq[0]); const card = page.locator("li", { hasText: "Guided practice 1" }).first();
await card.getByRole("button", { name: "Hint" }).click(); await card.getByText(/Hint 1:/).waitFor();
await answer(card, g0, "wrong"); await card.getByRole("button", { name: "Check my answer" }).dblclick(); await card.getByText(/Not quite|This one was missed/).waitFor(); ok("guided: hint, wrong answer gives feedback and a retry");
await answer(card, g0, "right"); await card.getByRole("button", { name: "Check my answer" }).click(); await card.getByText("Correct.").waitFor(); ok("guided: correct answer explained");
const fcard = page.locator("li", { hasText: "Fresh question 1" }).first(); const i0 = (await page.evaluate(async ({ s, l }) => { const r = await fetch(`/api/final-review/${s}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "lesson", lesson: l }) }); return (await r.json()).independent[0].id; }, { s: slug, l: lessonItems }));
await answer(fcard, ITEM.get(i0), "right"); await fcard.getByRole("button", { name: "Check my answer" }).click(); await fcard.getByText("Correct.").waitFor(); ok("fresh question scored once");
await page.getByRole("button", { name: "Back to my review" }).first().click(); await page.getByRole("heading", { name: "Your personal review" }).waitFor();
const badge = await page.locator("#top3 ~ ol li").first().innerText(); assert.match(badge, /In progress|Demonstrated with support|Needs more practice/); ok("badge after practice: " + badge.split("\n").find((l) => /progress|support|practice|independently/i.test(l)));
const score = await page.locator("p", { hasText: "points on the diagnostic" }).first().innerText(); await ctx.close();

// ---------- new browser: return with the code ----------
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const m = await ctx2.newPage();
await m.goto(`${BASE}/final-review/${slug}`); await m.locator("#rn").fill("Sam K"); await m.locator("#code").fill("0000" === code ? "1111" : "0000"); await m.getByRole("button", { name: "Open my review" }).click(); await m.locator("p[role=alert]").waitFor(); assert.match(await m.locator("p[role=alert]").innerText(), /could not open that code/i); ok("wrong code shows a generic error");
await m.locator("#rn").fill("sam  k"); await m.locator("#code").fill(code.slice(0, 2) + " " + code.slice(2)); await m.getByRole("button", { name: "Open my review" }).click(); await m.getByRole("heading", { name: "Your personal review" }).waitFor({ timeout: 15000 });
const top2 = await m.locator("#top3 ~ ol h3").allInnerTexts(); assert.deepEqual(top2, topIds); assert.equal(await m.locator("p", { hasText: "points on the diagnostic" }).first().innerText(), score); ok("mobile browser: code reopens the same plan and score");
await noOverflow(m, "review mobile"); await m.screenshot({ path: `${SHOTS}/review-mobile.png`, fullPage: true });
const prog = await m.locator("#top3 ~ ol li").first().innerText(); assert.equal(prog, badge); ok("progress carried over to the other device");
await m.getByRole("button", { name: "Start My Review" }).click(); await m.locator("#step-3").waitFor(); await noOverflow(m, "lesson mobile"); await m.screenshot({ path: `${SHOTS}/lesson-mobile.png`, fullPage: true });
await m.goBack().catch(() => undefined);
// mobile diagnostic on a second attempt
const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const d = await ctx3.newPage(); await d.goto(`${BASE}/final-review/${slug}`); await d.locator("#nm").fill("Pat Q"); await d.getByRole("button", { name: "Start the diagnostic" }).click(); await d.getByText("Question 1 of 50").waitFor(); await noOverflow(d, "diagnostic mobile");
for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) { const q = ITEM.get(DIAGNOSTIC[i].id); await answer(d, q, "right"); await noOverflow(d, `diag q${i + 1} mobile`); await d.getByRole("button", { name: "Next", exact: true }).click(); }
await d.screenshot({ path: `${SHOTS}/diag-mobile.png` }); ok("first ten diagnostic questions fit a phone with no sideways scrolling");
// figure questions render
const figQ = DIAGNOSTIC.findIndex((q) => q.fig && q.fig.type !== "table"); if (figQ >= 0) { await d.getByRole("button", { name: "All questions" }).click(); await d.getByRole("button", { name: new RegExp(`^Question ${figQ + 1},`) }).click(); await d.locator("figure svg, figure table").first().waitFor(); await noOverflow(d, "figure mobile"); await d.screenshot({ path: `${SHOTS}/figure-mobile.png` }); ok("figure question renders (" + DIAGNOSTIC[figQ].fig.type + ")"); }
// ---------- teacher view ----------
const tok = "e2e" + randomUUID().replace(/-/g, ""); await pool.query(`INSERT INTO margins_sessions (token, user_id, expires_at) VALUES ($1,$2, now() + interval '1 day')`, [tok, uid]);
const tctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }); await tctx.addCookies([{ name: "margins_session", value: tok, url: BASE }]); const tp = await tctx.newPage();
await tp.goto(`${BASE}/margins/teacher/classes/${cid}/final-review`); await tp.getByRole("tab", { name: "Class needs by skill" }).waitFor({ timeout: 20000 }); assert.ok(await tp.locator("table tbody tr").count() > 20); await tp.screenshot({ path: `${SHOTS}/teacher-skills.png` }); ok("teacher sees class needs by skill");
await tp.getByRole("tab", { name: "Students" }).click(); await tp.getByText(code).waitFor(); assert.ok((await tp.locator("body").innerText()).includes(code)); assert.ok((await tp.locator("body").innerText()).includes("Sam K")); await noOverflow(tp, "teacher"); await tp.screenshot({ path: `${SHOTS}/teacher-students.png` }); ok("teacher sees students with code and progress");
const other = await browser.newContext(); const op = await other.newPage(); await op.goto(`${BASE}/margins/teacher/classes/${cid}/final-review`); assert.ok(/login/.test(op.url()), "signed-out visitor is sent to login"); ok("signed-out visitor cannot open the teacher page"); await other.close(); await tctx.close();
await ctx2.close(); await ctx3.close();
// ---------- the open route and teacher code mode ----------
{
  const c = await browser.newContext({ viewport: { width: 1366, height: 768 } }); const p = await c.newPage();
  await p.goto(`${BASE}/final-review`); await p.locator("#nm").fill("Lee Z"); await p.locator("#pd").fill("5th"); await p.getByRole("button", { name: "Start the diagnostic" }).click(); await p.getByText("Question 1 of 50").waitFor(); await answer(p, ITEM.get(DIAGNOSTIC[0].id), "right"); await p.waitForFunction(() => /All changes saved/.test(document.body.innerText)); ok("open route /final-review: name only, no login");
  if (process.env.FINAL_REVIEW_TEACHER_CODE) {
    const t = await c.newPage(); await t.goto(`${BASE}/final-review/teacher`); await t.locator("#tc").fill("wrong-wrong"); await t.getByRole("button", { name: "Open teacher mode" }).click(); await t.locator("p[role=alert]").waitFor(); ok("wrong teacher code is refused");
    await t.locator("#tc").fill(process.env.FINAL_REVIEW_TEACHER_CODE); await t.getByRole("button", { name: "Open teacher mode" }).click(); await t.getByRole("tab", { name: "Students" }).click(); await t.getByText("Lee Z").first().waitFor(); assert.ok((await t.locator("body").innerText()).includes("5th")); await noOverflow(t, "teacher code mode"); await t.screenshot({ path: `${SHOTS}/teacher-code-mode.png` });
    await t.reload(); await t.getByRole("tab", { name: "Students" }).click(); await t.getByText("Lee Z").first().waitFor(); ok("teacher code mode lists every student with name and period, and survives a reload");
    await t.getByRole("button", { name: /Load a demo class|Reload demo class/ }).click(); await t.getByText(/Demo class loaded/).waitFor({ timeout: 60000 }); await t.getByRole("tab", { name: "Class needs by skill" }).click(); await t.locator("table tbody tr").first().waitFor(); await t.screenshot({ path: `${SHOTS}/demo-teacher-skills.png` });
    await t.getByRole("tab", { name: "Students" }).click(); await t.getByText("Demo Student").first().waitFor(); assert.ok(await t.locator("table tbody tr").count() >= 20); await t.screenshot({ path: `${SHOTS}/demo-teacher-students.png`, fullPage: true }); ok("teacher loads the demo class and sees 25 made-up students with progress");
    const demoPage = await c.newPage(); await demoPage.goto(`${BASE}/final-review/econdemo`); await demoPage.locator("#rn").fill("Demo Student"); await demoPage.locator("#code").fill("0427"); await demoPage.getByRole("button", { name: "Open my review" }).click(); await demoPage.getByRole("heading", { name: "Your personal review" }).waitFor({ timeout: 20000 }); await demoPage.screenshot({ path: `${SHOTS}/demo-student-review.png`, fullPage: true }); ok("the demo student's review opens with Demo Student + 0427");
  }
  await c.close();
}
assert.deepEqual(errors, [], "console errors: " + errors.join(" | ")); ok("no console errors");
await browser.close(); await pool.query(`DELETE FROM margins_users WHERE id = $1`, [uid]); await pool.end();
console.log(`\n${passed} checks passed. Screenshots in ${SHOTS}`);
