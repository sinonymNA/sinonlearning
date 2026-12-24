// Movy: storyboard rules, script drafting, editing and maps.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { geoArea } from "d3-geo";
import { feature, mesh } from "topojson-client";
import { prepare, simplifyFor } from "../../src/studio/lod.ts";
import { aspects, blankScene, effects, enters, exits, iconNames, marks, motions, newLayer, parseStoryboard, readStoryboard, versusLayouts, sceneStarts, totalFrames, transitions, withAspect } from "../../src/studio/schema.ts";
import { demoStoryboard } from "../../src/studio/demo.ts";
import { writeCaptions } from "../../src/studio/strips.ts";
import { captionAt, captionChunks, captionWords, drawnTo, metricAt, starred, unstar } from "../../src/studio/text.ts";
import { copyScene, withLook, insertScenes, moveLayer, moveScene, popIt, removeScene, sceneAt, splitScene } from "../../src/studio/actions.ts";
import { cityNear, placesIn, searchPlaces } from "../../src/studio/places.ts";
import { readingTime, scriptToScenes } from "../../src/studio/script.ts";
import { layoutPrompt, partnerPrompt, planFor, promptExample } from "../../src/studio/prompt.ts";
import { cuesFor, diveTimes, photoTimes, versusTimes } from "../../src/studio/sound.ts";
import { readAnswer } from "../../src/studio/mend.ts";
import { boardFrom, templates } from "../../src/studio/templates.ts";
import { clearBackground } from "../../src/studio/cutout.ts";
import { close, edgeOf, fillLoop, hints, lift } from "../../src/studio/lift.ts";
import { pictureOf, searchRows } from "../../src/studio/museum.ts";
import { cutoutOf, pack, packGroups, packUrl } from "../../src/studio/pack.ts";
import { area, even, outline } from "../../src/studio/snip.ts";
import { notesFor } from "../../src/studio/notes.ts";
import { fontPairs, themes } from "../../src/studio/themes.ts";
import { comparable, fitLine, fitSize, isNote, linesOf, metricParts, spoken, todoIn, widthOf } from "../../src/studio/type.ts";
import { metrics } from "../../src/studio/metrics.ts";
import { beats, storyFrom } from "../../src/studio/story.ts";
import { creditsOf } from "../../src/studio/credits.ts";

const world50 = JSON.parse(readFileSync(new URL("../../node_modules/world-atlas/countries-50m.json", import.meta.url)));
const types = ["title", "map", "framedClip", "dataCallout", "quote", "timeline", "versus", "canvas", "dive", "photos"];
const inPublic = (path) => existsSync(new URL("../../public" + path, import.meta.url));
const countries = [
  { name: "Japan", center: [138, 37], zoom: 6 }, { name: "Turkey", center: [35, 39], zoom: 6 }, { name: "Netherlands", center: [5.6, 52.2], zoom: 12 },
  { name: "United Kingdom", center: [-1.9, 52.9], zoom: 8 }, { name: "Mali", center: [-3.5, 17.3], zoom: 5 },
];

test("the demo episode survives a round trip and uses only files that exist", () => {
  const res = parseStoryboard(JSON.parse(JSON.stringify(demoStoryboard)));
  assert.ok(res.ok);
  assert.deepEqual(res.storyboard, demoStoryboard);
  assert.ok(new Set(demoStoryboard.scenes.map((s) => s.type)).size >= 6);
  for (const [, path] of JSON.stringify(demoStoryboard).matchAll(/"(\/studio\/[^"]+)"/g)) assert.ok(inPublic(path), path);
});

test("a minimal pasted script gets defaults, ids and dimensions", () => {
  const text = (width) =>
    `Here you go:\n\`\`\`json\n{"meta":{"aspectRatio":"9:16"${width}},"scenes":[{"type":"map","durationInSeconds":4,"focusCoords":[1,2]},{"id":"a","type":"dataCallout","durationInSeconds":2,"headline":"x","metric":42},{"id":"a","type":"framedClip","durationInSeconds":2}]}\n\`\`\`\nEnjoy!`;
  // A width out of range is reported rather than silently changed.
  assert.equal(readStoryboard(text(',"width":5000')).ok, false);
  const ok = readStoryboard(text(""));
  assert.ok(ok.ok);
  const { meta, scenes } = ok.storyboard;
  assert.deepEqual([meta.width, meta.height, meta.fps], [1080, 1920, 30]);
  assert.equal(new Set(scenes.map((s) => s.id)).size, 3);
  assert.equal(scenes[1].metric, "42");
  assert.equal(scenes[2].muted, true);
  assert.deepEqual(scenes[0].layers, []);
  assert.deepEqual(sceneStarts(ok.storyboard), [0, 120, 180]);
  assert.equal(totalFrames(ok.storyboard), 240);
});

