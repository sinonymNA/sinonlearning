// The colleges: what each level of the sport gives, distance, search, sorting and shelves. Pure.
import { fit } from "./marks.mjs";
export const LEVEL = {
  P4: { short: "Division I, major conference", name: "NCAA Division I", money: "Athletic scholarships allowed. Most track athletes share them, so a partial is far more common than a full ride." },
  D1: { short: "Division I", name: "NCAA Division I", money: "Athletic scholarships allowed, though not every school funds them for track." },
  IVY: { short: "Division I, Ivy League", name: "Ivy League", money: "No athletic scholarships. Aid depends on what a family can pay, and it can be very large." },
  D2: { short: "Division II", name: "NCAA Division II", money: "Partial athletic scholarships, often added to money for grades." },
  D3: { short: "Division III", name: "NCAA Division III", money: "No athletic scholarships. Money comes from grades and need, and it is often a lot." },
  NAIA: { short: "NAIA", name: "NAIA", money: "Athletic scholarships allowed, often added to money for grades." },
  JUCO: { short: "Two-year college", name: "Junior college", money: "Some give athletic scholarships. Many athletes run two years here, then move to a four-year school." },
  OTH: { short: "Small college league", name: "Small college league", money: "Ask the coach what money there is. It differs from school to school." },
};
export const LEVELS = ["P4", "D1", "IVY", "D2", "NAIA", "D3", "JUCO", "OTH"];
export const MAJORS = { "01": "Agriculture", "03": "Environment", "04": "Architecture", "05": "Cultural studies", "09": "Communication", 10: "Media production", 11: "Computer science", 12: "Cooking and personal services", 13: "Education", 14: "Engineering", 15: "Engineering technology", 16: "Languages", 19: "Family sciences", 22: "Law", 23: "English", 24: "Liberal arts", 25: "Library science", 26: "Biology", 27: "Math", 29: "Military technology", 30: "Mixed studies", 31: "Sports and fitness", 38: "Philosophy and religion", 39: "Ministry", 40: "Physical sciences", 41: "Science technology", 42: "Psychology", 43: "Criminal justice and fire", 44: "Public service", 45: "Social sciences", 46: "Construction trades", 47: "Mechanics and repair", 48: "Welding and machining", 49: "Transportation", 50: "Art, music and theater", 51: "Health and nursing", 52: "Business", 54: "History" };
export const STATES = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "Washington, D.C.", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico" };
/** The everyday name: federal lists write "Ohio State University-Main Campus" and "Alabama A & M University". */
export const nice = (n) => n.replace(/\s+/g, " ").replace(/^The /, "").replace(/ & M /, "&M ").replace(/A & T /, "A&T ").replace(/-Main Campus$|-(Norman|Columbia|Seattle|Pittsburgh) Campus$| Campus Immersion$|-Ann Arbor$|-Twin Cities$|-College Station$|-Bloomington$| at Raleigh$/, "").replace(/ and Agricultural &? ?Mechanical College$/, "").replace(/((?:University|College|Institute|Technology|Technical|State)[^-]*?) ?-+ ?(?=[A-Z])/, "$1, ").replace(/, Madison$/, " at Madison");
export function miles(a, b) { if (!a || !b || b.la === undefined) return null; const r = Math.PI / 180, h = Math.sin(((b.la - a.la) * r) / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(((b.lo - a.lo) * r) / 2) ** 2; return Math.round(7917.5 * Math.asin(Math.sqrt(h))); }
const flat = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const NICK = { uga: "university of georgia", gt: "georgia institute of technology", "georgia tech": "georgia institute of technology", fsu: "florida state", uf: "university of florida", gsu: "georgia state", ksu: "kennesaw", ung: "university of north georgia", lsu: "louisiana state", unc: "north carolina at chapel hill", uab: "alabama at birmingham", usc: "southern california", ucla: "california los angeles", famu: "florida agricultural", fau: "florida atlantic", fiu: "florida international", ucf: "central florida", vt: "virginia polytechnic", "virginia tech": "virginia polytechnic", byu: "brigham young", tcu: "texas christian", smu: "southern methodist", "ole miss": "university of mississippi", ggc: "georgia gwinnett", uwg: "west georgia", ncat: "north carolina a t", "nc state": "north carolina state", "penn state": "pennsylvania state", utc: "tennessee chattanooga", asu: "state university", vsu: "valdosta" };
export function find(list, words) { const q = flat(words); if (!q) return list; const alt = NICK[q]; const hit = (s, w) => { const t = flat(`${s.n} ${s.c} ${STATES[s.s] ?? ""}`); return w.split(" ").every((x) => t.includes(x)); }; const all = list.filter((s) => hit(s, q) || (alt && hit(s, alt))); const score = (s) => (alt && flat(s.n).startsWith(alt) ? 0 : flat(s.n).startsWith(q) ? 1 : flat(s.n).includes(q) ? 2 : 3); return all.sort((a, b) => score(a) - score(b) || b.ug - a.ug); }
/** f: {level:[], far, state, size, major, two, reach, hbcu, own, text}. Every part is optional. */
export function choose(all, f, me, est, home) {
  let l = find(all, f.text ?? ""); const ok = (s) => (!f.level || s.l === f.level || (f.level === "D1" && (s.l === "P4" || s.l === "IVY"))) && (!f.state || s.s === f.state) && (!f.major || (s.mj ?? "").match(/../g)?.includes(String(f.major))) && (!f.size || (f.size === "s" ? s.ug < 2500 : f.size === "m" ? s.ug >= 2500 && s.ug <= 12000 : s.ug > 12000)) && (!f.hbcu || s.hb) && (!f.own || s.mk) && (!f.far || (miles(home, s) ?? 1e9) <= f.far) && (!me?.sex || !f.team || (me.sex === "m" ? s.tm : s.tw) > 0) && (!f.cost || (s.np ?? 1e9) <= f.cost);
  l = l.filter(ok); if (f.reach && me?.sex) l = l.filter((s) => { const x = fit(me, s, est); if (x.sheet.borrowed) return false; return f.reach === "near" ? x.near && !x.level : f.reach === "2" ? x.level && x.level < 3 && !["D3", "IVY"].includes(s.l) : x.level === +f.reach; });
  if (f.sort === "cost") l = [...l].sort((a, b) => (a.np ?? 1e9) - (b.np ?? 1e9)); else if (f.sort === "near") l = [...l].sort((a, b) => (miles(home, a) ?? 1e9) - (miles(home, b) ?? 1e9)); else if (f.sort === "grad") l = [...l].sort((a, b) => (b.gr ?? 0) - (a.gr ?? 0));
  else if (!f.text) l = [...l].sort((a, b) => (b.i ? 1 : 0) - (a.i ? 1 : 0) || (miles(home, a) ?? 1e9) - (miles(home, b) ?? 1e9));
  return l;
}
/** Rows of pictures on the first screen. Each one is a reason to look, and an empty one is left out. */
export function shelves(all, me, est, home) {
  const pic = all, near = (l) => [...l].sort((a, b) => (miles(home, a) ?? 1e9) - (miles(home, b) ?? 1e9)), runs = me?.sex ? pic.filter((s) => (me.sex === "m" ? s.tm : s.tw) > 0) : pic, out = [];
  if (me?.sex && Object.keys(me.marks ?? {}).length) {
    const f = runs.map((s) => [s, fit(me, s, est)]), pays = (s) => !["D3", "IVY"].includes(s.l), by = (...k) => near(f.filter((x) => k.includes(x[1].level) && !x[1].sheet.borrowed && (k[0] > 2 || pays(x[0]))).map((x) => x[0]));
    out.push(["Your mark reaches scholarship money here", [...by(1, 2)], { reach: "2" }], ["Your mark reaches the walk-on step here", by(3), { reach: "3" }], ["Close. A little more and you are on the sheet", near(f.filter((x) => x[1].near && !x[1].sheet.borrowed).map((x) => x[0])), { reach: "near" }]);
  }
  out.push(["Close to home", near(runs), { sort: "near" }], ["Schools that publish their own marks", near(runs.filter((s) => s.mk)), { own: 1 }], ["Historically Black colleges", near(runs.filter((s) => s.hb)), { hbcu: 1 }], ["The big stadiums", near(runs.filter((s) => s.l === "P4")), { level: "P4" }], ["Under $15,000 a year after aid", near(runs.filter((s) => s.np && s.np < 15000 && !s.two)), { cost: 15000 }], ["Small campuses where a freshman can score points", near(runs.filter((s) => s.ug < 2500 && !s.two)), { size: "s" }], ["Two years, then move up", near(runs.filter((s) => s.l === "JUCO")), { level: "JUCO" }]);
  return out.filter((s) => s[1].length > 2).map(([title, l, f]) => ({ title, list: [...l.filter((s) => s.i), ...l.filter((s) => !s.i)].slice(0, 14), count: l.length, f }));
}
const many = (n) => n.toLocaleString("en-US");
/** Facts in whole sentences, only from what the federal file holds. */
export function facts(s, sex, home) {
  const out = [], t = sex === "m" ? s.tm : sex === "w" ? s.tw : 0, d = miles(home, s);
  if (d !== null) out.push([d < 30 ? "Right here" : `${many(d)} miles`, d < 30 ? "It is less than 30 miles from school." : "from school in a straight line. The drive is longer."]);
  out.push([many(s.ug), s.ug < 2500 ? "undergraduates, so you would know most faces by spring." : s.ug > 20000 ? "undergraduates, about the size of a city." : "undergraduates on campus."]);
  if (t) out.push([String(t), `athletes were on the ${sex === "m" ? "men’s" : "women’s"} track team in the last federal count.`]);
  if (s.np !== undefined) out.push([`$${many(s.np)}`, "is what the average student with aid pays for a year, everything included."]);
  if (s.gr) out.push([`${s.gr}%`, "of students finish their degree."]);
  if (s.ad) out.push([`${s.ad}%`, s.ad > 85 ? "of people who apply get in." : "of people who apply get in, so grades matter here."]);
  if (s.er) out.push([`$${many(s.er)}`, "is the middle salary ten years after starting here."]);
  if (s.y) out.push([String(s.y), "is the year it opened."]);
  return out;
}
export const majorsOf = (s) => ((s.mj ?? "").match(/../g) ?? []).map((k, i) => ({ k, name: MAJORS[k] ?? MAJORS[+k], pct: s.mp?.[i] })).filter((m) => m.name);
