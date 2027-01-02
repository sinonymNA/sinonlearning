import test from "node:test"; import assert from "node:assert/strict";
import * as L from "../../lib/signhere/life.mjs"; import * as G from "../../lib/signhere/car.mjs"; import { lived } from "../../scripts/signhere-lives.mjs";
test("five hundred lives add up, and no careful life ends worse", () => {
  const nets = []; for (let n = 1; n <= 500; n++) { const saves = lived(n), x = L.live(saves), l = L.ladder(saves), sum = (y) => y.reduce((a, [, v]) => a + v, 0);
    assert.equal(x.net, sum(x.has) - sum(x.owes)); assert.equal(l.end, x.net); assert.equal(l.best - l.steps.reduce((a, y) => a + y.cost, 0), l.end); assert.ok(l.best >= l.end, `${n}: ${l.best} ${l.end}`); assert.equal(x.book.length, 6); assert.ok(x.book.every((y) => y.cash >= 0 && Number.isFinite(y.cash)));
    assert.equal(x.spare, x.home$ - sum(x.month)); for (const s of l.steps) assert.ok(s.cost > -400, `${n} ${s.id} ${s.cost}`); nets.push(x.net); } nets.sort((a, b) => a - b); console.log("worst, middle, best:", nets[0], nets[250], nets.at(-1)); assert.ok(nets.at(-1) - nets[0] > 20000);
});
test("what happened before follows her", () => {
  const a = lived(3, { pays: "min" }), b = lived(3, { pays: "all" }); L.live({ ...a, car: undefined }); const ra = G.person("life"); L.live({ ...b, car: undefined }); const rb = G.person("life"); assert.ok(ra.score < rb.score && ra.bank > rb.bank); assert.equal(rb.pay.gross > 0, true);
  const s = L.live(lived(5, { college: "south" })), k = L.live({ ...lived(5, { college: "south" }), college: { ...lived(5, { college: "creek" }).college } }); assert.ok(k.net > s.net - 1);
});
test("a save with a missing or a foreign chapter isn't used", () => {
  const saves = lived(9); assert.ok(L.upToDate({ v: 1, at: 6, saves })); assert.equal(L.upToDate({ v: 1, at: 6, saves: { ...saves, job: undefined } }), null); assert.equal(L.upToDate({ v: 1, at: 2, saves: { ...saves, taxes: { ...saves.taxes, who: "jada" } } }), null); assert.ok(L.upToDate({ v: 1, at: 0, saves: {} }));
});
test("the same life always comes out the same, whatever was looked at in between", () => { const s = lived(21), a = L.live(s); L.ladder(s); L.live(lived(8)); assert.deepEqual(L.live(s), a); });