test("episodes from the first version still open", () => {
  const res = parseStoryboard({
    meta: { title: "Old", landStyle: "parchment", showCaptions: false, aspectRatio: "16:9", fps: 30, width: 1920, height: 1080 },
    scenes: [
      { id: "m", type: "map", durationInSeconds: 6, narrationText: "x", projection: "orthographic", focusCoords: [135.5, 34.7], zoom: 14, headline: "Osaka", pins: [{ label: "Dojima", coords: [135.49, 34.69], color: "#F59E0B" }], routes: [{ from: [139.7, 35.7], to: [135.5, 34.7] }] },
      { id: "c", type: "framedClip", durationInSeconds: 5, mediaUrl: "/studio/rice-ticket.svg", frameStyle: "vintageTV", caption: "a", sourceLabel: "b", highlightQuote: "c", fit: "contain", muted: true },
      { id: "d", type: "dataCallout", durationInSeconds: 5, headline: "h", metric: "1730", chartPoints: [1, 2, 3], accentColor: "#10B981" },
    ],
  });
  assert.ok(res.ok, res.errors?.join());
  assert.equal(res.storyboard.meta.captions, "off");
  assert.equal(res.storyboard.scenes[0].pins[0].label, "Dojima");
});

test("mistakes are named by path", () => {
  const bad = parseStoryboard({ scenes: [{ type: "map", durationInSeconds: 4, focusCoords: [500, 0] }] });
  assert.equal(bad.ok, false);
  assert.match(bad.errors[0], /^scenes\.0\.focusCoords\.0: /);
  assert.match(readStoryboard("{nope").errors[0], /^Not valid JSON/);
  assert.equal(parseStoryboard({ scenes: [] }).ok, false);
});

test("new scenes, layers and templates are valid, and aspect changes keep the content", () => {
  for (const t of types) assert.ok(parseStoryboard({ scenes: [blankScene(t)] }).ok, t);
  for (const k of ["image", "text", "mark", "icon"]) assert.equal(newLayer(k).kind, k);
  for (const shape of marks) assert.equal(newLayer("mark", { shape }).shape, shape);
  for (const icon of iconNames) assert.equal(newLayer("icon", { icon }).icon, icon);
  for (const enter of enters) assert.equal(newLayer("text", { enter }).enter, enter);
  for (const t of templates) assert.ok(boardFrom(t.name, t.scenes()).scenes.length >= 5, t.id);
  for (const a of Object.keys(aspects)) {
    const other = withAspect(demoStoryboard, a);
    assert.deepEqual([other.meta.width, other.meta.height], aspects[a]);
    assert.deepEqual(other.scenes, demoStoryboard.scenes);
    assert.deepEqual(withAspect(other, "16:9"), demoStoryboard);
  }
});

test("text stays readable in every theme", () => {
  const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
  for (const t of Object.values(themes)) {
    assert.ok(contrast(t.ink, t.bg) >= 7, t.name + " ink");
    assert.ok(contrast(t.muted, t.bg) >= 4.5, t.name + " muted");
    assert.ok(contrast(t.onCard, t.card) >= 7, t.name + " card");
    assert.ok(contrast(t.onAccent, t.accent) >= 3, t.name + " accent label"); // only ever large type
    assert.ok(contrast(t.bright ?? t.accent, t.bg) >= 3, t.name + " accent lettering");
  }
  assert.ok(Object.keys(fontPairs).length >= 5);
});

test("every font is on disk with its licence, and can be used on any text", () => {
  const css = readFileSync(new URL("../../app/studio/fonts.css", import.meta.url), "utf8");
  for (const [id, f] of Object.entries(fontPairs)) {
    const family = /"([^"]+)"/.exec(f.display)[1];
    const files = [...css.matchAll(new RegExp(`font-family:"${family}";font-weight:([^;]+);.*?url\\("([^"]+)"\\)`, "g"))];
    assert.ok(files.length, family);
    for (const [, weight, file] of files) {
      const [lo, hi = lo] = weight.split(" ").map(Number);
      assert.ok(lo <= f.weight && f.weight <= hi, `${id} weight`);
      assert.ok(inPublic(file), file);
      assert.ok(inPublic(file.replace(/([a-z]+)-latin.*$/, "LICENSE-$1.txt")), `${id} licence`);
    }
    assert.equal(newLayer("text", { font: id }).font, id);
  }
});

test("a dive always leaves its clip time to play", () => {
  for (const screen of ["tv", "computer", "cinema", "painting"])
    for (const ending of ["stay", "back", "off"])
      for (const durationInSeconds of [1, 1.5, 3, 9, 40])
        for (const diveAt of [0.6, 1.6, 20]) {
          const s = blankScene("dive", { screen, ending, durationInSeconds, diveAt });
          const d = diveTimes(s);
          assert.ok(0 < d.on && d.on < d.go && d.go < d.arrive && d.arrive < d.clear && d.clear < d.leave, JSON.stringify([screen, durationInSeconds, d]));
          assert.ok(d.clear <= durationInSeconds * 0.6 + 1e-9);
          assert.ok(d.leave <= durationInSeconds + 1e-9);
          for (const c of cuesFor(s, "cut")) assert.ok(c.at >= 0 && c.at < durationInSeconds && inPublic(`/studio/sfx/${c.sound}.wav`), c.sound);
        }
  // Cut after the way in, the rest is just the clip, carrying on where it was.
  const dive = blankScene("dive", { mediaUrl: "/a.mp4", mediaType: "video", startFromSeconds: 4, speed: 2, muted: false, ending: "off", durationInSeconds: 12 });
  const [a, b] = splitScene(boardFrom("x", [dive]), dive.id, 8).scenes;
  assert.deepEqual([a.type, a.ending, b.type, b.frameStyle, b.mediaUrl, b.muted], ["dive", "stay", "framedClip", "fullBleed", "/a.mp4", false]);
  assert.ok(Math.abs(b.startFromSeconds - (4 + (8 - diveTimes(dive).clear) * 2)) < 1e-6);
});

