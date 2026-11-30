#!/usr/bin/env node
// Browser check for Bracketology: pick through a whole 32-contender bracket at projector size and a phone size, check nothing scrolls, then screenshot.
//   npx next dev -p 3210 && node scripts/bracket-e2e.mjs --url http://localhost:3210 --out /tmp/bracket-shots
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("--url", "http://localhost:3210"), OUT = arg("--out", "/tmp/bracket-shots"); mkdirSync(OUT, { recursive: true });
let passed = 0; const ok = (m) => { passed++; console.log("  ok -", m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const problems = [];

async function run(label, viewport, mobile) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 }); const p = await ctx.newPage();
  p.on("pageerror", (e) => problems.push(`${label}: ${e}`)); p.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) problems.push(`${label}: ${m.text()}`); });
  await p.goto(`${BASE}/bracket`); await p.getByRole("heading", { name: "BRACKETOLOGY" }).waitFor({ timeout: 60000 });
  const tiles = await p.locator("button.bk-tile").count(); assert.ok(tiles >= 8); await sleep(1500); await p.screenshot({ path: join(OUT, `${label}-1-menu.png`) });
  await p.locator("button.bk-tile", { hasText: "Best Cartoon" }).click();
  await p.locator(".bk-slam").waitFor(); await sleep(500); await p.screenshot({ path: join(OUT, `${label}-2-round-banner.png`) }); await p.locator(".bk-slam").waitFor({ state: "detached", timeout: 5000 });
  await p.locator("button.bk-card").first().waitFor(); await sleep(700);
  assert.match(await p.locator(".bk-round").innerText(), /ROUND OF 32/); assert.match(await p.locator(".bk-count").innerText(), /MATCH 1 OF 16/);
  const noScroll = async (what) => { const d = await p.evaluate(() => [document.documentElement.scrollHeight, innerHeight, document.documentElement.scrollWidth, innerWidth]); assert.ok(d[0] <= d[1] + 2 && d[2] <= d[3] + 1, `${label} ${what}: page scrolls ${d}`); };
  await noScroll("first matchup"); await p.screenshot({ path: join(OUT, `${label}-3-matchup.png`) });
  const first = await p.locator(".bk-name").allInnerTexts(); assert.equal(first.length, 2);
  // pick the left card: the winner is announced, the loser leaves, and the next matchup comes in
  await p.locator("button.bk-card").first().click(); await sleep(450); await p.screenshot({ path: join(OUT, `${label}-4-pick.png`) });
  await p.waitForFunction(() => /MATCH 2 OF 16/.test(document.querySelector(".bk-count")?.textContent || ""), null, { timeout: 5000 }); ok(`${label}: picking a card advances to match 2`);
  // keyboard picks, with an undo in the middle
  await p.keyboard.press("ArrowRight"); await p.waitForFunction(() => /MATCH 3 OF 16/.test(document.querySelector(".bk-count")?.textContent || ""), null, { timeout: 5000 });
  await p.getByRole("button", { name: /Undo/ }).click(); await p.waitForFunction(() => /MATCH 2 OF 16/.test(document.querySelector(".bk-count")?.textContent || ""), null, { timeout: 5000 }); ok(`${label}: keyboard pick and undo work`);
  const seenRounds = new Set();
  for (let i = 0; i < 40; i++) {
    if (await p.locator(".bk-champ-name").count()) break;
    const r = await p.locator(".bk-round").innerText().catch(() => ""); if (r) seenRounds.add(r.trim());
    if (/SEMI/.test(r) && !seenRounds.has("shot")) { seenRounds.add("shot"); await sleep(1700); await p.screenshot({ path: join(OUT, `${label}-5-semifinal.png`) }); }
    await p.keyboard.press(i % 2 ? "ArrowLeft" : "ArrowRight"); await sleep(1250);
  }
  await p.locator(".bk-champ-name").waitFor({ timeout: 10000 }); await sleep(2500); await p.screenshot({ path: join(OUT, `${label}-6-champion.png`) });
  for (const r of ["ROUND OF 32", "ROUND OF 16", "QUARTERFINALS", "SEMIFINALS", "THE FINAL"]) assert.ok(seenRounds.has(r), `${label}: saw ${r}`); ok(`${label}: played all five rounds to a champion: ${await p.locator(".bk-champ-name").innerText()}`);
  assert.equal(await p.locator(".bk-card-lite li").count() >= 9, true); ok(`${label}: the champion screen lists the final four and the path to the title`);
  if (!mobile) await noScroll("champion");
  await p.getByRole("button", { name: "NEW BRACKET" }).click(); await p.locator("button.bk-tile").first().waitFor(); ok(`${label}: back to the menu`);
  await ctx.close();
}
await run("projector", { width: 1600, height: 900 }, false);
await run("laptop", { width: 1366, height: 768 }, false);
await run("phone", { width: 390, height: 844 }, true);
assert.deepEqual(problems, [], problems.join(" | ")); ok("no console errors");
await browser.close(); console.log(`\n${passed} checks passed. Screenshots in ${OUT}`);
