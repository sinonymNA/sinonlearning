import test from "node:test";
import assert from "node:assert/strict";
import { makeRoom } from "./helpers.mjs";
import { PACKS, packById, packList } from "../pencil/packs.mjs";
import { cleanPencil } from "../room.mjs";
import { buildSteps } from "../games/pencil.mjs";
import { ITEM } from "../../lib/finalreview/bank.mjs";

function setup(n = 4, settings = {}) {
  const ctx = makeRoom({ n, playlist: ["pencil"], settings: { pencil: { pack: "quick" }, ...settings } });
  const g = ctx.begin(); return { ...ctx, g };
}
const host = (room, args) => room.host("game", args);
const next = (room, times = 1) => { for (let i = 0; i < times; i++) host(room, { op: "next" }); };
const toWe = (ctx) => { const steps = ctx.g.steps.length; next(ctx.room, steps); assert.equal(ctx.g.phase, "we"); };
const viewJson = (room, o) => JSON.stringify(room.view(o));

test("packs: every one of the 38 lessons becomes a concept with a we-do question and three you-do questions", () => {
  const all = PACKS.filter((p) => p.id.startsWith("econ-")).flatMap((p) => p.concepts);
  assert.equal(all.length, 38);
  for (const c of all) {
    assert.ok(c.idea && c.story.text && c.approach.length === 3 && c.worked.steps.length >= 2, c.id);
    for (const q of [c.we, ...c.you]) {
      assert.equal(q.choices.length, 4, q.id); assert.ok(q.answer >= 0 && q.answer < 4, q.id);
      assert.equal(q.why.length, 4); assert.ok(q.why.every((w) => w.length > 8), q.id);
      assert.equal(q.choices[q.answer], ITEM.get(q.id).choices.find((x) => x.id === ITEM.get(q.id).key).text, "answer index points at the keyed choice");
      assert.ok(!/^Mixed check/i.test(q.q));
    }
    assert.equal(new Set([c.we.id, ...c.you.map((q) => q.id)]).size, 4, c.id + " no repeated question");
  }
  assert.equal(packById("quick").concepts.length, 3); assert.equal(packList().length, PACKS.length);
  assert.deepEqual(cleanPencil({ pack: "nope", concepts: ["x"] }), { pack: "quick", concepts: null });
  assert.deepEqual(cleanPencil({ pack: "econ-u1", concepts: ["L-C17d", "bogus"] }), { pack: "econ-u1", concepts: ["L-C17d"] });
});

test("I do: the teacher steps through; every screen shows the same steps; only the teacher can drive", () => {
  const { room, players, g } = setup(3);
  assert.equal(g.phase, "ido"); assert.equal(g.step, 0);
  let v = room.view({ playerId: players[0].id }).game; assert.equal(v.ido.shown.length, 1); assert.equal(v.ido.shown[0].k, "idea");
  next(room, 3); v = room.view({ playerId: players[1].id }).game; assert.equal(v.ido.shown.length, 4); assert.deepEqual(v.ido.shown.map((s) => s.k), ["idea", "story", "approach", "approach"]);
  assert.deepEqual(room.view({ mode: "projector" }).game.ido.shown, v.ido.shown, "the board and the phones show the same thing");
  host(room, { op: "back" }); assert.equal(g.step, 2);
  assert.throws(() => room.act(players[0].id, { type: "we_answer", choice: 0 }), /not open/);
  assert.equal(buildSteps(g.c).length, g.steps.length);
});

test("We do: answers can change until the reveal; counts are live; nothing about the key leaks before the reveal", () => {
  const ctx = setup(4); const { room, players, g } = ctx; toWe(ctx);
  const key = g.c.we.answer, wrong = (key + 1) % 4;
  const before = viewJson(room, { mode: "projector" }) + viewJson(room, { playerId: players[0].id });
  assert.ok(!before.includes('"answer"') && !before.includes('"why"'), "no key, no explanations while open");
  room.act(players[0].id, { type: "we_answer", choice: wrong, reason: "I thought it was the price" });
  room.act(players[1].id, { type: "we_answer", choice: key });
  room.act(players[2].id, { type: "we_answer", choice: key, reason: "Because that is the next best option" });
  room.act(players[0].id, { type: "we_answer", choice: key, reason: "Oh wait, I changed my mind" });
  let v = room.view({ mode: "projector" }).game.we; assert.equal(v.answered, 3); assert.equal(v.counts[key], 3); assert.equal(v.counts[wrong], 0);
  assert.equal(v.reasons, undefined, "the board never lists reasons");
  assert.equal(room.view({ playerId: players[0].id }).game.we.mine.correct, null, "your own result stays hidden until the reveal");
  host(room, { op: "next" }); // reveal
  v = room.view({ mode: "projector" }).game.we; assert.equal(v.open, false); assert.equal(v.answer, key); assert.equal(v.why.length, 4);
  assert.equal(g.points.get(players[1].id), 100, "correct, no reason"); assert.equal(g.points.get(players[2].id), 120, "correct with a reason"); assert.equal(g.points.get(players[3].id), 0);
  assert.throws(() => room.act(players[3].id, { type: "we_answer", choice: key }), /not open/);
  host(room, { op: "next" }); host(room, { op: "next" }); assert.equal(g.phase, "wrap", "no points are scored twice");
});