test("photo scenes show every picture before they end, and split between pictures", () => {
  for (const n of [1, 2, 7, 12]) for (const t of photoTimes({ ...blankScene("photos"), durationInSeconds: 8, items: Array.from({ length: n }, () => ({ mediaUrl: "/a.jpg", caption: "" })) })) assert.ok(t < 8 - 0.5);
  const s = blankScene("photos", { items: ["a", "b", "c", "d"].map((x) => ({ mediaUrl: `/${x}.png` })) });
  const halves = splitScene(boardFrom("x", [s]), s.id, 4).scenes;
  assert.deepEqual(halves.map((h) => h.items.map((i) => i.mediaUrl)), [["/a.png", "/b.png"], ["/c.png", "/d.png"]]);
  assert.equal(parseStoryboard({ scenes: [{ type: "photos", durationInSeconds: 4, items: Array(13).fill({ mediaUrl: "" }) }] }).ok, false);
});

test("every animation, effect and transition is accepted and its sound exists", () => {
  for (const enter of enters) for (const exit of exits) {
    const s = blankScene("canvas", { effects: [...effects], layers: [newLayer("text", { enter, exit, start: 1, end: 3 })] });
    for (const c of cuesFor(s, "cut")) assert.ok(inPublic(`/studio/sfx/${c.sound}.wav`), c.sound);
  }
  for (const motion of motions) assert.equal(newLayer("icon", { motion }).motion, motion);
  for (const t of transitions) for (const c of cuesFor(blankScene("canvas"), t)) assert.ok(inPublic(`/studio/sfx/${c.sound}.wav`), t);
});

test("the coach catches a weak draft and leaves a good one alone", () => {
  const kinds = (scenes) => notesFor(boardFrom("x", scenes)).map((n) => n.kind);
  const weak = notesFor(boardFrom("x", [
    blankScene("title", { durationInSeconds: 8, narrationText: "In this video we will look at rice." }),
    blankScene("framedClip"), blankScene("framedClip"), blankScene("framedClip"),
    blankScene("dataCallout", { chartPoints: [1, 2], durationInSeconds: 3, narrationText: "word ".repeat(40) }),
    blankScene("quote", { speaker: "" }),
  ]));
  assert.deepEqual([...new Set(weak.map((n) => n.kind))], ["Hook", "Missing", "Pace", "Proof", "Variety"]);
  assert.equal(weak.filter((n) => n.kind === "Missing").length, 3);
  assert.equal(weak.filter((n) => /in a row/.test(n.text)).length, 1);
  assert.deepEqual(kinds([blankScene("title", { durationInSeconds: 3, title: "Why did they sell rice nobody had?" })]), []);
  assert.deepEqual(notesFor(demoStoryboard), []); // the example practises what the coach preaches
});

test("a script that mentions television or film gets a screen to dive into", () => {
  const { scenes } = scriptToScenes("Everything changed.\n\nMillions watched it live on television that night.\n\nNewsreel cameras rolled again.", countries);
  assert.deepEqual(scenes.map((s) => [s.type, s.screen]), [["title", undefined], ["dive", "tv"], ["framedClip", undefined]]);
});

test("captions keep every word, fit the line and cover the whole scene", () => {
  for (const s of demoStoryboard.scenes.filter((x) => x.narrationText))
    for (const max of [46, 72]) {
      const chunks = captionChunks(s.narrationText, max);
      assert.equal(chunks.join(" "), s.narrationText);
      for (const c of chunks) assert.ok(c.length <= max, c);
      if (chunks.length > 1) for (const c of chunks) assert.ok(c.length > 12, "stray words: " + c);
      assert.equal(captionAt(s.narrationText, max, 0), chunks[0]);
      assert.equal(captionAt(s.narrationText, max, 0.999), chunks.at(-1));
      const words = captionWords(s.narrationText, max).flat();
      assert.equal(words.map((w) => w.text).join(" "), s.narrationText);
      assert.equal(words[0].from, 0);
      assert.ok(Math.abs(words.at(-1).to - 1) < 1e-9);
      words.forEach((w, i) => assert.ok(w.to > w.from && (!i || Math.abs(w.from - words[i - 1].to) < 1e-9)));
    }
  assert.deepEqual(captionChunks("", 40), []);
  assert.equal(captionAt("", 40, 0.5), "");
});

test("subtitles are numbered, in order and timed", () => {
  const scene = (seconds, narrationText) => blankScene("canvas", { durationInSeconds: seconds, narrationText, voiceUrl: "media:x", voiceSeconds: seconds });
  const out = writeCaptions({ meta: {}, scenes: [scene(3, "First line."), ...Array.from({ length: 30 }, () => scene(120, "")), scene(61.5, ""), scene(2, "Second line.")] }, "srt");
  assert.match(out, /^1\n00:00:00,000 --> 00:00:03,000\nFirst line\.\n\n2\n01:01:04,500 --> 01:01:06,500\nSecond line\./);
});

