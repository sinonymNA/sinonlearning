import test from "node:test";
import assert from "node:assert/strict";
import { makeRoom, studentCtx, guestCtx } from "./helpers.mjs";
import { MemoryStore } from "../store.mjs";
import { CHARACTERS, PACKS, PACK_IDS, packOdds, rollPack, RARITIES } from "../characters.mjs";
import { handleEconomy } from "../api.mjs";
import { dealFor as dealForDay } from "../shop.mjs";

test("40 original + 16 Snack Squad + 16 Classroom Crew characters across five rarities, all drawable; odds sum to 100%", () => {
  assert.equal(CHARACTERS.length, 72);
  assert.equal(new Set(CHARACTERS.map((c) => c.id)).size, 72);
  assert.equal(CHARACTERS.filter((c) => c.set === "snack").length, 16);
  assert.equal(CHARACTERS.filter((c) => c.set === "crew").length, 16);
  assert.ok(CHARACTERS.every((c) => c.tagline.length > 10));
  for (const c of CHARACTERS) assert.ok(RARITIES[c.rarity]);
  const odds = packOdds("basic");
  assert.equal(odds.pack.cost, 100);
  assert.ok(Math.abs(odds.rarities.reduce((a, r) => a + r.percent, 0) - 100) < 0.2);
  assert.ok(Math.abs(odds.characters.reduce((a, c) => a + c.percent, 0) - 100) < 0.3);
});

test("pack rolls follow the published probabilities (statistically)", () => {
  const counts = {};
  const N = 20000;
  for (let i = 0; i < N; i++) { const c = rollPack("basic"); counts[c.rarity] = (counts[c.rarity] ?? 0) + 1; }
  for (const [id, w] of Object.entries(PACKS.basic.rarityWeights)) {
    const expected = w / 100, got = (counts[id] ?? 0) / N;
    assert.ok(Math.abs(got - expected) < 0.02 + expected * 0.35, `${id}: expected ${expected}, got ${got}`);
  }
});

test("coins are earned by signed-in players only, are separate from game points, and are idempotent", async () => {
  const store = new MemoryStore();
  const awards = [];
  const ctx = makeRoom({ n: 5, playlist: ["last_one_standing"], userIds: true, onAward: (a) => { awards.push(a); store.award(a); } });
  ctx.room.addPlayer({ nickname: "Guest" }); // guest: no userId
  ctx.begin();
  ctx.players.forEach((p, i) => ctx.room.game.points.set(p.id, 500 - i * 50));
  ctx.room.game.done = true;
  ctx.advance(300);
  assert.ok(awards.length >= 1, "signed-in players should be paid");
  assert.ok(awards.every((a) => a.userId.startsWith("user-")), "guests never earn persistent coins");
  const first = awards[0];
  assert.equal((await store.award(first)).awarded, false, "same award key is not paid twice");
  const w = await store.getWallet(first.userId);
  assert.ok(w.coins >= 10);
  // coins are not game points
  assert.ok(!("coins" in ctx.room.view({ playerId: ctx.players[0].id })));
});

test("a room never pays more than 150 coins per player in one session; tiny rooms pay nothing", () => {
  const awards = [];
  const ctx = makeRoom({ n: 4, playlist: ["last_one_standing", "last_one_standing", "last_one_standing"], userIds: true, onAward: (a) => awards.push(a) });
  for (let i = 0; i < 40; i++) { ctx.room.awardCoins(ctx.players.map((p, idx) => ({ id: p.id, points: 100 - idx, norm: 1000 })), "x"); }
  const per = new Map();
  for (const a of awards) per.set(a.userId, (per.get(a.userId) ?? 0) + a.coins);
  for (const total of per.values()) assert.ok(total <= 150);
  const small = makeRoom({ n: 2, userIds: true, onAward: (a) => awards.push({ ...a, small: true }) });
  small.room.awardCoins(small.players.map((p) => ({ id: p.id, points: 1, norm: 1 })), "x");
  assert.ok(!awards.some((a) => a.small));
});

