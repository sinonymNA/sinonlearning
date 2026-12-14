// Solo race modes on top of the race engine: Bomb, Elimination, Drift Attack, Getaway, plus the seeded Daily Run.
// Pure and deterministic like race.mjs: stepMode runs inside every fixed race step and only reads race state.
import { STEP, BOMB, ELIM, DRIFTX, GETAWAY, GETAWAY_CITY } from "./config.mjs";
import { MODE as HAUL_MODE, setupHaul, stepHaul } from "./haul.mjs";

export const MODES = {
  race: { name: "Race", blurb: "Two laps against five rivals." },
  bomb: { name: "Bomb Tag", blurb: "Someone carries a ticking bomb. Bump a car to pass it on. Last car running wins.", rivals: 5, laps: 99 },
  elimination: { name: "Elimination", blurb: "Every half lap the car in last place is knocked out. Be the last one left.", rivals: 5, laps: 99 },
  drift: { name: "Drift Attack", blurb: "60 seconds. Drift through the marked corners for double points and chain drifts for a multiplier.", rivals: 0, laps: 99 },
  haul: HAUL_MODE,
  getaway: { name: "Getaway", blurb: "Downtown, rush hour. Three police interceptors chase you through traffic. Stay clear for 90 seconds; every red light you run is +100. Jammed at a light? Hop the curb and use the pavement. Let them box you in and you're busted.", rivals: GETAWAY.pursuers, laps: 99 },
};

/** Corners worth double in Drift Attack: stretches of real curvature at least DRIFTX.minZone metres long. */
export function driftZones(track) {
  const zones = [];
  let start = null;
  const n = track.count;
  for (let i = 0; i <= n; i++) {
    const hot = i < n && Math.abs(track.samples[i].k) > DRIFTX.curve;
    if (hot && start === null) start = i;
    if (!hot && start !== null) {
      const s0 = start * track.step,
        s1 = i * track.step;
      if (s1 - s0 >= DRIFTX.minZone) zones.push({ s0: Math.max(0, s0 - 8), s1: s1 + 8 });
      start = null;
    }
  }
  return zones;
}
export const inZone = (zones, s) => zones.some((z) => s >= z.s0 && s <= z.s1);

/** Grid slot for racer k of n (k === n is the player) in this mode, or null for the normal grid. */
export function modeGrid(kind, k, n, L, city = false) {
  if (kind !== "getaway") return null;
  if (k === n) return { s: L - 14, d: 0 }; // the player gets a head start
  return { s: L - 14 - (city ? GETAWAY_CITY.start : GETAWAY.start) - k * 8, d: [-2.4, 2.4, 0][k % 3] };
}

/** Pursuer specs for Getaway (dark interceptors, a little faster than the rivals). */
export const PURSUERS = [
  { name: "Interceptor 1", color: 0x14161a, pace: GETAWAY.pace, lane: 0 },
  { name: "Interceptor 2", color: 0x14161a, pace: GETAWAY.pace, lane: 0 },
  { name: "Interceptor 3", color: 0x14161a, pace: GETAWAY.pace, lane: 0 },
];

export function setupMode(race, kind, opts = {}) {
  if (kind === "haul") return setupHaul(race, opts);
  const m = { kind, over: false, win: null, score: 0, time: 0 };
  if (kind === "bomb") Object.assign(m, { holder: null, fuse: BOMB.fuse, fuseMax: BOMB.fuse, armAt: BOMB.arm, immune: new Map(), passes: 0 });
  if (kind === "elimination") Object.assign(m, { gate: ELIM.first, knocked: 0 });
  if (kind === "drift") Object.assign(m, { zones: driftZones(race.track), chain: 1, lastEnd: -99, ticks: 0, zoneTicks: 0, best: 0, drifts: 0, left: DRIFTX.time });
  if (kind === "getaway") Object.assign(m, { heat: 0, left: GETAWAY.time, peak: 0, bumpAt: new Map() });
  return m;
}

const alive = (race) => race.racers.filter((r) => r.out === null);
const dist2 = (a, b) => (a.car.x - b.car.x) ** 2 + (a.car.z - b.car.z) ** 2;