test("starred words are marked and can be unmarked", () => {
  assert.deepEqual(starred("They *did not* exist").map((x) => [x.text.trim(), x.star]), [["They", false], ["did not", true], ["exist", false]]);
  assert.equal(unstar("a *b* c"), "a b c");
});

test("places are found by old and new names, and only when they are meant", () => {
  assert.equal(searchPlaces("osaka", countries)[0].name, "Osaka");
  assert.equal(searchPlaces("britain", countries)[0].country, "United Kingdom");
  assert.deepEqual(searchPlaces("zzzz", countries), []);
  assert.deepEqual(placesIn("Ships left Constantinople for Amsterdam.", countries).map((p) => p.name), ["Constantinople", "Amsterdam"]);
  assert.deepEqual(placesIn("They ate a turkey on the way.", countries), []);
  assert.equal(cityNear([135.6, 34.6], 1)?.name, "Osaka");
  assert.equal(cityNear([-150, -50], 1), null);
});

test("a plain script becomes a varied storyboard that keeps every word", () => {
  const script = `# The tulip craze

In 1637 one tulip bulb in Amsterdam could cost as much as a house.

The flowers came to the Netherlands from Constantinople.

At the top of the craze, prices had risen 1,100% in a month.

"Who would pay for a flower he has never seen?" - A pamphlet writer

1634: Traders arrive
1636: Prices soar
1637: The crash

Then, one cold morning, nobody came to bid.`;
  const { title, scenes } = scriptToScenes(script, countries);
  assert.equal(title, "The tulip craze");
  assert.ok(parseStoryboard({ scenes }).ok);
  for (const t of ["title", "map", "dataCallout", "quote", "timeline"]) assert.ok(scenes.some((s) => s.type === t), t);
  const map = scenes.find((s) => s.type === "map" && s.pins.some((p) => p.label === "Constantinople"));
  assert.ok(map);
  assert.equal(scenes.find((s) => s.type === "dataCallout").metric, "1,100%");
  assert.equal(scenes.find((s) => s.type === "timeline").events.length, 3);
  assert.match(scenes.find((s) => s.type === "quote").speaker, /pamphlet writer/i);
  const said = scenes.map((s) => s.narrationText + JSON.stringify(s)).join(" ");
  for (const w of ["house", "flowers", "nobody came to bid"]) assert.ok(said.includes(w), w);
  for (const s of scenes) assert.ok(s.durationInSeconds >= Math.min(3, readingTime(s.narrationText)), s.type);
  assert.deepEqual(scriptToScenes("  \n ", countries).scenes, []);
});

test("the chatbot prompt shows a storyboard this page can open", () => {
  const res = parseStoryboard(readAnswer(JSON.stringify(promptExample)).storyboard);
  assert.ok(res.ok, res.errors?.join());
  // The chatbot teaches, asks and tidies, and leaves the telling to the teller.
  assert.ok(partnerPrompt("Silk Road").includes("Silk Road"));
  assert.ok(/source/i.test(partnerPrompt("Silk Road")));
  // It is briefed for a video of the length asked for.
  const half = partnerPrompt("Silk Road", 0.5), ten = partnerPrompt("Silk Road", 10);
  assert.ok(half.includes("30 seconds") && half.includes("one main idea") && half.includes("about 80 words"));
  assert.ok(ten.includes("10 minutes") && ten.includes("about 1560 words") && ten.includes("in parts"));
  for (const p of [half, ten]) { assert.ok(/chapter/.test(p) && /My telling is the script/.test(p) && /Never invent/.test(p) && !/undefined|NaN/.test(p)); }
  for (let m = 0.5; m <= 20; m += 0.5) { const p = planFor(m); assert.ok(p.chapter >= 1000 && p.chapter <= 4000 && p.ideas >= 1 && p.words > 0); }
  // The layout prompt carries the script whole.
  assert.ok(layoutPrompt("My own words.").includes("My own words."));
  for (const l of versusLayouts) assert.ok(layoutPrompt("x").includes(l), l);
});

const board = (input) => {
  const res = parseStoryboard({ ...input, scenes: input.scenes.map((x) => ({ durationInSeconds: 4, headline: "h", ...x })) });
  assert.ok(res.ok, res.errors?.join());
  return res.storyboard;
};

