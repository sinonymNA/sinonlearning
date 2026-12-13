// Fixed-camera screenshots of CHRONO for before/after comparisons, plus renderer stats per shot.
// Needs a DEV server (the window.__chrono hook is removed from production builds).
// Usage: node scripts/chrono-shots.mjs [--url http://localhost:3211] [--out dir] [--quality low|medium|high|ultra] [--size 1280x720] [--only causeway,market]
// Frame times here come from software rendering (no GPU in CI/sandbox): use the numbers for draw calls/triangles, NOT for fps.
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("url", "http://localhost:3211"), OUT = arg("out", "chrono-shots"), Q = arg("quality", "high"), [W, H] = arg("size", "1280x720").split("x").map(Number);
const only = arg("only", "") ? arg("only").split(",") : null;

/** Camera position and look-at target per spot, in world metres. The time of day is held so clouds and water match between runs. */
export const SPOTS = {
  garage: { world: "garage", p: [5.5, 1.7, 9], t: [0, 0.9, 0] },
  causeway: { world: "city", p: [0, 3.2, 118], t: [0, 7, -60] },
  market: { world: "city", p: [12, 2.2, 24], t: [30, 1, 5] },
  temple: { world: "city", p: [0, 2, -30], t: [0, 12, -77] },
  gardens: { world: "city", p: [-10, 2.5, 30], t: [-40, 0.5, 5] },
  street: { world: "city", p: [-20, 1.8, -29], t: [-45, 2, -36] },
  aerial: { world: "city", p: [46, 16, 84], t: [0, 4, -40] },
  stall: { world: "city", p: [23.6, 1.55, -3.2], t: [27, 0.6, 1.5] },
  shore: { world: "city", p: [3, 1.4, 96], t: [-9, 0, 80] },
  crowd: { world: "city", p: [-1, 1.6, 17], t: [-14, 1.1, 10.5] },
  bay: { world: "garage", p: [4, 1.6, 4], t: [-11, 0.8, 10] },
};

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(`${BASE}/chrono?quality=${Q}`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForFunction(() => !!window.__chrono, null, { timeout: 180000 });
await page.getByRole("button", { name: "New Journey" }).waitFor({ timeout: 120000 });
const report = {};
let current = null;
for (const [name, s] of Object.entries(SPOTS)) {
  if (only && !only.includes(name)) continue;
  if (current !== s.world) {
    await page.evaluate((w) => window.__chrono[w](), s.world);
    await page.waitForTimeout(s.world === "city" ? 4000 : 1200);
    current = s.world;
  }
  await page.evaluate(({ p, t }) => { const c = window.__chrono; c.ui(false); c.hold(42); c.res(1); c.view(p, t); }, s);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/${name}.jpg`, quality: 88 });
  report[name] = await page.evaluate(() => window.__chrono.stats());
  console.log(name.padEnd(9), JSON.stringify(report[name]));
}
await writeFile(`${OUT}/stats-${Q}.json`, JSON.stringify(report, null, 1));
console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no console/page errors");
await browser.close();
process.exit(errors.length ? 1 : 0);
