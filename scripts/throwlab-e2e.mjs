// Throw Lab in a real browser. Makes its own film of a throw whose speed is known, taps it like a person would, and checks the answer.
// node scripts/throwlab-e2e.mjs http://localhost:3171 <outDir> [parts: door,time,film,throws,fit,plain]
import { chromium } from "playwright"; import { execFileSync } from "node:child_process"; import { mkdirSync, writeFileSync, rmSync } from "node:fs"; import path from "node:path";
import { FT, MPH, fly } from "../lib/throwlab/flight.mjs"; import { ARM, RING } from "../lib/throwlab/measure.mjs";
const [url = "http://localhost:3171", out = "/tmp/throwlab", only] = process.argv.slice(2), parts = (only ?? "door,time,film,throws,fit,plain").split(","); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }); let bad = 0;
const ok = (yes, say) => { console.log(yes ? "ok  " : "FAIL", say); if (!yes) bad++; };
const open = async (w, h, o = {}) => { const c = await b.newContext({ viewport: { width: w, height: h }, ...o }), p = await c.newPage(); p.errs = []; p.lost = []; p.on("pageerror", (e) => p.errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/favicon/.test(m.location().url + m.text()) && !(p.lost.length && p.lost.every((u) => /favicon/.test(u)) && /ERR_FAILED/.test(m.text())) && p.errs.push(m.text())); p.on("requestfailed", (r) => p.lost.push(r.url())); p.sent = []; p.on("request", (r) => r.method() !== "GET" && p.sent.push(r.url())); return p; };
const go = async (p, hash = "") => { if (p.url() !== "about:blank") await p.goto("about:blank"); await p.goto(`${url}/throwlab${hash}`, { waitUntil: "load" }); await p.waitForFunction(() => document.querySelector(".tl h1")); await p.waitForTimeout(400); };
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

