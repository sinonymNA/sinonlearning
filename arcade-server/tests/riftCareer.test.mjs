import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CUPS, EVENTS, MAX_STARS, goalText, goalMet, starsFor, totalStars, cupOpen, eventOpen, recordRun, nextEvent, eventById } from "../rift/career.mjs";
import { trackDef } from "../rift/tracks.mjs";
import { MODES } from "../rift/modes.mjs";
import { UNLOCKS, howTo, STATS, STAT_ONE } from "../rift/unlocks.mjs";

test("career is pure and every event is well formed", () => {
  const src = readFileSync(new URL("../rift/career.mjs", import.meta.url), "utf8");
  assert.ok(!/Date\.now|Math\.random|performance\.now/.test(src));
  assert.equal(new Set(EVENTS.map((e) => e.id)).size, EVENTS.length, "unique ids");
  assert.equal(MAX_STARS, EVENTS.length * 3);
  for (const e of EVENTS) {
    assert.ok(trackDef(e.track), `${e.id}: track ${e.track} exists`);
    assert.ok(CUPS.some((c) => c.id === e.cup), `${e.id}: cup`);
    assert.ok(e.kind === "race" || e.kind === "trial" || MODES[e.kind], `${e.id}: kind ${e.kind}`);
    if (e.kind === "getaway") assert.ok(trackDef(e.track).traffic, "Getaway runs in the city");
    assert.equal(e.goals.length, 3);
    for (const g of e.goals) assert.ok(goalText(g).length > 2 && !/undefined|NaN/.test(goalText(g)));
  }
  // Cups open in order and the last one is reachable without perfect runs everywhere.
  for (let i = 1; i < CUPS.length; i++) assert.ok(CUPS[i].need > CUPS[i - 1].need);
  const before = EVENTS.filter((e) => e.cup !== "legend").length * 3;
  assert.ok(CUPS.at(-1).need <= before * 0.75, "Legends opens with three quarters of the earlier stars");
});

test("star goals are ordered easiest first, so stars are 0..3 and monotone", () => {
  for (const e of EVENTS) {
    const g = e.goals;
    if (g[0].type === "place") assert.ok(g[0].v > g[1].v && g[1].v > g[2].v);
    if (g[0].type === "lap") assert.ok(g[0].v > g[1].v && g[1].v > g[2].v);
    if (g[0].type === "score") assert.ok(g[0].v < g[1].v && g[1].v < g[2].v);
  }
  const race = eventById("first-light");
  assert.equal(starsFor(race, { place: 1 }), 3);
  assert.equal(starsFor(race, { place: 2 }), 2);
  assert.equal(starsFor(race, { place: 3 }), 1);
  assert.equal(starsFor(race, { place: 6 }), 0);
  assert.equal(starsFor(race, { place: 0 }), 0, "an unfinished race earns nothing");
  const lap = eventById("hot-lap");
  assert.equal(starsFor(lap, { lap: 103 }), 3);
  assert.equal(starsFor(lap, { lap: 115 }), 1);
  assert.equal(starsFor(lap, { lap: null }), 0, "no lap set, no stars");
  const run = eventById("rush-hour");
  assert.equal(starsFor(run, { clock: 45 }), 1);
  assert.equal(starsFor(run, { clock: 70 }), 2);
  assert.equal(starsFor(run, { win: true, clock: 90 }), 3);
  assert.ok(goalMet({ type: "score", v: 600 }, { score: 600 }));
  assert.equal(goalText({ type: "place", v: 1 }), "Win");
  assert.equal(goalText({ type: "lap", v: 110 }), "Best lap under 1:50");
});

test("stars open cups; records keep the best run and report newly opened cups", () => {
  let tour = {};
  assert.ok(cupOpen("dust", tour) && !cupOpen("neon", tour));
  assert.ok(eventOpen("first-light", tour) && !eventOpen("harbor-lights", tour));
  assert.equal(nextEvent(tour).id, "first-light");
  let r = recordRun(tour, "first-light", { place: 1 });
  assert.equal(r.stars, 3);
  assert.equal(r.gained, 3);
  tour = r.tour;
  r = recordRun(tour, "first-light", { place: 4 });
  assert.equal(r.tour["first-light"], 3, "a worse run never lowers the best");
  assert.equal(r.gained, 0);
  r = recordRun(tour, "hot-lap", { lap: 109 });
  assert.deepEqual(r.opened, ["neon"], "the fifth star opens Neon Nights");
  tour = r.tour;
  assert.equal(totalStars(tour), 5);
  assert.equal(nextEvent(tour).id, "hot-lap", "suggests the first event that is not 3-starred");
  assert.equal(recordRun(tour, "nope", { place: 1 }).stars, 0);
  const all = Object.fromEntries(EVENTS.map((e) => [e.id, 3]));
  assert.equal(totalStars(all), MAX_STARS);
  assert.equal(nextEvent(all), null);
  assert.equal(totalStars({ "first-light": 99 }), 3, "stored values are clamped");
});

test("unlock wording has a singular form for every stat (no '1 races finished')", () => {
  for (const k of Object.keys(STATS)) assert.ok(STAT_ONE[k], k);
  const harbor = UNLOCKS.find((u) => u.id === "track:harbor");
  assert.equal(howTo(harbor), "1 race finished");
  assert.equal(howTo(UNLOCKS.find((u) => u.id === "body:muscle")), "20,000 drift points");
});
