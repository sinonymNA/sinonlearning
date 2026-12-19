// Browser check for Dice Merge. Usage: node scripts/dicemerge-e2e.mjs [--url http://localhost:3100] [--shots dir] [--only iphone-p,laptop]
// At six screen sizes: home and play fit without scrolling and nothing overlaps; real drags place pieces; QUICK PLAY (dropping the next piece while the
// last move is still animating) never loses a drop; after every move every die on screen matches the engine's board (value, fully visible, no stuck
// transform); the drag preview marks the dice a drop would merge; chains, gems, booms, the hammer, hold, keyboard, game over, Continue, Daily Roll,
// the Pip Pop save migration and the old /arcade/pippop link; frame times stay smooth.
import { chromium } from "playwright";
import { newGame, greedyMove, SIZE } from "../arcade-server/dicemerge/engine.mjs";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = arg("url", "http://localhost:3100"), BASE = ROOT + "/arcade/dicemerge", SHOTS = arg("shots", "/tmp"), only = arg("only", "");
const errors = [], ok = [], check = (c, m) => (c ? ok : errors).push((c ? "" : "FAIL ") + m);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const sizes = { "iphone-p": [390, 844], "iphone-l": [844, 390], "ipad-p": [820, 1180], "ipad-l": [1180, 820], laptop: [1366, 768], tiny: [320, 568] };
const rig = (rows, cur, extra = {}) => { const st = newGame(11); st.board = rows.flat().map((v) => (v === 0 ? null : v)); st.cur = { dice: cur, rot: 0 }; return { ...st, ...extra }; };
const save = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("dicemerge:v1") || "null"));
const open = async (w, h, game, { best = 0, key = "dicemerge:v1" } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900 });
  await ctx.addInitScript(([g, b, k]) => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("arcade:prefs", JSON.stringify({ muted: true })); if (g) localStorage.setItem(k, JSON.stringify({ best: b, daily: null, game: g, dailyGame: null })); } }, [game, best, key]);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`pageerror ${e.message}`)); p.on("console", (m) => { if (m.type() === "error") errors.push(`console ${m.text()}`); });
  await p.goto(BASE, { waitUntil: "networkidle" }); await p.waitForSelector(".dm-home"); return { ctx, p };
};
const cellBox = (p, i) => p.locator(".dm-cell").nth(i).boundingBox();
/** Drag the current piece so its first die lands on (r,c) at rotation rot (mouse drags have no finger lift). hold=true keeps the button down at the target. */
const dragTo = async (p, r, c, rot, two, { hold = false } = {}) => {
  const sp = await p.locator(".dm-sp").boundingBox(), a = await cellBox(p, r * SIZE + c), vert = two && rot % 2 === 1;
  const b = two ? await cellBox(p, vert ? (r + 1) * SIZE + c : r * SIZE + c + 1) : a, tx = (a.x + b.x + a.width) / 2, ty = (a.y + b.y + a.height) / 2;
  await p.mouse.move(sp.x + sp.width / 2, sp.y + sp.height / 2); await p.mouse.down(); await p.mouse.move(sp.x + sp.width / 2 + 14, sp.y + sp.height / 2 - 14, { steps: 2 });
  await p.mouse.move(tx, ty, { steps: 6 }); await p.waitForTimeout(40); if (!hold) await p.mouse.up();
};
const turnTo = async (p, g, rot) => { let cur = g.cur.rot; if (g.cur.dice.length < 2) return; const sp = await p.locator(".dm-sp").boundingBox(); while (cur !== rot) { await p.mouse.click(sp.x + sp.width / 2, sp.y + sp.height / 2); cur = (cur + 1) % 4; await p.waitForTimeout(30); } };
const settle = (p) => p.waitForTimeout(1700);
/** Every die on screen vs the saved board: right face, fully visible, no leftover transform, nothing extra. */
const mismatch = (p) => p.evaluate(() => {
  const st = JSON.parse(localStorage.getItem("dicemerge:v1")), g = st.game || st.dailyGame; if (!g) return ["no saved game"];
  return [...document.querySelectorAll(".dm-cell")].map((c, i) => { const ds = c.querySelectorAll(".dm-die"), want = g.board[i];
    if (ds.length > 1) return `cell ${i}: ${ds.length} dice`; const d = ds[0];
    if (want == null) return d ? `cell ${i}: extra ${d.dataset.v}` : null; if (!d) return `cell ${i}: MISSING ${want}`; if (+d.dataset.v !== want) return `cell ${i}: shows ${d.dataset.v}, should be ${want}`;
    const cs = getComputedStyle(d); if (+cs.opacity < 0.99) return `cell ${i}: faded (${cs.opacity})`; if (cs.transform !== "none" && !d.classList.contains("will")) return `cell ${i}: stuck transform ${cs.transform}`; return null; }).filter(Boolean);
});
const perf = async (p, fn) => {
  await p.evaluate(() => { window.__gaps = []; let last = performance.now(); window.__raf = true; const tick = (t) => { window.__gaps.push(t - last); last = t; if (window.__raf) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await fn(); await p.evaluate(() => { window.__raf = false; });
  return p.evaluate(() => { const g = window.__gaps.slice(2).sort((a, b) => a - b); return { frames: g.length, p95: g[Math.floor(g.length * 0.95)] || 0, max: g[g.length - 1] || 0 }; });
};
const layout = (p) => p.evaluate(() => {
  const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  return { parts: { board: r(".dm-board"), sp: r(".dm-sp"), hold: r(".dm-box.hold"), next: r(".dm-box.next"), ham: r(".dm-ham"), score: r(".dm-score"), logo: r(".dm-logo") }, cell: r(".dm-cell")?.w || 0, sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, w: innerWidth, h: innerHeight };
});
const overlap = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
const watch = (p, sel) => p.evaluate((s) => { window.__seen = []; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.textContent && window.__seen.push(n.textContent)))).observe(document.querySelector(s), { childList: true }); }, sel);

