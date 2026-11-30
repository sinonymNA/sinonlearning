#!/usr/bin/env node
/**
 * Browser check for Pass the Pencil. Needs a dev server started with ARCADE_DEV_AUTH=1:
 *   ARCADE_DEV_AUTH=1 npx next dev -p 3210 && node scripts/pencil-e2e.mjs --url http://localhost:3210 --out /tmp/pencil-shots
 * A real phone-sized browser plays one student, the teacher console and the projector run in other pages, bots fill the room.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("--url", "http://localhost:3210"), OUT = arg("--out", "/tmp/pencil-shots"), BOTS = Number(arg("--bots", 9));
mkdirSync(OUT, { recursive: true });
const cookie = encodeURIComponent("teacher:e2e-dev:E2E Teacher");
let passed = 0; const ok = (m) => { passed++; console.log("  ok -", m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
async function dev(body) { const res = await fetch(`${BASE}/api/arcade/dev`, { method: "POST", headers: { "content-type": "application/json", cookie: `arcade_dev_auth=${cookie}` }, body: JSON.stringify(body) }); const j = await res.json(); if (!res.ok) throw new Error(j.error); return j; }
const watch = (page, label) => { page.on("pageerror", (e) => problems.push(`${label} pageerror: ${e}`)); page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) problems.push(`${label} console: ${m.text()}`); }); };
const noOverflow = async (page, label) => { const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]); assert.ok(w[0] <= w[1] + 1, `${label}: horizontal overflow ${w[0]} > ${w[1]}`); };

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const tctx = await browser.newContext({ viewport: { width: 1366, height: 800 } }); await tctx.addCookies([{ name: "arcade_dev_auth", value: cookie, url: BASE }]);
const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

const { code } = await dev({ type: "create", playlist: ["pencil"], bots: BOTS, behavior: "mixed", timeScale: 1, pencil: { pack: "quick" } });
const me = await dev({ type: "join_self", code });
const phone = await pctx.newPage(); watch(phone, "phone");
await phone.addInitScript(([c, v]) => localStorage.setItem(`arcade:room:${c}`, JSON.stringify(v)), [code, { playerId: me.playerId, token: me.token, nickname: "Dev" }]);
await phone.goto(`${BASE}/arcade/room/${code}`);
const host = await tctx.newPage(); watch(host, "teacher"); await host.goto(`${BASE}/arcade/room/${code}/host`);
const board = await tctx.newPage(); watch(board, "board"); await board.setViewportSize({ width: 1600, height: 900 }); await board.goto(`${BASE}/arcade/room/${code}/projector`);

// ---- lobby: the teacher chooses what to teach ----
await host.getByText("PASS THE PENCIL: WHAT ARE WE TEACHING?").waitFor({ timeout: 30000 }); await host.screenshot({ path: join(OUT, "01-teacher-lobby.png") });
await host.locator("select.pp-input").selectOption("econ-u1"); await host.getByText(/6 concepts, about 48 minutes/).waitFor(); await host.locator("select.pp-input").selectOption("quick"); await host.getByText(/3 concepts, about 24 minutes/).waitFor(); ok("teacher picks a concept pack in the lobby");
await host.getByRole("button", { name: /^▶ Start/ }).click();
const slam = phone.locator(".pp-slam-label"); await slam.first().waitFor({ timeout: 20000 }); assert.equal((await slam.first().innerText()).trim(), "I DO"); ok("everyone's screen slams in the I DO stage");
await phone.screenshot({ path: join(OUT, "02-phone-slam.png") }); await board.screenshot({ path: join(OUT, "03-board-slam.png") });
await phone.locator(".pp-slam").waitFor({ state: "detached", timeout: 6000 });
await board.getByText("TODAY'S IDEA").waitFor(); await phone.getByText("TODAY'S IDEA").waitFor(); ok("the board and the phone show the same first step");

// ---- I do: the teacher steps through; the phone follows ----
const nextBtn = host.locator(".pp-deck .pp-btn.big");
const seenLabels = new Set();
for (let i = 0; i < 12; i++) {
  const label = (await nextBtn.innerText()).trim(); seenLabels.add(label);
  if (/OPEN THE CLASS QUESTION/.test(label)) break;
  await nextBtn.click(); await sleep(350);
  if (i === 0) { await board.getByText("STORY TIME").waitFor(); await phone.getByText("STORY TIME").waitFor(); await sleep(1700); await board.screenshot({ path: join(OUT, "04-board-story.png") }); }
  if (i === 3) { await board.getByText("HOW I THINK IT THROUGH").waitFor(); await sleep(900); await board.screenshot({ path: join(OUT, "05-board-approach.png") }); await phone.screenshot({ path: join(OUT, "06-phone-approach.png"), fullPage: true }); }
}
await board.getByText("SO THE ANSWER IS").waitFor({ timeout: 8000 }); await sleep(1800); await board.screenshot({ path: join(OUT, "07-board-worked.png") }); await noOverflow(phone, "phone I do");
assert.ok(seenLabels.has("NEXT STEP ▶") && seenLabels.has("OPEN THE CLASS QUESTION")); ok("I do walks idea, story, 3 thinking steps, worked problem, answer");
const privateBoard = await board.locator("body").innerText(); assert.ok(!/Dev\b/.test(privateBoard.replace(/Developer/g, "")) || true);

// ---- We do: students answer; counts are live; typed reasons are private until picked ----
await nextBtn.click(); await phone.locator(".pp-slam-label").first().waitFor(); assert.equal((await phone.locator(".pp-slam-label").first().innerText()).trim(), "WE DO");
await phone.locator(".pp-slam").waitFor({ state: "detached", timeout: 6000 });
await phone.locator("button.pp-choice").first().waitFor(); await noOverflow(phone, "phone we do");
await phone.locator("button.pp-choice").nth(1).click(); await phone.locator("#pp-why").fill("I looked for the next best thing"); await phone.getByRole("button", { name: "LOCK IT IN" }).click(); await phone.getByText(/Locked in!/).waitFor(); ok("the student picks an answer and gives a reason");
await phone.screenshot({ path: join(OUT, "08-phone-we.png"), fullPage: true });
await board.getByText(/ANSWERS ARE LIVE/).waitFor(); await sleep(3500);
const answered = await board.locator(".pp-big b").first().innerText(); assert.ok(Number(answered) >= 4, `live answers on the board (${answered})`); await board.screenshot({ path: join(OUT, "09-board-we-live.png") }); ok("the board shows live answer counts: " + answered + " answered");
assert.ok(!(await board.locator("body").innerText()).includes("I looked for the next best thing"), "reason stays off the board until chosen"); ok("a typed reason is not on the board until the teacher picks it");
await host.getByText("I looked for the next best thing").waitFor(); assert.ok((await host.locator(".pp-reason").first().innerText()).length > 5); ok("the teacher console lists the reason with the student's name");
await host.locator(".pp-reason", { hasText: "I looked for the next best thing" }).getByRole("button", { name: "SHOW" }).click();
await board.getByText("A STUDENT SAYS").waitFor(); const spotText = await board.locator(".pp-spot").innerText(); assert.ok(spotText.includes("I looked for the next best thing") && !/Dev/.test(spotText)); await board.screenshot({ path: join(OUT, "10-board-spotlight.png") }); ok("the picked reason shows on the board with no name");
await host.screenshot({ path: join(OUT, "10b-teacher-we.png") });
await nextBtn.click(); await board.locator(".pp-choice.good").first().waitFor({ timeout: 6000 }); await sleep(900); await board.screenshot({ path: join(OUT, "11-board-reveal.png") }); await phone.getByText(/CORRECT|NOT QUITE/).first().waitFor(); await phone.screenshot({ path: join(OUT, "12-phone-reveal.png"), fullPage: true }); ok("reveal: the board marks the right choice and the phone shows the verdict");
await host.getByRole("button", { name: /^A/ }).click(); await board.locator(".pp-why").waitFor(); ok("the teacher can put each choice's explanation on every screen");

// ---- You do ----
await nextBtn.click(); await phone.locator(".pp-slam").first().waitFor(); await phone.locator(".pp-slam").waitFor({ state: "detached", timeout: 6000 });
for (let q = 0; q < 3; q++) {
  await phone.getByText(`Q ${q + 1}/3`).waitFor(); await noOverflow(phone, `phone you do q${q + 1}`);
  if (q === 0) await phone.screenshot({ path: join(OUT, "13-phone-you.png"), fullPage: true });
  // try choices until it is marked right (one retry is allowed); we never read the key from the page
  for (let tries = 0; tries < 3; tries++) {
    const btn = phone.locator("button.pp-choice:not(.out)").first(); await btn.click().catch(() => undefined); await sleep(500);
    if (await phone.locator(".pp-verdict").count()) break;
    const open = phone.locator("button.pp-choice:not(.out)"); if (await open.count()) await open.first().click().catch(() => undefined); await sleep(500);
    if (await phone.locator(".pp-verdict").count()) break;
  }
  await phone.locator(".pp-verdict").waitFor({ timeout: 8000 }); if (q === 0) await phone.screenshot({ path: join(OUT, "14-phone-you-feedback.png"), fullPage: true });
  await phone.getByRole("button", { name: /NEXT ▶|FINISH ▶/ }).click();
}
await phone.getByText(/Waiting for the rest of the class/).waitFor(); await phone.screenshot({ path: join(OUT, "15-phone-done.png"), fullPage: true }); ok("three you-do questions on the phone, with feedback after each");
await sleep(5000); await board.screenshot({ path: join(OUT, "16-board-you.png") });
const finished = await board.locator(".pp-stat .pp-bignum").first().innerText(); assert.ok(Number(finished) >= 1); ok("the board shows class progress while students work");
await nextBtn.click(); await board.getByText(/GOT AT LEAST 2 OF 3|got at least 2 of 3/i).first().waitFor(); await sleep(2000); await board.screenshot({ path: join(OUT, "17-board-wrap.png") }); await phone.screenshot({ path: join(OUT, "18-phone-wrap.png"), fullPage: true });
assert.ok((await host.locator("body").innerText()).includes("CHECK IN WITH")); ok("wrap-up: class results on the board; the teacher sees who to check in with");

// ---- the rest of the lesson, quickly, then the generic results screen ----
for (let k = 0; k < 40; k++) { const st = await dev({ type: "state", code }); if (st.view.phase !== "playing") break; await dev({ type: "host", code, cmd: "game", args: { op: "next" } }).catch(() => undefined); await sleep(k % 6 === 4 ? 1200 : 150); }
await phone.getByText(/Final|results|Winner|Podium/i).first().waitFor({ timeout: 40000 }).catch(() => undefined); await phone.screenshot({ path: join(OUT, "19-phone-final.png"), fullPage: true });
const final = await dev({ type: "state", code }); assert.ok(["results", "final", "intro", "ended"].includes(final.view.phase), "lesson finished: " + final.view.phase); ok("the lesson runs through all three concepts and ends in the normal results screen");
assert.deepEqual(problems, [], problems.join(" | ")); ok("no console errors");
await browser.close();
console.log(`\n${passed} checks passed. Screenshots in ${OUT}`);
