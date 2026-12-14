// Rift Runner in a real browser: desktop (keyboard) and phone (touch), menus, a full race to the results screen,
// the saved best lap + ghost, Time Trial with the ghost car, pause, and no page scrolling.
//   node scripts/rift-e2e.mjs [--url http://localhost:3211] [--out dir]
// Software GL is far too slow to drive a whole race in real time, so the race is run forward with the dev-only
// window.__rift.sim() hook (same engine, no rendering); short real-time stretches check the live loop and input.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const base = arg("--url", process.env.RIFT_BASE || "http://localhost:3211"),
  out = arg("--out", "/tmp/rift-e2e");
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
});
let checks = 0;
const ok = (cond, msg) => {
  assert.ok(cond, msg);
  checks++;
  console.log("ok", msg);
};

async function open(opts, q, perms) {
  const ctx = await browser.newContext(opts);
  if (perms) await ctx.grantPermissions(perms); // motion sensors for the tilt test (real phones grant these on https)
  const page = await ctx.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|404/.test(m.text()) && errors.push(m.text()));
  await page.goto(`${base}/arcade/rift${q}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__rift?.ready(), null, { timeout: 240000 });
  await page.waitForSelector(".rr-title .rr-btn", { timeout: 30000 });
  return { ctx, page, errors };
}
const noScroll = (page) => page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.scrollingElement.scrollWidth <= innerWidth + 1);
const state = (page) =>
  page.evaluate(() => {
    const r = window.__rift.race;
    return r && { phase: r.phase, clock: r.clock, prog: r.player.progress, lap: r.player.lap, laps: r.laps, rivals: r.racers.length - 1, ghost: !!r.ghost, mode: window.__rift.mode };
  });

/* ---------- Desktop ---------- */
{
  const { ctx, page, errors } = await open({ viewport: { width: 1366, height: 768 } }, "?q=1");
  ok(await page.locator(".rr-logo").first().isVisible(), "title screen shows the logo");
  ok((await page.locator(".rr-title .rr-btn").allTextContents()).join("|").match(/Race\|Time Trial\|Modes\|Track\|Garage\|Settings/i), "menu has Race, Time Trial, Modes, Track, Garage, Settings");
  ok(await noScroll(page), "desktop page does not scroll");
  await page.screenshot({ path: `${out}/desktop-menu.png` });

  // Garage: new players own the GT only; pick a paint, it is saved.
  await page.locator(".rr-btn", { hasText: /garage/i }).click();
  ok((await page.locator(".rr-swatch.locked").count()) === 2 && /drift points/.test(await page.locator(".rr-swatch.locked").last().textContent()), "garage: Dust Hatch and Iron Comet start locked and say how to earn them");
  await page.locator(".rr-tab", { hasText: /paint/i }).click();
  await page.locator(".rr-swatch").nth(1).click();
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem("riftrunner:v1")).prefs.paint === 1), "garage paint is saved");
  await page.locator(".rr-btn", { hasText: /done/i }).click();

  // Settings: units switch.
  await page.locator(".rr-btn", { hasText: /settings/i }).click();
  await page.selectOption('select[data-k="units"]', "kmh");
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem("riftrunner:v1")).prefs.units === "kmh"), "units setting is saved");
  await page.locator(".rr-btn", { hasText: /back/i }).click();

  // Race: grid held during countdown, then real-time keyboard driving moves the car.
  await page.locator(".rr-btn", { hasText: /^race$/i }).click();
  let s = await state(page);
  ok(s && s.phase === "countdown" && s.rivals === 5 && s.laps === 2, "race starts with a countdown and five rivals");
  ok(await page.locator(".rr-hud").isVisible(), "HUD is visible");
  ok((await page.locator(".rr-spd small").textContent()) === "KM/H", "speedometer uses the chosen units");
  await page.evaluate(() => window.__rift.sim(3.2, { throttle: 0, brake: 0, steer: 0 }));
  s = await state(page);
  ok(s.phase === "racing", "GO after the countdown");
  const p0 = s.prog;
  await page.keyboard.down("KeyW");
  await page.waitForFunction((p) => window.__rift.race.player.progress > p + 3, p0, { timeout: 60000 });
  await page.keyboard.up("KeyW");
  ok(true, "holding W drives the car forward in real time");

  // Pause with Escape.
  await page.keyboard.press("Escape");
  ok(await page.evaluate(() => window.__rift.paused()), "Escape pauses");
  ok(await page.locator(".rr-panel h2", { hasText: /paused/i }).isVisible(), "pause menu shows");
  await page.locator(".rr-btn", { hasText: /resume/i }).click();
  ok(!(await page.evaluate(() => window.__rift.paused())), "Resume unpauses");

  // Run the rest of the race with the AI driving the player car; results appear.
  await page.evaluate(() => window.__rift.sim(150, "ai"));
  await page.screenshot({ path: `${out}/desktop-racing.png` });
  for (let i = 0; i < 6 && (await state(page)).phase !== "finished"; i++) await page.evaluate(() => window.__rift.sim(30, "ai"));
  s = await state(page);
  ok(s.phase === "finished" && s.lap === 2, "player finishes both laps");
  await page.waitForSelector(".rr-results", { timeout: 60000 });
  ok(/place/i.test(await page.locator(".rr-results h2").textContent()), "results show the finishing place");
  ok((await page.locator(".rr-results tr").count()) === 7, "results table lists all six drivers");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("riftrunner:v1")));
  ok(saved.best?.canyon?.lap > 60 && saved.best.canyon.ghost?.t?.length > 100, "best lap and ghost are saved");
  ok(saved.best.races?.count === 1, "race count is saved");
  ok(saved.stats?.races === 1 && saved.stats.laps === 2 && saved.stats.rifts >= 4, "career stats are saved (races, laps, rift gates)");
  ok(/Neon Harbor/.test(await page.locator(".rr-unlocked").textContent()), "the first race unlocks Neon Harbor, shown on the results");
  await page.screenshot({ path: `${out}/desktop-results.png` });

  // Best-lap replay with every car, then photo mode with a PNG download.
  await page.locator(".rr-btn", { hasText: /^replay$/i }).click();
  await page.waitForTimeout(1500);
  const rp = await page.evaluate(() => window.__rift.replay());
  ok(rp.on && rp.frames > 1000 && rp.window.t1 - rp.window.t0 > 60 && rp.t >= rp.window.t0, `replay plays the best lap (${rp.frames} frames recorded)`);
  ok(await page.locator(".rr-replaybar").isVisible(), "replay bar shows");
  await page.screenshot({ path: `${out}/desktop-replay.png` });
  await page.locator(".rr-replaybar .rr-btn", { hasText: /photo/i }).click();
  ok(await page.locator(".rr-photobar").isVisible(), "photo mode opens from the replay");
  const dl = page.waitForEvent("download", { timeout: 20000 });
  await page.locator(".rr-photobar .rr-btn", { hasText: /snap/i }).click();
  ok(/\.png$/.test((await dl).suggestedFilename()), "Snap saves a PNG");
  await page.locator(".rr-photobar .rr-btn", { hasText: /exit/i }).click();
  await page.locator(".rr-replaybar .rr-btn", { hasText: /exit/i }).click();
  await page.waitForSelector(".rr-results", { timeout: 10000 });
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem("riftrunner:v1")).stats.races)) === 1, "back on the results; the race is not counted twice");

  // Time Trial: the saved ghost races with you.
  await page.locator(".rr-btn", { hasText: /menu/i }).click();
  await page.locator(".rr-btn", { hasText: /time trial/i }).click();
  s = await state(page);
  ok(s.mode === "trial" && s.rivals === 0 && s.ghost, "time trial loads the saved ghost and no rivals");
  await page.evaluate(() => window.__rift.sim(8, "ai"));
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => window.__rift.ghostVisible()), "ghost car is visible in time trial");
  await page.screenshot({ path: `${out}/desktop-trial.png` });

  // Modes: the menu, then each mode played out with the AI (or idle) and its results.
  const mstate = () => page.evaluate(() => window.__rift.modeState());
  const toModes = async () => {
    await page.evaluate(() => window.__rift.showMenu());
    await page.locator(".rr-btn", { hasText: /^modes$/i }).click();
  };
  const playOut = async (inp = "ai", chunk = 30, max = 12) => {
    for (let i = 0; i < max && !(await mstate())?.over; i++) await page.evaluate(([c, x]) => window.__rift.sim(c, x === "idle" ? { throttle: 0, brake: 0, steer: 0 } : x), [chunk, inp]);
    await page.waitForSelector(".rr-results", { timeout: 30000 });
    return mstate();
  };
  await toModes();
  ok((await page.locator(".rr-modecard").count()) === 6, "Modes menu lists the Daily Run, four modes and Long Haul");
  ok(await noScroll(page), "modes menu does not scroll");
  await page.screenshot({ path: `${out}/desktop-modes.png` });

  await page.locator('.rr-modecard[data-mode="drift"]').click();
  s = await state(page);
  ok(s.rivals === 0 && (await mstate()).kind === "drift", "Drift Attack starts alone");
  ok(await page.locator(".rr-mode").isVisible(), "mode HUD shows");
  let m = await playOut("ai", 20, 5);
  ok(m.over && /TIME/.test(await page.locator(".rr-results h2").textContent()), "Drift Attack ends on the clock with a score screen");
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem("riftrunner:v1")).best.modes.drift)) === m.score, "Drift Attack best score is saved");

  await toModes();
  await page.locator('.rr-modecard[data-mode="bomb"]').click();
  await page.evaluate(() => window.__rift.sim(3.2 + 3.5, "ai"));
  m = await mstate();
  ok(m.kind === "bomb" && m.holder !== null, "Bomb Tag arms the bomb on a car");
  await page.waitForTimeout(600);
  ok(/BOMB/.test(await page.locator(".rr-mode").textContent()), "the HUD names the bomb carrier and the fuse");
  await page.screenshot({ path: `${out}/desktop-bomb.png` });
  m = await playOut("ai", 30, 12);
  ok(m.over && m.out >= 1 && /BOOM|LAST CAR/.test(await page.locator(".rr-results h2").textContent()), `Bomb Tag plays out (${m.out} cars blown up, ${m.win ? "won" : "lost"})`);

  await toModes();
  await page.locator('.rr-modecard[data-mode="elimination"]').click();
  m = await playOut("ai", 30, 14);
  ok(m.over && m.out >= 1 && /ELIMINATED|LAST ONE/.test(await page.locator(".rr-results h2").textContent()), `Elimination knocks cars out (${m.out}) and ends`);
  const hiddenOut = await page.evaluate(() => window.__rift.race.racers.filter((r) => r.out !== null && !r.player).length);
  ok(hiddenOut >= 1, "knocked-out cars leave the race");

  await toModes();
  await page.locator('.rr-modecard[data-mode="getaway"]').click();
  // Getaway happens in Downtown: the game reloads the city, then offers the start.
  await page.waitForFunction(() => window.__rift?.ready() && window.__rift.world().track === "metro" && document.querySelector(".rr-panel .rr-btn"), null, { timeout: 240000 });
  ok(/GETAWAY · DOWNTOWN/.test(await page.locator(".rr-panel h2").textContent()), "Getaway loads the Downtown city and offers the start");
  await page.locator(".rr-panel .rr-btn", { hasText: /^start$/i }).click();
  s = await state(page);
  ok(s.rivals === 3, "Getaway starts with three interceptors");
  await page.evaluate(() => window.__rift.sim(5, "ai"));
  await page.waitForTimeout(900);
  const tr = await page.evaluate(() => window.__rift.traffic());
  ok(tr.city && tr.cars >= 20 && tr.moving >= 10, `civilian traffic is driving (${tr.cars} cars, ${tr.moving} moving)`);
  ok(tr.junctions === 11 && tr.signals === 11, "11 junctions with traffic lights");
  ok(tr.buildings > 200 && tr.parked > 20, `skyscrapers and parked cars (${tr.buildings} buildings, ${tr.parked} parked)`);
  const mir = await page.evaluate(() => window.__rift.mirror());
  ok(mir.shown && (await page.locator(".rr-mirror").isVisible()), "the rear-view mirror shows in Getaway on Medium graphics");
  await page.screenshot({ path: `${out}/city-getaway.png` });
  await page.locator(".rr-lookbtn").click();
  await page.waitForTimeout(400);
  let lk = await page.evaluate(() => window.__rift.look());
  ok(lk.on && (await page.locator(".rr-rearview").isVisible()) && !(await page.locator(".rr-mirror").isVisible()), "a click on LOOK BACK turns the camera round (mirror hidden meanwhile)");
  await page.screenshot({ path: `${out}/city-lookback.png` });
  await page.locator(".rr-lookbtn").click();
  await page.waitForTimeout(300);
  ok(!(await page.evaluate(() => window.__rift.look())).on, "a second click looks forward again");
  const lb = await page.locator(".rr-lookbtn").boundingBox();
  await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500);
  const held = (await page.evaluate(() => window.__rift.look())).on;
  await page.mouse.up();
  await page.waitForTimeout(200);
  ok(held && !(await page.evaluate(() => window.__rift.look())).on, "holding LOOK BACK looks back only while held");
  await page.keyboard.down("KeyB");
  await page.waitForTimeout(250);
  const keyHeld = (await page.evaluate(() => window.__rift.look())).on;
  await page.keyboard.up("KeyB");
  await page.waitForTimeout(150);
  ok(keyHeld && !(await page.evaluate(() => window.__rift.look())).on, "holding B looks back");
  ok(await noScroll(page), "no scrolling in the city");
  m = await playOut("idle", 15, 6);
  ok(!m.win && /BUSTED/.test(await page.locator(".rr-results h2").textContent()), "sitting still in Getaway gets you busted");

  await toModes();
  await page.locator('.rr-modecard[data-mode="daily"]').click();
  const dk = await page.evaluate(() => ({ mode: window.__rift.modeState()?.kind ?? window.__rift.mode }));
  ok(["drift", "getaway", "bomb", "elimination", "trial"].includes(dk.mode), `Daily Run starts today's challenge (${dk.mode})`);
  ok(errors.length === 0, "no page errors on desktop" + (errors.length ? ": " + errors.join(" / ") : ""));
  await ctx.close();
}