for (const [name, [w, h]] of Object.entries(sizes)) {
  if (only && !only.split(",").includes(name)) continue;
  const shot = ["iphone-p", "laptop", "iphone-l", "tiny"].includes(name);
  // ---- home, then a fresh game
  let { ctx, p } = await open(w, h, null);
  const hm = await p.evaluate(() => { const bs = [...document.querySelectorAll(".dm-home button, .dm-home a")].map((e) => e.getBoundingClientRect()); return { ok: bs.every((b) => b.top >= 0 && b.bottom <= innerHeight + 1 && b.left >= 0 && b.right <= innerWidth + 1), n: bs.length, tall: bs.filter((b) => b.height >= 38).length, sh: document.documentElement.scrollHeight, h: innerHeight, sw: document.documentElement.scrollWidth, w: innerWidth, title: document.querySelector(".dm-bigl")?.textContent, faces: document.querySelectorAll(".dm-cube .dm-die").length }; });
  check(hm.ok && hm.sh <= hm.h + 1 && hm.sw <= hm.w + 1, `${name}: home fits the screen without scrolling (${hm.n} buttons)`); check(hm.title === "DICE MERGE" && hm.faces === 6 && hm.tall >= hm.n, `${name}: home says DICE MERGE, has the 3D die and big buttons`);
  if (shot) await p.screenshot({ path: `${SHOTS}/dicemerge-${name}-home.png` });
  await p.click("[data-testid=play]"); await p.waitForTimeout(900);
  const L = await layout(p), P = L.parts, names = Object.keys(P);
  check(L.sh <= L.h + 1 && L.sw <= L.w + 1, `${name}: the play screen never scrolls`);
  check(names.every((k) => P[k] && P[k].l >= -1 && P[k].r <= L.w + 1 && P[k].t >= -1 && P[k].b <= L.h + 1), `${name}: board, piece, hold, next, hammer and score are all on screen`);
  const clash = []; for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (overlap(P[names[i]], P[names[j]])) clash.push(`${names[i]}x${names[j]}`);
  check(!clash.length, `${name}: nothing overlaps ${clash.join(" ")}`); check(L.cell >= 36 && P.sp.w >= 80 && P.ham.w >= 44, `${name}: squares (${Math.round(L.cell)}px), piece and hammer are big enough`);
  let s = await save(p); check(s?.game?.turns === 0 && (await p.locator(".dm-board .dm-die").count()) === 0, `${name}: a new game starts with an empty board`);
  if (s.game.cur.dice.length === 2) { const sp = await p.locator(".dm-sp").boundingBox(); await p.mouse.click(sp.x + sp.width / 2, sp.y + sp.height / 2); await p.waitForTimeout(80); check((await save(p)).game.cur.rot === 1, `${name}: tapping the piece turns it`); }
  // ---- QUICK PLAY: the next drop lands while the last move is still animating. No drop may be lost, and the board must match afterwards.
  let lost = 0, placed = 0; const fr = await perf(p, async () => {
    for (let k = 0; k < (name === "iphone-p" || name === "laptop" ? 40 : 14); k++) {
      const g = (await save(p)).game; if (!g || g.over) break; const m = greedyMove(g); if (!m) break; await turnTo(p, g, m[2]); await dragTo(p, m[0], m[1], m[2], g.cur.dice.length === 2);
      await p.waitForTimeout(90); const after = (await save(p)).game; if (after && after.turns === g.turns) lost++; else placed++; if (!after) break;
    }
  });
  await settle(p); if (await p.locator(".dm-modal").count()) { ok.push(`${name}: (quick play reached game over; starting a new game)`); await p.click(".dm-card >> text=Play again"); await p.waitForTimeout(800); } let mm = await mismatch(p);
  check(lost === 0 && placed > 0, `${name}: quick play never loses a drop (${placed} placed while animations ran, ${lost} lost)`);
  check(!mm.length, `${name}: after quick play every die matches the game ${mm.slice(0, 4).join("; ")}`);
  check(fr.p95 < 40 && fr.max < 200, `${name}: smooth during quick play (${fr.frames} frames, p95 ${Math.round(fr.p95)}ms, worst ${Math.round(fr.max)}ms)`);
  if (shot) await p.screenshot({ path: `${SHOTS}/dicemerge-${name}-play.png` });
  // ---- a few calm moves, checking the board after each one
  let bad = []; for (let k = 0; k < 4; k++) { const g = (await save(p)).game; if (!g || g.over) break; const m = greedyMove(g); if (!m) break; await turnTo(p, g, m[2]); await dragTo(p, m[0], m[1], m[2], g.cur.dice.length === 2); await settle(p); bad = bad.concat(await mismatch(p)); }
  check(!bad.length, `${name}: after each move the board matches the game ${bad.slice(0, 3).join("; ")}`);
  // ---- a refused drop (taken squares) changes nothing and the piece flies home
  { const g = (await save(p)).game, taken = g ? g.board.findIndex((v) => v != null) : -1; if (g && taken >= 0 && !g.over) { await dragTo(p, Math.floor(taken / SIZE), Math.min(taken % SIZE, SIZE - 2), 0, false); await p.waitForTimeout(400);
    check((await save(p)).game.turns === g.turns && (await p.locator(".dm-ghost").count()) === 0, `${name}: a drop on taken squares is refused and the piece returns`); } }
  // ---- hold
  { const g0 = (await save(p)).game; if (g0 && !g0.over) { await p.click(".dm-box.hold", { force: true }); await p.waitForTimeout(200); const g1 = (await save(p)).game;
    if (g0.score < 200) check(/costs/.test((await p.locator(".dm-msg").textContent().catch(() => "")) || "") && g1.score === g0.score, `${name}: hold explains it costs points and changes nothing`);
    else check(g1.score === g0.score - 200 && !!g1.hold && !g1.canHold, `${name}: hold spends 200 points and keeps the piece`); } }
  // ---- reload continues the same game
  const turns = (await save(p)).game?.turns; await p.reload({ waitUntil: "networkidle" });
  if (turns != null) { await p.click("[data-testid=continue]"); await p.waitForTimeout(700); check((await save(p)).game.turns === turns && !(await mismatch(p)).length, `${name}: reloading offers Continue and restores the board exactly`); }
  await ctx.close();

  // ---- a planted chain: the preview marks the four dice and the points; dropping makes the 1s a 2, then the 2s a 3 (150 points, COMBO x2)
  ({ ctx, p } = await open(w, h, rig([[1, 1, 0, 0, 0], [0, 0, 2, 0, 0], [0, 0, 2, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], [1])));
  await p.click("[data-testid=continue]"); await p.waitForTimeout(800); await watch(p, ".dm-bannerhost");
  await dragTo(p, 0, 2, 0, false, { hold: true }); await p.waitForTimeout(120);
  const pv = await p.evaluate(() => ({ will: [...document.querySelectorAll(".dm-die.will")].map((d) => d.closest(".dm-cell").dataset.i).join(","), hov: [...document.querySelectorAll(".dm-cell.hov")].map((c) => c.dataset.i).join(","), tag: document.querySelector(".dm-gtag")?.textContent }));
  check(pv.will === "0,1,7,12" && pv.hov === "2" && /\+150 x2/.test(pv.tag || ""), `${name}: dragging over the gap previews the merge (wiggling ${pv.will}, landing ${pv.hov}, tag "${pv.tag}")`);
  if (name === "iphone-p" || name === "laptop") await p.screenshot({ path: `${SHOTS}/dicemerge-${name}-preview.png` });
  await p.mouse.up(); await settle(p); s = await save(p);
  check(s.game.board[2] === 3 && s.game.score === 150, `${name}: the chain merged 1s into a 2 and 2s into a 3 for 150 points`);
  const seen = await p.evaluate(() => window.__seen.join("|")); check(/COMBO x2/.test(seen), `${name}: the second wave shows a COMBO x2 banner (${seen})`);
  check((await p.locator("[data-testid=score]").textContent()) === "150" && !(await mismatch(p)).length, `${name}: the score counts up to 150 and the board matches`);
  // keyboard: arrows aim, Enter drops
  const before = s.game.turns; await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowLeft");
  const kbOn = await p.locator(".dm-cell.kb").count(); await p.keyboard.press("Enter"); await settle(p);
  check(kbOn === 1 && (await save(p)).game.turns === before + 1 && !(await mismatch(p)).length, `${name}: the keyboard can aim and drop a piece`);
  await ctx.close();

  if (name === "iphone-p" || name === "laptop") {
    // ---- gems and a boom: two gems wait, three sixes make the third, everything around them is blown away
    ({ ctx, p } = await open(w, h, rig([[7, 7, 0, 6, 0], [1, 2, 6, 6, 0], [3, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 4]], [6])));
    await p.click("[data-testid=continue]"); await p.waitForTimeout(800); await watch(p, ".dm-bannerhost"); await dragTo(p, 0, 2, 0, false); await p.waitForTimeout(2600);
    s = await save(p); const bseen = await p.evaluate(() => window.__seen.join("|"));
    check(s.game.booms === 1 && s.game.board[24] === 4 && /GEM/.test(bseen) && /BOOM/.test(bseen), `${name}: three gems explode with GEM and BOOM banners (${bseen})`);
    check(!(await mismatch(p)).length, `${name}: after the boom the board matches`); await ctx.close();
    // ---- hammer: a charged hammer smashes the tapped die
    ({ ctx, p } = await open(w, h, rig([[3, 5, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], [1], { hammer: { charge: 15, max: 15 } })));
    await p.click("[data-testid=continue]"); await p.waitForTimeout(800); check(await p.locator(".dm-ham.ready").count() === 1, `${name}: a charged hammer glows`);
    await p.click(".dm-ham"); await p.waitForTimeout(100); await p.locator(".dm-cell").nth(1).click(); await p.waitForTimeout(900); s = await save(p);
    check(s.game.board[1] === null && s.game.board[0] === 3 && s.game.hammer.charge === 0 && !(await mismatch(p)).length, `${name}: the hammer smashed one die and the board matches`); await ctx.close();
  }

  // ---- a jammed board ends the game with a card that fits
  const jam = []; for (let r = 0; r < SIZE; r++) jam.push(Array.from({ length: SIZE }, (_, c) => ((r + c) % 2 ? 4 : 5) + (r % 2 && c % 3 === 0 ? 1 : 0)));
  jam[4][4] = 0; const jg = rig(jam, [1]); jg.next = { dice: [3, 2], rot: 0 };
  ({ ctx, p } = await open(w, h, jg, { best: 99999 }));
  await p.click("[data-testid=continue]"); await p.waitForTimeout(700); await dragTo(p, 4, 4, 0, false);
  await p.waitForSelector(".dm-modal .dm-card", { timeout: 9000 }); await p.waitForTimeout(1100);
  const fit = await p.evaluate(() => { const c = document.querySelector(".dm-card").getBoundingClientRect(); return c.top >= 0 && c.bottom <= innerHeight + 1; });
  check(/GAME OVER/.test(await p.locator(".dm-card h2").textContent()) && fit, `${name}: a jammed board ends the game with a card that fits`);
  if (name === "iphone-p") await p.screenshot({ path: `${SHOTS}/dicemerge-${name}-over.png` });
  check((await save(p)).game === null, `${name}: a finished game is cleared from the save`);
  await p.click(".dm-card >> text=Play again"); await p.waitForTimeout(600); check((await save(p)).game?.turns === 0, `${name}: Play again starts a fresh game`);
  await ctx.close();
}
// ---- daily roll, Pip Pop save migration, old link
{
  const a = await open(390, 844, null), b = await open(390, 844, null);
  for (const x of [a, b]) { await x.p.click("[data-testid=daily]"); await x.p.waitForTimeout(500); }
  const [ga, gb] = [(await save(a.p)).dailyGame, (await save(b.p)).dailyGame]; check(!!ga && JSON.stringify([ga.cur, ga.next]) === JSON.stringify([gb.cur, gb.next]) && !!ga.daily, "daily roll: two players get the same dice today");
  check((await a.p.locator(".dm-sub .daily").count()) === 1, "daily roll is labelled"); await a.ctx.close(); await b.ctx.close();
  const old = rig([[2, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], [1], { score: 420 });
  const m = await open(390, 844, old, { best: 777, key: "pippop:v1" });
  check((await m.p.locator("[data-testid=continue]").count()) === 1 && /777/.test(await m.p.locator(".dm-bests").textContent()), "a Pip Pop save carries over (Continue and best score)");
  await m.p.goto(ROOT + "/arcade/pippop", { waitUntil: "networkidle" }); check(m.p.url().endsWith("/arcade/dicemerge"), "the old /arcade/pippop link opens Dice Merge"); await m.ctx.close();
}
await browser.close();
console.log(ok.join("\n")); if (errors.length) { console.log("\n" + errors.join("\n")); console.log(`\n${ok.length} passed, ${errors.length} failed`); process.exit(1); }
console.log(`\nall ${ok.length} checks passed`);