/** A film of one throw: a pinhole camera on a tripod, 50 ft off to the side. */
async function film({ speed = 19, angle = 36, fps = 60, pan = 0, W = 1280, H = 720 }) {
  const dir = path.join(out, "frames"); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir); const away = 50 * FT, f = (W * away) / 8.5, tall = 1.5, e = Math.atan2(tall - 1.2, away), n = Math.round(fps * 0.9), go = Math.round(fps * 0.4);
  const cam = ([x, y, z], i = 0) => { const d = away - y, h = z - tall, deep = d * Math.cos(e) - h * Math.sin(e), up = h * Math.cos(e) + d * Math.sin(e); return [W * 0.32 + (f * x) / deep - pan * i, H * 0.6 - (f * up) / deep]; };
  const r = RING / 2, line = fly({ speed, angle, path: true, dt: 0.0005 }).path, ring = [[-r, 0, 0], [r, 0, 0], [0, -r, 0], [0, r, 0]].map((q) => [...q]);
  const disc = (i) => { const q = line[Math.min(line.length - 1, Math.round(((i - go) / fps + 0.004) / 0.0005))]; return cam([0.5 + q[1], ARM, q[2]], i); };
  const p = await open(W, H); await p.setContent(`<canvas id=c width=${W} height=${H} style="position:fixed;inset:0"></canvas>`);
  for (let i = 0; i < n; i++) {
    await p.evaluate(({ rim, d, post, W, H }) => { const g = document.getElementById("c").getContext("2d"); g.fillStyle = "#cfe3ee"; g.fillRect(0, 0, W, H); g.fillStyle = "#3f7d4a"; g.fillRect(0, H * 0.55, W, H); g.fillStyle = "#e9e9e4"; g.beginPath(); rim.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.fill(); g.fillStyle = "#333"; g.fillRect(post[0] - 3, post[1] - 160, 6, 160); if (d) { g.fillStyle = "#c22"; g.beginPath(); g.ellipse(d[0], d[1], 15, 5, -0.5, 0, 7); g.fill(); } },
      { rim: Array.from({ length: 72 }, (_, k) => cam([r * Math.cos((k * Math.PI) / 36), r * Math.sin((k * Math.PI) / 36), 0], i)), d: i >= go ? disc(i) : null, post: cam([3, -3, 0], i), W, H });
    writeFileSync(path.join(dir, `${String(i).padStart(3, "0")}.png`), await p.screenshot());
  }
  await p.context().close(); const file = path.join(out, `throw${pan ? "-pan" : ""}.webm`); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", path.join(dir, "%03d.png"), "-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", "-b:v", "6M", "-g", "10", file]); rmSync(dir, { recursive: true, force: true });
  return { file, W, H, fps, go, ring: (i) => ring.map((q) => cam(q, i)), disc, post: (i) => cam([3, -3, 0], i), speed, angle };
}
const run = {
  async door() {
    const p = await open(1280, 800); await go(p); await p.waitForSelector("canvas.stage", { state: "attached", timeout: 15000 }); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/door.png` });
    ok(await wide(p) <= 0, "the front door does not scroll sideways"); await p.locator("#throw, .throw").first().scrollIntoViewIfNeeded(); await p.locator("#go").scrollIntoViewIfNeeded(); await p.waitForTimeout(3500); const calm = () => p.waitForFunction(() => { const n = document.querySelector("#far").textContent, w = window; w.__n = w.__n?.[0] === n ? [n, w.__n[1] + 1] : [n, 0]; return w.__n[1] > 8; }, null, { polling: 100, timeout: 20000 });
    const far = async () => parseInt(await p.locator("#far").innerText()); await p.locator("#mph").fill("49"); await calm(); const a = await far(); ok(Math.abs(a - 169) <= 2, `49 mph goes ${a} ft`); await p.screenshot({ path: `${out}/door-throw.png` });
    await p.locator("#mph").fill("41.5"); await calm(); const c = await far(); ok(Math.abs(c - 121) <= 2, `41.5 mph goes ${c} ft`);
    await p.evaluate(() => scrollTo(0, 0)); await p.click("button:text-is('Time a throw')"); await p.waitForTimeout(500); ok(await p.locator("h1").innerText() === "Hold it while it flies", "the door opens the timer"); ok(await p.locator("canvas.stage").count() === 0, "the objects are put away behind a tool");
    await p.goBack(); await p.waitForSelector(".hero"); await p.waitForTimeout(800); ok(await p.locator("canvas.stage").count() === 1, "back brings the door and its objects again"); ok(!p.errs.length, `no errors ${p.errs}`); await p.context().close();
  },
  async time() {
    const p = await open(390, 844, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await go(p, "#time"); const t = p.locator(".hold"), q = await t.boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2;
    await p.screenshot({ path: `${out}/time-1.png` }); await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(300); await p.mouse.up(); ok(await p.locator(".oops").count() === 1, "a slip of the thumb is not a throw");
    await p.mouse.down(); await p.waitForTimeout(2740); await p.mouse.up(); await p.waitForSelector("text=How far did it go?"); await p.locator(".big").fill("40"); await p.click("text=Show me"); ok(/usually in the air/.test(await p.locator(".oops").innerText()), "a time and a tape that disagree are questioned");
    await p.locator(".big").fill("120"); await p.screenshot({ path: `${out}/time-2.png` }); await p.click("text=Show me"); await p.waitForSelector(".out"); const say = await p.locator(".out h1").innerText(), n = parseInt(say); ok(Math.abs(n - 41) <= 1, `120 ft in about 2.74 s: ${say}`);
    await p.waitForTimeout(600); await p.screenshot({ path: `${out}/time-3.png`, fullPage: true }); ok(await wide(p) <= 0, "the answer does not scroll sideways"); await p.click("text=Keep this throw"); await p.locator('[aria-label="Goal five feet longer"]').click(); ok(/Goal 175 ft/.test(await p.locator(".goalset output").innerText()), "the goal moves");
    await p.reload(); await go(p, "#throws"); await p.waitForSelector(".kept li", { timeout: 6000 }).catch(() => {}); ok(await p.locator(".kept li").count() === 1, "a kept throw is there after closing the page"); ok(!/name/i.test(await p.evaluate(() => localStorage.getItem("throwlab:v1"))), "no names in the store");
    await go(p, "#time"); await p.reload(); await p.waitForSelector(".hold"); await p.waitForTimeout(800); await p.locator(".hold").focus(); await p.keyboard.down("Space"); await p.waitForTimeout(2000); await p.keyboard.up("Space"); ok(await p.locator("text=How far did it go?").count() === 1, "the space bar works the clock too"); ok(!p.sent.length && !p.errs.length, `nothing sent, no errors ${p.sent} ${p.errs} ${p.errs.length ? p.lost : ""}`); await p.context().close();
  },
  async film() {
    for (const [name, pan, size] of [["still camera", 0, [1280, 800]], ["moving camera", 3, [1280, 800]], ["on a phone", 0, [390, 844]]]) {
      const F = await film({ pan }), p = await open(...size, size[0] < 500 ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}); await go(p, "#film"); await p.locator("input[type=file]").setInputFiles(F.file); await p.waitForSelector("button:has-text('Next'):enabled", { timeout: 20000 });
      ok(await p.locator("text=Was it filmed in slow motion?").count() === 1, `${name}: asks about slow motion`); if (!pan) await p.screenshot({ path: `${out}/film-ask-${size[0]}.png` }); if (pan) await p.click("text=It moved"); await p.click("button:has-text('Next')"); await p.waitForSelector(".screen"); await p.waitForTimeout(500);
      const s = await p.locator(".screen").boundingBox(), k = Math.min(s.width / F.W, s.height / F.H), ox = s.x + (s.width - F.W * k) / 2, oy = s.y + (s.height - F.H * k) / 2;
      const tap = async ([x, y], shot) => { await p.mouse.move(ox + x * k, oy + y * k); await p.mouse.down(); await p.mouse.move(ox + x * k + 0.01, oy + y * k); if (shot) { await p.waitForTimeout(80); await p.screenshot({ path: shot }); } await p.mouse.up(); await p.waitForTimeout(120); };
      const to = (i) => p.locator(".deck input[type=range]").evaluate((e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, v); e.dispatchEvent(new Event("input", { bubbles: true })); }, String((i + 0.5) / F.fps));
      const start = 5; await to(start); await p.waitForTimeout(500); let i = 0; for (const q of F.ring(start)) await tap(q, i++ === 1 && !pan ? `${out}/film-lens-${size[0]}.png` : null);
      ok((pan ? /never moves/ : /middle of the disc/).test(await p.locator(".steps h1").innerText()), `${name}: four taps, then the disc`);
      await to(F.go); await p.waitForTimeout(500); for (let j = 0; j < 6; j++) { if (pan) await tap(F.post(F.go + j)); await tap(F.disc(F.go + j)); await p.waitForTimeout(350); }
      await p.screenshot({ path: `${out}/film-marked${pan ? "-pan" : ""}-${size[0]}.png` }); const s2 = await p.locator(".screen").boundingBox(); ok(Math.abs(s2.y - s.y) < 1 && Math.abs(s2.height - s.height) < 1, `${name}: the picture never jumps between taps`); await p.click("text=Read it"); await p.waitForSelector(".out", { timeout: 5000 }).catch(async () => ok(false, await p.locator(".oops").innerText().catch(() => "no answer"))); const n = parseInt(await p.locator(".out h1").innerText()), a = parseInt(await p.locator(".facts dd").nth(1).innerText());
      ok(Math.abs(n - F.speed * MPH) <= 1.5, `${name}: the film was made at ${(F.speed * MPH).toFixed(1)} mph and reads ${n}`); ok(Math.abs(a - F.angle) <= 2, `${name}: made at ${F.angle} degrees, reads ${a}`);
      await p.locator(".taped input").fill("112 3"); await p.click("text=Add"); ok(/112 ft 3 in/.test(await p.locator(".facts").innerText()), `${name}: the tape can be added`); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/film-out-${size[0]}.png`, fullPage: true }); ok(!p.sent.length && !p.errs.length, `${name}: nothing sent, no errors ${p.sent} ${p.errs}`); await p.context().close();
    }
  },
  async throws() {
    const p = await open(1280, 800); await go(p); await p.evaluate(() => localStorage.setItem("throwlab:v1", JSON.stringify({ disc: "boys", goal: 170, away: 50, throws: [118, 121.5, 124, 119.25, 128].map((feet, i) => ({ id: `${i}`, when: Date.now() - (5 - i) * 86400000, speed: 18.1 + feet / 200 + i * 0.14, angle: 33 + i, give: 0.7, feet, disc: "boys", how: "clock" })) }))); await go(p, "#throws"); await p.waitForSelector(".kept li", { timeout: 6000 }).catch(() => {});
    { const n = await p.locator(".kept li").count(); ok(n === 5, `the list shows every throw ${n === 5 ? "" : JSON.stringify(await p.evaluate(() => [location.href, document.querySelector(".tl h1")?.innerText, localStorage.getItem("throwlab:v1")])) + p.errs}`); } await p.screenshot({ path: `${out}/throws.png` }); await p.locator(".kept li button").first().click({ timeout: 4000 }); ok(await p.locator(".kept li").count() === 4, "a throw can be deleted"); await p.click("button:text-is('Time a throw')"); await p.waitForSelector(".hold"); await p.click("button:text-is('Your throws')"); await p.waitForTimeout(600); ok(/#throws$/.test(p.url()) && await p.locator(".kept li").count() === 4, "moving between pages keeps the address right"); await p.evaluate(() => localStorage.setItem("throwlab:v1", "{broken")); await p.reload(); await p.waitForTimeout(2000); ok(/No throws yet/.test(await p.locator("h1").innerText()), "a broken store opens empty, not broken"); await p.context().close();
  },
  async fit() {
    for (const [w, h] of [[360, 640], [390, 844], [768, 1024], [1366, 768], [1920, 1080]]) for (const hash of ["", "#time", "#film", "#throws"]) {
      const p = await open(w, h); await go(p, hash); const side = await wide(p), small = await p.evaluate(() => [...document.querySelectorAll(".tl button,.tl .file,.tl .picks label")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 43.5); }).map((e) => e.textContent)), tall = hash === "#time" || hash === "#film" ? await p.evaluate(() => document.documentElement.scrollHeight - innerHeight) : 0;
      ok(side <= 0 && !small.length && tall <= 1, `${w}x${h} ${hash || "door"}: ${side <= 0 && !small.length && tall <= 1 ? "fits" : `side ${side}, small ${small}, tall ${tall}`}`); await p.context().close();
    }
  },
  async plain() { // no 3D, no movement
    const c = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--disable-gpu", "--disable-3d-apis"] }), p = await (await c.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" })).newPage(); await go(p); await p.waitForSelector(".flat", { state: "attached", timeout: 15000 }); ok((await p.locator("#arc").getAttribute("d"))?.length > 100, "without 3D the flight is still drawn"); await p.screenshot({ path: `${out}/plain.png` }); await p.locator("#go").scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/plain-throw.png` }); await p.click("text=Measure a film", { force: true }).catch(() => {}); await c.close();
  },
};
await Promise.all(parts.map((k) => run[k]().catch((e) => ok(false, `${k}: ${e.message.split("\n").slice(0, 3).join(" ")}`)))); await b.close(); console.log(bad ? `${bad} failed` : "all good"); process.exit(bad ? 1 : 0);
