// The way from one throw to a goal: how far apart the steps are, which comes first, and whether strength is what is missing. Pure.
// The film shows a disc and never a body, so nothing here says what somebody's feet did. The order of the steps comes from numbers only:
// this throw, the standing throw, and the angle when it is off by more than the reading can see. THROWLAB.md says where each figure is from.
import { DISCS, FLIGHTS, FT, G, MPH, speedFor } from "./flight.mjs";
import { gains } from "./plan.mjs";

const five = (n) => Math.round(n / 5) * 5, mphFor = (feet, disc) => speedFor(feet * FT, { disc, tilt: FLIGHTS.usual }) * MPH;

/** How much of a full throw a good standing throw reaches. No study gives this. Throwers and coaches say four fifths to nine tenths, so only a throw well outside that decides anything. */
export const STAND = { good: 0.82, turnIdle: 0.92, finishWeak: 0.72 };

/** What is known of lifts and distance. `did` is one real throw and that thrower's best lifts, given by the author of this site. `chart` is one coach's published table. */
export const LIFTS = {
  boys: { did: { feet: 180, bench: 185, squat: 225 }, chart: { feet: 150, bench: 275, squat: 300, clean: 235, page: "https://www.throwsuniversity.com/post/benchmark-lifts-to-throw-150-feet-high-school-discus" } },
  women: { chart: { feet: 120, bench: 135, squat: 165, page: "https://www.throwsuniversity.com/post/benchmark-lifts-to-throw-120-feet-high-school-girls-discus" } },
};
const NAMES = { bench: "bench", squat: "squat", clean: "clean" }, KEYS = Object.keys(NAMES);

/** "185", "185 lb", "84 kg", or a set such as "155 x 5", as the most that could be lifted once. Nobody should have to try a heaviest lift to use a web page. */
export function readLift(text) {
  const m = String(text).trim().match(/^(\d{2,3}(?:\.\d)?)\s*(lbs?|pounds?|kgs?|kilos?)?\s*(?:(?:x|×|for|\*)\s*(\d{1,2}))?$/i); if (!m) return null;
  const lb = m[1] * (/^k/i.test(m[2] ?? "") ? 2.20462 : 1), reps = m[3] ? +m[3] : 1; if (reps < 1 || reps > 12) return null;
  const one = reps === 1 ? lb : lb * (1 + reps / 30); return one >= 45 && one <= 900 ? { lb: Math.round(one), set: reps > 1 } : null; // Epley's sum for a set
}

/** The squat whose bar takes as much energy to stand up with as the disc carries away at that distance. The bar rises about two feet; the body it is on is left out. */
export function asSquat(feet, disc = "boys") { const v = speedFor(feet * FT, { disc, tilt: FLIGHTS.usual }); return five((0.5 * DISCS[disc].kg * v * v) / (G * 0.6) * 2.20462); }

/** Whether these lifts are enough for the goal. `yes` means that a real thrower went at least that far with no more; `near` and `build` say how far off that is. `none`: nothing is known for this disc and distance. */
export function strong({ bench, squat, clean, goal, disc = "boys" }) {
  const mine = { bench, squat, clean }, given = KEYS.filter((k) => mine[k]); if (!given.length) return null;
  const { did, chart } = LIFTS[disc] ?? {}, say = (o) => ({ ...o, did, chart });
  const against = (known, from) => { const both = given.filter((k) => known[k]); if (!both.length || goal > known.feet) return null; const short = both.filter((k) => mine[k] < 0.97 * known[k]).map((k) => ({ lift: NAMES[k], by: known[k] - mine[k] })), least = Math.min(...both.map((k) => mine[k] / known[k])); return say({ from, says: !short.length ? "yes" : least >= 0.8 ? "near" : "build", short, over: both.length }); };
  return (did && against(did, "did")) || (chart && against(chart, "chart")) || say({ from: null, says: "none", short: [], over: 0 });
}

const lighter = { women: ["a 750 g", "a 1.25 kg"], boys: ["a 1.5 kg", "a 1.75 kg"], junior: ["a 1.6 kg", "a 2 kg"], men: ["a 1.75 kg", "a 2.25 kg"] };
const about = { finish: "Win the standing throw", turn: "Make the turn pay", rhythm: "Start slow and keep speeding up", speed: "Throw fast, and throw a lot" };

