// Browser check of /materials.  node scripts/materials-e2e.mjs <url> <outDir>     The teacher part needs .apworld/pass or APWORLD_PASS.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const [url = "http://localhost:3000", out = "/tmp/materials"] = process.argv.slice(2), pass = (process.env.APWORLD_PASS ?? (fs.existsSync(".apworld/pass") ? fs.readFileSync(".apworld/pass", "utf8") : "")).trim(); fs.mkdirSync(out, { recursive: true });
let bad = 0; const ok = (what, yes, more = "") => { if (!yes) bad++; console.log(`${yes ? "ok  " : "FAIL"} ${what}${more ? ` (${more})` : ""}`); };
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const open = async (w, h, o = {}) => { const c = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, ...o }), p = await c.newPage(); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") p.errors.push(m.text()); }); return p; };
const drawn = (p) => p.waitForFunction(() => { const c = document.querySelector(".leaf canvas"); return c && !c.hidden && c.width > 300; }, null, { timeout: 40000 });
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const door = async () => {
  for (const [n, w, h, dark] of [["wide", 1440, 900], ["phone", 390, 844], ["dark", 1280, 800, true], ["small", 360, 640]]) {
    const p = await open(w, h, { colorScheme: dark ? "dark" : "light" }); await p.goto(`${url}/materials`); const lit = await p.waitForFunction(() => document.querySelectorAll(".stage img.gone").length === 5, null, { timeout: 40000 }).then(() => true, () => false); ok(`door ${n}: all five pieces float in the case`, lit); await p.waitForTimeout(1500); await p.screenshot({ path: path.join(out, `door-${n}.png`) });
    ok(`door ${n}: nothing sideways, 31 covers`, (await wide(p)) <= 0 && (await p.locator(".covers a").count()) === 31); for (const id of ["econ", "apwh"]) { await p.evaluate((i) => document.getElementById(i).scrollIntoView(), id); await p.waitForTimeout(1400); await p.screenshot({ path: path.join(out, `door-${n}-${id}.png`) }); }
    ok(`door ${n}: every cover loads`, await p.evaluate(async () => { for (const i of document.querySelectorAll(".covers img")) { i.loading = "eager"; await i.decode().catch(() => {}); } return [...document.querySelectorAll(".covers img")].every((i) => i.naturalWidth); })); ok(`door ${n}: no errors`, !p.errors.length, p.errors[0]); await p.context().close();
  }
};
const unit = async () => {
  const p = await open(1366, 768); await p.goto(`${url}/materials/econ-1`); await drawn(p); await p.waitForTimeout(600); await p.screenshot({ path: path.join(out, "unit.png") }); ok("unit: nothing sideways", (await wide(p)) <= 0);
  const third = JSON.parse(fs.readFileSync(new URL("../lib/materials/index.json", import.meta.url), "utf8"))["econ-1"].lessons[2].page; // where the third lesson starts
  const at = () => p.locator(".keys output").innerText(); await p.keyboard.press("ArrowRight"); ok("arrow key turns the page", (await at()).startsWith("2 "), await at()); await p.locator(".slides nav button").nth(2).click(); ok("a lesson jumps to its slide", (await at()).startsWith(`${third} `), await at()); await p.waitForTimeout(1200); await p.screenshot({ path: path.join(out, "unit-lesson.png") });
  ok("words of the slide for screen readers", /Opportunity Cost/.test(await p.locator(".sr").textContent())); await p.reload(); await drawn(p); ok("it remembers the slide", (await at()).startsWith(`${third} `));
  await p.getByRole("button", { name: "Present" }).click(); await p.waitForTimeout(900); await p.keyboard.press("Space"); await p.waitForTimeout(900); const box = await p.locator(".leaf").boundingBox(); ok("present fills the screen", box.width >= 1300, JSON.stringify(box)); ok("space turns the page", (await at()).startsWith(`${third + 1} `)); await p.screenshot({ path: path.join(out, "present.png") }); await p.keyboard.press("Escape"); await p.waitForTimeout(400); ok("Escape leaves", !(await p.locator(".stand.full").count()));
  await p.evaluate(() => localStorage.setItem("materials:at:econ-1", "4")); await p.reload(); await drawn(p); await p.waitForTimeout(900); ok("video links can be pressed", (await p.locator(".leaf a").count()) > 0, `${await p.locator(".leaf a").count()}`); ok("unit: no errors", !p.errors.length, p.errors[0]);
  for (const href of await p.locator(".get a").evaluateAll((x) => x.map((a) => a.getAttribute("href")))) ok(`file ${href}`, (await p.request.head(url + href)).ok()); await p.context().close();
};
const phone = async () => { const p = await open(390, 844, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await p.goto(`${url}/materials/apwh-6`); await drawn(p); await p.waitForTimeout(500); ok("phone: nothing sideways", (await wide(p)) <= 0, `${await wide(p)}`); await p.screenshot({ path: path.join(out, "phone.png"), fullPage: true }); ok("phone: no errors", !p.errors.length, p.errors[0]); await p.context().close(); };
const teacher = async () => {
  const p = await open(1280, 900); await p.goto(`${url}/materials/apwh-6`); await p.getByLabel("Teacher words").fill("not the words"); await p.getByRole("button", { name: "Open", exact: true }).click(); await p.getByRole("alert").filter({ hasText: "don’t open it" }).waitFor({ timeout: 20000 }); ok("wrong words stay locked", !(await p.getByText("Teacher copy").count())); if (!pass) { console.log("skip teacher files: no passphrase"); return; }
  await p.getByLabel("Teacher words").fill(pass); await p.getByRole("button", { name: "Open", exact: true }).click(); await p.getByText("Teacher copy", { exact: true }).waitFor({ timeout: 20000 }); await p.locator(".both").scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(out, "teacher.png") });
  for (const [i, head] of [[0, "PK"], [1, "%PDF"], [2, "%PDF"], [3, "%PDF"]]) { const [d] = await Promise.all([p.waitForEvent("download"), p.locator(".both > div:last-child .get button").nth(i).click()]), f = path.join(out, d.suggestedFilename()); await d.saveAs(f); ok(`opens ${d.suggestedFilename()}`, fs.readFileSync(f).subarray(0, head.length).toString() === head); }
  await p.reload(); await p.getByText("Teacher copy", { exact: true }).waitFor({ timeout: 20000 }); ok("it remembers the words", true); ok("teacher: no errors", !p.errors.length, p.errors[0]); await p.context().close();
};
const sets = async () => {
  const p = await open(1366, 768), list = await (await p.goto(`${url}/materials`), p.locator('.covers a[href^="/materials/"]').evaluateAll((x) => x.map((a) => a.getAttribute("href")))), own = list.filter((h) => !/-\d$/.test(h)); ok("fifteen sets", own.length === 15, own.join(" "));
  for (const h of own) { await p.goto(url + h); if (/starters/.test(h)) await drawn(p); await p.waitForTimeout(300); await p.screenshot({ path: path.join(out, `set-${h.split("/").pop()}.png`), fullPage: true }); const files = await p.locator('.get a[href^="/materials/x/"]').evaluateAll((x) => x.map((a) => a.getAttribute("href"))), good = (await Promise.all(files.map((f) => p.request.head(url + f)))).every((r) => r.ok()); ok(`${h}: ${files.length} files, nothing sideways`, files.length > 0 && good && (await wide(p)) <= 0); }
  await p.setViewportSize({ width: 390, height: 844 }); for (const h of own) { await p.goto(url + h); ok(`${h} on a phone`, (await wide(p)) <= 0, `${await wide(p)}`); } await p.screenshot({ path: path.join(out, "set-phone.png"), fullPage: true });
  if (pass) { await p.setViewportSize({ width: 1280, height: 900 }); await p.goto(`${url}/materials/apwh-starters`); await p.getByLabel("Teacher words").fill(pass); await p.getByRole("button", { name: "Open", exact: true }).click(); const [d] = await Promise.all([p.waitForEvent("download"), p.locator(".both > div:last-child .get button").first().click()]), f = path.join(out, "starters.pdf"); await d.saveAs(f); ok(`opens ${d.suggestedFilename()}`, fs.readFileSync(f).subarray(0, 4).toString() === "%PDF"); }
  ok("sets: no errors", !p.errors.length, p.errors[0]); await p.context().close();
};
await Promise.all([door(), sets(), unit(), phone(), teacher()].map((x) => x.catch((e) => ok("a part stopped", false, e.message.split("\n")[0])))); await b.close(); console.log(bad ? `${bad} failed` : "all good"); process.exit(bad ? 1 : 0);