/* ---------- Career tour: cups, briefing, a run with stars, an event on a layout the Track menu has not opened ---------- */
{
  const { ctx, page, errors } = await open({ viewport: { width: 1366, height: 768 } }, "?q=1");
  ok(await page.locator(".rr-side .rr-tourcard").isVisible(), "title shows the Career card");
  await page.locator(".rr-btn", { hasText: /^career$/i }).click();
  ok((await page.locator(".rr-cup").count()) === 4 && (await page.locator(".rr-event").count()) === 12, "Career lists 4 cups and 12 events");
  ok((await page.locator(".rr-event:disabled").count()) === 9, "a new player has the first cup open");
  ok(await noScroll(page), "career menu does not scroll the page");
  await page.screenshot({ path: `${out}/career-menu.png` });
  await page.locator('.rr-event[data-event="first-light"]').click();
  ok((await page.locator(".rr-brief .rr-goals li").count()) === 3, "the briefing lists three star goals");
  await page.screenshot({ path: `${out}/career-brief.png` });
  await page.locator(".rr-brief .rr-btn", { hasText: /^start$/i }).click();
  let t = await page.evaluate(() => window.__rift.tour());
  ok(t.event === "first-light" && t.laps === 2, "Start runs the event (2 laps)");
  ok(await page.locator(".rr-lower").isVisible(), "a title card names the event during the countdown");
  await page.evaluate(() => window.__rift.sim(1.2, { throttle: 0, brake: 0, steer: 0 }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/career-intro.png` });
  for (let i = 0; i < 12 && (await state(page)).phase !== "finished"; i++) await page.evaluate(() => window.__rift.sim(30, "ai"));
  await page.waitForTimeout(300);
  t = await page.evaluate(() => window.__rift.tour());
  ok(t.cine, "crossing the line starts the slow-motion finish shot");
  await page.screenshot({ path: `${out}/career-finish.png` });
  await page.waitForSelector(".rr-results .rr-tourres", { timeout: 30000 });
  t = await page.evaluate(() => window.__rift.tour());
  const got = (await page.locator(".rr-tourres .rr-stars b.on").count());
  ok(got === t.stars["first-light"] && got >= 1, `results show the stars earned (${got}) and they are saved`);
  ok(!t.cine && !(await page.evaluate(() => document.querySelector(".rift").classList.contains("rr-cine"))), "the finish shot ends before the results");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/career-results.png` });
  // Rift Masters opens with 12 stars; Mirror Mesa loads its mirrored layout even though the Track menu has not opened it.
  await page.evaluate(() => window.__rift.setTour({ "first-light": 3, "hot-lap": 3, sideways: 3, "harbor-lights": 3 }));
  await page.evaluate(() => window.__rift.showMenu());
  await page.locator(".rr-btn", { hasText: /^career$/i }).click();
  ok((await page.locator(".rr-event:disabled").count()) === 3, "12 stars open three cups");
  await page.locator('.rr-event[data-event="mirror-mesa"]').click();
  await page.locator(".rr-brief .rr-btn", { hasText: /^start$/i }).click();
  await page.waitForFunction(() => window.__rift?.ready() && document.querySelector(".rr-brief .rr-btn"), null, { timeout: 240000 });
  ok((await page.evaluate(() => window.__rift.tour().track)) === "canyon:m", "the event loads Red Mesa Canyon Mirror");
  await page.locator(".rr-brief .rr-btn", { hasText: /^start$/i }).click();
  t = await page.evaluate(() => window.__rift.tour());
  ok(t.event === "mirror-mesa" && t.laps === 3, "and starts it (3 laps)");
  await page.evaluate(() => window.__rift.showMenu());
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem("riftrunner:v1")).prefs.track)) === "canyon", "the Track menu choice is left alone");
  ok(errors.length === 0, "no page errors in Career" + (errors.length ? ": " + errors.join(" / ") : ""));
  await ctx.close();
}

