// What one mark means, told as a story: where it reaches, what it is short of, and what every bit of improvement opens. Pure.
import { better, fit, gap, isTime, show } from "./marks.mjs";
import { LEVEL, miles } from "./schools.mjs";
const MONEY = (s) => !["D3", "IVY"].includes(s.l);
/** Which object flies through the story. */
export const objectFor = (ev) => (ev === "DT" ? "disc" : ["SP", "HT"].includes(ev) ? "shot" : ["HH", "300H", "400H", "55H", "60H", "100H", "110H"].includes(ev) ? "hurdle" : ["HJ", "PV", "LJ", "TJ", "MU", "JT"].includes(ev) ? "medal" : "watch");
/** The smallest change worth showing on the slider, in the event's own unit. */
export const stepOf = (ev) => (ev === "MU" ? 25 : isTime(ev) ? (["100", "200", "HH", "55", "60"].includes(ev) ? 0.01 : ["400", "300H", "400H"].includes(ev) ? 0.05 : ["XC", "5000"].includes(ev) ? 1 : 0.5) : ["HJ", "PV"].includes(ev) ? 0.0254 : 0.0254 * 3);
/** How a gap is said: "0.30 seconds faster", "4′ 2″ farther". */
export const more = (ev, have, want) => `${gap(ev, have, want)} ${ev === "MU" ? "more" : isTime(ev) ? "faster" : ["HJ", "PV"].includes(ev) ? "higher" : "farther"}`;
const stepName = (s, k) => (!MONEY(s) ? "the sheet" : k === 3 ? "the walk-on step" : "the scholarship step");
/** Everything the story shows for one event. Junior colleges don't publish marks, so they are never counted. */
export function story(me, ev, schools, est, home) {
  const mark = me.marks?.[ev]; if (mark === undefined) return null;
  const one = { ...me, marks: { [ev]: mark }, lead: ev }, near = (l) => [...l].sort((a, b) => (b.i ? 1 : 0) - (a.i ? 1 : 0) || (miles(home, a) ?? 1e9) - (miles(home, b) ?? 1e9)), walk = [], pay = [], ahead = []; let own = 0;
  for (const s of schools) {
    if (!(me.sex === "m" ? s.tm : s.tw)) continue; const f = fit(one, s, est), r = f.rows[0]; if (f.sheet.borrowed || !r) continue;
    if (f.level) { (f.level < 3 && MONEY(s) ? pay : walk).push(s); if (f.sheet.own) own++; }
    // the next thing this school would open: a place on the team first, then money. A full ride is not promised by any mark, so it isn't on the ladder.
    const ks = Object.keys(r.steps).map(Number).sort((a, b) => b - a), k = f.level ? (MONEY(s) && f.level === 3 ? ks.find((x) => x < 3) : undefined) : ks[0]; if (k === undefined) continue;
    ahead.push({ s, want: r.steps[k], k, kind: k === 3 || !MONEY(s) ? "walk" : "pay", own: f.sheet.own });
  }
  ahead.sort((a, b) => (isTime(ev) ? b.want - a.want : a.want - b.want));
  // The rungs are the usual marks at a level, because that is where many teams open at once.
  const by = new Map(); for (const a of ahead) if (!a.own) { const key = `${a.s.l}:${a.k}`, g = by.get(key) ?? { want: a.want, kind: a.kind, l: a.s.l, n: 0 }; g.n++; by.set(key, g); }
  const rungs = [...by.values()].filter((g) => g.n >= 20).map((g) => ({ ...g, say: `${show(ev, g.want)} is the usual ${MONEY({ l: g.l }) ? (g.kind === "walk" ? "walk-on mark" : "scholarship mark") : "mark to make the team"} ${WHERE[g.l] ?? `in ${LEVEL[g.l].short}`}.` })).slice(0, 4);
  if (!rungs.length && ahead.length) { const a = ahead[0]; rungs.push({ want: a.want, kind: a.kind, l: a.s.l, n: 1, say: `${show(ev, a.want)} is the next step on a school’s own sheet.` }); }
  return { ev, mark, walk: near(walk), pay: near(pay), total: walk.length + pay.length, own, ahead, rungs, first: walk.length + pay.length ? null : ahead[0] ?? null, far: far(me, ahead, home, ev, mark) };
}
const WHERE = { P4: "on the biggest teams", D1: "in Division I", D2: "in Division II", D3: "in Division III", NAIA: "in the NAIA", IVY: "in the Ivy League" };
/** Schools to chase: the ones on the athlete's own list first, then the biggest teams near home. Closest gap first. */
function far(me, ahead, home, ev, mark) {
  const mine = ahead.filter((a) => me.schools?.[a.s.id] && me.schools[a.s.id].st !== "done"), big = ahead.filter((a) => a.s.l === "P4" && !mine.includes(a)).sort((a, b) => (miles(home, a.s) ?? 1e9) - (miles(home, b.s) ?? 1e9)), rest = ahead.filter((a) => a.s.l === "D1" && !mine.includes(a)).sort((a, b) => (miles(home, a.s) ?? 1e9) - (miles(home, b.s) ?? 1e9));
  return [...mine, ...big, ...rest].slice(0, 4).map((a) => ({ ...a, d: Math.abs(a.want - mark), gap: gap(ev, mark, a.want), to: stepName(a.s, a.k) })).sort((a, b) => a.d - b.d);
}
/** What a better mark opens: schools that were out of reach, and schools where it now reaches money. */
export function opens(st, v) { const got = st.ahead.filter((a) => !better(st.ev, a.want, v)); return { walk: got.filter((a) => a.kind === "walk"), pay: got.filter((a) => a.kind === "pay"), last: got.slice(-60).reverse(), rung: [...st.rungs].reverse().find((r) => !better(st.ev, r.want, v)) ?? null }; }
