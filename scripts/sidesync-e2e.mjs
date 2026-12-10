import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })).newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await p.goto("http://localhost:3211/sidesync", { waitUntil: "networkidle" });
const ins = p.locator('input[type=file]');
await ins.nth(0).setInputFiles("/tmp/claude-0/vid/a.webm"); await ins.nth(1).setInputFiles("/tmp/claude-0/vid/b.webm");
await p.waitForSelector("canvas", { timeout: 15000 }); await p.waitForTimeout(800);
const dims = await p.evaluate(() => { const c = document.querySelector("canvas"); return [c.width, c.height]; });
// align: B alone slider to 1.0s, A alone to 0.5s
const sl = p.locator('input[type=range]');
const setR = async (i, v) => sl.nth(i).evaluate((el, v) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; s.call(el, String(v)); el.dispatchEvent(new Event("input", { bubbles: true })); }, v);
await setR(0, 0.5); await setR(1, 1.2); await p.waitForTimeout(300);
const off = await p.locator(".ss-off").innerText();
await p.mouse.move(195, 300); await p.mouse.wheel(0, 240); await p.waitForTimeout(300);
const times = await p.evaluate(() => [...document.querySelectorAll(".ss-row > span")].map((s) => s.textContent));
await p.screenshot({ path: "/tmp/claude-0/shots/ss-aligned.png", fullPage: true });
await p.click("text=Play together"); await p.waitForTimeout(900); const playingT = (await p.locator(".ss-row > span").nth(2).innerText()); await p.click("text=Pause");
await p.click("text=Set In here"); await p.waitForTimeout(100);
await p.click("text=Record at"); await p.waitForSelector("text=Recording", { timeout: 5000 }).catch(() => {});
const dl = await p.waitForSelector("a[download]", { timeout: 30000 }).catch(() => null);
let size = null; if (dl) { const [d] = await Promise.all([p.waitForEvent("download"), dl.click()]); await d.saveAs("/tmp/claude-0/vid/out.webm"); size = d.suggestedFilename(); }
console.log(JSON.stringify({ dims, off, times, playingT, size, errs }, null, 1)); await b.close();