/* ---------- Phase 4: tracks, rift gates, bodies, unlocks ---------- */
{
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 720 } }, "?q=1");
  // A fresh player: only Red Mesa Canyon is open.
  await page.locator(".rr-btn", { hasText: /^track$/i }).click();
  ok((await page.locator(".rr-tracks .rr-trackpick").count()) === 3 && (await page.locator(".rr-tracks .rr-tmap").count()) === 3, "Track menu shows three tracks, each with a drawn map");
  ok((await page.locator(".rr-tracks .rr-variant").count()) === 12, "Track menu lists 12 layouts (3 tracks x normal/mirror/reverse/both)");
  ok((await page.locator(".rr-tracks .rr-variant.locked").count()) === 10, "a new player has Red Mesa Canyon and Downtown open");
  await page.locator('.rr-variant[data-track="canyon:r"]').click();
  ok(/2 wins/.test(await page.locator(".rr-locknote").textContent()) && (await page.evaluate(() => window.__rift.world().track)) === "canyon", "a locked layout says how to earn it and does not load");
  ok(await noScroll(page), "track menu does not scroll the page");
  // Rift gates on the canyon: through gate 1 into the neon city, gate 2 back.
  await page.locator(".rr-btn", { hasText: /back/i }).click();
  await page.locator(".rr-btn", { hasText: /^race$/i }).click();
  ok((await page.evaluate(() => window.__rift.world())).world === "mesa", "the canyon race starts in the sunlit world");
  await page.evaluate(() => { const r = window.__rift.race; for (let n = 0; r.world === 0 && n < 400; n++) window.__rift.sim(0.5, "ai"); });
  await page.waitForTimeout(700);
  let w = await page.evaluate(() => window.__rift.world());
  ok(w.world === "neon" && w.night === 1 && w.buildings > 100, `rift gate 1 switches to the neon city (${w.buildings} buildings)`);
  await page.screenshot({ path: `${out}/phase4-rift.png` });
  await page.evaluate(() => { const r = window.__rift.race; for (let n = 0; r.world === 1 && n < 400; n++) window.__rift.sim(0.5, "ai"); });
  await page.waitForTimeout(700);
  ok((await page.evaluate(() => window.__rift.world())).world === "mesa", "rift gate 2 brings you back");
  // Earn everything, pick Neon Harbor reversed and the Iron Comet.
  await page.evaluate(() => window.__rift.setCareer({ races: 20, wins: 9, podiums: 9, laps: 99, drift: 50000, near: 50, rifts: 40, trials: 4, modeWins: 4 }));
  await page.evaluate(() => window.__rift.showMenu());
  await page.locator(".rr-btn", { hasText: /garage/i }).click();
  await page.locator(".rr-swatch", { hasText: /iron comet/i }).click();
  await page.locator(".rr-tab", { hasText: /livery/i }).click();
  ok((await page.locator(".rr-swatch").count()) === 7 && (await page.locator(".rr-swatch.locked").count()) === 0, "with the career earned, all 7 liveries are open");
  await page.locator(".rr-swatch", { hasText: /flames/i }).click();
  await page.locator(".rr-btn", { hasText: /done/i }).click();
  await page.locator(".rr-btn", { hasText: /^track$/i }).click();
  await page.locator('.rr-variant[data-track="harbor:r"]').click();
  await page.waitForFunction(() => window.__rift?.ready() && document.querySelector(".rr-title .rr-btn"), null, { timeout: 240000 });
  w = await page.evaluate(() => window.__rift.world());
  ok(w.track === "harbor:r" && w.home === "neon" && w.world === "neon", "picking Neon Harbor Reverse rebuilds the game in the night city");
  ok(/Neon Harbor Reverse/.test(await page.locator(".rr-title .rr-sub").textContent()) && /Iron Comet/.test(await page.locator(".rr-title .rr-sub").textContent()), "the menu names the track and the car");
  await page.screenshot({ path: `${out}/phase4-harbor-menu.png` });
  await page.locator(".rr-btn", { hasText: /^race$/i }).click();
  ok((await page.evaluate(() => window.__rift.race.player.car.body)) === "muscle", "the race uses the chosen body (Iron Comet)");
  await page.evaluate(() => window.__rift.sim(16, "ai"));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/phase4-harbor-race.png` });
  ok(await noScroll(page), "no scrolling while racing");
  ok(errors.length === 0, "no page errors in Phase 4 checks" + (errors.length ? ": " + errors.join(" / ") : ""));
  await ctx.close();
}

/* ---------- Phone (touch, landscape): tilt steering ---------- */
const phone = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
{
  const { ctx, page, errors } = await open(phone, "", ["accelerometer", "gyroscope", "magnetometer"]);
  ok(/Low/.test(await page.locator(".rr-sub").first().textContent()), "phones default to Low graphics");
  ok(await noScroll(page), "phone page does not scroll");
  const cdp = await ctx.newCDPSession(page);
  const angle = await page.evaluate(() => screen.orientation?.angle ?? 0);
  // Hold the phone like a wheel in landscape; "turn" = beta in landscape 90 (mirrored in 270).
  const hold = (turn) => {
    const s = angle === 270 ? -1 : 1;
    return cdp.send("DeviceOrientation.setDeviceOrientationOverride", { alpha: 0, beta: turn * s, gamma: -88 * s });
  };
  await hold(0);
  await page.locator(".rr-btn", { hasText: /^race$/i }).tap();
  ok(await page.locator(".rr-touch.tilt").isVisible(), "tilt steering is the default on phones");
  ok(!(await page.locator(".rr-steer").isVisible()), "no drag pad in tilt mode");
  for (const k of ["gas", "brake", "drift", "nitro"]) {
    const b = await page.locator(`.rr-pedals .rr-${k}`).boundingBox();
    ok(b && b.width >= 60 && b.height >= 60 && b.x >= 0 && b.x + b.width <= 844 && b.y + b.height <= 390, `${k.toUpperCase()} pedal is on screen and thumb-sized (tilt layout)`);
  }
  const gas = await page.locator(".rr-pedals .rr-gas").boundingBox(),
    nitro = await page.locator(".rr-pedals .rr-nitro").boundingBox();
  ok(gas.x < 422 && nitro.x > 422, "tilt layout: GAS/BRAKE on the left thumb, NITRO/DRIFT on the right");
  await page.waitForFunction(() => window.__rift.race && document.querySelector(".rr-recenter")?.offsetParent, null, { timeout: 20000 });
  await page.evaluate(() => window.__rift.sim(3.2, { throttle: 0, brake: 0, steer: 0 }));
  await page.waitForTimeout(600);
  const p0 = (await state(page)).prog;
  await page.waitForFunction((p) => window.__rift.race.player.progress > p + 2, p0, { timeout: 60000 });
  ok(Math.abs(await page.evaluate(() => window.__rift.race.player.car.steer)) < 0.05, "held level: car goes straight");
  await hold(22); // turn clockwise
  await page.waitForFunction(() => window.__rift.tilt().steer < -0.5, null, { timeout: 30000 });
  ok((await page.evaluate(() => window.__rift.race.player.car.steer)) < -0.02, "turning the phone clockwise steers right");
  await hold(-22);
  await page.waitForFunction(() => window.__rift.tilt().steer > 0.5 && window.__rift.race.player.car.steer > 0.02, null, { timeout: 30000 });
  ok(true, "turning it anticlockwise steers left");
  // Recenter: hold it tilted and press CENTER -> that becomes straight.
  await page.locator(".rr-recenter").tap();
  await page.waitForFunction(() => Math.abs(window.__rift.tilt().steer) < 0.05, null, { timeout: 30000 });
  ok(true, "CENTER recalibrates straight to the current hold");
  await hold(0);
  await page.screenshot({ path: `${out}/phone-tilt.png` });
  ok(errors.length === 0, "no page errors on phone (tilt)" + (errors.length ? ": " + errors.join(" / ") : ""));
  await ctx.close();
}

/* ---------- Phone without tilt readings falls back to the drag pad ---------- */
{
  const { ctx, page } = await open(phone, "");
  await page.locator(".rr-btn", { hasText: /^race$/i }).tap();
  await page.evaluate(() => window.__rift.sim(5, { throttle: 0, brake: 0, steer: 0 }));
  await page.waitForTimeout(800);
  ok(await page.locator(".rr-steer").isVisible(), "no tilt readings: switches to drag steering");
  ok(/drag steering/i.test(await page.locator(".rr-center").textContent()), "and says so");
  await ctx.close();
}

/* ---------- Phone, drag-pad steering ---------- */
{
  const ctx0 = { ...phone };
  const { ctx, page, errors } = await open(ctx0, "");
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem("riftrunner:v1") || "{}");
    d.prefs = { ...(d.prefs || {}), steer: "pad" };
    localStorage.setItem("riftrunner:v1", JSON.stringify(d));
  });
  await page.reload();
  await page.waitForFunction(() => window.__rift?.ready(), null, { timeout: 240000 });
  await page.waitForSelector(".rr-title .rr-btn", { timeout: 30000 });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const center = async (sel) => {
    const b = await page.locator(sel).boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  await page.locator(".rr-btn", { hasText: /^race$/i }).tap();
  ok(await page.locator(".rr-touch").isVisible() && (await page.locator(".rr-steer").isVisible()), "drag-pad mode shows the steering pad");
  for (const k of ["gas", "brake", "drift", "nitro"]) {
    const b = await page.locator(`.rr-pedals .rr-${k}`).boundingBox();
    ok(b && b.width >= 60 && b.height >= 50 && b.x > 422 && b.x + b.width <= 844 && b.y + b.height <= 390, `${k.toUpperCase()} pedal on the right (drag layout)`);
  }
  await page.evaluate(() => window.__rift.sim(3.2, { throttle: 0, brake: 0, steer: 0 }));
  const p0 = (await state(page)).prog;
  await touch("touchStart", [[150, 300]]);
  await touch("touchMove", [[200, 300]]);
  await page.waitForFunction((p) => window.__rift.race.player.progress > p + 3, p0, { timeout: 60000 });
  const steer = await page.evaluate(() => window.__rift.race.player.car.steer);
  await touch("touchEnd", []);
  ok(steer < -0.02, "dragging right on the steering pad steers right");
  ok(true, "auto-gas drives the car on touch");
  const g = await center(".rr-pedals .rr-drift");
  await touch("touchStart", [g]);
  ok(await page.locator(".rr-pedals .rr-drift.on").count(), "DRIFT pedal reacts to touch");
  await touch("touchEnd", []);
  await page.screenshot({ path: `${out}/phone-race.png` });
  ok(errors.length === 0, "no page errors on phone (pad)" + (errors.length ? ": " + errors.join(" / ") : ""));
  await ctx.close();
}

/* ---------- Touchscreen laptop: keyboard driving, no phantom gas or steering ---------- */
{
  // A laptop/Chromebook with a touchscreen (maxTouchPoints > 1, mouse/trackpad primary) and a lid motion sensor.
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript(() => {
    Object.defineProperty(navigator, "maxTouchPoints", { get: () => 10 });
    setInterval(() => {
      const e = new Event("deviceorientation");
      Object.assign(e, { alpha: 0, beta: 35, gamma: -25 });
      window.dispatchEvent(e);
    }, 50);
  });
  const page = await ctx.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/arcade/rift`, { timeout: 180000 });
  await page.waitForFunction(() => window.__rift?.ready(), null, { timeout: 240000 });
  ok((await page.evaluate(() => window.__rift.stats().tier)) === 0, "software GL is detected and starts on Low graphics");
  await page.locator(".rr-btn", { hasText: /^race$/i }).click();
  await page.evaluate(() => window.__rift.sim(3.3, { throttle: 0, brake: 0, steer: 0 })); // past the countdown
  await page.waitForTimeout(1500); // real frames read the real inputs
  const idle = await page.evaluate(() => ({ t: window.__rift.race.player.car.throttle, s: window.__rift.race.player.car.steer, layer: !document.querySelector(".rr-touch").hidden }));
  ok(!idle.layer && idle.t === 0 && Math.abs(idle.s) < 0.01, `touchscreen laptop: no touch controls, no auto-gas, no tilt steering (${JSON.stringify(idle)})`);
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1200);
  ok((await page.evaluate(() => window.__rift.race.player.car.throttle)) > 0.9, "the keyboard drives it");
  await page.keyboard.up("KeyW");
  ok(errors.length === 0, "no page errors on the touchscreen laptop" + (errors.length ? ": " + errors.join(" / ") : ""));
  await ctx.close();
}