/** Noon on the first day of 2026 whose deal fits. */
const dayWhen = (fits) => { for (let i = 0; i < 365; i++) { const at = Date.UTC(2026, 0, 1 + i, 12); if (fits(dailyShop(new Date(at).toISOString().slice(0, 10)).deal)) return at; } throw new Error("no such day"); };

test("pack opening: needs 100 coins, charges once, adds to the collection, and is duplicate-request safe", async (t) => {
  // The shop puts a different pack on sale each UTC day, so the full price is only right on a day the basic pack is not the deal.
  t.mock.timers.enable({ apis: ["Date"], now: dayWhen((deal) => deal.packId !== "basic") });
  const store = new MemoryStore();
  const ctx = studentCtx(store, "kid-1");
  await assert.rejects(() => handleEconomy(ctx, { type: "open_pack", requestId: "req-aaaa1111" }), /need 100/);
  await store.award({ userId: "kid-1", coins: 250, key: "seed" });
  const a = await handleEconomy(ctx, { type: "open_pack", requestId: "req-aaaa1111" });
  assert.equal(a.coins, 150);
  assert.ok(CHARACTERS.find((c) => c.id === a.character.id));
  // retrying the same request (double click / network retry) returns the same result and does not charge again
  const again = await handleEconomy(ctx, { type: "open_pack", requestId: "req-aaaa1111" });
  assert.equal(again.character.id, a.character.id);
  assert.equal((await store.getWallet("kid-1")).coins, 150);
  // concurrent identical requests also charge once
  const [x, y] = await Promise.all([handleEconomy(ctx, { type: "open_pack", requestId: "req-bbbb2222" }), handleEconomy(ctx, { type: "open_pack", requestId: "req-bbbb2222" })]);
  assert.equal(x.character.id, y.character.id);
  assert.equal((await store.getWallet("kid-1")).coins, 50);
  const col = await store.getCollection("kid-1");
  assert.equal(col.reduce((n, c) => n + c.count, 0), 2);
  await assert.rejects(() => handleEconomy(ctx, { type: "open_pack", requestId: "req-cccc3333" }), /need 100/);
  await assert.rejects(() => handleEconomy(ctx, { type: "open_pack", requestId: "x" }), /request id/);
});

test("on its deal day the basic pack charges the sale price", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: dayWhen((deal) => deal.packId === "basic") });
  const { price } = dailyShop().deal; assert.ok(price < 100);
  const store = new MemoryStore(), ctx = studentCtx(store, "kid-2");
  await store.award({ userId: "kid-2", coins: 100, key: "seed" });
  assert.equal((await handleEconomy(ctx, { type: "open_pack", requestId: "req-deal00001" })).coins, 100 - price);
});

test("guests cannot open packs or keep a collection; delete-my-data wipes everything", async () => {
  const store = new MemoryStore();
  await assert.rejects(() => handleEconomy(guestCtx(store), { type: "open_pack", requestId: "req-guest0001" }), /Sign in/);
  const me = await handleEconomy(guestCtx(store), { type: "me" });
  assert.equal(me.signedIn, false);
  const ctx = studentCtx(store, "kid-9");
  await store.award({ userId: "kid-9", coins: 100, key: "s" });
  await handleEconomy(ctx, { type: "open_pack", requestId: "req-delete001" });
  await handleEconomy(ctx, { type: "delete_my_data" });
  assert.equal((await store.getWallet("kid-9")).coins, 0);
  assert.deepEqual(await store.getCollection("kid-9"), []);
});

test("unowned collectible avatars cannot be used in rooms", () => {
  const { room } = makeRoom({ n: 0 });
  const p = room.addPlayer({ nickname: "Sneaky", avatar: "c-ember", ownedAvatars: [] });
  assert.equal(p.avatar, "rk-sun");
  const q = room.addPlayer({ nickname: "Owner", avatar: "c-ember", ownedAvatars: ["c-ember"] });
  assert.equal(q.avatar, "c-ember");
});

