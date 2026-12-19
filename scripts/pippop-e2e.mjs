// Browser check for Pip Pop. Usage: node scripts/pippop-e2e.mjs [--url http://localhost:3100] [--shots dir] [--only iphone-p,laptop]
// At six screen sizes: the home and play screens fit without scrolling, nothing overlaps, real drags place pieces (the engine picks legal moves from the saved game),
// tap turns a double, merges score and animate, hold refuses without points, the keyboard can play, a jammed board ends the game, and frame times stay smooth.
import { chromium } from "playwright";
import { newGame, greedyMove, SIZE, CELLS } from "../arcade-server/pippop/engine.mjs";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("url", "http://localhost:3100") + "/arcade/pippop", SHOTS = arg("shots", "/tmp"), only = arg("only", "");
const errors = [], ok = [], check = (c, m) => (c ? ok : errors).push((c ? "" : "FAIL ") + m);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const sizes = { "iphone-p": [390, 844], "iphone-l": [844, 390], "ipad-p": [820, 1180], "ipad-l": [1180, 820], laptop: [1366, 768], tiny: [320, 568] };
const rig = (rows, cur, extra = {}) => { const st = newGame(11); st.board = rows.flat().map((v) => (v === 0 ? null : v)); st.cur = { dice: cur, rot: 0 }; return { ...st, ...extra }; };
const save = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("pippop:v1") || "null"));
const open = async (w, h, game, best = 0) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900 });
  await ctx.addInitScript(([g, b]) => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("arcade:prefs", JSON.stringify({ muted: true })); if (g) localStorage.setItem("pippop:v1", JSON.stringify({ best: b, daily: null, game: g, dailyGame: null })); } }, [game, best]);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`pageerror ${e.message}`)); p.on("console", (m) => { if (m.type() === "error") errors.push(`console ${m.text()}`); });
  await p.goto(BASE, { waitUntil: "networkidle" }); await p.waitForSelector(".pip-home"); return { ctx, p };
};
const cellBox = (p, i) => p.locator(".pip-cell").nth(i).boundingBox();
/** Drag the current piece so its first die lands on (r,c) at its current rotation (mouse drags have no finger lift). */
const dragTo = async (p, r, c, rot, two) => {
  const sp = await p.locator(".pip-sp").boundingBox(), a = await cellBox(p, r * SIZE + c), vert = two && rot % 2 === 1;
  const b = two ? await cellBox(p, vert ? (r + 1) * SIZE + c : r * SIZE + c + 1) : a, tx = (a.x + b.x + a.width) / 2, ty = (a.y + b.y + a.height) / 2;
  await p.mouse.move(sp.x + sp.width / 2, sp.y + sp.height / 2); await p.mouse.down(); await p.mouse.move(sp.x + sp.width / 2 + 14, sp.y + sp.height / 2 - 14, { steps: 2 });
  await p.mouse.move(tx, ty, { steps: 8 }); await p.mouse.up();
};
const idle = (p) => p.waitForTimeout(120).then(() => p.waitForFunction(() => !document.querySelector(".pip-sp[data-busy]") || document.querySelector(".pip-modal"), null, { timeout: 8000 })).then(() => p.waitForTimeout(80));
const perf = async (p, fn) => {
  await p.evaluate(() => { window.__gaps = []; let last = performance.now(); window.__raf = true; const tick = (t) => { window.__gaps.push(t - last); last = t; if (window.__raf) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await fn(); await p.evaluate(() => { window.__raf = false; });
  return p.evaluate(() => { const g = window.__gaps.slice(2).sort((a, b) => a - b); return { frames: g.length, p95: g[Math.floor(g.length * 0.95)] || 0, max: g[g.length - 1] || 0 }; });
};
const layout = (p) => p.evaluate(() => {
  const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const parts = { board: r(".pip-board"), sp: r(".pip-sp"), hold: r(".pip-box.hold"), next: r(".pip-box.next"), ham: r(".pip-ham"), score: r(".pip-score"), logo: r(".pip-logo"), tip: r(".pip-tip") };
  return { parts, cell: r(".pip-cell")?.w || 0, sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, w: innerWidth, h: innerHeight };
});
const overlap = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;

for (const [name, [w, h]] of Object.entries(sizes)) {
  if (only && !only.split(",").includes(name)) continue;
  // ---- first visit: home, then a fresh game
  let { ctx, p } = await open(w, h, null);
  const hm = await p.evaluate(() => { const bs = [...document.querySelectorAll(".pip-home button, .pip-home a")].map((e) => e.getBoundingClientRect()); return { ok: bs.every((b) => b.top >= 0 && b.bottom <= innerHeight + 1 && b.left >= 0 && b.right <= innerWidth + 1), tall: bs.filter((b) => b.height >= 36).length, n: bs.length, sh: document.documentElement.scrollHeight, h: innerHeight, sw: document.documentElement.scrollWidth, w: innerWidth, how: document.querySelectorAll(".pip-how > div").length }; });
  check(hm.ok && hm.sh <= hm.h + 1 && hm.sw <= hm.w + 1, `${name}: home fits the screen without scrolling (${hm.n} buttons)`); check(hm.how === 3 && hm.tall >= hm.n, `${name}: home shows the 3 rules and big buttons`);
  if (["iphone-p", "laptop", "iphone-l", "tiny"].includes(name)) await p.screenshot({ path: `${SHOTS}/pippop-${name}-home.png` });
  await p.click("[data-testid=play]"); await p.waitForSelector(".pip-board .pip-cell"); await p.waitForTimeout(800);
  const L = await layout(p), P = L.parts, names = ["board", "sp", "hold", "next", "ham", "score", "logo"];
  check(L.sh <= L.h + 1 && L.sw <= L.w + 1, `${name}: the play screen never scrolls`);
  check(names.every((k) => P[k] && P[k].l >= -1 && P[k].r <= L.w + 1 && P[k].t >= -1 && P[k].b <= L.h + 1), `${name}: board, piece, hold, next, hammer and score are all on screen`);
  const clash = []; for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (overlap(P[names[i]], P[names[j]])) clash.push(`${names[i]}x${names[j]}`);
  check(!clash.length, `${name}: nothing overlaps ${clash.join(" ")}`); check(L.cell >= 36, `${name}: board squares are big enough to aim at (${Math.round(L.cell)}px)`);
  check(P.sp.w >= 80 && P.ham.w >= 44, `${name}: the piece and hammer are big enough to grab`);
  let s = await save(p); check(s?.game?.turns === 0 && (await p.locator(".pip-board .pip-die").count()) === 0, `${name}: a new game starts with an empty board`);
  // tap turns a double; drag places it
  if (s.game.cur.dice.length === 2) { const sp = await p.locator(".pip-sp").boundingBox(); await p.mouse.click(sp.x + sp.width / 2, sp.y + sp.height / 2); await p.waitForTimeout(120); check((await save(p)).game.cur.rot === 1, `${name}: tapping the piece turns it`); }
  const stats = await perf(p, async () => { for (let k = 0; k < 6; k++) { const g = (await save(p)).game, m = greedyMove(g); if (!m) break; await dragTo(p, m[0], m[1], m[2], g.cur.dice.length === 2); await idle(p); } });
  s = await save(p); check(s.game.turns === 6, `${name}: six real drags placed six pieces (turns ${s.game.turns})`);
  const shownDice = await p.locator(".pip-board .pip-die").count(); check(shownDice === s.game.board.filter((v) => v != null).length, `${name}: the board shows exactly the saved dice (${shownDice})`);
  check(stats.p95 < 60 && stats.max < 220, `${name}: smooth while dragging and merging (${stats.frames} frames, p95 ${Math.round(stats.p95)}ms, worst ${Math.round(stats.max)}ms)`);
  if (["iphone-p", "laptop", "iphone-l", "tiny"].includes(name)) await p.screenshot({ path: `${SHOTS}/pippop-${name}-play.png` });
  // a drop on taken squares is refused and nothing changes
  { const g = (await save(p)).game, taken = g.board.findIndex((v) => v != null); if (taken >= 0) { const r = Math.floor(taken / SIZE), c = Math.min(taken % SIZE, SIZE - 2); await dragTo(p, r, c, 0, false); await p.waitForTimeout(250);
    const after = (await save(p)).game; check(after.turns === g.turns, `${name}: dropping on a taken square is refused`); } }
  // hold without points
  { const g0 = (await save(p)).game; await p.click(".pip-box.hold", { force: true }); await p.waitForTimeout(150); const g1 = (await save(p)).game;
    if (g0.score < 200) check(/costs/.test((await p.locator(".pip-msg").textContent().catch(() => "")) || "") && g1.score === g0.score, `${name}: hold explains it costs points and changes nothing`);
    else check(g1.score === g0.score - 200 && g1.hold && !g1.canHold, `${name}: hold spends 200 points and keeps the piece`); await idle(p); }
  // reload continues the same game
  await p.reload({ waitUntil: "networkidle" }); await p.waitForSelector("[data-testid=continue]"); await p.click("[data-testid=continue]"); await p.waitForTimeout(500);
  check((await save(p)).game.turns === 6 && (await p.locator(".pip-board .pip-die").count()) === shownDice, `${name}: reloading offers Continue and restores the board`);
  await ctx.close();

  // ---- a planted merge chain: 1 1 . / 2 2 -> drop a 1 -> 1s make a 2, 2s make a 3, with points and a combo
  ({ ctx, p } = await open(w, h, rig([[1, 1, 0, 0, 0], [0, 0, 2, 0, 0], [0, 0, 2, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], [1])));
  await p.click("[data-testid=continue]"); await p.waitForTimeout(700);
  await p.evaluate(() => { window.__floats = []; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.classList?.contains("pip-float") && window.__floats.push(n.textContent)))).observe(document.querySelector(".pip-fx"), { childList: true }); });
  await dragTo(p, 0, 2, 0, false); await idle(p); const combo = await p.evaluate(() => window.__floats.join("|"));
  s = await save(p); check(s.game.board[2] === 3 && s.game.score === 30 + 120, `${name}: the chain merged 1s into a 2 and 2s into a 3 for 150 points`);
  check(/COMBO x2/.test(combo), `${name}: the second wave shows COMBO x2 (${combo})`); check((await p.locator("[data-testid=score]").textContent()) === "150", `${name}: the score shows 150`);
  check((await p.locator(".pip-cell").nth(2).locator(".pip-die").getAttribute("data-v")) === "3", `${name}: the merged die shows three pips`);
  // keyboard: arrows aim, Enter drops
  const before = s.game.turns; await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowLeft");
  const kbOn = await p.locator(".pip-cell.kb").count(); await p.keyboard.press("Enter"); await idle(p);
  check(kbOn === 1 && (await save(p)).game.turns === before + 1, `${name}: the keyboard can aim and drop a piece`);
  await ctx.close();

  // ---- a jammed board: the last square is filled, nothing merges, no hold, no hammer -> game over card
  const jam = []; for (let r = 0; r < SIZE; r++) jam.push(Array.from({ length: SIZE }, (_, c) => ((r + c) % 2 ? 4 : 5) + (r % 2 && c % 3 === 0 ? 1 : 0)));
  jam[4][4] = 0; const jg = rig(jam, [1]); jg.next = { dice: [3, 2], rot: 0 };
  ({ ctx, p } = await open(w, h, jg, 99999));
  await p.click("[data-testid=continue]"); await p.waitForTimeout(600); await dragTo(p, 4, 4, 0, false);
  await p.waitForSelector(".pip-modal .pip-card", { timeout: 8000 }); const fit = await p.evaluate(() => { const c = document.querySelector(".pip-card").getBoundingClientRect(); return c.top >= 0 && c.bottom <= innerHeight + 1; });
  check(/GAME OVER/.test(await p.locator(".pip-card h2").textContent()) && fit, `${name}: a jammed board ends the game with a card that fits`);
  if (name === "iphone-p") await p.screenshot({ path: `${SHOTS}/pippop-${name}-over.png` });
  s = await save(p); check(s.game === null, `${name}: a finished game is cleared from the save`);
  await p.click(".pip-card >> text=Play again"); await p.waitForTimeout(500); check((await save(p)).game?.turns === 0, `${name}: Play again starts a fresh game`);
  await ctx.close();
}
// ---- daily roll: the same first pieces for everyone on the same day
{
  const a = await open(390, 844, null), b = await open(390, 844, null);
  for (const x of [a, b]) { await x.p.click("[data-testid=daily]"); await x.p.waitForTimeout(400); }
  const [ga, gb] = [(await save(a.p)).dailyGame, (await save(b.p)).dailyGame]; check(!!ga && JSON.stringify([ga.cur, ga.next]) === JSON.stringify([gb.cur, gb.next]) && !!ga.daily, "daily roll: two players get the same dice today");
  check((await a.p.locator(".pip-sub .daily").count()) === 1, "daily roll is labelled");
  await a.ctx.close(); await b.ctx.close();
}
await browser.close();
console.log(ok.join("\n")); if (errors.length) { console.log("\n" + errors.join("\n")); console.log(`\n${ok.length} passed, ${errors.length} failed`); process.exit(1); }
console.log(`\nall ${ok.length} checks passed`); void CELLS;
