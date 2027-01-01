import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SETS, UNITS, courseOf, extrasOf, nameOf, saveAs } from "../../lib/materials/catalog.mjs";
import { STATES, COLONIES } from "../../lib/materials/states.mjs";
import { REGIONS, WORLD } from "../../lib/materials/mapwords.mjs";
import { BARS, LANES, SHEETS } from "../../lib/materials/timeline.mjs";
import { PAGES, owed, saved, taxOn } from "../../scripts/materials-simple.mjs";
import { PORTRAITS, grown } from "../../lib/materials/portraits.mjs";
import { PICTURES } from "../../lib/apworld/pictures.mjs";
import { openWith, sealWith } from "../../lib/materials/seal.mjs";
import { buildDeck, mend } from "../../lib/materials/pptx.mjs";
import { CLIP_UNITS, FRAME, clipsOf, clock, playerOf, scriptOf } from "../../lib/materials/clips.mjs";
import vm from "node:vm";
import Pptx from "pptxgenjs";
import JSZip from "jszip";
const DIR = "public/materials", index = JSON.parse(fs.readFileSync("lib/materials/index.json", "utf8")), sets = JSON.parse(fs.readFileSync("lib/materials/sets.json", "utf8"));

test("every unit has its files, and the sizes shown are the real ones", () => {
  assert.deepEqual(Object.keys(index), UNITS.map((u) => u.id));
  for (const u of UNITS) { assert.ok(courseOf(u) && nameOf(u, "packet")); assert.ok(fs.existsSync(`${DIR}/${u.id}.webp`)); const k = index[u.id]; for (const need of ["teacher.pdf", "teacher.docx", "notes.pdf", "plan.pdf"]) assert.ok(k.teach[need], `${u.id} ${need}`); for (const need of ["slides.pdf", "packet.pdf", "packet.docx"]) assert.ok(k.files[need], `${u.id} ${need}`);
    for (const [f, size] of Object.entries(k.files)) assert.equal(fs.statSync(`${DIR}/${u.id}-${f}`).size, size); for (const [f, size] of Object.entries(k.teach)) assert.equal(fs.statSync(`${DIR}/t/${u.id}-${f}.enc`).size, size + 28);
    assert.ok(k.lessons.length >= (u.days ? 4 : 7) && k.lessons.every((l, i) => l.title && l.page <= k.slides && (!i || l.page > k.lessons[i - 1].page))); }
});
test("nothing for teachers lies open", () => {
  for (const f of fs.readdirSync(DIR)) if (/\.(pdf|docx)$/.test(f)) assert.match(f, /-(slides|packet|extra)\.(pdf|docx)$/, f);
  for (const f of fs.readdirSync(`${DIR}/t`)) { assert.match(f, /\.enc$/); const head = fs.readFileSync(`${DIR}/t/${f}`).subarray(0, 4).toString("latin1"); assert.ok(!head.startsWith("%PDF") && !head.startsWith("PK"), f); }
  assert.ok(!/claude\.ai|secret/.test(JSON.stringify(index)));
});
test("a sealed file opens with its key and with no other", async () => {
  const a = crypto.getRandomValues(new Uint8Array(32)), b = crypto.getRandomValues(new Uint8Array(32)), shut = await sealWith(a, new TextEncoder().encode("answers")); assert.equal(new TextDecoder().decode(await openWith(a, shut)), "answers"); await assert.rejects(openWith(b, shut));
});