function knockOut(race, r, ev, why) {
  r.out = race.clock;
  r.car.vx = r.car.vz = r.car.u = r.car.v = r.car.r = 0;
  ev.push({ type: "out", racer: r.id, player: r.player, why, left: alive(race).length });
  if (r.player) end(race, ev, false);
  else if (alive(race).length === 1 && race.player.out === null) end(race, ev, true);
}
function end(race, ev, win) {
  const m = race.mode;
  if (m.over) return;
  m.over = true;
  m.win = win;
  const p = race.player;
  if (p.finished === null) p.finished = race.clock;
  ev.push({ type: "modeEnd", player: true, kind: m.kind, win, score: m.score });
}

/** One fixed step of mode rules. `from` = index in ev where this step's events start. */
export function stepMode(race, ev, from) {
  const m = race.mode;
  if (m?.kind === "haul") return stepHaul(race, ev, from); // the trailer moves on the line too
  if (!m || m.over || race.phase === "countdown") return;
  m.time = race.clock;
  const p = race.player;
  if (m.kind === "bomb") {
    const live = alive(race);
    if (m.holder === null) {
      if (race.clock < m.armAt) return;
      // The bomb goes to the leader (something to run from), or after a blast to the car nearest the blast.
      const lead = live.slice().sort((a, b) => b.progress - a.progress)[0];
      m.holder = (m.blast ? live.slice().sort((a, b) => (a.car.x - m.blast.x) ** 2 + (a.car.z - m.blast.z) ** 2 - ((b.car.x - m.blast.x) ** 2 + (b.car.z - m.blast.z) ** 2))[0] : lead).id;
      m.fuse = m.fuseMax;
      ev.push({ type: "bomb", racer: m.holder, player: race.racers[m.holder].player, fuse: m.fuse });
    }
    const h = race.racers[m.holder];
    // Pass on touch (the touch pairs come from the contact solver this step).
    for (const [i, j] of race.touches) {
      const other = i === m.holder ? j : j === m.holder ? i : -1;
      if (other < 0 || race.racers[other].out !== null) continue;
      if ((m.immune.get(other) ?? -99) > race.clock) continue;
      m.immune.set(m.holder, race.clock + BOMB.immune);
      m.holder = other;
      m.passes++;
      if (h.player) m.score += 100; // passing it on is worth something
      ev.push({ type: "bomb", racer: other, from: h.id, player: race.racers[other].player || h.player, fuse: m.fuse });
      break;
    }
    // AI carriers hunt the nearest car; when that car is behind them they ease off and let it come.
    for (const r of live) {
      if (r.player || !r.driver) continue;
      r.driver.base ??= r.driver.pace;
      r.driver.homeBase ??= r.driver.home;
      r.driver.pace = r.driver.base;
      r.driver.home = r.driver.homeBase;
      r.chase = null;
    }
    const H = race.racers[m.holder];
    if (!H.player && H.driver) {
      let best = null;
      for (const o of live) if (o !== H && (m.immune.get(o.id) ?? -99) <= race.clock && (!best || dist2(o, H) < dist2(best, H))) best = o;
      if (best) {
        H.chase = best.id;
        H.driver.home = H.driver.lane = best.car.track?.d ?? 0;
        H.driver.pace = best.progress > H.progress ? BOMB.chasePace : BOMB.waitPace;
      }
    }
    m.fuse -= STEP;
    if (m.fuse <= 0) {
      const boom = race.racers[m.holder];
      m.blast = { x: boom.car.x, z: boom.car.z };
      ev.push({ type: "boom", racer: boom.id, player: boom.player, x: boom.car.x, y: boom.car.y, z: boom.car.z });
      m.holder = null;
      m.armAt = race.clock + BOMB.grace;
      m.fuseMax = Math.max(BOMB.minFuse, m.fuseMax - BOMB.shrink);
      knockOut(race, boom, ev, "boom");
      if (!boom.player && !m.over) m.score += 250; // survived a blast
    }
  } else if (m.kind === "elimination") {
    const live = alive(race);
    const L = race.track.length;
    const lead = Math.max(...live.map((r) => r.progress));
    if (lead >= m.gate * L) {
      m.gate += ELIM.every;
      const last = live.slice().sort((a, b) => a.progress - b.progress)[0];
      m.knocked++;
      if (!last.player) m.score += 200;
      knockOut(race, last, ev, "last");
    }
  } else if (m.kind === "drift") {
    m.left = Math.max(0, DRIFTX.time - race.clock);
    const c = p.car;
    if (c.drift.on) {
      m.ticks++;
      if (inZone(m.zones, c.track.s)) m.zoneTicks++;
    }
    for (let k = from; k < ev.length; k++) {
      const e = ev[k];
      if (!e.player) continue;
      if (e.type === "wall") m.chain = 1;
      if (e.type === "driftLost") (m.chain = 1), (m.ticks = m.zoneTicks = 0);
      if (e.type === "driftEnd") {
        const zone = m.ticks > 0 && m.zoneTicks / m.ticks > 0.5;
        m.chain = race.clock - m.lastEnd <= DRIFTX.chainGap ? Math.min(DRIFTX.chainMax, m.chain + 1) : 1;
        m.lastEnd = race.clock;
        const mult = m.chain * (zone ? DRIFTX.zone : 1);
        const pts = Math.round(e.points * mult);
        m.score += pts;
        m.best = Math.max(m.best, pts);
        m.drifts++;
        m.ticks = m.zoneTicks = 0;
        ev.push({ type: "driftScore", player: true, points: pts, mult, zone });
      }
    }
    if (m.left <= 0) end(race, ev, true);
  } else if (m.kind === "getaway") {
    m.left = Math.max(0, GETAWAY.time - race.clock);
    const speed = Math.hypot(p.car.u, p.car.v);
    let near = false;
    for (const r of race.racers) {
      if (r.player || !r.driver) continue;
      r.chase = p.id;
      const behind = p.progress - r.progress;
      // Cops aim for the player's line. In city traffic they only lock on once close; further back they pick their own way
      // through the civilians (otherwise they ride the gap the player just cleared and never meet traffic).
      r.driver.home = p.car.track?.d ?? 0;
      if (!race.traffic || behind < GETAWAY_CITY.lockOn || r.driver.laneT <= 0) r.driver.lane = r.driver.home;
      r.driver.pace = behind > 25 ? (race.traffic ? GETAWAY_CITY.pace : GETAWAY.pace) : race.traffic ? GETAWAY_CITY.closePace : GETAWAY.closePace;
      if (dist2(r, p) < GETAWAY.near ** 2) near = true;
    }
    for (const [i, j] of race.touches) {
      if (i !== p.id && j !== p.id) continue;
      const o = i === p.id ? j : i; // one bump = one hit of heat, however long the cars stay in contact
      if (race.clock - (m.bumpAt.get(o) ?? -9) > 0.6) m.heat += GETAWAY.bump;
      m.bumpAt.set(o, race.clock);
    }
    const G = race.traffic ? { ...GETAWAY, ...GETAWAY_CITY } : GETAWAY;
    m.heat += near ? (speed < G.slowSpeed ? G.heatSlow : G.heatFast) * STEP : -GETAWAY.cool * STEP;
    m.heat = Math.max(0, Math.min(1, m.heat));
    m.peak = Math.max(m.peak, m.heat);
    m.score = Math.round(Math.max(0, p.progress) / 10) * 10 + (race.traffic?.redRuns ?? 0) * 100; // city: +100 per red light run
    if (m.heat >= 1) {
      ev.push({ type: "busted", player: true });
      end(race, ev, false);
    } else if (m.left <= 0) {
      m.score += 1000;
      ev.push({ type: "escaped", player: true });
      end(race, ev, true);
    }
  }
}