/* ---------- Phone in the city: look back by tap, no mirror on Low ---------- */
{
  const { ctx, page, errors } = await open(phone, "?track=metro");
  await page.evaluate(() => window.__rift.begin("getaway"));
  await page.evaluate(() => window.__rift.sim(4, "ai"));
  await page.waitForTimeout(800);
  const b = await page.locator(".rr-lookbtn").boundingBox();
  ok(b && b.width >= 44 && b.height >= 44 && b.x + b.width <= 844 && b.y + b.height <= 390, "LOOK BACK is on screen and thumb-sized on a phone");
  await page.locator(".rr-lookbtn").tap();
  await page.waitForTimeout(400);
  ok((await page.evaluate(() => window.__rift.look())).on, "a tap on LOOK BACK turns the camera round");
  await page.screenshot({ path: `${out}/phone-city-lookback.png` });
  await page.locator(".rr-lookbtn").tap();
  ok(!(await page.evaluate(() => window.__rift.mirror())).shown, "no mirror on Low graphics (one render per frame on phones)");
  await page.evaluate(() => document.querySelector(".rr-touch").classList.add("tilt")); // tilt layout: CENTER appears
  await page.waitForTimeout(200);
  const [rc, lb] = await page.evaluate(() => [".rr-recenter", ".rr-lookbtn"].map((s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }));
  ok(rc.w > 0 && !(rc.x < lb.x + lb.w && lb.x < rc.x + rc.w && rc.y < lb.y + lb.h && lb.y < rc.y + rc.h) && lb.y + lb.h <= 390, `tilt CENTER no longer covers LOOK BACK (${JSON.stringify({ rc, lb })})`);
  await page.evaluate(() => document.querySelector(".rr-touch").classList.remove("tilt"));
  const st = await page.evaluate(() => window.__rift.stats());
  ok(st.calls < 150, `Downtown on Low stays light (${st.calls} draw calls)`);
  ok(await noScroll(page), "phone city page does not scroll");
  ok(errors.length === 0, "no page errors on the phone in the city" + (errors.length ? ": " + errors.join(" / ") : ""));
  await ctx.close();
}