test("type is measured, fits its box and breaks evenly in every font", () => {
  const texts = ["Industrialization transformed Constantinople", "Antidisestablishmentarianism", "The man who sold the Eiffel Tower", "Café Zürich, 1925", "$1,250,000,000"];
  for (const [id, f] of Object.entries(fontPairs)) {
    assert.ok(metrics[/"([^"]+)"/.exec(f.display)[1]], `${id} is measured: run scripts/studio-metrics.mjs`);
    for (const text of texts)
      for (const [w, h, max] of [[920, 500, 190], [440, 160, 88], [260, 90, 80]]) {
        const size = fitSize(text, f, w, h, max), words = text.split(" "), lines = linesOf(text, f, w, size);
        assert.deepEqual(lines.flat(), words.map((_, i) => i), "no word is lost");
        for (const l of lines) assert.ok(widthOf(l.map((i) => words[i]).join(" "), f, size) <= w, `${id}: ${text} at ${w}`);
        assert.ok(size <= max);
        assert.ok(widthOf(text, f, fitLine(text, f, w, max)) <= w);
      }
  }
  // Even lines: the last is not one stray word.
  const f = fontPairs.gallery, title = "The man who sold the famous tower", lines = linesOf(title, f, 1100, 160);
  assert.ok(lines.length > 1 && lines.at(-1).length > 1);
  assert.deepEqual(metricParts("7,300 tons"), ["7,300", "tons"]);
  assert.deepEqual(metricParts("95%"), ["95%", undefined]);
});

test("notes to self are never printed, and the coach passes them on", () => {
  assert.ok(isNote("Suggested picture: a silver coin"));
  assert.ok(!isNote("He added: nobody came"));
  assert.equal(spoken("Find: a silver coin"), "");
  assert.equal(spoken("Weight of the tower; verify exact figure"), "Weight of the tower");
  assert.equal(spoken("The bank was in Philadelphia."), "The bank was in Philadelphia.");
  assert.ok(todoIn("Weight of the tower; verify exact figure"));
  const sb = board({ meta: { title: "x" }, scenes: [{ type: "dataCallout", durationInSeconds: 4, metric: "7", sublabel: "Tons (verify exact figure)" }] });
  assert.ok(notesFor(sb).some((n) => n.kind === "Proof"));
});

test("a look brings its own type, and changing back keeps a chosen font", () => {
  const sb = withLook(board({ meta: { title: "x", theme: "atlas", fonts: "western" }, scenes: [{ type: "title", title: "x" }] }), "museum");
  assert.deepEqual([sb.meta.theme, sb.meta.fonts], ["museum", "gallery"]);
  assert.equal(withLook(sb, "atlas").meta.fonts, "chunky");
  assert.equal(withLook({ ...sb, meta: { ...sb.meta, fonts: "western" } }, "atlas").meta.fonts, "western");
  for (const w of ["journal", "museum"]) for (const s of ["wide", "tall", "square"]) assert.ok(inPublic(`/studio/worlds/${w}-${s}.webp`));
});

test("the story builder keeps every word, in order", () => {
  const a = Object.fromEntries(beats.map((b) => [b.id, b.example]));
  assert.equal(storyFrom(a).split("\n\n").length, beats.length);
  assert.equal(storyFrom({ point: " Last. ", hook: "First.", turn: "  " }), "First.\n\nLast.");
});

test("credits list each picture once and follow the episode", () => {
  const url = packUrl(pack[0].id ?? pack[0].name), sb = board({ meta: { title: "x" }, scenes: [{ type: "framedClip", mediaUrl: url }, { type: "framedClip", mediaUrl: url }, { type: "map", focusCoords: [2, 48] }] });
  const c = creditsOf(sb);
  assert.equal(new Set(c).size, c.length);
  assert.ok(c.some((x) => /Natural Earth/.test(x)));
  assert.ok(blankScene("credits").people);
  // The card stays last when more scenes are added.
  const signed = insertScenes(sb, null, [blankScene("credits")]), more = insertScenes(signed, signed.scenes.at(-1).id, [blankScene("quote")]);
  assert.deepEqual(more.scenes.slice(-2).map((s) => s.type), ["quote", "credits"]);
});

test("versus: old scenes stay split, and only like is drawn against like", () => {
  const old = board({ meta: { title: "x" }, scenes: [{ type: "versus", left: { label: "a" }, right: { label: "b" } }] }).scenes[0];
  assert.equal(old.layout, "split");
  assert.deepEqual(comparable("22 million", "9 million"), [22e6, 9e6]);
  assert.deepEqual(comparable("$4.2 billion", "$900 million"), [4.2e9, 9e8]);
  assert.deepEqual(comparable("1 ship", "40 ships"), [1, 40]);
  for (const [a, b] of [["7,300 tons", "$20,000"], ["Army", "Navy"], [undefined, "3"], ["-3", "3"], ["0", "0"]]) assert.equal(comparable(a, b), null, `${a} against ${b}`);
  for (const layout of versusLayouts)
    for (const durationInSeconds of [2, 6, 12]) {
      const s = { ...old, layout, durationInSeconds, rows: Array.from({ length: 5 }, () => ({ label: "x", left: "1", right: "2" })) };
      for (const c of cuesFor(s, "cut")) {
        assert.ok(inPublic(`/studio/sfx/${c.sound}.wav`), c.sound);
        assert.ok(c.at >= 0 && c.at < durationInSeconds, `${layout} ${c.sound} at ${c.at} of ${durationInSeconds}`);
      }
      assert.ok(versusTimes(s).truth < durationInSeconds);
    }
  const about = (more) => notesFor(board({ meta: { title: "x" }, scenes: [{ type: "versus", durationInSeconds: 7, left: { label: "a", value: "3 tons" }, right: { label: "b", value: "$4" }, ...more }] })).map((n) => n.text).join(" ");
  assert.match(about({ layout: "bars" }), /drawn to scale/);
  assert.match(about({ layout: "reveal" }), /two pictures/);
  assert.match(about({ layout: "tape" }), /no rows/);
  assert.match(about({ layout: "pair" }), /Nothing new/);
  assert.doesNotMatch(about({ layout: "myth" }), /Nothing new/);
});

