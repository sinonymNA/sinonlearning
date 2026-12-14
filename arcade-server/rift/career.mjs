// Career tour: a ladder of hand-made events in four cups, each with three star goals. Stars open the next cup.
// Pure: the game keeps { eventId: bestStars } in localStorage (riftrunner:v1 -> tour) and asks this module the rest.
// Targets were set from bot runs (see ARCADE_RIFT.md, Career): star 1 is a clean finish, star 3 needs real driving.

/**
 * Goal types (all read from a result, see starsFor):
 *   place  finish in position v or better   lap    best lap under v seconds
 *   score  mode score of at least v          survive Getaway: last v seconds (an escape counts as surviving)
 *   escape Getaway: get away
 */
export const CUPS = [
  { id: "dust", name: "Dust Devils", need: 0 },
  { id: "neon", name: "Neon Nights", need: 5 },
  { id: "rift", name: "Rift Masters", need: 12 },
  { id: "legend", name: "Legends", need: 20 },
];
const PODIUM = [
  { type: "place", v: 3 },
  { type: "place", v: 2 },
  { type: "place", v: 1 },
];
export const EVENTS = [
  { id: "first-light", cup: "dust", name: "First Light", track: "canyon", kind: "race", laps: 2, pace: 0.94, goals: PODIUM },
  { id: "hot-lap", cup: "dust", name: "Hot Lap", track: "canyon", kind: "trial", goals: [{ type: "lap", v: 118 }, { type: "lap", v: 110 }, { type: "lap", v: 104 }] },
  { id: "sideways", cup: "dust", name: "Sideways", track: "canyon", kind: "drift", goals: [{ type: "score", v: 600 }, { type: "score", v: 1500 }, { type: "score", v: 3000 }] },
  { id: "harbor-lights", cup: "neon", name: "Harbor Lights", track: "harbor", kind: "race", laps: 2, pace: 0.97, goals: PODIUM },
  { id: "hot-potato", cup: "neon", name: "Hot Potato", track: "harbor", kind: "bomb", goals: PODIUM },
  { id: "rush-hour", cup: "neon", name: "Rush Hour", track: "metro", kind: "getaway", goals: [{ type: "survive", v: 30 }, { type: "survive", v: 60 }, { type: "escape" }] },
  { id: "mirror-mesa", cup: "rift", name: "Mirror Mesa", track: "canyon:m", kind: "race", laps: 3, pace: 1.0, goals: PODIUM },
  { id: "knockout", cup: "rift", name: "Knockout", track: "canyon", kind: "elimination", goals: PODIUM },
  { id: "downtown-dash", cup: "rift", name: "Downtown Dash", track: "metro", kind: "race", laps: 2, pace: 0.9, goals: PODIUM },
  { id: "harbor-hot-lap", cup: "legend", name: "Harbor Hot Lap", track: "harbor", kind: "trial", goals: [{ type: "lap", v: 102 }, { type: "lap", v: 95 }, { type: "lap", v: 90 }] },
  { id: "reverse-run", cup: "legend", name: "Reverse Run", track: "harbor:r", kind: "race", laps: 3, pace: 1.04, goals: PODIUM },
  { id: "final-rift", cup: "legend", name: "The Final Rift", track: "canyon:mr", kind: "race", laps: 3, pace: 1.07, goals: PODIUM },
];
export const MAX_STARS = EVENTS.length * 3;

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const nth = (n) => n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
/** Plain words for a goal ("Finish 3rd or better", "Best lap under 1:50", "Score 1,500"). */
export function goalText(g) {
  if (g.type === "place") return g.v === 1 ? "Win" : `Finish ${nth(g.v)} or better`;
  if (g.type === "lap") return `Best lap under ${clock(g.v)}`;
  if (g.type === "score") return `Score ${g.v.toLocaleString("en-US")}`;
  if (g.type === "survive") return `Survive ${g.v} s`;
  return "Escape the police";
}

/** result: { place, lap (best lap s), score, win, clock (s survived) }. Is this one goal met? */
export function goalMet(g, r) {
  if (!r) return false;
  if (g.type === "place") return r.place >= 1 && r.place <= g.v;
  if (g.type === "lap") return r.lap > 0 && r.lap < g.v;
  if (g.type === "score") return (r.score ?? 0) >= g.v;
  if (g.type === "survive") return !!r.win || (r.clock ?? 0) >= g.v;
  if (g.type === "escape") return !!r.win;
  return false;
}
/** Stars for a run: every goal met counts (they are ordered easiest first, so this is 0..3). */
export const starsFor = (ev, r) => ev.goals.filter((g) => goalMet(g, r)).length;

export const eventById = (id) => EVENTS.find((e) => e.id === id) ?? null;
/** Sum of best stars over the tour. */
export const totalStars = (tour) => EVENTS.reduce((n, e) => n + Math.max(0, Math.min(3, Math.floor(tour?.[e.id] ?? 0))), 0);
export const cupOpen = (cupId, tour) => totalStars(tour) >= (CUPS.find((c) => c.id === cupId)?.need ?? Infinity);
export const eventOpen = (id, tour) => {
  const e = eventById(id);
  return !!e && cupOpen(e.cup, tour);
};
/** Record a run; returns { tour (new object), stars, before, gained, opened: [cup ids newly opened] }. */
export function recordRun(tour, id, result) {
  const e = eventById(id);
  const before = Math.floor(tour?.[id] ?? 0);
  if (!e) return { tour: { ...tour }, stars: 0, before, gained: 0, opened: [] };
  const stars = starsFor(e, result);
  const next = { ...tour, [id]: Math.max(before, stars) };
  const opened = CUPS.filter((c) => !cupOpen(c.id, tour) && cupOpen(c.id, next)).map((c) => c.id);
  return { tour: next, stars, before, gained: Math.max(0, stars - before), opened };
}
/** The event to suggest next: the first open event that is not 3-starred (or null when the tour is done). */
export function nextEvent(tour) {
  return EVENTS.find((e) => eventOpen(e.id, tour) && (tour?.[e.id] ?? 0) < 3) ?? null;
}