test("four packs: prices ascend, every pack's odds sum to 100%, guarantees hold (Super = no commons, Legend = rare+, Starter = no legendaries)", () => {
  const ids = PACK_IDS;
  assert.deepEqual(ids, ["starter", "basic", "snack", "crew", "super", "legend"]);
  const costs = ids.map((id) => PACKS[id].cost);
  assert.deepEqual(costs, [...costs].sort((a, b) => a - b));
  assert.ok(costs[0] <= 50 && costs[4] <= 700, "prices stay modest");
  for (const id of ids) {
    const o = packOdds(id);
    assert.ok(Math.abs(o.rarities.reduce((n, r) => n + r.percent, 0) - 100) < 0.3, id);
    assert.ok(Math.abs(o.characters.reduce((n, c) => n + c.percent, 0) - 100) < 0.5, `${id} per-character`);
  }
  const rank = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
  const roll = (id, n = 4000) => Array.from({ length: n }, () => rollPack(id));
  assert.ok(roll("super").every((c) => rank[c.rarity] >= 1), "Super never gives a common");
  assert.ok(roll("legend").every((c) => rank[c.rarity] >= 2), "Legend never gives a common or uncommon");
  assert.ok(roll("starter").every((c) => c.rarity !== "legendary"));
  const avg = (id) => roll(id).reduce((n, c) => n + rank[c.rarity], 0) / 4000;
  assert.ok(avg("starter") < avg("basic") && avg("basic") < avg("super") && avg("super") < avg("legend"), "better packs really are better");
});

test("opening each pack charges that pack's price; unknown packs are rejected", async () => {
  const store = new MemoryStore(); const ctx = studentCtx(store, "kid-packs");
  await store.award({ userId: "kid-packs", coins: 1600, key: "seed" });
  let left = 1600;
  for (const id of ["starter", "basic", "snack", "crew", "super", "legend"]) {
    const r = await handleEconomy(ctx, { type: "open_pack", requestId: `req-${id}-0001`, packId: id });
    left -= dealForDay(id).price; // today's deal price, applied by the server
    assert.equal(r.coins, left, id);
    assert.ok(r.character.id);
  }
  await assert.rejects(() => handleEconomy(ctx, { type: "open_pack", requestId: "req-nope-0001", packId: "mega" }), /Unknown pack/);
  const cat = await handleEconomy(ctx, { type: "catalog" });
  assert.equal(cat.packs.length, 6);
  assert.ok(cat.shop.deal && cat.shop.spotlight);
  const poor = studentCtx(new MemoryStore(), "kid-poor");   // a fresh account (the leftover above depends on the day's deal, so it cannot be relied on to be too little)
  await assert.rejects(() => handleEconomy(poor, { type: "open_pack", requestId: "req-poor-0002", packId: "legend" }), /need \d+/);
});

test("Snack Pack is a specialty pack: drops ONLY Snack Squad, every other pack never drops them, all 16 are obtainable", () => {
  const snack = Array.from({ length: 6000 }, () => rollPack("snack"));
  assert.ok(snack.every((c) => c.set === "snack"), "snack pack only drops snack characters");
  assert.equal(new Set(snack.map((c) => c.id)).size, 16, "every snack character can drop");
  for (const id of ["starter", "basic", "super", "legend"]) assert.ok(Array.from({ length: 1500 }, () => rollPack(id)).every((c) => !c.set), `${id} never drops snack characters`);
  const o = packOdds("snack");
  assert.equal(o.characters.length, 16);
  assert.ok(Math.abs(o.characters.reduce((n, c) => n + c.percent, 0) - 100) < 0.5);
  assert.equal(PACKS.snack.cost, 120);
});

test("snack characters must be owned to be used as an avatar", () => {
  const { room } = makeRoom({ n: 0 });
  assert.equal(room.addPlayer({ nickname: "Aaa", avatar: "s-sundae", ownedAvatars: [] }).avatar, "rk-sun");
  assert.equal(room.addPlayer({ nickname: "Bbb", avatar: "s-sundae", ownedAvatars: ["s-sundae"] }).avatar, "s-sundae");
});

