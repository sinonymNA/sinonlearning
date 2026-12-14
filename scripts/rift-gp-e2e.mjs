#!/usr/bin/env node
/**
 * Browser check for Class Grand Prix (Rift Runner inside an arcade room). Needs a dev server with ARCADE_DEV_AUTH=1:
 *   ARCADE_DEV_AUTH=1 npx next dev -p 3211 && node scripts/rift-gp-e2e.mjs --url http://localhost:3211
 * One real browser drives (the AI autopilot dev hook holds the wheel in real time), lab bots fill the grid, and the
 * projector board runs in a second page. Software GL is slow, so the race is checked live and then ended by the host.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("--url", "http://localhost:3211"), OUT = arg("--out", "/tmp/rift-gp-shots"), BOTS = Number(arg("--bots", 5));
mkdirSync(OUT, { recursive: true });
const cookie = encodeURIComponent("teacher:e2e-dev:E2E Teacher");
let passed = 0;
const ok = (m) => { passed++; console.log("  ok -", m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
async function dev(body) {
  const res = await fetch(`${BASE}/api/arcade/dev`, { method: "POST", headers: { "content-type": "application/json", cookie: `arcade_dev_auth=${cookie}` }, body: JSON.stringify(body) });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error);
  return j;
}
const watch = (page, label) => {
  page.on("pageerror", (e) => problems.push(`${label} pageerror: ${e}`));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) problems.push(`${label} console: ${m.text()}`); });
};
const until = async (page, fn, arg, ms = 120000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 250 });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
await ctx.addCookies([{ name: "arcade_dev_auth", value: cookie, url: BASE }]);

const { code } = await dev({ type: "create", playlist: ["rift_gp"], bots: BOTS, behavior: "smart", timeScale: 1 });
const me = await dev({ type: "join_self", code });
const car = await ctx.newPage();
watch(car, "driver");
await car.addInitScript(([c, v]) => localStorage.setItem(`arcade:room:${c}`, JSON.stringify(v)), [code, { playerId: me.playerId, token: me.token, nickname: "Dev" }]);
await car.goto(`${BASE}/arcade/room/${code}?q=0`);
const bctx = await browser.newContext({ viewport: { width: 1600, height: 900 } }); // its own window: a background tab would stop the car's frames
await bctx.addCookies([{ name: "arcade_dev_auth", value: cookie, url: BASE }]);
const board = await bctx.newPage();
watch(board, "board");
await board.goto(`${BASE}/arcade/room/${code}/projector`);
await car.bringToFront();
await sleep(1500);
await dev({ type: "host", code, cmd: "start" });

// ---- grid: the 3D race loads inside the room and reports ready ----
await car.locator(".rift-gp > canvas").waitFor({ timeout: 120000 });
await until(car, () => window.__rift?.ready());
ok("the 3D race opens inside the room page");
await until(car, () => ["gpwait", "gp"].includes(window.__rift.gp().mode));
const shown = await car.evaluate(() => ({ mode: window.__rift.gp().mode, wait: !!document.querySelector(".rr-gpwait"), hud: !document.querySelector(".rr-hud")?.hidden }));
assert.ok(shown.mode === "gpwait" ? shown.wait : shown.hud, JSON.stringify(shown));
await car.screenshot({ path: join(OUT, "01-grid.png") });
ok("the grid screen waits for the class");

// ---- start: everyone ready -> server countdown, local clock follows it ----
await until(car, () => window.__rift.gp().mode === "gp", null, 60000);
const sync = await car.evaluate(() => { const g = window.__rift.gp().view; return { clock: window.__rift.race.clock, startIn: g.startIn, cars: g.cars.length }; });
assert.equal(sync.cars, BOTS + 1);
assert.ok(sync.clock < 0 && Math.abs(-sync.clock - sync.startIn / 1000) < 1.5, `countdown synced to the server (${JSON.stringify(sync)})`);
ok(`the countdown runs on the server's start time (${sync.cars} cars on the grid)`);
await car.evaluate(() => window.__rift.autopilot(true));
await until(car, () => window.__rift.race.phase === "racing", null, 30000);
ok("GO arrives and the race starts");

// ---- racing: uploads are accepted, classmates are ghosts, place and board update ----
await sleep(12000);
const live = await car.evaluate(() => {
  const g = window.__rift.gp(), v = g.view, mine = v.cars.find((c) => c.id === v.you.id);
  return { local: window.__rift.race.player.progress, server: mine.p, clamps: mine.clamps ?? 0, ghosts: g.ghosts, place: g.place, tags: [...document.querySelectorAll(".rr-tag")].filter((t) => !t.hidden).length };
});
assert.ok(live.server > 40, `server has my progress (${JSON.stringify(live)})`);
assert.ok(Math.abs(live.local - live.server) < 120, `server progress follows the car (${JSON.stringify(live)})`);
ok(`position uploads are accepted (local ${live.local.toFixed(0)} m, server ${live.server.toFixed(0)} m)`);
assert.equal(live.ghosts, BOTS);
ok(`${live.ghosts} classmates are drawn as ghosts`);
assert.ok(live.place >= 1 && live.place <= BOTS + 1);
ok(`the HUD shows a live place (P${live.place})`);
await car.screenshot({ path: join(OUT, "02-racing.png") });
const st = await dev({ type: "state", code });
assert.ok(st.view.game.cars.every((c) => !c.clamps), "nobody was clamped in a clean race");
ok("no uploads were clamped in a clean race");
await board.locator(".gp-map canvas").waitFor();
const rows = await board.locator(".gp-side li").count();
assert.equal(rows, BOTS + 1);
assert.ok(!(await board.locator(".gp-side u").count()), "the projector never shows clamp counts");
await board.screenshot({ path: join(OUT, "03-board.png") });
ok("the projector shows the live map and all standings");

// ---- cheating: a teleport upload is clamped, not believed ----
const before = (await dev({ type: "state", code })).view.game.cars.find((c) => c.id === me.playerId).p;
await fetch(`${BASE}/api/arcade`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "act", code, playerId: me.playerId, token: me.token, action: { type: "pos", t: 9999, p: 99999, x: 0, z: 0, yaw: 0, v: 0 } }) });
const after = (await dev({ type: "state", code })).view.game.cars.find((c) => c.id === me.playerId);
assert.ok(after.p - before < 400, `teleport clamped (${before} -> ${after.p})`);
assert.ok(after.clamps >= 1);
ok("a forged teleport upload is clamped and counted for the teacher");

// ---- end: the host ends the race; the room moves to results ----
await dev({ type: "host", code, cmd: "skip" });
await car.locator(".rift-gp").waitFor({ state: "detached", timeout: 30000 });
ok("when the race ends the 3D view closes cleanly");
await car.waitForTimeout(1500);
await car.screenshot({ path: join(OUT, "04-results.png") });
const scores = (await dev({ type: "state", code })).scores;
assert.ok(scores.some((s) => s.total > 0), "points were awarded");
ok("points are awarded to the class");

assert.deepEqual(problems.filter((p) => !/WebGL|GPU stall|swiftshader|THREE\./i.test(p)), [], problems.join("\n"));
ok("no page errors");
console.log(`\nrift gp e2e: ${passed} checks passed`);
await browser.close();