test("We do: typed reasons are moderated, and only the teacher sees names; the board sees a reason only when the teacher picks it, and never a name", () => {
  const ctx = setup(3); const { room, players, g } = ctx; toWe(ctx);
  assert.throws(() => room.act(players[0].id, { type: "we_answer", choice: 0, reason: "this is shit" }), /classroom-friendly/);
  assert.throws(() => room.act(players[0].id, { type: "we_answer", choice: 0, reason: "email me bob@example.com" }), /personal info/);
  room.act(players[0].id, { type: "we_answer", choice: 0, reason: "The first one sounded right" });
  room.act(players[1].id, { type: "we_answer", choice: 2, reason: "I picked the cheapest" });
  const t = room.view({ mode: "teacher" }).game.we; assert.equal(t.reasons.length, 2); assert.equal(t.reasons[0].nickname, "Student 0");
  const board = () => room.view({ mode: "projector" }).game.we;
  assert.equal(board().spot, null); assert.ok(!JSON.stringify(board()).includes("Student"));
  host(room, { op: "spot", rid: t.reasons[1].rid });
  assert.equal(board().spot.text, "I picked the cheapest"); assert.equal(board().spot.choice, 2); assert.ok(!JSON.stringify(board()).includes("Student 1"));
  assert.equal(room.view({ mode: "teacher" }).game.we.reasons[1].spot, true);
  host(room, { op: "hide", rid: t.reasons[1].rid }); assert.equal(board().spot, null);
  assert.throws(() => host(room, { op: "spot", rid: 999 }), /not available/);
  assert.throws(() => host(room, { op: "focus", choice: 1 }), /Reveal the answer first/);
  host(room, { op: "next" }); host(room, { op: "focus", choice: 2 }); assert.equal(room.view({ mode: "projector" }).game.we.focus, 2);
  assert.ok(g.we.answers.size === 2);
});

test("You do: three questions, one retry with the wrong choice struck out, points for first and second tries, the key stays hidden", () => {
  const ctx = setup(3); const { room, players, g } = ctx; toWe(ctx); next(room, 2); assert.equal(g.phase, "you");
  const [a, b, c] = players, key = (i) => g.c.you[i].answer, wrongOf = (i) => (key(i) + 1) % 4;
  let v = room.view({ playerId: a.id }).game.you.mine; assert.equal(v.qi, 0); assert.ok(!JSON.stringify(room.view({ playerId: a.id }).game).includes('"answer"'));
  assert.equal(room.act(a.id, { type: "you_answer", q: 0, choice: key(0) }).correct, true);
  assert.throws(() => room.act(a.id, { type: "you_answer", q: 0, choice: key(0) }), /Press Next/);
  assert.equal(room.view({ playerId: a.id }).game.you.mine.feedback.answer, key(0));
  const r1 = room.act(b.id, { type: "you_answer", q: 0, choice: wrongOf(0) }); assert.equal(r1.retry, true); assert.ok(r1.why);
  assert.deepEqual(room.view({ playerId: b.id }).game.you.mine.eliminated, [wrongOf(0)]);
  assert.throws(() => room.act(b.id, { type: "you_answer", q: 0, choice: wrongOf(0) }), /already tried/);
  room.act(b.id, { type: "you_answer", q: 0, choice: key(0) }); assert.equal(g.points.get(b.id), 50);
  room.act(c.id, { type: "you_answer", q: 0, choice: wrongOf(0) }); room.act(c.id, { type: "you_answer", q: 0, choice: (wrongOf(0) + 1) % 4 === key(0) ? (wrongOf(0) + 2) % 4 : (wrongOf(0) + 1) % 4 });
  const fb = room.view({ playerId: c.id }).game.you.mine.feedback; assert.equal(fb.correct, false); assert.equal(fb.answer, key(0)); assert.equal(g.points.get(c.id), 0);
  // a perfect run: three first-try answers for player a, then the +100 bonus when the concept ends
  for (let i = 0; i < 3; i++) { if (i > 0) room.act(a.id, { type: "you_answer", q: i, choice: key(i) }); room.act(a.id, { type: "you_next" }); if (i === 0) assert.throws(() => room.act(a.id, { type: "you_answer", q: 0, choice: 0 }), /not current/); }
  assert.equal(room.view({ playerId: a.id }).game.you.mine.done, true); assert.equal(g.points.get(a.id), 300);
  const board = room.view({ mode: "projector" }).game.you; assert.equal(board.finished, 1); assert.equal(board.table, undefined, "the board has totals only");
  assert.equal(room.view({ mode: "teacher" }).game.you.table.length, 3);
  next(room); assert.equal(g.phase, "wrap"); assert.equal(g.points.get(a.id), 400, "perfect bonus");
  const w = room.view({ mode: "teacher" }).game.wrap; assert.equal(w.mastered, 1); assert.ok(w.struggling.includes("Student 2"));
  assert.equal(room.view({ mode: "projector" }).game.wrap.struggling, undefined);
});

