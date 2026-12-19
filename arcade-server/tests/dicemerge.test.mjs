import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SIZE, CELLS, GEM, RULES, newGame, place, rotate, hold, smash, cellsOf, canPlace, fitsAnywhere, cluster, canGoOn, moves, greedyMove, botStep, validState, daySeed, hammerReady, whyNot, topFace } from "../dicemerge/engine.mjs";

const E = null;
/** A state with a chosen board and pieces (the RNG still deals the following pieces). */
function rig(board, cur, extra = {}) { const st = newGame(7); st.board = board.slice(); st.cur = { dice: cur, rot: 0 }; return { ...st, ...extra }; }
const grid = (rows) => rows.flatMap((row) => row.map((v) => (v === 0 ? E : v)));

test("the same seed deals the same game; a different seed deals a different one; the state is plain JSON", () => {
  const a = newGame(42), b = newGame(42), c = newGame(43);
  assert.deepEqual(a, b); assert.notDeepEqual([a.cur, a.next], [c.cur, c.next]);
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a); assert.ok(validState(a));
  let x = a, y = b; for (let k = 0; k < 30 && !x.over; k++) { const m = greedyMove(x); x = place(x, ...m).st; y = place(y, ...m).st; } assert.deepEqual(x, y);
});

test("pieces: one or two dice, faces 1-6, rotation order a|b, a over b, b|a, b over a", () => {
  for (let s = 1; s < 60; s++) { const st = newGame(s); for (const p of [st.cur, st.next]) { assert.ok(p.dice.length === 1 || p.dice.length === 2); assert.ok(p.dice.every((d) => d >= 1 && d <= 6)); } }
  const p = { dice: [3, 5], rot: 0 };
  assert.deepEqual(cellsOf(p, 0, 0, 0), [[0, 3], [1, 5]]); assert.deepEqual(cellsOf(p, 0, 0, 1), [[0, 3], [SIZE, 5]]);
  assert.deepEqual(cellsOf(p, 0, 0, 2), [[0, 5], [1, 3]]); assert.deepEqual(cellsOf(p, 0, 0, 3), [[0, 5], [SIZE, 3]]);
  assert.equal(cellsOf(p, 0, SIZE - 1, 0), null); assert.equal(cellsOf(p, SIZE - 1, 0, 1), null); assert.ok(cellsOf(p, 0, SIZE - 1, 1));
  let st = newGame(1); st.cur = { dice: [2, 4], rot: 0 }; for (let k = 1; k <= 4; k++) { st = rotate(st); assert.equal(st.cur.rot, k % 4); }
  st.cur = { dice: [6], rot: 0 }; assert.equal(rotate(st).cur.rot, 0, "a single die does not turn");
});