/** The whole way: `steps`, each with a distance, the speed it needs, one thing to work on and a number that says when it is done. */
export function path({ feet, speed, angle, angleGive = 9, disc = "boys", goal, stand = null }) {
  const now = speed * MPH, gap = goal - feet, need = mphFor(goal, disc); if (gap <= 2) return { there: true, now, need, more: need - now, steps: [] };
  const n = Math.max(1, Math.min(4, Math.ceil(gap / 20 - 0.25))), share = stand ? stand / feet : null, adds = stand ? feet - stand : null;
  const why = share === null ? "guess" : share > STAND.turnIdle ? "turn" : share < STAND.finishWeak ? "finish" : "even";
  const order = why === "turn" ? ["turn", "finish", "rhythm", "speed"] : ["finish", "turn", "rhythm", "speed"], work = n === 1 ? [why === "even" ? "rhythm" : order[0]] : [...order.slice(0, n - 1), "speed"];
  // One thing the film can see by itself: an angle further off than the reading could be wrong.
  const a = gains({ speed, angle, angleGive, disc }).find((g) => g.id === "angle"), quick = !a.unsure && a.feet >= 2 ? { feet: Math.round(a.feet), way: a.way, angle: Math.round(angle) } : null;
  let last = feet; const steps = work.map((id, i) => {
    const to = i === n - 1 ? goal : Math.max(five(feet + (gap * (i + 1)) / n), Math.ceil((last + 1) / 5) * 5), from = last; last = to;
    // The standing throw to reach is about four fifths of the full one, and never less than it is today.
    const good = STAND.good * to, stands = five(Math.max(good, stand ? Math.min(stand, 0.95 * to) : 0));
    return { id, to, from, mph: mphFor(to, disc), more: mphFor(to, disc) - (i ? mphFor(from, disc) : now), stand: stands, title: about[id], ...words({ id, to, from, stand, adds, why, stands, disc, first: i === 0 }) };
  });
  return { there: false, now, need, more: need - now, gap, why, share, adds, quick, steps };
}

function words({ id, to, stand, adds, why, stands, disc, first }) {
  const f = (n) => `${Math.round(n)} feet`;
  if (id === "finish") return {
    why: first && why === "finish" ? `The standing throw goes ${f(stand)} and the turn adds ${f(adds)}. The turn is doing its share, so the next feet are in the finish.`
      : first && why === "guess" ? "Every full throw ends in this position, so whatever it gains, the full throw gains too." : "Every full throw ends in this position. A better one gives the turn something to add to.",
    look: "The back foot and hip turn first and the arm comes last, on a long loose pull. The front side stops hard, so the speed goes on into the disc.",
    drill: "Ten standing throws and ten half turns before any full ones, three days a week.", done: `a standing throw of about ${f(stands)}` };
  if (id === "turn") return {
    why: first && why === "turn" ? (adds > 0 ? `The standing throw already goes ${f(stand)}, and the whole turn adds only ${f(adds)}. This is the biggest thing your numbers show.` : `The standing throw goes ${f(stand)}, as far as the full one or further. The turn is costing feet, and it is the biggest thing your numbers show.`)
      : "The turn is there to have the disc moving before the finish starts. It pays when you arrive in the middle balanced, with the disc still behind you.",
    look: "Leave the back of the circle slowly, balanced over the pivot foot, and sweep the free leg wide. Land in the middle with the disc still behind you.",
    drill: "Ten South African drills, ten full turns without letting go, then ten full throws at an easy pace.", done: `full throws that beat the standing throw by about ${f(five(to - stands))}` };
  if (id === "rhythm") return {
    why: "The disc should be quicker at every moment than the moment before. About two thirds of its speed is made in the last part of the throw.",
    look: "The back foot keeps turning as it lands, and the front foot gets down straight after it. Watch for a pause in the middle, because the disc slows down there.",
    drill: "Film every fifth throw, put it in here with its distance, and do more of whatever the fastest one felt like.", done: `three throws in one day at ${Math.round(mphFor(to, disc))} mph` };
  const [light, heavy] = lighter[disc]; return {
    why: "By now the throw works. What is left is doing the same thing faster, and doing it on the day.",
    look: "The throw keeps its shape when it speeds up. If it falls apart, slow the back of the circle down and keep the finish.",
    drill: `Full throws with ${light} disc for speed and standing throws with ${heavy}. In the weight room, move a bar you can move fast: cleans and jumps.`, done: `${f(to)} on the tape` };
}

/** The path as a few lines of plain text, for somebody to send to a thrower. No names in it. */
export function sayPath({ feet, goal, way, lifts }) {
  if (way.there) return `${Math.round(feet)} feet, and the goal was ${goal}. Time for a new goal.`;
  const out = [`${Math.round(feet)} feet to ${goal} feet`, `That takes about ${Math.round(way.need)} mph out of the hand. Now: ${Math.round(way.now)}.`]; if (way.quick) out.push(quickly(way.quick));
  way.steps.forEach((s, i) => out.push("", `${i + 1}. ${s.to} feet: ${s.title}`, s.look, s.drill, `Done when: ${s.done}.`)); if (lifts?.says === "yes") out.push("", `Strong enough for ${goal} feet already.`); return out.join("\n");
}
export const quickly = (q) => `It left the hand at ${q.angle} degrees, which is ${q.way > 0 ? "flat. Letting it go higher" : "steep. Keeping it lower"} is worth about ${q.feet} feet with no more speed at all.`;