test("a full lesson: three concepts, then the report names what to reteach; the room scores it as a normal game", () => {
  const ctx = setup(2); const { room, players, g } = ctx;
  for (let k = 0; k < 3; k++) {
    toWe(ctx); room.act(players[0].id, { type: "we_answer", choice: g.c.we.answer }); next(room, 2);
    for (let i = 0; i < 3; i++) { room.act(players[0].id, { type: "you_answer", q: i, choice: g.c.you[i].answer }); room.act(players[0].id, { type: "you_next" }); }
    next(room); assert.equal(g.phase, "wrap"); next(room);
  }
  assert.equal(g.done, true); assert.equal(g.report.length, 3);
  ctx.advance(300); assert.equal(room.phase, "results");
  const rows = room.history[0].rows; assert.equal(rows[0].id, players[0].id); assert.ok(rows[0].points > 900); assert.ok(room.history[0].awards[0].title === "Pencil Master");
});

test("host controls are refused outside a lesson, and bots can fill the room (they act only through room.act)", () => {
  const ctx = makeRoom({ n: 1, playlist: ["pencil"], settings: { pencil: { pack: "econ-u2" } } });
  assert.throws(() => host(ctx.room, { op: "next" }), /No lesson is running/);
  ctx.svc.addBots(ctx.room, 8, "mixed"); ctx.room.start(); ctx.advance(5100);
  assert.equal(ctx.room.game.concepts.length, 4); assert.throws(() => host(ctx.room, { op: "bogus" }), /Unknown/);
  const lobby = makeRoom({ n: 0, playlist: ["pencil"] }); assert.ok(lobby.room.view({ mode: "projector" }).pencilPacks.length >= 8); assert.equal(lobby.room.view({ playerId: lobby.room.addPlayer({ nickname: "Kid" }).id }).pencilPacks, undefined);
});

test("bots play a whole lesson only through room.act, and the teacher still drives", () => {
  const ctx = makeRoom({ n: 0, playlist: ["pencil"], settings: { pencil: { pack: "quick" }, timeScale: 0.05 } });
  ctx.svc.addBots(ctx.room, 12, "mixed"); ctx.room.start(); ctx.advance(5200, 100);
  const g = ctx.room.game; assert.ok(g, "lesson started");
  for (let k = 0; k < 3; k++) {
    while (g.phase === "ido") host(ctx.room, { op: "next" });
    ctx.advance(2500, 50); const answered = ctx.room.view({ mode: "projector" }).game.we.answered; assert.ok(answered >= 6, `bots answered the class question (${answered})`);
    host(ctx.room, { op: "next" }); host(ctx.room, { op: "next" }); ctx.advance(9000, 50);
    const fin = ctx.room.view({ mode: "projector" }).game.you.finished; assert.ok(fin >= 6, `bots finished three questions (${fin})`);
    host(ctx.room, { op: "next" }); assert.equal(g.phase, "wrap"); host(ctx.room, { op: "next" });
  }
  assert.equal(g.done, true);
});

import * as SP from "../../components/arcade/pencil/sprites.mjs";
test("pixel sprites: every row of a sprite is the same width and uses only known colour letters", () => {
  const known = new Set(".kpPsSyYhwWgertlrocvmd".split("")); known.add("e");
  const sets = { penny_happy: SP.pennyRows("happy"), penny_wow: SP.pennyRows("wow"), penny_sad: SP.pennyRows("sad"), penny_think: SP.pennyRows("think"), STAR: SP.STAR, SPARK: SP.SPARK, CHECK: SP.CHECK, CROSS: SP.CROSS, CROWN: SP.CROWN, HEART: SP.HEART, BUBBLE_TAIL: SP.BUBBLE_TAIL, pencil: SP.hPencil() };
  for (const [name, rows] of Object.entries(sets)) { assert.equal(new Set(rows.map((r) => r.length)).size, 1, `${name} rows differ in width: ${rows.map((r) => r.length).join(",")}`); for (const r of rows) for (const ch of r) assert.ok(known.has(ch), `${name} unknown colour ${ch}`); }
});
