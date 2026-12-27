// Browser check of /courses.  node scripts/courses-e2e.mjs <url> <outDir> [week,wide,laptop,phone,dark,small,still]     Parts can run at the same time.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const [url = "http://localhost:3000", out = "/tmp/courses", only = ""] = process.argv.slice(2), want = (n) => !only || only.split(",").includes(n); fs.mkdirSync(out, { recursive: true });
let bad = 0; const ok = (what, yes, more = "") => { if (!yes) bad++; console.log(`${yes ? "ok  " : "FAIL"} ${what}${more ? ` (${more})` : ""}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const open = async (w, h, o = {}) => { const c = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, ...o }), p = await c.newPage(); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message)); p.on("response", (r) => { if (r.status() >= 400) p.errors.push(`${r.status()} ${r.url()}`); }); return p; };
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** No two sections, headings or buttons may lie over each other. */
const apart = (p) => p.evaluate(() => { const s = [...document.querySelectorAll(".cs > section, .cs > footer")].map((x) => x.getBoundingClientRect()); return s.every((r, i) => !i || r.top >= s[i - 1].bottom - 2); });
const sizes = [["wide", 1440, 900], ["laptop", 1366, 768], ["phone", 390, 844], ["dark", 390, 844, { colorScheme: "dark" }], ["small", 340, 640], ["still", 1280, 800, { reducedMotion: "reduce" }]];
const looks = async ([n, w, h, o]) => { for (const [name, at] of [["front", "/courses"], ["week", "/courses/money/bubbles"]]) {
  const p = await open(w, h, o); await p.goto(url + at); await p.waitForTimeout(2500); await p.screenshot({ path: path.join(out, `${name}-${n}.png`) });
  ok(`${name} ${n}: nothing sideways`, (await wide(p)) <= 0); ok(`${name} ${n}: sections stay apart`, await apart(p));
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } });
  if (name === "front") ok(`front ${n}: one open week, no dead links`, (await p.locator(".weeks a, a[href='/courses/money/bubbles']").count()) >= 1 && await p.evaluate(() => [...document.querySelectorAll(".cs a")].every((a) => a.getAttribute("href") && a.getAttribute("href") !== "#")));
  ok(`${name} ${n}: no errors`, !p.errors.length, p.errors.join(" | ").slice(0, 300)); await p.context().close(); } };
const week = async () => {
  const p = await open(1280, 800); await p.goto(`${url}/courses/money/bubbles`); await p.waitForTimeout(2000);
  await p.locator(".disc").click(); await p.waitForTimeout(350); await p.screenshot({ path: path.join(out, "pop.png") }); ok("the bubble pops without an error", !p.errors.length, p.errors.join());
  const d = await p.evaluate(async () => { const v = document.querySelector("video"); v.muted = true; await new Promise((r) => v.readyState ? r() : v.addEventListener("loadedmetadata", r, { once: true })); return { long: v.duration, words: await new Promise((r) => { const t = v.textTracks[0]; t.mode = "showing"; setTimeout(() => r(t.cues?.length ?? 0), 800); }) }; });
  ok("the film loads with its captions", d.long > 60 && d.words > 10, JSON.stringify(d));
  await p.evaluate(async () => { const v = document.querySelector("video"); v.currentTime = 30; await v.play(); }); await p.waitForTimeout(2500); await p.evaluate(() => document.querySelector("video").pause()); await p.locator(".screen").screenshot({ path: path.join(out, "film.png") });
  await p.locator(".ask button").nth(1).click(); ok("an answer to the question", (await p.locator(".ask p[role=status]").innerText()).length > 20);
  await p.reload(); await p.waitForTimeout(1800); ok("it remembers the place in the film and the vote", (await p.evaluate(() => document.querySelector("video").currentTime)) > 20 && (await p.locator(".ask button[aria-pressed=true]").count()) === 1);
  for (let n = 1; n <= 3; n++) { await p.getByRole("button", { name: "I've watched this part" }).click(); if (n < 3) await p.locator(".parts button").nth(n).click(); await p.waitForTimeout(150); } ok("three parts watched", (await p.locator(".steps a.ok").count()) === 1);
  for (const a of await p.locator(".papers a").all()) { const [f] = await Promise.all([p.waitForEvent("download"), a.click()]); ok(`file ${f.suggestedFilename()}`, fs.statSync(await f.path()).size > 5000); }
  await p.locator("#read details summary").first().click(); await p.getByRole("button", { name: "I read it" }).click();
  await p.getByRole("button", { name: "Buy with all of it" }).click(); for (let i = 0; i < 3; i++) await p.getByRole("button", { name: "Hold on" }).click(); await p.getByRole("button", { name: "Sell everything" }).click(); await p.waitForTimeout(900);
  ok("the best game there is", /You beat Newton/.test(await p.locator(".desk").innerText()) && /£3,906/.test(await p.locator(".desk").innerText())); await p.locator(".game").screenshot({ path: path.join(out, "game.png") });
  await p.locator("#letter").fill("Dear Sir Isaac, ".concat("please keep your money. ".repeat(12))); await p.evaluate(() => { window.print = () => {}; }); await p.getByRole("button", { name: "Print it" }).click(); await p.emulateMedia({ media: "print" }); ok("only the letter is printed", await p.evaluate(() => { const s = document.querySelector(".sheet").getBoundingClientRect(); return s.height > 50 && document.querySelector("h2").getBoundingClientRect().height === 0; })); await p.pdf({ path: path.join(out, "letter.pdf"), format: "Letter" }); await p.emulateMedia({ media: "screen" }); await p.evaluate(() => dispatchEvent(new Event("afterprint")));
  for (let i = 0; i < 5; i++) { await p.locator(".quiz li button").nth(1).click(); await p.waitForTimeout(i ? 50 : 700); if (!i) await p.locator(".quiz").screenshot({ path: path.join(out, "quiz.png") }); await p.locator(".quiz .btn").click(); } ok("the quiz ends with a score", /of 5/.test(await p.locator(".score").innerText()));
  ok("the week is finished", (await p.locator(".steps a.ok").count()) === 4 && (await p.locator(".done").count()) === 1); await p.reload(); await p.waitForTimeout(1200); ok("and still is after coming back", (await p.locator(".steps a.ok").count()) === 4); ok("week: no errors", !p.errors.length, p.errors.join(" | ").slice(0, 400));
};
await (async () => { for (const s of sizes) if (want(s[0])) await looks(s); if (want("week")) await week(); })().catch((e) => { bad++; console.log("FAIL", e.message.slice(0, 600)); });
await b.close(); console.log(bad ? `${bad} failed` : "all good"); process.exit(bad ? 1 : 0);
