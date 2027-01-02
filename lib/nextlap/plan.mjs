// What comes next for one athlete: deadlines, coaches who haven't answered, and the few things every senior has to do. Pure.
import { daysTo, date } from "./money.mjs";
import { gradeOf, mayReply } from "./letter.mjs";
export const WAIT = 10;
export const MUST = [
  { id: "ncaa", t: "Register with the NCAA Eligibility Center", why: "You can’t compete in Division I or II without it.", u: "https://web3.ncaa.org/ecwr3/", from: "junior" },
  { id: "naia", t: "Register with PlayNAIA", why: "NAIA schools need this one.", u: "https://play.mynaia.org/", from: "senior" },
  { id: "fafsa", t: "Send in the FAFSA", why: "Almost every dollar in this app that says “need” starts with it.", u: "https://studentaid.gov/h/apply-for-aid/fafsa", from: "senior" },
  { id: "hope", t: "Check your HOPE or Zell Miller standing", why: "The state works out its own GPA from your classes, and it is often lower than the one on your transcript.", u: "https://www.gafutures.org/", from: "junior" },
  { id: "film", t: "Put your film in one link", why: "One short video with your best attempts is enough.", from: "freshman" },
];
const ORDER = ["freshman", "sophomore", "junior", "senior"];
export function musts(me, now) { const g = gradeOf(me.grad, now) ?? "senior"; return MUST.filter((m) => ORDER.indexOf(g) >= ORDER.indexOf(m.from) && !(me.done ?? []).includes(m.id) && !(m.id === "film" && me.film)); }
/** Everything with a day on it, soonest first. */
export function next(me, money, now) {
  const out = []; for (const m of money) { if (me.money?.[m.id] !== "todo") continue; const n = m.d ? daysTo(now, m.d) : 400; if (n >= 0) out.push({ kind: "money", id: m.id, n, t: m.n, say: m.d ? `Due ${date(m.d)}` : m.dn }); }
  for (const [id, t] of Object.entries(me.schools ?? {})) if (t.st === "wrote") { const gone = daysTo(t.on, now); if (gone >= WAIT && mayReply(me.grad, now)) out.push({ kind: "again", id: +id, n: -1, gone }); }
  return out.sort((a, b) => a.n - b.n);
}
