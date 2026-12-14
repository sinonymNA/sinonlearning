// Garage unlocks: car bodies, track layouts, paints and liveries, earned ONLY by playing (career stats). No random
// rewards, no currency, no real money. Pure: the game keeps the stats in localStorage and asks this module what is open.

/** Career stats every run adds to. */
export const STATS = {
  races: "races finished",
  wins: "wins",
  podiums: "podium finishes",
  laps: "laps driven",
  drift: "drift points",
  near: "near misses",
  rifts: "rift gates passed",
  trials: "time trials run",
  modeWins: "mode wins",
};
export const emptyStats = () => Object.fromEntries(Object.keys(STATS).map((k) => [k, 0]));

/** run: { kind: "race" | "trial" | mode id, place, laps, drift, near, rifts, win } -> a new stats object. */
export function addRun(stats, run) {
  const s = { ...emptyStats(), ...stats };
  const n = (v) => Math.max(0, Math.floor(Number(v) || 0));
  s.laps += n(run.laps);
  s.drift += n(run.drift);
  s.near += n(run.near);
  s.rifts += n(run.rifts);
  if (run.kind === "race") {
    s.races++;
    if (run.place === 1) s.wins++;
    if (run.place >= 1 && run.place <= 3) s.podiums++;
  } else if (run.kind === "trial") s.trials++;
  else if (run.win) s.modeWins++;
  return s;
}

// finish: gloss (default) | chrome | matte | pearl
export const UNLOCKS = [
  { id: "body:rally", kind: "body", name: "Dust Hatch", need: ["races", 3] },
  { id: "body:muscle", kind: "body", name: "Iron Comet", need: ["drift", 20000] },
  { id: "track:harbor", kind: "track", name: "Neon Harbor", need: ["races", 1] },
  { id: "layout:m", kind: "layout", name: "Mirror layouts", need: ["laps", 15] },
  { id: "layout:r", kind: "layout", name: "Reverse layouts", need: ["wins", 2] },
  { id: "layout:mr", kind: "layout", name: "Mirror Reverse layouts", need: ["podiums", 8] },
  { id: "paint:chrome", kind: "paint", name: "Liquid Chrome", paint: { color: 0xd4d8dd, stripe: 0x15171c, finish: "chrome" }, need: ["wins", 5] },
  { id: "paint:pearl", kind: "paint", name: "Pearl", paint: { color: 0xf1ede4, stripe: 0x2a6dff, finish: "pearl" }, need: ["laps", 30] },
  { id: "paint:rift", kind: "paint", name: "Rift Magenta", paint: { color: 0xe0187c, stripe: 0x19e6ff, finish: "gloss" }, need: ["rifts", 25] },
  { id: "paint:gold", kind: "paint", name: "Gold Rush", paint: { color: 0xc8962a, stripe: 0x111214, finish: "chrome" }, need: ["podiums", 10] },
  { id: "paint:stealth", kind: "paint", name: "Matte Stealth", paint: { color: 0x2b2e33, stripe: 0x7cff3a, finish: "matte" }, need: ["modeWins", 3] },
  { id: "paint:lime", kind: "paint", name: "Toxic Lime", paint: { color: 0x9be22a, stripe: 0x15171c, finish: "pearl" }, need: ["near", 40] },
  { id: "livery:bolt", kind: "livery", name: "Side Bolt", livery: 2, need: ["drift", 5000] },
  { id: "livery:roundel", kind: "livery", name: "Roundel", livery: 5, need: ["races", 10] },
  { id: "livery:checker", kind: "livery", name: "Checker Hood", livery: 4, need: ["wins", 3] },
  { id: "livery:twotone", kind: "livery", name: "Two-Tone", livery: 6, need: ["trials", 3] },
  { id: "livery:flames", kind: "livery", name: "Flames", livery: 3, need: ["drift", 40000] },
];
/** Liveries: 0 plain and 1 twin stripes are open from the start; the rest are in UNLOCKS. */
export const LIVERIES = [
  { id: "livery:plain", name: "Plain", livery: 0 },
  { id: "livery:stripes", name: "Twin Stripes", livery: 1 },
  ...UNLOCKS.filter((u) => u.kind === "livery"),
];

/** One of each stat, for "1 race finished" (not "1 races finished"). */
export const STAT_ONE = { races: "race finished", wins: "win", podiums: "podium finish", laps: "lap driven", drift: "drift point", near: "near miss", rifts: "rift gate passed", trials: "time trial run", modeWins: "mode win" };
export const howTo = (u) => `${u.need[1].toLocaleString("en-US")} ${u.need[1] === 1 ? STAT_ONE[u.need[0]] : STATS[u.need[0]]}`;
export const progressOf = (u, stats) => ({ have: Math.min(stats?.[u.need[0]] ?? 0, u.need[1]), need: u.need[1] });
export const isOpen = (id, stats) => {
  const u = UNLOCKS.find((x) => x.id === id);
  return !u || (stats?.[u.need[0]] ?? 0) >= u.need[1];
};
/** Ids of every item open with these stats. */
export const openIds = (stats) => UNLOCKS.filter((u) => isOpen(u.id, stats)).map((u) => u.id);
/** Items that became open between two stats snapshots (for the results screen). */
export const newlyOpen = (before, after) => UNLOCKS.filter((u) => !isOpen(u.id, before) && isOpen(u.id, after));
/** Is this track layout ("harbor:mr") open? */
export function layoutOpen(id, stats) {
  const [base, v = ""] = String(id).split(":");
  if (base !== "canyon" && !isOpen("track:" + base, stats)) return false;
  return !v || isOpen("layout:" + v, stats);
}
/** The next few things to earn, closest first (share of the goal reached). */
export function nextUp(stats, n = 3) {
  return UNLOCKS.filter((u) => !isOpen(u.id, stats))
    .map((u) => ({ u, f: (stats?.[u.need[0]] ?? 0) / u.need[1] }))
    .sort((a, b) => b.f - a.f)
    .slice(0, n)
    .map((x) => x.u);
}