test("every sound effect exists and plays inside its scene", () => {
  for (const s of demoStoryboard.scenes)
    for (const t of ["cut", "wipe", "paper", "zoom"])
      for (const c of cuesFor(s, t)) {
        assert.ok(inPublic(`/studio/sfx/${c.sound}.wav`), c.sound);
        assert.ok(c.at >= 0 && c.at < s.durationInSeconds, `${s.id} ${c.sound} at ${c.at}`);
        assert.ok(c.volume > 0 && c.volume <= 1);
      }
});

test("scenes and layers can be inserted, moved, copied and removed", () => {
  const sb = boardFrom("t", ["title", "map", "quote"].map((t) => blankScene(t, { id: t })));
  const ids = (x) => x.scenes.map((s) => s.id);
  assert.deepEqual(ids(moveScene(sb, "title", 2)), ["map", "title", "quote"]); // dropped before the quote
  assert.deepEqual(ids(moveScene(sb, "quote", 0)), ["quote", "title", "map"]);
  assert.deepEqual(ids(moveScene(sb, "map", 1)), ids(sb));
  assert.deepEqual(ids(insertScenes(sb, "title", [blankScene("canvas", { id: "new" })])), ["title", "new", "map", "quote"]);
  assert.equal(removeScene(removeScene(removeScene(sb, "map"), "title"), "quote").scenes.length, 1);
  const withLayers = { ...sb, scenes: [{ ...sb.scenes[0], layers: [newLayer("icon", { id: "a" }), newLayer("icon", { id: "b" })] }] };
  assert.deepEqual(moveLayer(withLayers, "title", "a", 1).scenes[0].layers.map((l) => l.id), ["b", "a"]);
  assert.deepEqual(moveLayer(withLayers, "title", "a", -1), withLayers);
  const copy = copyScene(withLayers.scenes[0]);
  assert.ok(copy.id !== "title" && copy.layers.every((l) => l.id !== "a" && l.id !== "b"));
  assert.deepEqual(sceneAt(sb, 0).index, 0);
  assert.equal(sceneAt(sb, totalFrames(sb) - 1).index, 2);
});

test("splitting a scene keeps its length, words, clip and layers in step", () => {
  const scene = blankScene("framedClip", {
    id: "c", durationInSeconds: 8, startFromSeconds: 2, speed: 2, narrationText: "One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen.",
    layers: [newLayer("text", { id: "early", start: 1, end: 2 }), newLayer("text", { id: "both", start: 1 }), newLayer("text", { id: "late", start: 6 })],
  });
  const out = splitScene(boardFrom("t", [scene]), "c", 3);
  const [a, b] = out.scenes;
  assert.ok(parseStoryboard(out).ok);
  assert.deepEqual([a.durationInSeconds, b.durationInSeconds], [3, 5]);
  assert.equal(b.startFromSeconds, 8); // 3 s at double speed
  assert.equal(`${a.narrationText} ${b.narrationText}`, scene.narrationText);
  assert.deepEqual(a.layers.map((l) => l.id), ["early", "both"]);
  assert.deepEqual(b.layers.map((l) => l.start), [0, 3]);
  const sb = boardFrom("t", [scene]);
  assert.equal(splitScene(sb, "c", 0.4), sb); // too close to the edge
});

test("cutting out clears the background and leaves the subject, holes included", () => {
  const n = 40, px = new Uint8ClampedArray(n * n * 4);
  const at = (x, y) => (y * n + x) * 4;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const inside = x >= 10 && x < 30 && y >= 10 && y < 30, hole = x >= 18 && x < 22 && y >= 18 && y < 22;
      px.set(inside && !hole ? [180, 40, 30, 255] : [245 - (x % 4), 244, 240, 255], at(x, y));
    }
  const cleared = clearBackground(px, n, n, 28);
  assert.ok(Math.abs(cleared - 0.75) < 0.01, String(cleared));
  assert.equal(px[at(2, 2) + 3], 0);
  assert.equal(px[at(15, 15) + 3], 255);
  assert.equal(px[at(20, 20) + 3], 255); // white inside the subject stays
});

test("metrics count up in their own format and end exactly as written", () => {
  assert.equal(metricAt("$4.2 billion", 0.5), "$2.1 billion");
  assert.equal(metricAt("1,250,000", 0.5), "625,000");
  assert.equal(metricAt("1730", 0), "1630");
  assert.equal(metricAt("$1730", 0), "$0");
  assert.equal(metricAt("38%", 1), "38%");
  assert.equal(metricAt("No number", 0.2), "No number");
});

test("chart shading keeps step with the line", () => {
  const line = [[0, 0], [3, 4], [6, 4]]; // lengths 5 and 3
  assert.equal(drawnTo(line, 0), 0);
  assert.equal(drawnTo(line, 5 / 8), 3);
  assert.equal(drawnTo(line, 2.5 / 8), 1.5);
  assert.equal(drawnTo(line, 1), 6);
});

