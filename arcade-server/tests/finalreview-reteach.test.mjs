import test from "node:test";
import assert from "node:assert/strict";
import { LESSONS } from "../../lib/finalreview/taxonomy.mjs";
import { BANK } from "../../lib/finalreview/bank.mjs";
import { LESSON_CONTENT, ideaFigure } from "../../lib/finalreview/lessons.mjs";
import { RETEACH } from "../../lib/finalreview/reteach.mjs";

const words = (t) => String(t).trim().split(/\s+/).length;

test("reteach: every lesson opens in plain words with a short story in beats and a standalone 'remember'", () => {
  for (const l of LESSONS) {
    const r = RETEACH[l.id]; assert.ok(r, l.id + " has a reteach opening");
    assert.ok(words(r.big) >= 12 && words(r.big) <= 60, `${l.id} big idea length ${words(r.big)}`);
    assert.ok(!/^(identify|distinguish|describe|explain|calculate|compare|use|name|recognize|state|read|decide|classify)\b/i.test(r.big), `${l.id} big idea reads like a standard: ${r.big}`);
    assert.ok(r.story.title && r.story.beats.length >= 3 && r.story.beats.length <= 5, l.id + " 3-5 story beats");
    for (const b of r.story.beats) assert.ok(words(b) <= 42, `${l.id} beat too long (${words(b)}): ${b}`);
    assert.ok(words(r.remember) >= 8 && words(r.remember) <= 50, `${l.id} remember length`);
    assert.ok(!/^(it|they|this|that|only|others|the rate)\b/i.test(r.remember), `${l.id} remember must stand on its own: ${r.remember}`);
    const fig = ideaFigure(LESSON_CONTENT[l.id]);
    if (r.notice) assert.ok(fig, `${l.id} has 'what to notice' but no picture`);
    if (fig && fig.type !== "table") assert.ok(r.notice, `${l.id} shows a ${fig.type} with nothing to notice`);
  }
});

test("reteach: graphs agree with their stories (every crossing price and quantity appears in the story, and the shift direction matches)", () => {
  for (const [id, r] of Object.entries(RETEACH)) {
    if (!r.fig) continue;
    const text = r.story.beats.join(" ") + " " + r.notice;
    if (r.fig.type === "sd") {
      for (const p of r.fig.points) {
        assert.ok(text.includes(`$${p.p}`), `${id}: price $${p.p} of ${p.label} is not in the story`);
        assert.ok(new RegExp(`\\b${p.q}\\b`).test(text), `${id}: quantity ${p.q} of ${p.label} is not in the story`);
      }
      const shifted = r.fig.curves.find((c) => c.dashed), base = r.fig.curves.find((c) => c.kind === shifted.kind && !c.dashed);
      const dir = shifted.kind === "S" ? (shifted.a > base.a ? "left" : "right") : (shifted.a > base.a ? "right" : "left");
      assert.ok(text.includes(`shifts ${dir}`) || text.includes(`moved ${dir}`), `${id}: the picture shifts ${dir} but the story does not say so`);
    }
    if (r.fig.type === "pc") {
      const qd = (r.fig.line - r.fig.demand.a) / r.fig.demand.b, qs = (r.fig.line - r.fig.supply.a) / r.fig.supply.b, mul = r.fig.yMul || 1;
      assert.ok(text.includes(`$${(r.fig.line * mul).toLocaleString("en-US")}`), `${id}: control price missing from the story`);
      assert.ok(text.includes(qd > qs ? "shortage" : "surplus"), `${id}: the story must name the ${qd > qs ? "shortage" : "surplus"}`);
      assert.ok(r.fig.xMax >= Math.max(qd, qs), `${id}: graph too narrow to show the quantities`);
    }
  }
});

test("the lesson's own figure never contradicts the reteach story (a reteach graph replaces it)", () => {
  for (const [id, r] of Object.entries(RETEACH)) if (r.fig) assert.equal(LESSON_CONTENT[id].fig, r.fig, id);
});

test("price-control graphs are always wide enough to show both quantities at the controlled price", () => {
  for (const q of BANK.filter((x) => x.fig && x.fig.type === "pc")) {
    const f = q.fig, qd = (f.line - f.demand.a) / f.demand.b, qs = (f.line - f.supply.a) / f.supply.b;
    assert.ok(f.xMax >= Math.max(qd, qs), q.id);
  }
});
