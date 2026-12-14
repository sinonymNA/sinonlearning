import test from "node:test";
import assert from "node:assert/strict";
import { makeRoom } from "./helpers.mjs";
import { GAME_CATALOG } from "../catalog.mjs";
import { GP } from "../rift/config.mjs";
import { getTrack } from "../rift/race.mjs";

const L = getTrack(GP.track).length;

/** Every 200 ms each listed player uploads progress at their speed (m/s); returns when cond() or after maxMs. */
function drive(ctx, speeds, maxMs, cond = () => false) {
  const g = ctx.room.game;
  for (let ms = 0; ms < maxMs && !cond() && !g.done; ms += 200) {
    ctx.advance(200);
    const rc = g.rc();
    for (const [p, v] of speeds) {
      const c = g.cars.get(p.id);
      if (!c || c.fin !== null || g.phase !== "race") continue;
      const next = rc <= 0 ? c.p : c.p + v * 0.2;
      ctx.tryAct(p, { type: "pos", t: rc, p: next, x: 0, z: 0, yaw: 0, v: rc <= 0 ? 0 : v });
    }
  }
}
const readyAll = (ctx) => { for (const p of ctx.players) ctx.act(p, { type: "ready" }); ctx.advance(100); };

test("Class Grand Prix is registered and waits on the grid until everyone's scene is ready", () => {
  assert.ok(GAME_CATALOG.rift_gp);
  const ctx = makeRoom({ n: 3, playlist: ["rift_gp"] });
  const g = ctx.begin();
  assert.equal(g.phase, "grid");
  assert.equal(ctx.view(ctx.players[0]).game.kind, "rift_gp");
  ctx.act(ctx.players[0], { type: "ready" });
  ctx.advance(300);
  assert.equal(g.phase, "grid", "one ready player is not enough");
  readyAll(ctx);
  assert.equal(g.phase, "race");
  const v = ctx.view(ctx.players[1]).game;
  assert.ok(v.startIn > 4000 && v.startIn <= GP.countdownMs, `startIn ${v.startIn}`);
  assert.equal(v.you.of, 3);
  // everyone starts on the same line: no grid penalty between humans
  assert.equal(new Set(v.cars.map((c) => c.p)).size, 1);
});

test("the grid closes on its own if a device never loads", () => {
  const ctx = makeRoom({ n: 2, playlist: ["rift_gp"] });
  const g = ctx.begin();
  ctx.act(ctx.players[0], { type: "ready" });
  ctx.advance(GP.gridMs + 200);
  assert.equal(g.phase, "race");
});

test("no jump starts, no teleporting: impossible progress is clamped and counted", () => {
  const ctx = makeRoom({ n: 2, playlist: ["rift_gp"] });
  const g = ctx.begin();
  readyAll(ctx);
  const [a] = ctx.players;
  const c = g.cars.get(a.id);
  const p0 = c.p;
  ctx.advance(1000);
  ctx.act(a, { type: "pos", t: g.rc(), p: p0 + 300, x: 0, z: 0, yaw: 0, v: 0 });
  assert.ok(c.p <= p0 + 2, "still before GO: held on the line");
  ctx.advance(GP.countdownMs); // past GO
  ctx.advance(1000);
  const before = c.p;
  ctx.act(a, { type: "pos", t: g.rc(), p: before + 5000, x: 0, z: 0, yaw: 0, v: 50 });
  const allowed = GP.vmax * GP.slack * g.rc() + GP.jump;
  assert.ok(c.p - before <= allowed + 1e-6, `gained ${c.p - before} > ${allowed}`);
  assert.ok(c.clamps >= 2);
  // staff can see clamps; players and the projector cannot
  assert.equal(ctx.view(a).game.cars[0].clamps, undefined);
  assert.equal(ctx.room.view({ mode: "projector" }).game.cars[0].clamps, undefined);
  assert.ok(ctx.room.view({ mode: "teacher" }).game.cars.some((r) => r.clamps >= 2));
});

test("laps and finish order come from accepted progress; the winner, the field and the fastest lap score", () => {
  const ctx = makeRoom({ n: 3, playlist: ["rift_gp"] });
  const g = ctx.begin();
  readyAll(ctx);
  const [fast, mid, slow] = ctx.players;
  drive(ctx, [[fast, 60], [mid, 55], [slow, 20]], 200000, () => g.cars.get(mid.id).fin !== null);
  const F = g.cars.get(fast.id), M = g.cars.get(mid.id), S = g.cars.get(slow.id);
  assert.equal(F.lap, GP.laps);
  assert.ok(F.fin !== null && M.fin !== null && S.fin === null);
  assert.ok(F.fin < M.fin);
  // lap times match the driving speed (2 laps of L metres at 60 m/s)
  assert.ok(Math.abs(F.fin - (2 * L) / 60) < 1.2, `finish ${F.fin} vs ${(2 * L) / 60}`);
  assert.equal(F.laps.length, 2);
  assert.ok(g.calls.some((x) => x.kind === "win"));
  // the slow car gets the grace period, then the race ends
  drive(ctx, [[slow, 20]], (GP.graceS + 5) * 1000);
  assert.ok(g.done);
  ctx.advance(200);
  assert.ok(g.points.get(fast.id) >= GP.place[0] + GP.bestLap);
  assert.ok(g.points.get(fast.id) > g.points.get(mid.id));
  assert.ok(g.points.get(mid.id) > g.points.get(slow.id));
  assert.ok(g.points.get(slow.id) > 0, "a DNF still scores for distance");
  assert.ok(g.highlights()[0].startsWith("P1: Student 0"));
});

test("a client clock that runs ahead is never believed", () => {
  const ctx = makeRoom({ n: 2, playlist: ["rift_gp"] });
  const g = ctx.begin();
  readyAll(ctx);
  ctx.advance(GP.countdownMs + 1000);
  const [a] = ctx.players;
  ctx.act(a, { type: "pos", t: 999, p: 0, x: 0, z: 0, yaw: 0, v: 0 });
  assert.ok(g.cars.get(a.id).ct <= g.rc() + 0.05 + 1e-9);
});

test("lab bots race the Grand Prix through room.act and finish", () => {
  const ctx = makeRoom({ n: 0, playlist: ["rift_gp"] });
  ctx.svc.addBots(ctx.room, 3, "smart");
  const g = ctx.begin();
  ctx.advance(2000);
  assert.equal(g.phase, "race");
  ctx.advance(240000, 200);
  assert.ok(ctx.room.game === null || g.done, "race over");
  assert.ok([...g.cars.values()].every((c) => c.fin !== null));
});
