/** The first job: the rules. Whole dollars for a year, no screen, no clock. Companies, people and prices are made up. */
import { GA_STANDARD, STANDARD, tax } from "./tax.mjs";
export const $ = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
export const $$ = (n) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const GROWTH = 7, CARD_YEAR = 5.95 * 12 + 26 * 3.5; // the pay card: a monthly fee, and two dollars and change at a machine every payday
/** pay: "hour", "year" or "gig". match: [how much of each dollar, up to what percent of pay]. */
export const OFFERS = {
  courier: { id: "courier", boss: "Hopscotch Courier", title: "Delivery Partner", pay: "gig", rate: 22, hours: 40, weeks: 50, car: 7000, match: null, health: 0, say: "Be your own boss! Earn $22 an hour delivering in your own car, whenever you want.", small: "You are an independent contractor and not an employee. You pay your own taxes and expenses.",
    ask: { kind: "“You’d be a contractor. We don’t take out any taxes, and there’s no overtime. In the spring you pay the whole thing yourself, both halves of Social Security.”", leave: "“You can stop any time, and so can we.”", help: "“No benefits. But you’re your own boss!”", raise: "“The app sets the rates, so nobody here can change them.”" } },
  halden: { id: "halden", boss: "Halden Supply", title: "Warehouse Associate", pay: "hour", rate: 18, hours: 40, over: 0, weeks: 52, match: [1, 3], health: 92, raise: .5, say: "We’re pleased to offer you a full-time position, Monday to Friday, 7:00 to 3:30.", small: "Ten paid days off a year. Health plan and 401(k) from the first day.",
    ask: { kind: "“You’re an employee. We take out the taxes, and anything past 40 hours pays time and a half.”", leave: "“We’d like two weeks’ notice. You wouldn’t owe us anything.”", help: "“There’s a health plan, ten paid days off, and we match the first 3% you put in the 401(k).”", raise: "“I can go up fifty cents. Let’s call it $18.50.”" } },
  copper: { id: "copper", boss: "Copperline Heating & Air", title: "Installer’s Helper", pay: "hour", rate: 19.5, hours: 40, over: 0, weeks: 52, match: null, health: 105, owe: 4500, say: "We’ll teach you the trade! You’ll ride along with a licensed installer and take our ten-week class on paid time.", small: "Training Repayment Agreement: if employment ends for any reason within 24 months, Employee will repay $4,500 in training costs.",
    ask: { kind: "“You’re an employee, 40 hours a week, and the class is on the clock.”", leave: "“The training costs us money. If you go before two years, you pay back the $4,500.”", help: "“There’s a health plan. The 401(k) starts after your first year.”", raise: "“The pay is what it is, but I can change the training part. We’ll take off a little for every month you stay. I’ll put that in the letter.”" } },
  fernway: { id: "fernway", boss: "Fernway Foods", title: "Packing Line Operator", pay: "hour", rate: 18.25, hours: 40, over: 0, weeks: 52, match: [1, 4], health: 88, raise: .5, say: "Welcome to second shift! Your schedule is Monday to Friday, 2:00 to 10:30.", small: "Ten paid days off a year. Health plan and 401(k) from the first day.",
    ask: { kind: "“You’re an employee. Time and a half after 40 hours.”", leave: "“Give us two weeks’ notice if you can. There’s nothing to pay back.”", help: "“There’s a health plan, ten paid days off, and we match the first 4% you put in the 401(k).”", raise: "“I could do $18.75 if you can start on Monday.”" } },
  grill: { id: "grill", boss: "Sunny Side Grill", title: "Assistant Manager", pay: "year", year: 39000, hours: 54, weeks: 52, match: null, health: 120, say: "You’re management material! We’re excited to offer you a salary of $39,000 a year.", small: "This is an exempt position. Salary covers all hours worked.",
    ask: { kind: "“It’s a salary, so you get the same check every week. Most weeks are around 54 hours. Exempt means there’s no overtime.”", leave: "“We’d ask for a month, because you’re a manager.”", help: "“There’s a health plan you can buy into. No 401(k).”", raise: "“Corporate sets the manager salaries. I can’t move that one.”" } },
  greenway: { id: "greenway", boss: "Greenway Market", title: "Shift Lead", pay: "hour", rate: 18.5, hours: 40, over: 5, weeks: 52, match: [.5, 6], health: 108, raise: .5, say: "We’re happy to offer you the Shift Lead position at our Mill Street store.", small: "Most weeks have about five hours of overtime. Health plan and 401(k) from the first day.",
    ask: { kind: "“You’re hourly. Shift leads get about five hours of overtime most weeks, at time and a half.”", leave: "“Two weeks’ notice is plenty.”", help: "“There’s a health plan and ten paid days off. In the 401(k) we add fifty cents for every dollar, up to 6% of your pay.”", raise: "“You have good references. I can do $19.”" } },
  bexley: { id: "bexley", boss: "Bexley & Stroud", title: "Account Coordinator", pay: "year", year: 45000, hours: 50, weeks: 52, match: null, health: 140, say: "Congratulations! We’d love to have you on the team at a salary of $45,000 a year.", small: "This is an exempt position. Salary covers all hours worked.",
    ask: { kind: "“It’s a salary. Most weeks are about 50 hours, and more in the spring. There’s no overtime pay.”", leave: "“Two weeks’ notice, please.”", help: "“There’s a health plan you can buy into. We don’t have a 401(k) yet.”", raise: "“Everybody who starts here gets the same number. I can’t change it.”" } },
  westgate: { id: "westgate", boss: "Westgate Dental Group", title: "Billing Specialist", pay: "hour", rate: 22.5, hours: 40, over: 0, weeks: 52, match: [1, 4], health: 96, raise: .5, say: "We’re pleased to offer you a full-time position, Monday to Friday, 8:00 to 4:30.", small: "Ten paid days off a year. Health plan and 401(k) from the first day.",
    ask: { kind: "“You’re hourly, 40 hours a week. If we ever need you longer, it’s time and a half.”", leave: "“Two weeks’ notice is all we ask.”", help: "“There’s a health plan, ten paid days off, and we match the first 4% you put in the 401(k).”", raise: "“Let me see. I can do $23.”" } },
};
export const PEOPLE = [
  { id: "bri", name: "Bri Watkins", born: "08/19/2008", age: 18, street: "31 Foxglove Lane", status: "citizen", offers: ["courier", "halden"], covered: true, need: "She graduated in May and wants full-time work.", home: "She’s on her mother’s health plan until she’s 26.",
    docs: ["license", "footprints", "sscard", "library"], check: { bank: "Lanternway Credit Union", routing: "061000991", account: "440271835", number: "1001" } },
  { id: "malik", name: "Malik Dunn", born: "02/05/2008", age: 19, street: "7 Orchard Walk, Apt. C", status: "citizen", offers: ["copper", "fernway"], covered: true, leaves: 11, need: "He likes working with his hands and wants to learn a trade.", home: "He’s on his father’s health plan until he’s 26.",
    docs: ["oldpass", "stateid", "sscopy", "birth"], check: { bank: "Marlbrook Bank", routing: "061000854", account: "7730096412", number: "0118" } },
  { id: "ines", name: "Ines Ortega", born: "12/14/2006", age: 20, street: "552 Harbor Street", status: "resident", offers: ["grill", "greenway"], covered: false, need: "She has run the front counter at a bakery for two years.", home: "Nobody in her family has a health plan she can join.",
    docs: ["green", "stateid", "sscard", "bill"], check: { bank: "Lanternway Credit Union", routing: "061000991", account: "440288106", number: "0256" } },
];
const guests = new Map(); export const join = (p) => guests.set(p.id, p);
export const person = (id) => PEOPLE.find((p) => p.id === id) ?? guests.get(id);
/** What's in the drawer at home. list: A, B or C of the I-9's Lists of Acceptable Documents; no list means it can't be used. */
export const DOCS = {
  license: { name: "Driver’s license", list: "B" }, stateid: { name: "State ID card", list: "B" }, sscard: { name: "Social Security card", list: "C" }, green: { name: "Permanent Resident Card", list: "A" },
  birth: { name: "Birth certificate with the county’s raised seal", list: "C" }, footprints: { name: "Birth certificate from the hospital, with footprints", why: "That’s a keepsake from the hospital. The form wants one from the state or county, with an official seal." },
  oldpass: { name: "U.S. passport, expired in 2024", why: "The passport ran out in 2024. Only documents that haven’t expired count." }, sscopy: { name: "Photocopy of a Social Security card", why: "That’s a copy. It has to be the real card." }, library: { name: "Library card", why: "A library card isn’t on the lists." }, bill: { name: "Electric bill", why: "An electric bill isn’t on the lists." },
};
/** What the manager says about the papers on the counter. Empty means they're fine. */
export function counter(picked) {
  const bad = picked.find((d) => !DOCS[d].list); if (bad) return `“I can’t take this one. ${DOCS[bad].why}”`; const has = (l) => picked.some((d) => DOCS[d].list === l);
  if (has("A")) return picked.length > 1 ? "“You gave me more than I need. Something from List A is enough by itself, so pick one and keep the rest.”" : ""; if (!picked.length) return "“I need to see your documents by your third day.”";
  if (!has("B")) return "“This shows that you can work here. I also need something from List B that shows who you are.”"; if (!has("C")) return "“This shows who you are. I also need something from List C that shows you can work here.”"; return picked.length > 2 ? "“That’s one more than I need. Pick one from List B and one from List C.”" : "";
}
export const start = (who = "bri") => ({ v: 1, who, step: 0, asked: {}, job: "", status: "", docs: [], pushed: "", i9: false, pay: "", bank: { routing: "", account: "", save: "" }, k: null, plan: null, screen: 0, signed: "" });
export const offer = (s, id = s.job) => OFFERS[id];
const asked = (s, id) => (s.asked[id] ?? []).includes("raise");
export const rate = (s, id = s.job) => { const o = OFFERS[id]; return o.rate + (o.raise && asked(s, id) ? o.raise : 0); };
export const gross = (s, id = s.job) => { const o = OFFERS[id]; return o.pay === "year" ? o.year : Math.round(rate(s, id) * (o.hours + 1.5 * (o.over ?? 0)) * o.weeks); };
/** Pay for each hour really worked, after a contractor's car. */
export const real = (s, id = s.job) => { const o = OFFERS[id]; return (gross(s, id) - (o.car ?? 0)) / ((o.hours + (o.over ?? 0)) * o.weeks); };
/** A year of taxes at 2026 rates, for one person with one job. 401(k) savings are left out of this. */
export function taxes(s, id = s.job) {
  const o = OFFERS[id], g = gross(s, id); if (o.pay === "gig") { const profit = g - o.car, self = Math.round(profit * .9235 * .153), base = profit - Math.round(self / 2); return { fica: self, fed: tax(Math.max(0, base - STANDARD)), ga: Math.round(Math.max(0, base - GA_STANDARD) * .0499) }; }
  return { fica: Math.round(g * .0765), fed: tax(Math.max(0, g - STANDARD)), ga: Math.round(Math.max(0, g - GA_STANDARD) * .0499) };
}
const sum = (t) => t.fica + t.fed + t.ga;
export const match = (s, k = s.k ?? 0, id = s.job) => { const o = OFFERS[id]; return o.match ? Math.round((gross(s, id) * Math.min(k, o.match[1]) * o.match[0]) / 100) : 0; };
export const top = (id) => OFFERS[id].match?.[1] ?? 0;
/** A broken wrist in October: what it costs with the plan from work, a parent's plan, or none. */
export const WRIST = { plan: 1250, parent: 900, none: 7400 };
export const wrist = (s) => (s.plan === "work" ? WRIST.plan : person(s.who).covered ? WRIST.parent : WRIST.none);
export const owed = (s, id = s.job) => { const o = OFFERS[id], m = person(s.who).leaves; return !o.owe || !m ? 0 : asked(s, id) ? Math.round((o.owe * (24 - m)) / 24) : o.owe; };
export function worth(s) {
  const o = offer(s), g = gross(s), t = taxes(s), plan = s.plan === "work" && o.health ? o.health * 12 : 0, fees = s.pay === "card" ? Math.round(CARD_YEAR) : 0;
  return { gross: g, taxes: sum(t), t, car: o.car ?? 0, plan, wrist: wrist(s), fees, owed: owed(s), match: match(s), all: g - sum(t) - (o.car ?? 0) - plan - wrist(s) - fees - owed(s) + match(s) };
}
/** Every choice made well, in this job. */
export const well = (s, id = s.job) => ({ ...s, job: id, asked: { ...s.asked, [id]: ["raise"] }, k: top(id), pay: "deposit", plan: person(s.who).covered || !OFFERS[id].health ? "none" : "work" });
export const bestJob = (s) => person(s.who).offers.slice().sort((a, b) => worth(well(s, b)).all - worth(well(s, a)).all)[0];
/** From the best first year down to this one, a choice at a time. Adds up exactly. */
export function ladder(s) {
  const top0 = worth(well(s, bestJob(s))).all, steps = []; let now = well(s), was = worth(now).all; const add = (id, name, c) => { if (c) steps.push({ id, name, cost: c }); }; add("job", "Taking the other offer", top0 - was);
  for (const [id, name, x] of [["ask", OFFERS[s.job].owe ? "Not asking about the training agreement" : "Not asking about the pay", { asked: s.asked }], ["match", "401(k) match left behind", { k: s.k ?? 0 }], ["fees", "Fees on the pay card", { pay: s.pay }], ["plan", s.plan === "work" ? "Paying for a plan that wasn’t needed" : "No health plan when the wrist broke", { plan: s.plan }]]) { now = { ...now, ...x }; const n = worth(now).all; add(id, name, was - n); was = n; }
  return { best: top0, steps, end: was };
}
/** Putting the same share of pay away until 65. */
export const later = (s, k) => { const r = GROWTH / 1200, n = (65 - person(s.who).age) * 12, g = gross(s), each = (g * k) / 1200 + match(s, k) / 12; return Math.round(each * (((1 + r) ** n - 1) / r)); };
/** What's wrong with the deposit form. A wrong number that looks right goes through, as it does in life. */
export const bankStop = (s) => { const r = s.bank.routing.replace(/\D/g, ""), a = s.bank.account.replace(/\D/g, ""); return { routing: r.length === 9 ? "" : "A routing number always has nine digits.", account: a.length ? "" : "Fill this in." }; };
export const bounced = (s) => s.pay === "deposit" && (s.bank.routing.replace(/\D/g, "") !== person(s.who).check.routing || s.bank.account.replace(/\D/g, "") !== person(s.who).check.account);
/** The first check, for two weeks. */
export function stub(s) { const o = offer(s), n = o.weeks / 2, g = gross(s) / n, t = taxes(s), k = (g * (s.k ?? 0)) / 100, plan = s.plan === "work" ? (o.health * 12) / 26 : 0; const gig = o.pay === "gig", fica = gig ? 0 : t.fica / n, inc = gig ? 0 : (t.fed + t.ga) / n; return { gross: g, fica, inc, k, plan, net: g - fica - inc - k - plan }; }
export const upToDate = (x) => x && x.v === 1 && person(x.who) && x.step >= 0 && x.step <= 5 && (x.step < 2 || person(x.who).offers.includes(x.job)) && (x.step < 5 || x.pay) ? { ...start(x.who), ...x } : null;