/* ---------- Long Haul: Modes -> the Interstate, a whole shift, results, back to racing ---------- */
{
  const { ctx, page, errors } = await open({ viewport: { width: 1366, height: 768 } }, "?q=1");
  await page.locator(".rr-btn", { hasText: /^modes$/i }).click();
  await page.locator('.rr-modecard[data-mode="haul"]').click();
  await page.waitForFunction(() => window.__rift?.ready() && window.__rift.haul().track === "interstate" && document.querySelector(".rr-title .rr-btn"), null, { timeout: 240000 });
  const menuBtns = (await page.locator(".rr-title .rr-btn").allTextContents()).join("|");
  ok(/Start shift/i.test(menuBtns) && /Back to racing/i.test(menuBtns) && !/Garage|Time Trial/i.test(menuBtns), `the Interstate opens on the Long Haul menu (${menuBtns})`);
  ok((await page.evaluate(() => window.__rift.haul())).rig, "the rig is built for the Interstate");
  ok(await noScroll(page), "Long Haul menu does not scroll");
  await page.screenshot({ path: `${out}/haul-menu.png` });
  await page.locator(".rr-btn", { hasText: /start shift/i }).click();
  await page.evaluate(() => window.__rift.sim(4.2, { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }));
  await page.waitForTimeout(600);
  const shown = (sel) => {
    const e = document.querySelector(sel);
    return !!e && !e.hidden && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0;
  };
  const hud = await page.evaluate((shownSrc) => {
    const shown = new Function("return " + shownSrc)();
    return {
      gps: document.querySelector(".rr-gps")?.innerText ?? "",
      gpsShown: shown(".rr-gps"),
      card: shown(".rr-mode"),
      map: shown(".rr-map"),
      speedo: shown(".rr-speedo"),
      look: shown(".rr-lookbtn"),
      limit: shown(".rr-limit"),
      horn: shown(".rr-hornbtn"),
      view: shown(".rr-viewbtn"),
      mirrors: shown(".rr-cabmir.l") && shown(".rr-cabmir.r"),
      cab: window.__rift.cab(),
    };
  }, shown.toString());
  ok(hud.cab.cam === 2 && hud.cab.cockpit, "Long Haul starts in the driver's seat (cab interior shown)");
  ok(hud.mirrors && hud.cab.mirrorsMade, "both door mirrors are shown and rendering");
  ok(hud.gpsShown && /Juniper|Dust|Mesa|Cactus|Copper|Depot|Stop|Ranch|Supply|Yard|Market|Mill/i.test(hud.gps) && /mph/i.test(hud.gps) && /LIMIT/i.test(hud.gps), `the dash phone shows the stop, the speed and the limit (${hud.gps.replace(/\s+/g, " ").slice(0, 90)})`);
  ok(!hud.card && !hud.map && !hud.speedo && !hud.look && !hud.limit, "a clear windscreen: no job card, minimap, speedo, limit sign or LOOK BACK");
  ok(hud.horn && hud.view, "HORN and VIEW are shown");
  ok(hud.cab.nav && typeof hud.cab.nav.text === "string" && hud.cab.nav.text.length > 3, `the phone has a direction (${hud.cab.nav?.text})`);
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1500);
  ok((await page.evaluate(() => window.__rift.race.player.car.throttle)) > 0.9, "the keyboard drives the rig");
  await page.keyboard.up("KeyW");
  await page.keyboard.press("KeyH"); // air horn: must not throw
  await page.evaluate(() => window.__rift.sim(12, "ai"));
  await page.waitForTimeout(500);
  ok((await page.evaluate(() => window.__rift.cab().aid)) !== null, "the driving aids run on the player's input");
  await page.screenshot({ path: `${out}/haul-cab.png` });
  await page.locator(".rr-viewbtn").click();
  await page.waitForTimeout(400);
  const chaseV = await page.evaluate(() => ({ cab: window.__rift.cab(), mir: !document.querySelector(".rr-cabmir.l").hidden }));
  ok(chaseV.cab.cam === 0 && !chaseV.cab.cockpit && !chaseV.mir && chaseV.cab.gps, "VIEW swaps to the chase camera (no cockpit or door mirrors, the phone stays)");
  await page.screenshot({ path: `${out}/haul-drive.png` });
  await page.keyboard.press("KeyC");
  await page.keyboard.press("KeyC");
  ok((await page.evaluate(() => window.__rift.cab().cam)) === 2, "C cycles chase -> far -> back to the driver's seat");
  for (let i = 0; i < 120; i++) {
    const h = await page.evaluate(() => window.__rift.haul());
    if (h.delivered >= h.jobs) break;
    await page.evaluate(() => window.__rift.sim(10, "ai"));
  }
  const h = await page.evaluate(() => window.__rift.haul());
  ok(h.delivered === 3 && h.stars >= 1, `the pilot delivers all three loads (${h.delivered}/3, ${h.stars} stars, $${h.score})`);
  await page.waitForSelector(".rr-haulres", { timeout: 15000 });
  ok(/SHIFT COMPLETE/.test(await page.locator(".rr-haulres h2").textContent()) && (await page.locator(".rr-haulres table tr").count()) === 4, "results: SHIFT COMPLETE with a row per delivery");
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem("riftrunner:v1")).best.modes.haul > 0), "the best shift is saved");
  await page.screenshot({ path: `${out}/haul-results.png` });
  await page.locator(".rr-btn", { hasText: /^menu$/i }).click();
  await page.locator(".rr-btn", { hasText: /back to racing/i }).click();
  await page.waitForFunction(() => window.__rift?.ready() && window.__rift.world().track === "canyon" && document.querySelector(".rr-title .rr-btn"), null, { timeout: 240000 });
  ok(/Garage/.test((await page.locator(".rr-title .rr-btn").allTextContents()).join("|")), "Back to racing returns to the race menu");
  ok(errors.length === 0, "no page errors in Long Haul" + (errors.length ? ": " + errors.join(" / ") : ""));
  await ctx.close();
}
{
  const { ctx, page, errors } = await open(phone, "?track=interstate");
  await page.locator(".rr-btn", { hasText: /start shift/i }).tap();
  await page.evaluate(() => window.__rift.sim(5, "ai"));
  await page.waitForTimeout(800);
  const t = await page.evaluate(() => ({ nitro: getComputedStyle(document.querySelector(".rr-nitro")).visibility, drift: getComputedStyle(document.querySelector(".rr-drift")).visibility }));
  ok(t.nitro === "hidden" && t.drift === "hidden", "phone: no NITRO or DRIFT buttons on the rig");
  const b = await page.locator(".rr-hornbtn").boundingBox();
  ok(b && b.width >= 44 && b.height >= 44 && b.x + b.width <= 844 && b.y + b.height <= 390, "HORN is on screen and thumb-sized on a phone");
  const boxes = await page.evaluate(() => {
    const r = (sel) => {
      const e = document.querySelector(sel);
      if (!e || e.hidden || getComputedStyle(e).display === "none" || getComputedStyle(e).visibility === "hidden") return null;
      const b = e.getBoundingClientRect();
      return b.width ? { x: b.left, y: b.top, w: b.width, h: b.height, sel } : null;
    };
    return [".rr-gps", ".rr-cabmir.l", ".rr-cabmir.r", ".rr-hornbtn", ".rr-viewbtn", ".rr-pausebtn", ".rr-gas", ".rr-brake", ".rr-recenter"].map(r).filter(Boolean);
  });
  const hit = (a, c) => a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
  const clash = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i], boxes[j]) && !(/gas|brake/.test(boxes[i].sel) && /gas|brake/.test(boxes[j].sel))) clash.push(boxes[i].sel + " x " + boxes[j].sel);
  ok(boxes.length >= 7 && boxes.every((q) => q.x >= 0 && q.y >= 0 && q.x + q.w <= 844 && q.y + q.h <= 390), `phone: the dash phone, both mirrors and the buttons are on screen (${boxes.map((q) => q.sel).join(" ")})`);
  ok(clash.length === 0, "phone: nothing overlaps " + clash.join(", "));
  let calls = 0;
  for (let k = 0; k < 8; k++) {
    await page.waitForTimeout(120);
    calls = Math.max(calls, (await page.evaluate(() => window.__rift.stats())).calls);
  }
  ok(calls < 170, `the driver's seat on Low (cab + door mirrors) stays light (${calls} draw calls at most)`);
  // auto gas on a phone is cruise control: it holds the limit instead of flooring it
  await page.waitForTimeout(2500);
  const cr = await page.evaluate(() => ({ aid: window.__rift.cab().aid, u: window.__rift.race.player.car.u }));
  ok(cr.aid && cr.aid.cruiseAt !== null && cr.u <= cr.aid.cruiseAt + 1.6, `phone auto gas holds a cruise speed (${JSON.stringify(cr)})`);
  ok(await noScroll(page), "phone Long Haul page does not scroll");
  await page.screenshot({ path: `${out}/phone-haul.png` });
  ok(errors.length === 0, "no page errors on the phone in Long Haul" + (errors.length ? ": " + errors.join(" / ") : ""));
  await ctx.close();
}

/* ---------- Phone portrait ---------- */
{
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, "");
  ok(await page.locator(".rr-rotate").isVisible(), "portrait phones are asked to rotate");
  await ctx.close();
}
await browser.close();
console.log(`\nrift e2e: ${checks} checks passed`);
