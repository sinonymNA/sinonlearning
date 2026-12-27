import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { COURSE, STEPS, VIDEOS } from "../../lib/courses/catalog.mjs";
import { BEST, fresh, HELD, MOMENTS, over, play, START, verdict, worth } from "../../lib/courses/bubbles/game.mjs";
import { QUIZ, said } from "../../lib/courses/bubbles/quiz.mjs";
import { READING, TASK, WORDS } from "../../lib/courses/bubbles/read.mjs";
import { parts } from "../../lib/courses/bubbles/lecture.mjs";
import { blank, done, next, tidy } from "../../lib/courses/mine.mjs";
import { storyboardSchema } from "../../src/studio/schema.ts";

const all = (moves) => moves.reduce((g, m) => play(g, m), fresh()), P = "public/courses/bubbles/";

test("twelve weeks, and a week is only open when its page and all of its files are here", () => {
  assert.deepEqual(COURSE.weeks.map((w) => w.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (const w of COURSE.weeks) { assert.equal(!!w.ready, !!w.id, w.name); if (w.ready) assert.ok(fs.existsSync(`app/courses/${COURSE.id}/${w.id}/page.tsx`)); }
  for (const v of VIDEOS) { assert.match(v.long, /^\d+ min$/); for (const f of [v.file, v.words, v.poster]) assert.ok(fs.statSync(`public${f}`).size > 500, f); assert.match(fs.readFileSync(`public${v.words}`, "utf8"), /^WEBVTT/); if (v.ask) assert.equal(v.ask.choices.length, v.ask.then.length); }
  for (const f of ["bubbles-slides.pdf", "bubbles-notes.pdf", "bubbles-notes.docx", "bubbles-notes-filled.pdf"]) assert.ok(fs.statSync(P + f).size > 5000, f);
  const size = fs.readdirSync(P).reduce((n, f) => n + fs.statSync(P + f).size, 0); assert.ok(size < 60e6, `${size}`); assert.equal(STEPS.length, 4);
});
test("the game's sums, worked out by hand", () => {
  assert.equal(worth(all(["wait", "wait", "wait", "wait", "wait"])), 500);
  assert.equal(worth(all(["buy"])), 1171.88); // 500 / 128 = 3.90625 shares, times 300
  assert.equal(HELD, 586); assert.equal(BEST, 3906);
  assert.equal(Math.round(worth(all(["buy", "wait", "wait", "wait", "sell"]))), BEST); assert.equal(Math.round(worth(all(["buy", "wait", "wait", "wait", "wait"]))), HELD);
  const g = all(["wait", "wait", "wait", "wait", "buy"]); assert.equal(worth(g), 75); assert.ok(over(g)); assert.equal(play(g, "sell"), g);
  const h = fresh(); assert.equal(play(h, "sell"), h, "nothing to sell"); assert.equal(play(h, "steal"), h);
});
test("every way to play has an ending that is true", () => {
  const go = (g) => { if (over(g)) { const v = verdict(g), end = Math.round(worth(g)); assert.equal(v.end, end); assert.ok(end >= 0 && end <= BEST); if (/beat|ahead/.test(v.title)) assert.ok(end > START); if (/Newton did|got you/.test(v.title)) assert.ok(end <= START, `${g.log}`); return 1; } return ["buy", "sell", "wait"].reduce((n, m) => { const x = play(g, m); return x === g ? n : n + go(x); }, 0); };
  assert.equal(go(fresh()), 32); assert.equal(verdict(all(["wait", "wait", "wait", "wait", "wait"])).title, "You stayed out"); assert.equal(verdict(all(["buy", "sell", "wait", "wait", "buy"])).title, "You did what Newton did");
  assert.equal(MOMENTS.length, 6);
});
test("five questions, a reason for every choice, and the right answer is not always the same letter", () => {
  assert.equal(QUIZ.length, 5); for (const q of QUIZ) { assert.equal(q.choices.length, 4); assert.equal(q.why.length, 4); assert.equal(new Set(q.choices).size, 4); assert.ok(q.right >= 0 && q.right < 4); for (const w of q.why) assert.ok(w.length > 30); }
  assert.ok(new Set(QUIZ.map((q) => q.right)).size >= 3); for (let n = 0; n <= 5; n++) assert.ok(said(n));
});
test("the reading has four documents, each with where it is from, a question and an answer", () => {
  const docs = READING.filter((r) => r.doc).map((r) => r.doc); assert.deepEqual(docs.map((d) => d.name), ["Document A", "Document B", "Document C", "Document D"]);
  for (const d of docs) { assert.ok(d.by && d.ask && d.ans); assert.ok(d.img ? d.alt && fs.existsSync(`public${d.img}`) : d.quote); } assert.ok(WORDS.length >= 4 && TASK.must.length >= 3);
});
test("the three films open in Movy, name the voice and the sources, and end with the credits", () => {
  assert.equal(parts.length, 3); for (const p of parts) { const r = storyboardSchema.safeParse(p.board); assert.ok(r.success, r.error?.message); assert.ok(p.board.scenes.length <= 15); assert.equal(p.board.scenes.at(-1).type === "credits" || p.n < 3, true); }
  assert.match(JSON.stringify(parts[2].board), /Kokoro/);
});
test("the slave trade is told in the film, the reading and the notes, never as a game", () => {
  assert.match(JSON.stringify(parts[1].board), /enslaved/); assert.match(JSON.stringify(READING), /enslaved|slave/); assert.doesNotMatch(JSON.stringify(MOMENTS), /slave/);
});
test("what somebody has done survives anything that was stored", () => {
  for (const bad of [null, 3, "x", [], { part: 9, at: -4, seen: "1", votes: [1], game: "a", letter: 7, check: 11 }]) assert.deepEqual(tidy(bad), blank());
  assert.equal(next(blank()), "watch"); const m = tidy({ part: 3, seen: [1, 2, 3, 3, 8], read: true, game: 75, letter: "word ".repeat(40), check: 4 }); assert.deepEqual(done(m), { watch: true, read: true, do: true, check: true }); assert.equal(next(m), null);
});
