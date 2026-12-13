// CHRONO on a phone: emulated touch device, real touch events (CDP), landscape and portrait.
//   node scripts/chrono-mobile-e2e.mjs [--url http://localhost:3211] [--out dir]
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const base = arg("--url", process.env.CHRONO_BASE || "http://localhost:3542"),
  out = arg("--out", "/tmp/chrono-mobile");
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
});
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage(),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && !/Failed to load resource|404/.test(m.text()) && errors.push(m.text()));
const cdp = await ctx.newCDPSession(page);
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
let checks = 0;
const ok = (cond, msg) => {
  assert.ok(cond, msg);
  checks++;
  console.log("ok", msg);
};
const tapText = async (re) => {
  const b = page.locator("section button, section a").filter({ hasText: re }).first();
  await b.waitFor({ timeout: 60000 });
  await b.tap();
};
const hud = async () => page.evaluate(() => ({ x: +document.querySelector(".hud").dataset.x, z: +document.querySelector(".hud").dataset.z }));
const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight);

await page.goto(base + "/chrono", { waitUntil: "domcontentloaded", timeout: 180000 });
await tapText(/New Journey/);
const confirm = page.locator("section button").filter({ hasText: /Start new journey/ });
if (await confirm.count()) await confirm.tap();
await tapText(/Arm coordinates/);
await page.waitForFunction(() => !document.querySelector(".touch")?.hidden, null, { timeout: 60000 });
ok(true, "touch layer shows while playing");
ok(await page.evaluate(() => matchMedia("(pointer: coarse)").matches), "device reports a coarse pointer");
ok(await noScroll(), "landscape page does not scroll");
const vis = await page.evaluate(() => ({
  brake: document.querySelector(".t-hold").textContent,
  lights: !document.querySelector('[data-key="KeyF"]').hidden,
  run: document.querySelector(".t-run").hidden,
}));
ok(vis.brake === "Brake" && vis.lights && vis.run, "driving shows Brake and Lights, hides Run");
const q = await page.evaluate(() => JSON.parse(localStorage.getItem("chrono:settings") || "{}").prefs?.quality ?? null);
ok(q === null || q === 0, "phones start on the Low tier");
// Buttons must be big enough to hit with a thumb (44 px guideline).
const small = await page.evaluate(() =>
  [...document.querySelectorAll(".touch button")]
    .filter((b) => !b.hidden && b.offsetParent)
    .map((b) => b.getBoundingClientRect())
    .filter((r) => r.height < 40 || r.width < 40).length,
);
ok(small === 0, "every touch button is at least 40 px");

// Drive: push the stick forward for a few seconds.
const start = await hud();
await touch("touchStart", [[140, 290]]);
for (let i = 1; i <= 6; i++) {
  await touch("touchMove", [[140, 290 - i * 10]]);
  await page.waitForTimeout(30);
}
await page.screenshot({ path: out + "/01-drive-landscape.jpg", quality: 80 });
await page.waitForFunction((z0) => +document.querySelector(".hud").dataset.z < z0 - 4, start.z, { timeout: 90000, polling: 100 });
await touch("touchEnd", []);
ok(true, "stick drives the car forward");
ok(await page.evaluate(() => document.querySelector(".t-stick").hidden), "stick hides when the thumb lifts");
// Brake to a stop, then the action button offers to exit.
const brake = page.locator(".t-hold");
const box = await brake.boundingBox();
await touch("touchStart", [[box.x + box.width / 2, box.y + box.height / 2]]);
await page.waitForFunction(() => /Exit/.test(document.querySelector(".t-act")?.textContent || "") && !document.querySelector(".t-act").hidden, null, { timeout: 90000, polling: 100 });
await touch("touchEnd", []);
ok(true, "braking stops the car and the action button reads Exit vehicle");
await page.locator(".t-act").tap();
await page.waitForFunction(() => document.querySelector(".t-hold").textContent === "Jump", null, { timeout: 30000 });
ok(await page.evaluate(() => !document.querySelector(".t-run").hidden), "on foot: Jump and Run buttons");
// Look: a right-side drag turns the compass.
const compass = () => page.evaluate(() => document.querySelector(".meter").textContent);
const c0 = await compass();
await touch("touchStart", [[640, 200]]);
for (let i = 1; i <= 12; i++) {
  await touch("touchMove", [[640 + i * 20, 200]]);
  await page.waitForTimeout(20);
}
await touch("touchEnd", []);
await page.waitForFunction((c) => document.querySelector(".meter").textContent !== c, c0, { timeout: 30000 });
ok(true, "right-side drag turns the view");
// Walk with the stick.
const w0 = await hud();
await touch("touchStart", [[140, 290]]);
await touch("touchMove", [[140, 230]]);
await page.waitForFunction((p) => Math.hypot(+document.querySelector(".hud").dataset.x - p.x, +document.querySelector(".hud").dataset.z - p.z) > 1, w0, { timeout: 90000, polling: 100 });
await touch("touchEnd", []);
ok(true, "stick walks the traveller");
// Pause button opens the menu and hides the controls.
await page.locator('[data-key="Escape"]').tap();
await page.waitForFunction(() => document.querySelector(".touch").hidden && !document.querySelector("section").hidden, null, { timeout: 30000 });
ok(true, "pause hides touch controls and shows the panel");
ok(await noScroll(), "pause panel fits without page scroll");
await page.screenshot({ path: out + "/02-pause-landscape.jpg", quality: 80 });
// Resume and go portrait.
await page.locator("section button").filter({ hasText: /Resume|Continue|Back/ }).first().tap();
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(600);
ok(await noScroll(), "portrait page does not scroll");
ok(await page.evaluate(() => getComputedStyle(document.querySelector(".rotate-hint")).display !== "none"), "portrait shows the turn-sideways hint");
await page.screenshot({ path: out + "/03-walk-portrait.jpg", quality: 80 });
ok(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join(" | ") : ""));
console.log(checks, "checks passed");
await browser.close();