test("every set has its files and nothing else, and what is for teachers is locked", () => {
  const files = (side) => SETS.flatMap((s) => (s[side] ?? []).flatMap((r) => r.files.map(([f]) => f))), open = files("open"), teach = files("teach");
  assert.equal(new Set(SETS.map((s) => s.id).concat(UNITS.map((u) => u.id))).size, SETS.length + UNITS.length);
  assert.deepEqual(fs.readdirSync(`${DIR}/x`).sort(), [...new Set(open)].sort()); assert.deepEqual(Object.keys(sets.open).sort(), [...new Set(open)].sort()); assert.deepEqual(Object.keys(sets.teach).sort(), [...teach].sort());
  for (const f of open) { assert.doesNotMatch(f, /teacher|answer/); assert.equal(fs.statSync(`${DIR}/x/${f}`).size, sets.open[f]); } for (const f of teach) assert.equal(fs.statSync(`${DIR}/t/x-${f}.enc`).size, sets.teach[f] + 28);
  for (const s of SETS) { assert.ok(courseOf(s) && fs.existsSync(`${DIR}/${s.id}.webp`)); if (s.slides) assert.ok(sets.lessons[s.id].every((l, i, a) => l.page <= s.count && (!i || l.page > a[i - 1].page))); const names = s.open.flatMap((r) => r.files.map(([f]) => saveAs(s, r, f))); assert.equal(new Set(names).size, names.length); }
  assert.equal(extrasOf("apwh-7").length, 6); assert.ok(!fs.readFileSync("content/starters.enc").includes("Listen")); assert.ok(!fs.existsSync("lib/materials/starters"));
});
test("the timeline: every event stands on its own sheet, and never more than three rulers at once", () => {
  for (const [i, [from, to, head, line, pic, cap, lanes]] of SHEETS.entries()) { assert.ok(head && line && cap && PICTURES[pic]?.credit); if (i) assert.equal(from, SHEETS[i - 1][1]); assert.equal(lanes.length, LANES.length); for (const l of lanes) { assert.ok(l.length > 0 && l.length < 5); for (const [y, t] of l) { const n = +String(y).replace("c", ""); assert.ok(n >= from && n <= to, `${y} ${t}`); assert.ok(t.length < 95, t); } } }
  for (let y = 1200; y <= 2001; y++) for (let k = 0; k < LANES.length; k++) assert.ok(BARS.filter((b) => b[0] === k && y >= b[2] && y < b[3]).length <= 3, `${LANES[k][0]} ${y}`);
});
test("the maps: every year has its words, and no state holds two shapes at once", () => {
  for (const [y, head, l] of [...WORLD, ...REGIONS.flatMap((r) => r.sheets)]) { assert.ok(y >= 1200 && y <= 2001 && head && l.length === 3); assert.ok(STATES.some(([, , s]) => s.some(([a, b]) => y >= a && y < b))); }
  for (const r of REGIONS) assert.ok(r.sheets.every((s, i) => !i || s[0] > r.sheets[i - 1][0]), r.id);
  for (const [name, , s] of [...STATES, ...COLONIES]) for (const [a, b] of s) assert.ok(a < b, name);
});
test("the data portraits: twenty, sourced, and their parts add up", () => {
  const of = (id) => [...PORTRAITS.econ, ...PORTRAITS.apwh].find((p) => p.id === id), sum = (id) => of(id).rows.reduce((n, r) => n + r[1], 0);
  assert.equal(PORTRAITS.econ.length, 10); assert.equal(PORTRAITS.apwh.length, 10); for (const p of [...PORTRAITS.econ, ...PORTRAITS.apwh]) assert.ok(p.source.length > 40 && p.after && p.fact && p.ask.includes("?") && p.sub, p.id);
  assert.ok(Math.abs(sum("budget") - 100) < 0.01); assert.ok(Math.abs(sum("debt") - 19.105) < 0.01); assert.ok(Math.abs(sum("trade") - 10702656) < 3); assert.equal(of("war").parts.reduce((n, r) => n + r[1], 0), 60);
  for (const r of of("makers").rows) assert.ok(r.slice(1).reduce((a, b) => a + b) < 100);
  // $100 at the end of each month for 47 years at 7%: 100 * ((1 + .07/12)^564 - 1) / (.07/12)
  assert.ok(Math.abs(grown(18, 65, 0.07) - (100 * ((1 + 0.07 / 12) ** 564 - 1)) / (0.07 / 12)) < 0.01);
});
test("explain it simply: ten whole pages, and the numbers in the pictures are right", () => {
  assert.equal(PAGES.length, 10); for (const p of PAGES) { assert.equal(p.words.length, 4, p.id); assert.ok(p.q.endsWith("?") && p.a && p.note, p.id); for (const s of p.what.split(/[.:]/)) assert.ok(s.trim().split(/\s+/).length <= 24, `${p.id}: long sentence: ${s}`); }
  assert.deepEqual([10000, 11000, 15000].map(taxOn), [1000, 1200, 2000]); assert.deepEqual([1, 10, 20, 40].map((y) => Math.round(saved(y))), [1070, 1967, 3870, 14974]); assert.equal(Math.round(owed(3)), 2040);
  assert.equal(Math.floor(103 / 5.25), 19); assert.equal(103 - 19 * 5.25, 3.25); assert.equal(20 * 5.25, 105); assert.deepEqual([300 / 15, 300 / 20, 60 * 15, 60 * 20], [20, 15, 900, 1200]);
});
test("Google Slides: each deck has one entry for each slide, and the open one gives nothing away", () => {
  for (const u of UNITS) {
    const k = index[u.id]; if (!k.deck) continue;
    const text = fs.readFileSync(`${DIR}/${u.id}-deck.json`, "utf8"), deck = JSON.parse(text);
    assert.equal(deck.slides.length, k.slides, u.id); assert.ok(deck.slides.every((s) => s.items.length && !("notes" in s)), u.id);
    assert.doesNotMatch(text, /answers are on the next slide|next slide has the answers/i, u.id);
    assert.ok(fs.statSync(`${DIR}/t/${u.id}-deck.json.enc`).size > 28, u.id);
    for (const s of deck.slides) if (s.under) assert.ok(fs.existsSync(`${DIR}/deck-bg/${s.under}`), `${u.id} ${s.under}`);
  }
});
test("Google Slides: a bullet survives a bold word, a background is stored once, and the file has no folder entries", async () => {
  const dot = "image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";
  const run = (t, more) => ({ t, s: 40, c: "000000", f: "Montserrat", ...more }), slide = { bg: "FFFFFF", under: "green", items: [{ k: "text", x: 80, y: 80, w: 800, h: 100, paras: [{ runs: [run("Buy "), run("less", { b: 1 }), run(" today")], size: 40, lh: 50, bullet: "•", indent: 40 }] }], notes: "Say it." };
  const zip = await mend(JSZip, await (await buildDeck(Pptx, [slide, slide], async () => dot, { behind: { green: dot } })).write({ outputType: "nodebuffer" }));
  assert.ok(!Object.values(zip.files).some((f) => f.dir)); assert.equal(Object.keys(zip.files).filter((n) => n.startsWith("ppt/media/")).length, 1);
  const xml = await zip.file("ppt/slides/slide2.xml").async("string"), paras = xml.match(/<a:p>.*?<\/a:p>/gs);
  assert.equal(paras.length, 1); assert.equal(paras[0].match(/<a:pPr\b/g).length, 1); assert.match(paras[0], /<a:buChar /); assert.doesNotMatch(paras[0], /<a:buNone/); assert.match(paras[0], /today/);
});
const said = (s) => s.items.flatMap((i) => i.paras ?? []).map((p) => p.runs.map((r) => r.t ?? " ").join("")), deckOf = (id) => JSON.parse(fs.readFileSync(`${DIR}/${id}-deck.json`, "utf8")).slides;
test("every lesson of both classes has one clip, and its slide is the second one of the lesson", () => {
  assert.deepEqual([...CLIP_UNITS].sort(), UNITS.map((u) => u.id).sort());
  for (const u of CLIP_UNITS) {
    const clips = clipsOf(u), lessons = index[u].lessons, slides = deckOf(u); assert.equal(clips.length, lessons.length, u); assert.equal(new Set(clips.flatMap((c) => c.ask)).size, clips.flatMap((c) => c.ask).length);
    clips.forEach((c, i) => {
      const who = `${u} ${c.lesson}`, slide = slides[lessons[i].page], words = said(slide); assert.match(c.id, /^[\w-]{11}$/, who); assert.ok(c.ask.length === 2 || c.ask.length === 3, who); for (const q of c.ask) { assert.match(q, /[?.]$/, who); assert.ok(q.length <= 90, `${who}: ${q}`); } assert.ok(c.title && c.by, who);
      if (c.end) assert.ok(c.end - c.start >= 30 && c.end - c.start <= 240, `${who}: ${c.end - c.start} seconds`);
      for (const w of ["Watch and Listen", "Listen for", ...c.ask.map((q, n) => `${n + 1}. ${q}`), ...(c.end ? [`Start ${clock(c.start)}`, `End ${clock(c.end)}`] : ["Play it all"])]) assert.ok(words.includes(w), `${who}: ${w}`);
      const box = slide.items.find((x) => x.k === "img" && x.a); assert.equal(box.a, c.url, who); assert.deepEqual([box.x, box.y, box.w, box.h], [FRAME.x, FRAME.y, FRAME.w, FRAME.h], who);
      assert.match(playerOf(c), /^https:\/\/www\.youtube-nocookie\.com\/embed\//);
    });
    assert.equal(slides.filter((s) => said(s).includes("Watch and Listen")).length, clips.length, u); assert.ok(!slides.some((s) => said(s).some((w) => /^(Watch|Video):/.test(w))), u);
  }
});
test("the notes packet of every unit has the clip questions of every lesson, without the answers' blue", async () => {
  for (const id of CLIP_UNITS) {
    const xml = await (await JSZip.loadAsync(fs.readFileSync(`${DIR}/${id}-packet.docx`))).file("word/document.xml").async("string");
    const words = xml.replace(/<\/w:p>/g, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " "), clips = clipsOf(id);
    assert.equal(words.split("Watch and Listen").length - 1, clips.length, id);
    for (const c of clips) for (const q of c.ask) assert.ok(words.includes(q), `${id} ${c.lesson}: ${q}`);
    assert.ok(!xml.includes("1450C8"), id);
  }
});

test("the Google Slides script puts each film on its own slide, once", () => {
  for (const u of CLIP_UNITS) {
    const slides = deckOf(u), clips = clipsOf(u), deck = { pageSize: { width: { magnitude: 9144000, unit: "EMU" }, height: { magnitude: 5143500, unit: "EMU" } }, slides: slides.map((s, n) => ({ objectId: `p${n}`, pageElements: s.items.map((i) => (i.paras ? { shape: { text: { textElements: [{}, ...i.paras.flatMap((p) => p.runs.map((r) => ({ textRun: { content: r.t ?? "\n" } })))] } } } : {})) })) };
    let sent = null, log = ""; const world = { SlidesApp: { getActivePresentation: () => ({ getId: () => "deck" }) }, Slides: { Presentations: { get: () => deck, batchUpdate: (b, id) => { assert.equal(id, "deck"); sent = b.requests; } } }, Logger: { log: (t) => { log = t; } } };
    const run = () => { vm.runInNewContext(`${scriptOf(u)}\naddVideos();`, world); sent = sent && JSON.parse(JSON.stringify(sent)); }; run(); const made = sent.filter((r) => r.createVideo).map((r) => r.createVideo), set = sent.filter((r) => r.updateVideoProperties).map((r) => r.updateVideoProperties);
    assert.deepEqual(made.map((m) => [m.id, m.elementProperties.pageObjectId]), clips.map((c, i) => [c.id, `p${index[u].lessons[i].page}`]), u); assert.equal(new Set(made.map((m) => m.objectId)).size, clips.length);
    set.forEach((v, i) => { assert.equal(v.objectId, made[i].objectId); assert.equal(v.videoProperties.start, clips[i].start); assert.equal(v.videoProperties.end, clips[i].end ?? undefined); assert.equal(v.fields, clips[i].end ? "start,end" : "start"); });
    for (const m of made) deck.slides.find((s) => s.objectId === m.elementProperties.pageObjectId).pageElements.push({ video: {} }); sent = null; run(); assert.equal(sent, null); assert.match(log, new RegExp(`^0 videos added, ${clips.length} were`));
  }
});
test("Google Slides: a picture with a link keeps it", async () => {
  const dot = "image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", zip = await JSZip.loadAsync(await (await buildDeck(Pptx, [{ bg: "FFFFFF", items: [{ k: "img", x: 80, y: 196, w: 1180, h: 664, a: "https://www.youtube.com/watch?v=3ez10ADR_gM&t=264s" }], notes: "" }], async () => dot)).write({ outputType: "nodebuffer" }));
  assert.match(await zip.file("ppt/slides/_rels/slide1.xml.rels").async("string"), /youtube\.com\/watch\?v=3ez10ADR_gM&amp;t=264s/); assert.match(await zip.file("ppt/slides/slide1.xml").async("string"), /<a:hlinkClick /);
});

test("in Google Slides, words never run under the picture or table beside them", async () => {
  const { roomFor } = await import("../../lib/materials/pptx.mjs"), at = new URL("../../public/materials/", import.meta.url), { readdirSync, readFileSync } = await import("node:fs");
  for (const f of readdirSync(at).filter((x) => x.endsWith("-deck.json"))) JSON.parse(readFileSync(new URL(f, at), "utf8")).slides.forEach((s, i) => {
    for (const t of s.items.filter((x) => x.k === "text")) for (const o of s.items.filter((x) => x.k === "img" || x.k === "table")) {
      if (o.x < t.x + t.w - 1 || o.y >= t.y + t.h - 4 || o.y + o.h <= t.y + 4) continue;
      const { x, w } = roomFor(t, s.items);
      assert.ok(x + w <= Math.max(o.x, t.x + t.w) + 0.01, `${f} slide ${i + 1}: ${t.paras[0].runs[0].t}`);
    }
  });
});