// Point in polygon, on lon/lat, for land that does not cross the antimeridian.
const inside = ([x, y], rings) =>
  rings.reduce((odd, r) => {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [ax, ay] = r[i], [bx, by] = r[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
    }
    return odd;
  }, false);

test("map detail is thinned to the shot without moving coasts or flooding the globe", () => {
  const land = feature(world50, world50.objects.land).features[0].geometry;
  const prepared = prepare(land, mesh(world50, world50.objects.countries, (a, b) => a !== b));
  const count = (m) => m.coordinates.flat().reduce((n, r) => n + r.length, 0);
  const full = count(land);
  // Known places, land or sea, near each shot.
  const shots = [
    { center: [135.5, 34.7], radius: 0.12, land: [[135.8, 34.5], [138, 36]], sea: [[135, 32], [134, 37.5]] },
    { center: [-87.6, 41.9], radius: 0.3, land: [[-90, 40], [-80, 38]], sea: [[-70, 38], [-90, 27]] },
    { center: [10, 50], radius: 0.4, land: [[10, 50], [2.3, 48.8]], sea: [[-6, 46], [3, 56]] },
  ];
  for (const s of shots) {
    const out = simplifyFor(prepared, { ...s, pixel: s.radius / 1100, flat: false });
    assert.ok(count(out.land) < full * 0.25, `${count(out.land)} of ${full} points`);
    const at = (p) => out.land.coordinates.some((poly) => inside(p, poly));
    for (const p of s.land) assert.ok(at(p), "land at " + p);
    for (const p of s.sea) assert.ok(!at(p), "sea at " + p);
  }
  // Every kept outline still winds the right way at every zoom: one that is
  // turned inside out covers nearly the whole globe.
  for (const pixel of [0.0001, 0.001, 0.003, 0.01])
    for (const flat of [true, false]) {
      const out = simplifyFor(prepared, { center: [20, 20], radius: Math.PI, pixel, flat });
      for (const polygon of out.land.coordinates) assert.ok(geoArea({ type: "Polygon", coordinates: polygon }) < 2 * Math.PI);
    }
});

test("Pop it adds a circle, varies its colour and leaves other scenes alone", () => {
  const cut = (id, more) => newLayer("image", { id, mediaUrl: "/a.webp", aspect: 0.5, w: 0.1, ...more });
  assert.deepEqual([cut("x").halo, cut("x").sparks], ["none", false]); // older episodes look as they did
  const sb = boardFrom("t", [blankScene("title", { id: "a", layers: [cut("1"), cut("2"), newLayer("text", { id: "w" })] })]);
  const one = popIt(sb, "a", "1"), [l] = one.scenes[0].layers;
  assert.deepEqual([l.halo, l.sparks, l.enter, l.motion], ["gold", true, "pop", "stopMotion"]);
  assert.ok(l.w > 0.15 && l.w < 0.2, `large enough to look at: ${l.w}`);
  assert.equal(popIt(one, "a", "2").scenes[0].layers[1].halo, "red"); // not its neighbour's colour
  assert.equal(popIt(one, "a", "1").scenes[0].layers[0].halo, "red"); // again: the next colour, nothing else
  assert.equal(popIt(sb, "a", "w"), sb);
  assert.ok(parseStoryboard(one).ok);
  for (const c of ["lime", "red", "gold", "blue", "pink", "white"]) assert.ok(inPublic(`/studio/halo/${c}.webp`), c);
});

test("every ready-made cut-out is there, small, and credited", () => {
  assert.ok(pack.length >= 40);
  assert.equal(new Set(pack.map((c) => c.id)).size, pack.length);
  for (const c of pack) {
    assert.ok(inPublic(packUrl(c)) && inPublic(`/studio/pack/t/${c.id}.webp`), c.id);
    assert.ok(packGroups.includes(c.group) && c.aspect > 0.1 && c.aspect < 8, c.id);
    assert.match(c.credit, /Smithsonian.*CC0/, c.id);
  }
  assert.equal(cutoutOf(packUrl(pack[3])), pack[3]);
  assert.equal(cutoutOf("https://example.com/studio/pack/none.webp"), undefined);
});

test("museum search wants every word, prefers titles, and fills in the credit", () => {
  const rows = [
    ["Letter about a bank", "", "1832", 1, "a", "1", "andrew jackson paper"],
    ["Andrew Jackson", "Ralph Eleaser Whiteside Earl", "c. 1835", 0, "NPG_1_2", "NPG.1.2", "print president"],
    ["Coin Bank", "", "1890s", 1, "b", "https://example.org/b", "toy iron"],
    ["Émile Zola", "Nadar", "", 0, "z", "z", "photograph"],
  ];
  const titles = (q) => searchRows(rows, q).map((r) => r[0]);
  assert.deepEqual(titles("andrew jackson"), ["Andrew Jackson", "Letter about a bank"]);
  assert.deepEqual(titles("the banks"), ["Coin Bank", "Letter about a bank"]);
  assert.deepEqual(titles("emile"), ["Émile Zola"]);
  assert.deepEqual([titles("jackson zeppelin"), titles("  "), titles("the")], [[], [], []]);
  const p = pictureOf(rows[1]);
  assert.equal(p.credit, "Andrew Jackson, Ralph Eleaser Whiteside Earl, c. 1835, National Portrait Gallery, Smithsonian, CC0");
  assert.match(p.thumb, /^https:\/\/ids\.si\.edu\/.*id=NPG-NPG_1_2&max=320$/);
  assert.match(p.spare, /\/media\/npg\/NPG-NPG_1_2\.jpg$/);
  assert.equal(pictureOf(rows[2]).page, "https://example.org/b");
});