/** Place of the player at the end of a knockout mode: 1 + cars still running when it went out. */
export function modePlace(race) {
  const p = race.player;
  if (p.out === null) return 1;
  return race.racers.filter((r) => r !== p && (r.out === null || r.out > p.out)).length + 1;
}

// ---- Daily Run: one seeded challenge per UTC day (the date is always passed in, never read here). ----
const hashStr = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};
const DAILY_KINDS = ["drift", "getaway", "bomb", "elimination", "drift", "getaway", "trial"];
/** dayKey "YYYY-MM-DD" -> { day, kind, paint, rivalPace, goal } (same for everyone on that day). */
export function dailyRun(dayKey) {
  const h = hashStr("rift:" + dayKey);
  const kind = DAILY_KINDS[h % DAILY_KINDS.length];
  const rivalPace = 0.97 + ((h >>> 8) % 7) * 0.01; // 0.97 .. 1.03: some days the pack is quicker
  const paint = (h >>> 16) % 8;
  const goal = { drift: 6000 + ((h >>> 4) % 5) * 1000, getaway: 2500 + ((h >>> 6) % 4) * 500, bomb: 1, elimination: 1, trial: 0 }[kind];
  return { day: dayKey, kind, rivalPace: +rivalPace.toFixed(2), paint, goal };
}
