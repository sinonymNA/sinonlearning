// Browser check for Economics & Personal Finance (Abyss). Usage: node scripts/econ-e2e.mjs [--url http://localhost:3100] [--shots dir]
import { chromium } from "playwright";
import * as AB from "../arcade-server/abyss.mjs";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("url", "http://localhost:3100"), SH = arg("shots", "/tmp");
const byText = new Map(AB.THEME_PROMPTS.filter((p) => /^econ[1-7]$/.test(p.theme)).map((p) => [p.prompt, p]));
const b = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const errs = [], out = {};
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/status of 400/.test(m.text())) errs.push(m.text()); }); // 400 = the expected multi-answer refusal
// themes sheet
await p.goto(`${BASE}/arcade/abyss`, { waitUntil: "networkidle" });
await p.click("text=THEMED DIVES"); await p.waitForSelector(".th-card"); await p.waitForTimeout(400);
out.sheetHasEcon = (await p.locator("text=Economics & Personal Finance").count()) > 0;
out.sheetDesc = (await p.locator("text=Dive deeper by finding the rarest correct answer in economics and money.").count()) > 0;
out.cards = await p.locator(".th-card").count();
await p.locator("text=Economics & Personal Finance").first().scrollIntoViewIfNeeded(); await p.screenshot({ path: `${SH}/econ-sheet.png` });
// full course run
await p.goto(`${BASE}/arcade/abyss/play?mode=theme&theme=econ`, { waitUntil: "networkidle" });
const topics = []; let overflow = false;
for (let i = 0; i < 7; i++) {
  await p.waitForSelector(".px-prompt", { timeout: 15000 }); const text = (await p.locator(".px-prompt").innerText()).trim();
  const pr = byText.get(text); if (!pr) { errs.push("unknown prompt " + text); break; }
  topics.push(pr.unit);
  await p.waitForSelector(".px-input", { timeout: 15000 });
  if (i === 0) { await p.screenshot({ path: `${SH}/econ-q1.png` });
    await p.fill(".px-input", "tea, coffee"); await p.click("text=LOCK IN"); await p.waitForTimeout(600);
    out.multiMsg = /one answer/i.test(await p.locator("body").innerText()); }
  const first = pr.tiers.bubble[0].split("=")[0];
  await p.fill(".px-input", i === 3 ? pr.tiers[AB.TIER_ORDER.find((t) => pr.tiers[t].length && t !== "bubble")][0].split("=")[0] : first);
  await p.click("text=LOCK IN"); await p.waitForSelector(".px-banner", { timeout: 20000 });
  if (i === 0) { await p.waitForTimeout(500); await p.screenshot({ path: `${SH}/econ-reveal.png` }); out.revealText = (await p.locator("body").innerText()).includes(pr.why); }
  overflow ||= await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  if (i < 6) await p.click("text=NEXT PROMPT"); else await p.click("text=SEE YOUR DIVE");
}
await p.waitForSelector(".px-donecard", { timeout: 15000 }); await p.waitForTimeout(500); await p.screenshot({ path: `${SH}/econ-done.png` });
out.topics = topics.join(","); out.horizontalOverflow = overflow;
console.log(JSON.stringify(out, null, 1)); console.log(errs.length ? "ERRORS:\n" + errs.join("\n") : "no console/page errors");
await b.close(); process.exit(errs.length || !out.sheetHasEcon || !out.multiMsg || out.topics !== "1,2,3,4,5,6,7" || overflow ? 1 : 0);
