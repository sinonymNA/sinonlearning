// Sinon Story Studio: storyboard parsing and text helpers.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { geoArea } from "d3-geo";
import { feature, mesh } from "topojson-client";
import { prepare, simplifyFor } from "../../src/studio/lod.ts";
import { blankScene, demoStoryboard, parseStoryboard, readStoryboard, sceneStarts, totalFrames, withAspect } from "../../src/studio/schema.ts";
import { captionAt, captionChunks, drawnTo, metricAt } from "../../src/studio/text.ts";

const world50 = JSON.parse(readFileSync(new URL("../../node_modules/world-atlas/countries-50m.json", import.meta.url)));

test("the demo episode has one scene of each type and survives a round trip", () => {
  assert.deepEqual(demoStoryboard.scenes.map((s) => s.type), ["map", "framedClip", "dataCallout"]);
  const res = parseStoryboard(JSON.parse(JSON.stringify(demoStoryboard)));
  assert.ok(res.ok);
  assert.deepEqual(res.storyboard, demoStoryboard);
});

test("a minimal pasted script gets defaults, ids and dimensions", () => {
  const res = readStoryboard(
    'Here you go:\n```json\n{"meta":{"aspectRatio":"9:16","width":5000},"scenes":[{"type":"map","durationInSeconds":4,"focusCoords":[1,2]},{"id":"a","type":"dataCallout","durationInSeconds":2,"headline":"x","metric":42},{"id":"a","type":"framedClip","durationInSeconds":2}]}\n```\nEnjoy!',
  );
  // The width is out of range, so it is reported rather than silently changed.
  assert.equal(res.ok, false);
  const ok = readStoryboard('{"meta":{"aspectRatio":"9:16"},"scenes":[{"type":"map","durationInSeconds":4,"focusCoords":[1,2]},{"id":"a","type":"dataCallout","durationInSeconds":2,"headline":"x","metric":42},{"id":"a","type":"framedClip","durationInSeconds":2}]}');
  assert.ok(ok.ok);
  const { meta, scenes } = ok.storyboard;
  assert.deepEqual([meta.width, meta.height, meta.fps], [1080, 1920, 30]);
  assert.equal(new Set(scenes.map((s) => s.id)).size, 3);
  assert.equal(scenes[1].metric, "42");
  assert.equal(scenes[2].muted, true);
  assert.deepEqual(sceneStarts(ok.storyboard), [0, 120, 180]);
  assert.equal(totalFrames(ok.storyboard), 240);
});

test("mistakes are named by path", () => {
  const bad = parseStoryboard({ scenes: [{ type: "map", durationInSeconds: 4, focusCoords: [500, 0] }] });
  assert.equal(bad.ok, false);
  assert.match(bad.errors[0], /^scenes\.0\.focusCoords\.0: /);
  assert.match(readStoryboard("{nope").errors[0], /^Not valid JSON/);
  assert.equal(parseStoryboard({ scenes: [] }).ok, false);
});

test("new scenes are valid and aspect changes keep the content", () => {
  for (const t of ["map", "framedClip", "dataCallout"]) assert.ok(parseStoryboard({ scenes: [blankScene(t)] }).ok, t);
  const tall = withAspect(demoStoryboard, "9:16");
  assert.deepEqual(tall.scenes, demoStoryboard.scenes);
  assert.deepEqual(withAspect(tall, "16:9"), demoStoryboard);
});

test("captions keep every word, fit the line and cover the whole scene", () => {
  for (const s of demoStoryboard.scenes)
    for (const max of [46, 72]) {
      const chunks = captionChunks(s.narrationText, max);
      assert.equal(chunks.join(" "), s.narrationText);
      for (const c of chunks) assert.ok(c.length <= max, c);
      for (const c of chunks) assert.ok(c.length > 12, "stray words: " + c);
      assert.equal(captionAt(s.narrationText, max, 0), chunks[0]);
      assert.equal(captionAt(s.narrationText, max, 0.999), chunks.at(-1));
    }
  assert.deepEqual(captionChunks("", 40), []);
  assert.equal(captionAt("", 40, 0.5), "");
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