test("the museum index is whole, and finds what a history video needs", () => {
  const rows = JSON.parse(readFileSync(new URL("../../public/studio/museum.json", import.meta.url)));
  assert.ok(rows.length > 40000);
  assert.ok(rows.every((r) => r.length === 7 && r[0] && r[3] >= 0 && r[3] < 6 && r[4]));
  for (const q of ["Andrew Jackson", "Nicholas Biddle", "bank note", "Harriet Tubman", "typewriter", "gold coin"]) {
    const found = searchRows(rows, q);
    assert.ok(found.length >= 2, q);
    assert.ok(new URL(pictureOf(found[0]).page).protocol === "https:", q);
  }
  assert.match(searchRows(rows, "Andrew Jackson")[0][0], /^Andrew Jackson/);
});

// A dark figure with a round head on a pale, slightly noisy ground.
function figure(w = 120, h = 160) {
  const px = new Uint8ClampedArray(w * h * 4), truth = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, inside = Math.hypot(x - 60, y - 45) < 18 || (y >= 58 && y < 130 && Math.abs(x - 60) < 14 + (y - 58) * 0.2);
    const n = ((x * 7 + y * 13) % 9) - 4;
    truth[i] = inside ? 1 : 0;
    px.set(inside ? (y < 60 ? [196 + n, 140 + n, 110 + n, 255] : [40 + n, 44 + n, 60 + n, 255]) : [225 + n, 215 + n, 190 + n, 255], i * 4);
  }
  return { px, truth, w, h };
}
const alike = (a, b) => {
  let both = 0, any = 0;
  a.forEach((v, i) => ((both += v && b[i] ? 1 : 0), (any += v || b[i] ? 1 : 0)));
  return both / any;
};

test("the scissors tighten a loose loop onto the figure, head and all", () => {
  const { px, truth, w, h } = figure();
  const loop = [[60, 14], [34, 30], [34, 56], [26, 80], [20, 140], [100, 140], [94, 80], [86, 56], [86, 30]];
  const drawn = fillLoop(loop, w, h);
  assert.ok(alike(drawn, truth) < 0.7);
  const found = lift(px, w, h, hints(loop, w, h));
  assert.ok(alike(found, truth) > 0.97, `${alike(found, truth)}`);
  const parts = loop.map(([x, y]) => [x / w, y / h]);
  const line = (snug, dabs) => fillLoop(outline(parts, { w, h, px }, snug, dabs).map(([x, y]) => [x * w, y * h]), w, h);
  assert.ok(alike(line(true), truth) > 0.93);
  assert.ok(alike(line(false), drawn) > 0.97); // as drawn, when asked
  // The brushes win over whatever was found.
  const spot = (keep, x, y) => line(true, [{ keep, path: [[x / w, y / h]] }])[y * w + x];
  assert.deepEqual([line(true)[100 * w + 84], spot(true, 84, 100), line(true)[128 * w + 60], spot(false, 60, 128)], [0, 1, 1, 0]);
});

test("scissor geometry: even spacing, outside edges, and pieces kept together", () => {
  const square = [[10, 10], [50, 10], [50, 50], [10, 50]];
  const dots = even(square, 2);
  assert.ok(Math.abs(dots.length - 80) <= 1);
  const m = fillLoop(square, 80, 80);
  assert.equal(m.reduce((n, v) => n + v, 0), 1600);
  assert.equal(area(edgeOf(m, 80, 80)), 1600);
  m[30 * 80 + 30] = 0; // a hole is filled
  assert.equal(area(edgeOf(m, 80, 80)), 1600);
  assert.deepEqual(edgeOf(new Uint8Array(100), 10, 10), []);
  // A hat held away from the body stays with it; a stray speck does not.
  const big = new Uint8Array(400 * 400);
  const box = (x, y, w, h) => { for (let j = y; j < y + h; j++) big.fill(1, j * 400 + x, j * 400 + x + w); };
  box(100, 100, 100, 200); box(208, 150, 40, 40); box(330, 330, 4, 4);
  const xs = edgeOf(big, 400, 400).map((p) => p[0]);
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [100, 248]);
  assert.equal(close(big, 400, 400, 2).reduce((n, v) => n + v, 0), 20000 + 1600 + 16); // nothing grows
});

test("an opening question becomes the title, question mark and all", () => {
  const q = "Why is the president who hated paper money on the twenty-dollar bill?";
  assert.equal(scriptToScenes(q + "\n\nThen it got ugly.", countries).scenes[0].title, q);
});
