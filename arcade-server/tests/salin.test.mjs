import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { CLIP, DAYS, GATES, PAIRS, VOICES, WORDS, lineVoices, voicesOf, wordOf, wordsIn } from "../../lib/salin/course.mjs";
import { ROOTS, TIMES, form, sentence, verbKey } from "../../lib/salin/verbs.mjs";
import { answer, choices, dayOf, dice, dueNow, finish, flow, fresh, knows, nextDay, pour, poured, saysIt, share, shareAfter, tidy, tiles, verdict } from "../../lib/salin/engine.mjs";
import { notice, shape, trace } from "../../lib/salin/contour.mjs";
import { CLIPS } from "../../lib/salin/clips.mjs";
import { WILD } from "../../lib/salin/wild.mjs";

// Where English letters would mislead, the guide spells the sound and not the word.
const SOUND = ["siyam", "kuwarto", "puwede", "tiyan", "eskuwela", "biyahe", "kuwento", "diyos", "pasensiya", "porsiyento"];
test("480 words, eight a day, and no line uses a word before it is taught", () => {
  assert.equal(DAYS.length, 60); assert.equal(WORDS.length, 480); assert.equal(new Set(WORDS.map((w) => w.id)).size, 480);
  for (const d of DAYS) {
    assert.equal(WORDS.filter((w) => w.day === d.n).length, 8);
    for (const l of [...d.lines, ...d.story]) for (const id of wordsIn(l.tl)) { assert.ok(!id.startsWith("?"), `day ${d.n}: ${l.tl} has ${id}`); assert.ok(wordOf(id).day <= d.n, `day ${d.n}: ${l.tl} uses ${id} too early`); }
    assert.equal(new Set(d.ask.options).size, 3);
  }
  const said = new Set(DAYS.flatMap((d) => [...d.lines, ...d.story]).concat(CLIP, GATES.flat(), GATES.flat().map((g) => g.reply)).flatMap((l) => wordsIn(l.tl)));
  const never = WORDS.filter((w) => w.day <= 10 && !said.has(w.id)).map((w) => w.id); assert.ok(never.length <= 6, `never used in a sentence: ${never}`); const later = WORDS.filter((w) => !said.has(w.id)).length; assert.ok(later <= 48, `${later} words without a sentence`);
});
test("the whole conversation is made of words the course teaches", () => {
  for (const l of CLIP) for (const id of wordsIn(l.tl)) assert.ok(wordOf(id), `${l.tl}: ${id}`);
  assert.equal(shareAfter(10), 100); for (let n = 2; n <= 10; n++) assert.ok(shareAfter(n) > shareAfter(n - 1));
});
test("the sound guide spells the word and leans somewhere", () => {
  for (const w of WORDS) { assert.match(w.say, /[A-Z]/, w.id); if (!["siya", "ng", "mga", ...SOUND].includes(w.id)) assert.equal(w.say.toLowerCase().replace(/[^a-z]/g, ""), w.tl.toLowerCase().replace(/[^a-z]/g, ""), w.id); }
});
test("the Verb Machine makes the forms people say", () => {
  const right = { kain: "kumain kumakain kakain", inom: "uminom umiinom iinom", luto: "nagluto nagluluto magluluto", punta: "pumunta pumupunta pupunta", alis: "umalis umaalis aalis", laro: "naglaro naglalaro maglalaro", aral: "nag-aral nag-aaral mag-aaral", trabaho: "nagtrabaho nagtatrabaho magtatrabaho" };
  const thing = { kain: "kinain kinakain kakainin", inom: "ininom iniinom iinumin", luto: "niluto niluluto lulutuin" };
  for (const r of ROOTS) { assert.equal(TIMES.map((t) => form(r, t).text).join(" "), right[r.id]); if (r.to) assert.equal(TIMES.map((t) => form(r, t, "thing").text).join(" "), thing[r.id]); }
  assert.deepEqual(sentence(ROOTS[0], "did"), { tl: "Kumain ako ng manok.", en: "I ate some chicken." }); assert.deepEqual(sentence(ROOTS[0], "will", "thing"), { tl: "Kakainin ko ang manok.", en: "I'll eat the chicken." });
});
test("a word comes back later each time it is remembered, and at once when it is not", () => {
  let st = answer(fresh(), "kain", true, 100); assert.deepEqual([st.words.kain.box, st.words.kain.due], [1, 101]); assert.ok(knows(st, "kain"));
  st = answer(st, "kain", true, 100); assert.equal(st.words.kain.box, 1, "right again the same day proves nothing");
  st = answer(st, "kain", true, 101); assert.equal(st.words.kain.due, 104); st = answer(st, "kain", true, 104); assert.equal(st.words.kain.due, 111);
  st = answer(st, "kain", false, 111); assert.deepEqual([st.words.kain.box, st.words.kain.due, knows(st, "kain")], [0, 111, false]); assert.deepEqual(dueNow(st, 111), ["kain"]); assert.deepEqual(dueNow(st, 110), []);
});
test("the number on the front counts only words that were got right", () => {
  let st = fresh(); assert.equal(share(st), 0); for (const w of WORDS) st = answer(st, w.id, true, 5); assert.equal(share(st), 100);
  st = answer(st, "po", false, 6); assert.ok(share(st) < 95);
});
test("a pour shows every word five times and never the same one twice running", () => {
  const ids = WORDS.slice(0, 8).map((w) => w.id);
  for (let s = 1; s < 60; s++) { const p = pour(ids, dice(s)); assert.equal(p.length, 40); for (const id of ids) assert.equal(p.filter((x) => x.id === id).length, 5); for (let i = 1; i < p.length; i++) assert.notEqual(p[i].id, p[i - 1].id); }
  const p = pour(ids, dice(1)); assert.ok(p.reduce((s, x) => s + x.ms, 0) < 95000); assert.ok(Math.min(...p.map((x) => x.ms)) >= 400, "slower than three changes a second"); assert.deepEqual(poured(ids, true).length, 4);
});
test("questions have one right answer", () => { const roll = dice(4); for (const w of WORDS) { const c = choices(w.id, roll); assert.equal(c.length, 4); assert.equal(c.filter((x) => x === w.id).length, 1); assert.equal(new Set(c.map((x) => wordOf(x).en)).size, 4); } });
test("days, stories and tiles", () => {
  let st = fresh(); assert.equal(nextDay(st), 1); st = finish(st, 1, 50); assert.equal(nextDay(st), 2); assert.equal(finish(st, 1, 60).done[1], 50);
  assert.equal(dayOf(Date.UTC(2026, 11, 25, 3), 300), dayOf(Date.UTC(2026, 11, 24, 12), 300), "ten at night in New York is still the same day");
  assert.ok(saysIt("Kumain ka na ba?", ["Kumain", "ka", "na", "ba"])); assert.ok(!saysIt("Kumain ka na ba?", ["ka", "Kumain", "na", "ba"])); assert.equal(tiles("Sige, kain na tayo!").length, 4);
  const f = flow(DAYS[0].story, 200); assert.ok(f.at(-1).ms > f[0].ms); assert.equal(f.at(-1).line, DAYS[0].story.length - 1);
});
test("broken or strange saved work opens as something usable", () => { for (const x of [null, 3, "x", [], { words: 4, done: null, tally: { pour: "a" } }, { words: { kain: { box: 99, due: "x" }, nope: { box: 1 } } }]) { const st = tidy(x); assert.ok(share(st) >= 0); assert.ok(!st.words.nope); assert.equal(typeof nextDay(st), "number"); } const st = answer(fresh(), "kain", true, 9); assert.deepEqual(tidy(JSON.parse(JSON.stringify(st))), st); });
test("the test of pouring against cards does not speak too early", () => {
  assert.equal(verdict({ pour: [9, 10], plain: [2, 10] }).ready, false); assert.equal(verdict({ pour: [18, 20], plain: [17, 20] }).better, null); assert.equal(verdict({ pour: [38, 40], plain: [20, 40] }).better, "pour");
  let st = answer(fresh(), "kain", true, 1, "plain"); assert.deepEqual(st.tally.plain, [0, 0]); st = answer(st, "kain", true, 2); st = answer(st, "kain", false, 2); assert.deepEqual(st.tally.plain, [1, 1]);
});
test("the shape of a voice: length, height, and silence", () => {
  const rate = 16000, say = (hz, sec, pad = 0.2) => Float32Array.from({ length: rate * (sec + 2 * pad) }, (_, i) => { const t = i / rate - pad; return t < 0 || t > sec ? 0 : 0.4 * Math.sin((Math.PI * t) / sec) * (Math.sin(2 * Math.PI * hz * t) + 0.5 * Math.sin(4 * Math.PI * hz * t)); });
  const a = shape(say(120, 0.8), rate), b = shape(say(230, 1.6), rate); assert.ok(Math.abs(a.seconds - 0.8) < 0.12); assert.ok(a.pitch.filter((p) => p !== null).every((p) => Math.abs(p) < 1), "one note is a flat line for anybody"); assert.ok(b.pitch.filter((p) => p !== null).every((p) => Math.abs(p) < 1));
  assert.match(notice(b, a), /as long/); assert.match(notice(a, a), /close/); const beeps = new Float32Array(rate * 1.2); beeps.set(say(300, 0.2, 0), 0); beeps.set(say(300, 0.2, 0), Math.round(rate * 0.8)); assert.match(notice(shape(beeps, rate), a), /gap/, "two beeps are not praised"); assert.equal(shape(new Float32Array(rate), rate), null); assert.equal(shape(new Float32Array(10), rate), null); assert.equal(trace([0, null, 1], 10, 10, 0, 1), "M0.0 10.0M10.0 0.0");
});
test("every sound the course asks for is in the box", () => {
  const need = [...WORDS.filter((w) => w.day <= 10).flatMap((w) => voicesOf(w.id).map((v) => `w-${w.id}.${v}`)), ...DAYS.filter((d) => d.leg === 1).flatMap((d) => [...d.lines.flatMap((l, i) => lineVoices(d.n, i).map((v) => `${l.id}.${v}`)), ...d.story.map((l) => `${l.id}.${l.who}`)]), ...CLIP.map((l) => `${l.id}.${l.who}`), ...PAIRS.flatMap((p) => Object.keys(VOICES).flatMap((v) => [`p-${p.id}-a.${v}`, `p-${p.id}-b.${v}`]))];
  for (const r of ROOTS) for (const t of TIMES) for (const about of r.to ? ["doer", "thing"] : ["doer"]) assert.ok(Object.keys(CLIPS).some((k) => k.startsWith(`${verbKey(r, t, about)}.`)), verbKey(r, t, about));
  for (const k of need) assert.ok(CLIPS[k] > 0.15, `${k} is missing`);
  for (const k of Object.keys(CLIPS)) assert.ok(existsSync(new URL(`../../public/salin/voice/${k}.mp3`, import.meta.url)), k);
  for (const c of WILD) { assert.ok(existsSync(new URL(`../../public/salin/wild/${c.id}.mp3`, import.meta.url)), c.id); for (const id of c.has) assert.ok(wordOf(id)); assert.ok(c.has.length); }
});
