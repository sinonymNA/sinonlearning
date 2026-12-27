import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { listener, pieces, real, spans, RATE } from "../../lib/outloud/ear.mjs";
import { BEATS, FIND, TALK, nextAsk, planWalk } from "../../lib/outloud/ask.mjs";
import { compare, count, named, paragraphs, tidy } from "../../lib/outloud/tidy.mjs";
import { cleanBook, docx, emptyBook, lastLines, merge, namesIn, plainText, readDocx, split, wordsOf } from "../../lib/outloud/book.mjs";
import { askPrompt, readAsks, readScene, tidyPrompt } from "../../lib/outloud/chat.mjs";
const dice = (s = 7) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const people = [{ name: "Sarah" }, { name: "Steven" }, { name: "Tom Hartwell", also: "Heart Well" }, { name: "Riggs" }, { name: "Mary" }];

test("taking out ums, stutters and what was taken back, and nothing else", () => {
  assert.equal(tidy("Um, I walk in and, uh, the the room goes quiet."), "I walk in and the room goes quiet.");
  assert.equal(tidy("I close the door. He laughs at me. Scratch that. He looks at his boots."), "I close the door. He looks at his boots.");
  assert.equal(tidy("I close the door. He laughs, scratch that, he looks at his boots."), "I close the door. He looks at his boots.");
  assert.equal(tidy("I sit down. New paragraph. Miss Cathy waves."), "I sit down.\n\nMiss Cathy waves.");
  assert.equal(tidy("Scratch that."), "");
  for (const same of ["He had had enough. I knew that that was it.", "“Hello, Captain! How’s the boat treating you?”", "The hummer hummed. Her umbrella was red.", "No, no. The boat stays here.", "I’d scratch the paint."]) assert.equal(tidy(same), same);
  assert.equal(tidy(`He says, "Don't move," and I don't.`), "He says, “Don’t move,” and I don’t.");
});
test("names are spelled as in the book, and other words are left alone", () => {
  assert.equal(named("Sara asked Stephen about Mary.", people), "Sarah asked Steven about Mary."); assert.equal(named("Mayor Rigs smiled at heart well.", people), "Mayor Riggs smiled at Tom Hartwell.");
  assert.equal(named("Merry Christmas, son. The marry-go-round.", people), "Merry Christmas, son. The marry-go-round."); assert.equal(named("Sara and Sarah", [{ name: "Sara" }, { name: "Sarah" }]), "Sara and Sarah");
});
test("every word a chatbot puts in or leaves out is seen", () => {
  assert.deepEqual(compare("he said come in and i did", "He said, “Come in,” and I did."), { added: [], lost: [], same: 100 });
  const c = compare("The room is quiet and I sit", "The room is eerily quiet and I sit down"); assert.deepEqual(c.added, ["eerily", "down"]); assert.deepEqual(c.lost, []);
  assert.deepEqual(compare("one two three four", "one four").lost, ["two", "three"]);
});
test("a walk keeps its order, its length and the book's own questions first", () => {
  const where = (q) => Object.keys(BEATS).find((k) => BEATS[k].some((x) => x[0] === q));
  for (let s = 1; s < 60; s++) for (const minutes of [10, 20]) {
    const p = planWalk({ minutes, rand: dice(s) }), at = p.list.map((q) => ["start", "see", "want", "talk", "trouble", "feel", "turn"].indexOf(where(q.q))); assert.equal(p.list.length, Math.round(minutes / 1.7) - 1);
    assert.equal(new Set(p.list.map((q) => q.q)).size, p.list.length); assert.equal(at[0], 0); assert.ok(!at.includes(-1)); assert.equal(where(p.end.q), "end");
  }
  const own = Array.from({ length: 8 }, (_, i) => ({ q: `Own ${i}`, nudge: "n" })), p = planWalk({ minutes: 10, own, rand: dice() }); assert.deepEqual(p.list.map((q) => q.q), own.slice(0, 5).map((q) => q.q)); assert.equal(planWalk({ minutes: 1, own, rand: dice() }).list[0].q, "Own 0");
  const first = planWalk({ minutes: 1, kind: "find", who: "Sarah", rand: dice(3) }).list[0].q; assert.notEqual(planWalk({ minutes: 1, kind: "find", who: "Sarah", asked: [first], rand: dice(3) }).list[0].q, first); assert.ok(!/\{/.test(first));
});
test("the clock ends a walk, with a last question and never two", () => {
  const p = planWalk({ minutes: 10, rand: dice() }); assert.equal(nextAsk(p, 0, 0, 10).q, p.list[0].q); assert.equal(nextAsk(p, 2, 560, 10).q, p.end.q); assert.equal(nextAsk(p, 3, 600, 10), null);
  const quick = planWalk({ minutes: 10, rand: dice() }); let n = 0; while (nextAsk(quick, n, n * 5, 10)) n++; assert.equal(n, quick.list.length + quick.more.length + 1);
  const one = planWalk({ minutes: 1, rand: dice() }); assert.ok(nextAsk(one, 0, 0, 1)); assert.equal(nextAsk(one, 1, 9, 1), null);
});
test("questions only ask, once each, in plain words", () => {
  const all = [...Object.values(BEATS).flat(), ...TALK, ...FIND]; assert.ok(all.length > 80); assert.equal(new Set(all.map((q) => q[0])).size, all.length);
  for (const [q, nudge] of all) { assert.ok(q && nudge); assert.ok(count(q) <= 26, q); assert.ok(!/theme|protagonist|narrative|arc\b|motivation/i.test(q + nudge), q); }
});

const sound = (plan) => { const out = []; for (const [sec, loud] of plan) for (let i = 0; i < sec * RATE; i++) out.push(Math.sin(i * 0.09) * loud * (0.6 + 0.4 * Math.sin(i / 900)) + (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.002); return Float32Array.from(out); };
test("a recording is cut where the person paused, and nothing said is dropped", () => {
  const x = sound([[1, 0], [12, 0.2], [1, 0], [12, 0.2], [4, 0], [5, 0.2], [2, 0]]), p = pieces(x); assert.equal(spans(x).length, 3); assert.equal(p.length, 3); assert.ok(p[2].gap > 3); for (const q of p) assert.ok(q.to - q.from < 29);
  const long = pieces(sound([[70, 0.2]])); assert.ok(long.length >= 3 && long.every((q) => q.to - q.from < 29)); assert.ok(long.at(-1).to > 69); assert.deepEqual(pieces(sound([[5, 0]])), []);
});
test("made-up words over silence are not writing", () => { for (const t of ["Thank you for watching!", "[BLANK_AUDIO]", "(wind blowing)", "you", "...", "♪ music ♪"]) assert.equal(real(t), ""); assert.equal(real("Thank you, Miss Cathy."), "Thank you, Miss Cathy."); assert.ok(count(real("I know. " + "the lake the lake the lake the lake the lake the lake")) < 6); });
test("hands free: hears the start and the end of an answer, in a quiet room and in wind", () => {
  for (const wind of [0.002, 0.02]) { const l = listener(), r = dice(5); let end = null, early = null; for (let i = 0; i < 700; i++) { const t = i * 0.05, talk = t > 5 && t < 20 && Math.floor(t * 2) % 7 !== 0, s = l.feed(wind * (0.7 + 0.6 * r()) + (talk ? 0.09 * (0.5 + r()) : 0), t); if (t < 4.9 && s.spoke) early = t; if (s.spoke && s.quiet > 6 && end === null) end = t; } assert.equal(early, null); assert.ok(end > 24 && end < 28, `ended at ${end}`); }
});

const T = "Blue Hill\n\n1\n\nI pull in. Miss Cathy waves.\n\n“Hello, Sarah.”\n\n2\n\nThe plane lands.\n";
test("a pasted manuscript becomes chapters, with every word", () => {
  const s = split(T); assert.equal(s.title, "Blue Hill"); assert.deepEqual(s.chapters.map((c) => c.title), ["Chapter 1", "Chapter 2"]); assert.equal(s.chapters[0].text, "I pull in. Miss Cathy waves.\n\n“Hello, Sarah.”");
  assert.equal(split("Just a start.").chapters[0].title, "Chapter 1"); assert.equal(split("One.\nTwo.\nThree.\nFour.\nFive.\nSix.\nSeven.").chapters[0].text.split("\n\n").length, 7); assert.equal(split("Chapter 3: The Lake\n\nHi there.").chapters[0].title, "Chapter 3: The Lake");
  assert.equal(lastLines("One.\n\nTwo two.\n\nThree.", 3), "Two two.\n\nThree."); assert.deepEqual(namesIn("I saw Cathy and then Cathy left with Ned."), ["Cathy"]);
});
const book = () => ({ ...emptyBook("book1", "Blue Hill", 10), chapters: [{ id: "chap1", at: 5, title: "Chapter 1", text: "One two three.", marks: [] }, { id: "chap2", at: 5, title: "Chapter 2", text: "Four.", marks: [] }] });
test("two devices never lose writing", () => {
  const a = book(), b = structuredClone(a); let n = 0; const id = () => `new${++n}x`; a.at = 30; a.chapters[0] = { ...a.chapters[0], text: "From the phone.", at: 30 }; b.at = 40; b.chapters[0] = { ...b.chapters[0], text: "From the laptop.", at: 40 }; b.chapters.push({ id: "chap3", at: 40, title: "Chapter 3", text: "New.", marks: [] }); a.scenes.push({ id: "scene1", at: 30, answers: [] });
  const m = merge(a, b, 20, id), texts = m.chapters.map((c) => c.text); assert.deepEqual(texts, ["From the laptop.", "From the phone.", "Four.", "New."]); assert.equal(m.scenes.length, 1); assert.deepEqual(merge(b, a, 20, id).chapters.map((c) => c.text), texts);
  assert.equal(merge(a, b, 35, id).chapters.length, 3); const c = { ...b, gone: ["chap2"], chapters: b.chapters.filter((x) => x.id !== "chap2"), at: 50 }; assert.ok(!merge(a, c, 35, id).chapters.some((x) => x.id === "chap2")); assert.deepEqual(merge(m, m, 0, id), m);
});
test("a book from anywhere is rebuilt, and rubbish is refused", () => {
  const b = book(); assert.deepEqual(cleanBook(structuredClone(b)), b); assert.deepEqual(cleanBook(cleanBook(b)), b); for (const bad of [null, 5, {}, { id: "x", title: "A" }, { id: "good1", title: " " }, { id: "../etc", title: "A" }]) assert.equal(cleanBook(bad), null); assert.equal(wordsOf(b), 4); assert.ok(!("evil" in cleanBook({ ...b, evil: 1 })));
});
test("the Word file holds every chapter, and odd letters are safe", async () => {
  const b = book(); b.chapters[1].text = "Salt & <pepper>\n\n“Hi,” she said."; const z = await JSZip.loadAsync(await docx(b, JSZip).generateAsync({ type: "uint8array" })), t = await z.file("word/document.xml").async("string"); assert.ok(t.includes("Salt &amp; &lt;pepper&gt;")); assert.equal(t.match(/Heading1/g).length, 2); assert.ok(plainText(b).includes("“Hi,” she said."));
});
test("a chatbot is told only to ask, and its answer is read however it comes", () => {
  const b = book(), p = askPrompt(b, "the lake"); assert.ok(p.includes("Never write a sentence for my book") && p.includes("One two three.") && p.includes("the lake")); assert.ok(tidyPrompt("abc", people).includes("Do not add a word"));
  const r = readAsks("Sure! Here you go:\n\n**SCENE: The old dock**\n**WHO:** Sarah (the baker)\n1. **Q:** What do you do first?\n   - NUDGE: Your hands?\nQ: Who\nis looking?\n\n### TALK: Steven\nWHO: Steven\nQ: What's in your bag?\n\nNOTICED: Chapter 1 is May.\nNOTICED: none"); assert.equal(r.cards.length, 2); assert.deepEqual(r.cards[0], { title: "The old dock", kind: "scene", who: "Sarah", questions: [{ q: "What do you do first?", nudge: "Your hands?" }, { q: "Who is looking?", nudge: "" }] }); assert.deepEqual(r.noticed, ["Chapter 1 is May."]); assert.deepEqual(readAsks("hello"), { cards: [], noticed: [] });
  assert.equal(readScene("Here's your scene:\n\nI walk in.\n\n“Hi.”"), "I walk in.\n\n“Hi.”"); assert.equal(readScene("Here is where I stood.\nIt rained."), "Here is where I stood.\nIt rained."); assert.equal(paragraphs([{ text: "A.", gap: 0 }, { text: "B.", gap: 1 }, { text: "C.", gap: 4 }]), "A. B.\n\nC.");
});
test("its own Word file can be read again", async () => { const { default: JSZip } = await import("jszip"), z = docx({ ...book(), chapters: [{ id: "chap1", at: 5, title: "Chapter 1", text: "One & two.\n\n“Three,” she said.", marks: [] }] }, JSZip), t = await readDocx(await z.generateAsync({ type: "uint8array" }), JSZip); assert.match(t, /One & two\.\n\n“Three,” she said\./); assert.equal(split(t).chapters.at(-1).text, "One & two.\n\n“Three,” she said."); await assert.rejects(readDocx(new Uint8Array([1, 2, 3]), JSZip)); });
