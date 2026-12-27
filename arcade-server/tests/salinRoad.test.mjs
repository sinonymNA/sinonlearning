import test from "node:test";
import assert from "node:assert/strict";
import { CLIPS } from "../../lib/salin/clips.mjs";
import { DAYS, GATES, WORDS, wordOf, wordsIn } from "../../lib/salin/course.mjs";
import { answer, dueNow, find, finish, fresh, tidy } from "../../lib/salin/engine.mjs";
import { tenses } from "../../lib/salin/legs/read.mjs";
import { along, chart, farTo, shore } from "../../lib/salin/map.mjs";
import * as R from "../../lib/salin/road.mjs";
import { WILD } from "../../lib/salin/wild.mjs";

const all = (st, kind, leg) => { let s = st; for (const x of R.STOPS.filter((q) => q.leg === leg && q.kind === kind)) s = finish(s, x.n, 5); return s; };
test("a leg opens only when all of its voices are recorded", () => {
  assert.ok(R.VOICED[0]); assert.ok(R.VOICED.slice(6).every(Boolean)); for (let l = 1; l <= 6; l++) { assert.ok(R.soundsOf(l).length >= 180, `${l}`); assert.equal(R.VOICED[l - 1], R.soundsOf(l).every((k) => k in CLIPS)); }
});
test("ten legs, and every stop has one place on the road", () => {
  assert.equal(R.LEGS.length, 10); assert.equal(new Set(R.STOPS.map((s) => s.id)).size, R.STOPS.length); assert.equal(R.STOPS.filter((s) => s.kind === "day").length, DAYS.length); assert.equal(new Set(R.LEGS.map((l) => l.prize)).size, 10); assert.equal(R.RUNGS[7].at(-1), WILD.length);
});
test("the road opens one stop at a time, and a gate opens the next leg", () => {
  let st = fresh(); const at = (id) => R.stateOf(st, R.STOPS.find((s) => s.id === id));
  assert.equal(R.nextStop(st).id, "d1"); assert.deepEqual([at("d1"), at("d2"), at("t1"), at("g1"), at("d11"), at("t2"), at("g2")], ["next", "shut", "open", "open", "shut", "shut", "shut"]);
  st = all(st, "day", 1); assert.equal(R.nextStop(st).id, "g1"); assert.equal(at("d11"), "shut"); st = R.passGate(st, 1, 9); assert.equal(R.nextStop(st).id, "d11"); assert.equal(R.passGate(st, 1, 20).road.gates[1], 9, "the first time is the one kept");
});
test("somebody who knows Tagalog can pass gates without the lessons", () => {
  let st = fresh(); for (let g = 1; g <= 6; g++) st = R.passGate(st, g, 3); assert.equal(R.nextStop(st).id, "r7-1"); assert.equal(R.stateOf(st, R.STOPS[0]), "over"); assert.equal(R.progress(st, 3), 1); assert.equal(R.known(st), 0, "skipping is not knowing");
});
test("the last four legs are counted from voices, pages, people and signatures", () => {
  let st = fresh(); for (let g = 1; g <= 6; g++) st = R.passGate(st, g, 3); for (const w of WILD.slice(0, 6)) st = R.caught(st, w.id, 4); assert.equal(R.nextStop(st).id, "r7-2"); for (const w of WILD) st = R.caught(st, w.id, 4); assert.equal(R.nextStop(st).id, "r8-1");
  st = R.didRead(st, 300, 4); assert.equal(R.nextStop(st).id, "r8-2"); st = R.didRead(st, 40000, 9); assert.equal(R.nextStop(st).id, "r9-1");
  st = R.didTalk(st, 60, false, 5); assert.equal(R.nextStop(st).id, "r9-1", "a chatbot is not a person"); for (let i = 0; i < 50; i++) st = R.didTalk(st, 60, true, 5); assert.equal(R.nextStop(st).id, "r10-1"); assert.ok(Math.abs(R.hours(st) - 51 - 13 / 60) < 1e-9);
  for (const t of R.TESTS) st = R.sign(st, t.id, 6); assert.equal(R.nextStop(st), null); assert.deepEqual([R.whole(fresh()), R.whole(st)], [0, 100]); assert.deepEqual(tidy(JSON.parse(JSON.stringify(st))), st, "all of it survives being saved");
});
test("strange saved roads open as something usable", () => { for (const road of [null, 4, [], { gates: { 1: "x", 99: 4 }, talks: [{ day: 1 }, null, { day: 1, min: 1e9, person: "yes" }], read: -5, time: 3 }]) { const st = tidy({ road, mine: [null, 4, { id: "kain", tl: "x", en: "y" }] }); assert.equal(R.nextStop(st).id, "d1"); assert.equal(st.road.read, 0); assert.equal(st.mine.length, 0); assert.ok(R.hours(st) <= 10); } });
test("every gate has eight turns, three different replies, and only words taught by then", () => {
  GATES.forEach((g, i) => { assert.equal(g.length, 8); for (const t of g) { assert.equal(new Set(t.replies).size, 3); assert.equal(t.replies[0], t.reply.tl); for (const l of [t.tl, ...t.replies]) for (const id of wordsIn(l)) assert.ok(wordOf(id)?.day <= (i + 1) * 10, `gate ${i + 1}: ${l}: ${id}`); } });
  let st = fresh(); assert.equal(R.ahead(st, 4), 0); for (const w of WORDS) st = answer(st, w.id, true, 1); assert.equal(R.ahead(st, 4), 100);
});
test("the four times of a verb", () => {
  assert.deepEqual(tenses("um:kain"), ["kumain", "kumain", "kumakain", "kakain"]); assert.deepEqual(tenses("mag:luto"), ["magluto", "nagluto", "nagluluto", "magluluto"]); assert.deepEqual(tenses("mag:aral"), ["mag-aral", "nag-aral", "nag-aaral", "mag-aaral"]);
  for (const w of WORDS) if (w.forms) { assert.equal(w.forms.length, 4, w.id); for (const f of w.forms) assert.match(f, /^[a-zñ -]+$/i, w.id); }
});
test("a chatbot's list becomes words that come back", () => {
  const got = R.readList("Here you go:\n1. tsinelas = slippers\n- **ube**: purple yam\nkain = eat\nTsinelas = slippers again\nnothing here"); assert.deepEqual(got, [{ tl: "tsinelas", en: "slippers" }, { tl: "ube", en: "purple yam" }]);
  let st = R.keepWords(fresh(), got, 10); assert.equal(st.mine.length, 2); assert.deepEqual(dueNow(st, 10), ["my:tsinelas", "my:ube"]); st = answer(st, "my:ube", true, 10); assert.equal(find(st, "my:ube").en, "purple yam"); assert.equal(st.words["my:ube"].due, 11); assert.deepEqual(tidy(JSON.parse(JSON.stringify(st))), st); st = R.dropWord(st, "my:ube"); assert.equal(st.mine.length, 1); assert.ok(!st.words["my:ube"]);
});
test("a page knows what you know", () => {
  let st = answer(fresh(), "bahay", true, 1); st = R.keepWords(st, [{ tl: "tsinelas", en: "slippers" }], 1); st = answer(st, "my:tsinelas", true, 2);
  const p = R.page("Nasa bahay si Rosa. Tsinelas at kubyertos!", st), k = Object.fromEntries(p.filter((t) => t.k !== "gap").map((t) => [t.t, t.k])); assert.deepEqual([k.bahay, k.Nasa, k.Rosa, k.Tsinelas, k.kubyertos], ["sure", "met", "name", "sure", "new"]); assert.equal(p.map((t) => t.t).join(""), "Nasa bahay si Rosa. Tsinelas at kubyertos!"); assert.equal(R.tally(p).n, 7); assert.equal(R.tally(R.page("", st)).pct, 0);
  const s = R.readStory("May kambing.\nKumain siya.\n\n**WORDS**\nkambing = goat"); assert.equal(s.story, "May kambing.\nKumain siya."); assert.equal(s.words[0].en, "goat");
});
test("the prompts carry the words you know and nothing else about you", () => {
  let st = fresh(); assert.match(R.talkPrompt(st, 1, R.SCENES[1][0]), /complete beginner/); st = answer(st, "bahay", true, 1); st = answer(st, "kanin", false, 1); const p = R.talkPrompt(st, 2, R.SCENES[2][0]); assert.match(p, /The words I know \(1\): bahay\./); assert.ok(!p.includes("kanin")); assert.match(R.storyPrompt(st, "a goat"), /about a goat/); for (let l = 1; l <= 10; l++) assert.equal(R.scenesFor(l).length, 3);
});
test("the map: stops stay on the page, apart from each other, and the road runs through them", () => {
  for (const W of [360, 390, 768, 1366, 1920]) { const m = chart(W); assert.equal(m.stops.length, R.STOPS.length); for (const s of m.stops) { assert.ok(s.x >= 34 && s.x <= W - 34, `${W} ${s.id}`); assert.ok(s.y < m.height); for (const o of m.stops) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.y - s.y) > 56, `${W}: ${s.id} and ${o.id} touch`); }
    let y = 0; for (const p of m.path) { assert.ok(p.x > 0 && p.x < W, `${W}: the road leaves the page`); assert.ok(p.y > y - 60); y = p.y; } for (const s of m.stops.filter((q) => !q.side)) { const p = along(m, farTo(m, s.id)); assert.ok(Math.hypot(p.x - s.x, p.y - s.y) < 1); } for (const l of m.legs) assert.equal(shore(l).length, 96); }
});