import { dailyShop, dealFor, dayKey, DAILY_BONUS } from "../shop.mjs";

test("daily shop: deterministic per UTC date, varies across days, discount + spotlight are valid", () => {
  const a = dailyShop("2030-01-01"), b = dailyShop("2030-01-01");
  assert.deepEqual(a, b);
  const seen = new Set();
  for (let d = 1; d <= 28; d++) {
    const s = dailyShop(`2030-02-${String(d).padStart(2, "0")}`);
    seen.add(s.deal.packId + s.spotlight.characterId);
    assert.ok(PACKS[s.deal.packId] && s.deal.packId !== "starter");
    assert.ok(s.deal.price < PACKS[s.deal.packId].cost && s.deal.price >= 1);
    assert.ok(s.spotlight.packIds.length >= 1, "spotlight must be obtainable");
    assert.ok(["rare", "epic", "legendary"].includes(s.spotlight.rarity));
  }
  assert.ok(seen.size > 8, "shop should rotate");
  // every pack shows up as the deal at least once in a month (nothing is permanently unavailable)
  const deals = new Set(Array.from({ length: 60 }, (_, i) => dailyShop(`2030-03-${String((i % 28) + 1).padStart(2, "0")}-${i}`).deal.packId));
  assert.ok(deals.size >= 4);
});

test("spotlight boosts that character inside its tier and the published odds still sum to 100%", () => {
  const spot = "k-pi"; // Professor Pi, rare in the Crew pack
  const base = packOdds("crew").characters.find((c) => c.id === spot).percent;
  const boosted = packOdds("crew", spot).characters.find((c) => c.id === spot).percent;
  assert.ok(boosted > base * 1.5);
  assert.ok(Math.abs(packOdds("crew", spot).characters.reduce((a, c) => a + c.percent, 0) - 100) < 0.3);
  let hits = 0, hitsBase = 0; const N = 30000;
  for (let i = 0; i < N; i++) { if (rollPack("crew", undefined, spot).id === spot) hits++; if (rollPack("crew").id === spot) hitsBase++; }
  assert.ok(hits > hitsBase * 1.4, `${hits} vs ${hitsBase}`);
  assert.ok(Math.abs(hits / N - boosted / 100) < 0.02);
});

test("crew pack only drops Classroom Crew; deal price is what the server charges; daily coins once per day", async () => {
  for (let i = 0; i < 300; i++) assert.equal(rollPack("crew").set, "crew");
  const store = new MemoryStore(); const ctx = studentCtx(store, "kid-shop");
  await store.award({ userId: "kid-shop", coins: 1000, key: "seed", reason: "test" });
  const shop = dailyShop();
  const d = dealFor(shop.deal.packId);
  assert.equal(d.price, shop.deal.price);
  const before = (await store.getWallet("kid-shop")).coins;
  const r = await handleEconomy(ctx, { type: "open_pack", requestId: "req-deal-0001", packId: shop.deal.packId });
  assert.equal(r.coins, before - shop.deal.price);
  const plain = Object.keys(PACKS).find((id) => id !== shop.deal.packId);
  const r2 = await handleEconomy(ctx, { type: "open_pack", requestId: "req-deal-0002", packId: plain });
  assert.equal(r2.coins, r.coins - PACKS[plain].cost);
  const c1 = await handleEconomy(ctx, { type: "claim_daily" });
  const c2 = await handleEconomy(ctx, { type: "claim_daily" });
  assert.equal(c1.claimed, true); assert.equal(c2.claimed, false);
  assert.equal(c2.coins, r2.coins + DAILY_BONUS);
  await assert.rejects(handleEconomy(guestCtx(), { type: "claim_daily" }), /Sign in/);
  assert.equal(dayKey(Date.UTC(2030, 0, 5)), "2030-01-05");
});