test("placing: refused on taken or off-board squares (nothing changes); allowed moves deal the next piece", () => {
  const st = rig(grid([[1, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), [2, 3]);
  assert.match(place(st, 0, 0).err, /taken/); assert.match(place(st, 0, 4, 0).err, /off the board/); assert.equal(whyNot(st, 0, 1, 0), null);
  const { st: n, events } = place(st, 2, 2, 0);
  assert.equal(n.board[12], 2); assert.equal(n.board[13], 3); assert.deepEqual(n.cur, st.next); assert.equal(n.turns, 1); assert.equal(events[0].t, "place");
  assert.equal(st.board[12], E, "the old state is untouched");
});

test("three touching dice merge into one die a pip higher on the square you just played; points = count x face x 10", () => {
  const st = rig(grid([[2, 2, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), [2]);
  const { st: n, events } = place(st, 0, 2);
  assert.equal(n.board[2], 3); assert.equal(n.board[0], E); assert.equal(n.board[1], E);
  const m = events.find((e) => e.t === "merge"); assert.equal(m.to, 2); assert.equal(m.v, 3); assert.equal(m.pts, 3 * 2 * 10); assert.equal(n.score, 60); assert.equal(n.streak, 1);
  const two = rig(grid([[2, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), [2]);
  assert.equal(place(two, 0, 1).events.filter((e) => e.t === "merge").length, 0, "two is not enough");
  const diag = rig(grid([[2, 0, 0, 0, 0], [0, 2, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), [2]);
  assert.equal(place(diag, 2, 2).events.filter((e) => e.t === "merge").length, 0, "diagonals do not touch");
});

test("chains: the merged die keeps merging, each wave scoring more", () => {
  // placing a 1 makes 1,1,1 -> 2 at (0,2), which joins 2,2 -> 3 at (0,2)
  const st = rig(grid([[1, 1, 0, 0, 0], [0, 0, 2, 0, 0], [0, 0, 2, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), [1]);
  const { st: n, events } = place(st, 0, 2); const ms = events.filter((e) => e.t === "merge");
  assert.equal(ms.length, 2); assert.deepEqual(ms.map((e) => e.wave), [1, 2]); assert.deepEqual(ms.map((e) => e.v), [2, 3]);
  assert.equal(n.board[2], 3); assert.equal(n.score, 3 * 1 * 10 * 1 + 3 * 2 * 10 * 2);
});

test("a double whose BOTH dice make matches merges both (the original only merged one)", () => {
  // the 4 lands at (1,1) under the 4s, the 5 at (2,1) above the 5s
  const st = rig(grid([[4, 4, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 5, 0, 0, 0], [0, 5, 0, 0, 0]]), [4, 5]);
  const { st: n, events } = place(st, 1, 1, 1); const ms = events.filter((e) => e.t === "merge");
  assert.equal(ms.length, 2, "both halves merged"); assert.deepEqual(ms.map((e) => e.v).sort(), [5, 6]);
  assert.equal(n.board.filter((x) => x != null).length, 2);
});

test("gems: a merge of sixes makes a gem (+bonus); gems never merge; three touching gems explode with everything around them", () => {
  const st = rig(grid([[6, 6, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), [6]);
  const { st: n, events } = place(st, 0, 2); assert.equal(n.board[2], GEM); assert.ok(events.some((e) => e.t === "gem")); assert.equal(n.score, 3 * 6 * 10 + RULES.gemBonus); assert.equal(n.gems, 1);
  // two gems next to each other plus a new gem from sixes = boom; the 3x3 around each gem is cleared, the far corner survives
  const b = rig(grid([[7, 7, 0, 6, 0], [1, 2, 6, 6, 0], [3, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 4]]), [1]);
  b.cur = { dice: [6], rot: 0 };
  const r = place(b, 0, 2); const boom = r.events.find((e) => e.t === "boom");
  assert.ok(boom, "exploded"); assert.deepEqual(boom.gems, [0, 1, 2]); assert.equal(r.st.board[24], 4, "out of range survives");
  for (const k of [5, 6, 7, 8]) assert.equal(r.st.board[k], E, `cell ${k} was blown away`); assert.equal(r.st.booms, 1);
  const g2 = rig(grid([[7, 7, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), [1]);
  assert.equal(place(g2, 0, 2).events.filter((e) => e.t === "boom").length, 0, "two gems wait");
  assert.deepEqual(cluster(r.st.board, 24), [24]);
});

test("hold costs points, works once per piece, and swaps with the held piece", () => {
  let st = newGame(3); assert.match(hold(st).err, /costs/);
  st.score = 500; const a = st.cur, nx = st.next;
  const h1 = hold(st); assert.ok(!h1.err); assert.equal(h1.st.score, 300); assert.deepEqual(h1.st.hold.dice, a.dice); assert.deepEqual(h1.st.cur, nx); assert.match(hold(h1.st).err, /already/);
  const m = greedyMove(h1.st); const p = place(h1.st, ...m).st; p.score = 400; const before = p.cur;
  const h2 = hold(p); assert.deepEqual(h2.st.cur.dice, a.dice); assert.deepEqual(h2.st.hold.dice, before.dice); assert.equal(h2.st.score, 200);
});

test("hammer: charges one per merge, smashes one die, then needs a longer charge", () => {
  let st = rig(grid([[3, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), [1]);
  assert.match(smash(st, 0, 0).err, /not charged/);
  st.hammer = { charge: RULES.hammerStart, max: RULES.hammerStart }; assert.ok(hammerReady(st)); assert.match(smash(st, 2, 2).err, /Tap a die/);
  const s = smash(st, 0, 0); assert.equal(s.st.board[0], E); assert.equal(s.st.hammer.charge, 0); assert.equal(s.st.hammer.max, Math.floor(RULES.hammerStart * RULES.hammerGrow));
  const m = rig(grid([[2, 2, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), [2]); assert.equal(place(m, 0, 2).st.hammer.charge, 1);
});

test("game over is judged AFTER merges resolve (the original checked before and could end a live game)", () => {
  // the board is full except (4,4); dropping a 1 there completes 1,1,1 and frees two squares, so the game goes on
  const board = []; for (let i = 0; i < CELLS; i++) board.push(((Math.floor(i / SIZE) * 2 + (i % SIZE)) % 5) + 2);
  board[23] = 1; board[22] = 1; board[24] = E; board[18] = 6; board[17] = 4;
  const st = rig(board, [1]); assert.ok(canPlace(st.board, st.cur, 4, 4, 0));
  const { st: n } = place(st, 4, 4); assert.ok(n.board.filter((v) => v == null).length >= 2); assert.equal(n.over, false);
});

test("game over only when nothing can save you: no fit, no charged hammer, no hold that helps", () => {
  const full = Array(CELLS).fill(0).map((_, i) => ((Math.floor(i / SIZE) + i) % 2) + 1 + (i % 3 === 0 ? 2 : 0)); full[0] = E;
  const st = rig(full, [3, 4]); st.next = { dice: [5], rot: 0 }; st.score = 0;
  assert.equal(fitsAnywhere(st.board, st.cur), false); assert.equal(canGoOn(st), false);
  assert.equal(canGoOn({ ...st, hammer: { charge: 15, max: 15 } }), true, "a charged hammer can make room");
  const solo = rig(Array(CELLS).fill(2).map((v, i) => (i % 2 ? 1 : 3)), [3, 4]); assert.equal(canGoOn({ ...solo, score: 0, hammer: { charge: 15, max: 15 } }), false, "one smash on a full board leaves one square, too small for a double");
  assert.equal(canGoOn({ ...st, score: RULES.holdCost }), true, "holding brings in a single that fits");
  assert.equal(canGoOn({ ...st, score: RULES.holdCost, canHold: false }), false);
  assert.equal(moves({ ...st, over: true }).length, 0);
});

test("the spawner never deals a piece that cannot fit while a single die would", () => {
  for (let s = 1; s <= 40; s++) { let st = newGame(s); for (let k = 0; k < 400 && !st.over; k++) { assert.ok(fitsAnywhere(st.board, st.cur) || hammerReady(st) || st.canHold, `seed ${s} turn ${k}`); st = botStep(st).st; } }
});

test("whole games: the greedy player always ends, scores are consistent, boards stay legal, and good play lasts a while", () => {
  const lengths = [];
  for (let s = 1; s <= 25; s++) {
    let st = newGame(s), sum = 0, k = 0;
    while (!st.over && k < 3000) { const r = botStep(st); assert.ok(!r.err && r.act !== "stuck", `seed ${s}: the bot found a way on`); sum += r.events.reduce((a, e) => a + (e.pts || 0), 0) - (r.act === "hold" ? RULES.holdCost : 0); st = r.st; k++;
      assert.ok(st.board.every((v) => v == null || (v >= 1 && v <= GEM))); assert.ok(validState(st)); }
    assert.equal(st.score, sum, `seed ${s}: score equals the points in the events`); lengths.push(k);
  }
  const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length; assert.ok(avg > 35, `average game length ${avg}`); assert.ok(lengths.every((n) => n < 3000), "every game ends");
});

test("fresh dice only go up to your best die (never below 3), so early boards are not flooded with faces you cannot match", () => {
  assert.equal(topFace(Array(CELLS).fill(null)), RULES.dealFloor); assert.equal(topFace(grid([[5, 0, 0, 0, 0], [7, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]])), 5);
  for (let s = 1; s <= 30; s++) { const st = newGame(s); for (const p of [st.cur, st.next]) assert.ok(p.dice.every((d) => d <= RULES.dealFloor), `seed ${s}`); }
});

test("daily seeds are stable per day and differ between days", () => {
  assert.equal(daySeed("2026-12-19"), daySeed("2026-12-19")); assert.notEqual(daySeed("2026-12-19"), daySeed("2026-12-20"));
  assert.deepEqual(newGame(daySeed("2026-12-19"), { daily: "2026-12-19" }).cur, newGame(daySeed("2026-12-19")).cur);
});

test("validState rejects broken saves", () => {
  assert.equal(validState(null), false); assert.equal(validState({ v: 1 }), false);
  const st = newGame(1); assert.equal(validState({ ...st, board: st.board.slice(1) }), false); assert.equal(validState({ ...st, board: st.board.map(() => 9) }), false);
});

test("the engine stays pure: no Date.now or Math.random", () => {
  const src = fs.readFileSync(new URL("../dicemerge/engine.mjs", import.meta.url), "utf8");
  assert.ok(!/Date\.now|Math\.random|new Date/.test(src));
});

test("preview shows which board dice a drop would merge, the points and the waves, without touching the state", async () => {
  const { preview } = await import("../dicemerge/engine.mjs");
  const st = rig(grid([[1, 1, 0, 0, 0], [0, 0, 2, 0, 0], [0, 0, 2, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]), [1]); const before = JSON.stringify(st);
  const pv = preview(st, 0, 2); assert.deepEqual(pv.cells, [0, 1, 7, 12]); assert.equal(pv.pts, 150); assert.equal(pv.waves, 2); assert.equal(pv.gem, false);
  assert.equal(JSON.stringify(st), before, "the state (and its RNG) is untouched"); assert.equal(preview(st, 0, 0), null, "a refused drop has no preview");
  const quiet = preview(st, 4, 4); assert.deepEqual(quiet.cells, []); assert.equal(quiet.pts, 0);
  assert.equal(place(st, 0, 2).st.score, pv.pts, "the preview matches what the move really scores");
});
