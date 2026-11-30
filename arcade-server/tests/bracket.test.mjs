import test from "node:test";
import assert from "node:assert/strict";
import { BRACKETS, bracketById } from "../../lib/bracket/brackets.mjs";
import { start, pick, undo, matchup, matchesInRound, roundName, championPath, finalFour, totalPicks, shuffled } from "../../lib/bracket/engine.mjs";
import { creature, paletteFor, SPRITE_W, SPRITE_H, TROPHY } from "../../lib/bracket/sprites.mjs";

test("every bracket has exactly 32 unique contenders with short names", () => {
  assert.ok(BRACKETS.length >= 8);
  const ids = new Set(); for (const b of BRACKETS) {
    assert.ok(!ids.has(b.id), "duplicate id " + b.id); ids.add(b.id);
    assert.equal(b.names.length, 32, b.id); assert.equal(new Set(b.names.map((n) => n.toLowerCase())).size, 32, b.id + " duplicates");
    for (const n of b.names) assert.ok(n.length >= 2 && n.length <= 28, `${b.id}: ${n}`);
    assert.ok(b.title && b.blurb && /^#[0-9a-f]{6}$/i.test(b.hue), b.id);
  }
  assert.equal(bracketById("cartoons").names.length, 32);
});

test("a 32-contender bracket plays 31 picks, round by round, to one champion", () => {
  let st = start(bracketById("foods").names, 7); const sizes = [];
  assert.equal(st.size, 32); assert.equal(matchesInRound(st), 16); assert.equal(totalPicks(st), 31);
  const seen = new Set(st.current.map((c) => c.name)); assert.equal(seen.size, 32);
  let n = 0; while (!st.champion) { if (!sizes.includes(st.size)) sizes.push(st.size); st = pick(st, n % 3 === 0 ? 1 : 0); n++; }
  assert.equal(n, 31); assert.deepEqual(sizes, [32, 16, 8, 4, 2]); assert.ok(st.champion.name); assert.equal(st.log.length, 31);
  assert.deepEqual(["ROUND OF 32", "ROUND OF 16", "QUARTERFINALS", "SEMIFINALS", "THE FINAL"], sizes.map(roundName));
  assert.equal(matchup(st), null); assert.equal(pick(st, 0), st, "nothing happens after the champion is crowned");
  assert.equal(championPath(st).length, 5); assert.equal(finalFour(st).length, 4);
  assert.ok(finalFour(st).some((c) => c.seed === st.champion.seed));
});

test("the same seed makes the same bracket; a different seed reorders it; the old state is never changed", () => {
  const names = bracketById("candy").names, a = start(names, 11), b = start(names, 11), c = start(names, 12);
  assert.deepEqual(a, b); assert.notDeepEqual(a.current.map((x) => x.name), c.current.map((x) => x.name));
  assert.deepEqual(shuffled(names, 3).slice().sort(), names.slice().sort());
  const before = JSON.stringify(a); pick(a, 0); assert.equal(JSON.stringify(a), before);
  assert.throws(() => start(["a", "b", "c"], 1));
});

test("undo takes back one pick at a time, across rounds and from the champion screen", () => {
  const states = [start(bracketById("animals").names, 5)];
  while (!states[states.length - 1].champion) states.push(pick(states[states.length - 1], states.length % 2));
  for (let i = states.length - 1; i > 0; i--) assert.deepEqual(undo(states[i]), states[i - 1], "undo from pick " + i);
  assert.equal(undo(states[0]), states[0]);
  const again = pick(undo(states[states.length - 1]), 0); assert.ok(again.champion, "a different final pick still crowns someone");
});

test("sprites: every creature is 16x16, symmetric, made only of known colour letters, and the same name always gives the same one", () => {
  const known = new Set(".kpdsecma".split("")); let outlined = 0;
  for (const b of BRACKETS) for (const n of b.names) {
    const rows = creature(n); assert.equal(rows.length, SPRITE_H, n);
    for (const r of rows) { assert.equal(r.length, SPRITE_W, n); for (const ch of r) assert.ok(known.has(ch), `${n}: ${ch}`); assert.equal(r, r.split("").reverse().join(""), `${n} is not symmetric`); }
    assert.deepEqual(rows, creature(n)); if (rows.some((r) => r.includes("k"))) outlined++;
    const pal = paletteFor(n); for (const k of "pdskecma") assert.match(pal[k], /^#[0-9a-f]{6}$/i);
  }
  assert.equal(outlined, BRACKETS.length * 32);
  assert.notDeepEqual(creature("Pizza"), creature("Tacos"));
  assert.ok(new Set(BRACKETS[0].names.map((n) => creature(n).join(""))).size >= 30, "creatures are different from each other");
  assert.equal(new Set(TROPHY.map((r) => r.length)).size, 1);
});
