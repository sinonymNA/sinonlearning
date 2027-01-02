/** One life: the same person from 17 to 25, through all six games. Whole dollars, no screen, no clock. Everything is worked out again from the signed papers, so one signature can be changed and the rest of the life follows. */
import * as College from "./college.mjs"; import * as Tax from "./tax.mjs"; import * as Card from "./card.mjs"; import * as Job from "./job.mjs"; import * as Car from "./car.mjs"; import * as Home from "./home.mjs";
export const $ = (n) => `${n < 0 ? "-" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
export const ID = "life", NAME = "Dani Cole", FIRST = "Dani";
export const CHAPTERS = ["college", "taxes", "card", "job", "car", "apartment"], AGES = { college: 17, taxes: 18, card: 19, job: 22, car: 22, apartment: 23 };
/** Before the job: what's saved at 17 and what's left at the end of a month during college. After it: what a month costs besides rent and payments. */
export const SAVED = 640, SPARE = 110, LEFT = 36, LIVING = { "Food": 340, "Gas and car insurance": 270, "Phone": 45, "Everything else": 260 }, PARENTS = 250;
/** Months after the first day of work. Loans come due after six months; the year in the first apartment is months 7 to 18. */
export const AT = { wrist: 5, car: 2, move: 6, late: 9, leak: 11, heater: 12, out: 18, end: 36, grace: 6 };
const who = { id: ID, name: NAME, they: "she", them: "her", street: "26 Larkspur Drive" }, jobs = [{ id: "one", boss: "Parkway Grocers", what: "Cashier", week: 130, weeks: 40 }, { id: "two", boss: "Camp Tallwood", what: "Counselor", week: 560, weeks: 9 }];
const senior = { ...who, born: "05/09/2009", need: "", family: 2500, job: 3000, cash: SAVED, want: "Accounting", right: "both", plus: true,
  parents: [{ id: "aunt", name: "Joanne Cole", is: "Her aunt. She does everybody’s paperwork.", share: "Not her parent", bad: true }, { id: "both", name: "Warren and Lisa Cole", is: "Her parents. They’re married.", share: "Pay for her home and food", avail: 14000, cash: 2600, invest: 0, low: true }],
  papers: [["Dani’s savings", "$640"], ["Her parents’ checking and savings", "$2,600"], ["Dad’s 401(k), a retirement account", "$41,000"], ["Their house, minus the mortgage", "$35,000"]] };
const worker = { ...who, born: senior.born, age: 18, job: "Cashier and camp counselor", dependent: true, saved: SAVED, need: "", jobs }, INCOME = jobs.reduce((a, j) => a + j.week * j.weeks, 0);
const buyer = { ...who, born: senior.born, age: 19, income: INCOME, house: 52000, spare: SPARE, buy: "a laptop for school", thing: "laptop", price: 900, from: "Voltbox Electronics", need: "" };
const hired = { ...who, born: senior.born, age: 22, status: "citizen", offers: ["bexley", "westgate"], covered: true, need: "", home: "She’s on her parents’ health plan until she’s 26.", docs: ["license", "oldpass", "sscard", "library"], check: { bank: "Lanternway Credit Union", routing: "061000991", account: "440310275", number: "0104" } };

/** What a loan still comes to after `n` payments. */
const left = (n, rate, months, paid) => { const r = rate / 1200, p = College.payment(n, rate, months); return paid >= months ? 0 : Math.max(0, n * (1 + r) ** paid - p * (((1 + r) ** paid - 1) / r)); };

/** The whole life as far as it has been signed. `best` names the chapters to redo with the same big choice and no mistakes. Also seats Dani at every table she has reached. */
export function live(saves, best = []) {
  const ok = (k) => saves[k], good = (k) => best.includes(k), book = [], out = { book, cash: SAVED, lent: 0, debt: 0 };
  const row = (k, text) => book.push({ k, age: AGES[k], text, cash: Math.round(out.cash) });
  College.join(senior); if (!ok("college")) return out;
  const c = good("college") ? { ...College.fixed(saves.college), work: true, loans: {} } : saves.college, f = (out.four = College.four(c)); out.college = College.college(c.college);
  row("college", `${out.college.name}. ${f.owes ? `The loans will come to ${$(f.owes)} by the time she’s 22.` : "There are no loans."}`);
  Tax.join(worker); if (!ok("taxes")) return out;
  const l = Tax.ladder(saves.taxes), t = (out.tax = good("taxes") ? l.best : l.end); out.cash += t; row("taxes", t < 0 ? `In the end it cost her ${$(-t)}.` : `It brought back ${$(t)}.`);
  Card.join(buyer); if (!ok("card")) return out;
  const k = good("card") ? Card.well(saves.card) : saves.card, a = Card.after(k, LEFT), apr = Card.card(k.card).apr; out.card = { ...Card.whole(k), apr };
  out.debt = a.owes / 100; out.cash += SPARE * LEFT - a.paid / 100 + 4 * f.extra; out.score = out.debt ? 655 : 720; row("card", `A $${buyer.price} laptop cost her ${$(out.card.paid / 100)}.${out.debt ? ` At 22 she still owes ${$(out.debt)}.` : ""}`);
  Job.join(hired); if (!ok("job")) return out;
  const j = good("job") ? { ...Job.well(saves.job), k: Math.max(saves.job.k ?? 0, Job.top(saves.job.job)) } : saves.job, w = Job.worth(j), g = w.gross, keep = (g * (j.k ?? 0)) / 100; out.job = { ...w, boss: Job.offer(j).boss, k: j.k ?? 0, home: (g - w.taxes - keep - w.plan - w.fees) / 12 };
  let m = 0, car = null, home = null; const pay = College.payment(f.owes, College.RATE), put = (n) => { out.cash += n; if (out.cash < 0) { out.debt -= out.cash; out.cash = 0; } }; out.saved = 0;
  /** One month after another. What can't be paid goes on the credit card. */
  const until = (end) => { while (m < end) { m++; out.saved = out.saved * (1 + Job.GROWTH / 1200) + (keep + w.match) / 12;
    let n = out.job.home - LIVING.Food * (m > AT.move ? 1 : 0) - LIVING.Phone - LIVING["Everything else"]; if (m === AT.wrist) n -= w.wrist; if (m > AT.grace) n -= pay;
    if (out.debt > 0) { const i = (out.debt * apr) / 120000, min = Math.min(out.debt + i, Math.max(30, out.debt / 100 + i)); out.debt += i - min; n -= min; }
    if (car && m > AT.car) { n -= LIVING["Gas and car insurance"]; if (m - AT.car <= car.d.months) n -= car.d.pay / 100; for (const x of car.fixes) if (m === AT.car + x.month) n -= x.paid / 100; }
    if (m <= AT.move) n -= PARENTS; else if (home) { n -= home.month; if (m <= AT.out) n -= home.insure; if (m === AT.late) n -= home.y.late; if (m === AT.leak) n -= home.leak; if (m === AT.heater) n -= home.y.fix; if (m === AT.out) n -= home.y.kept + home.y.renew; } put(n); } };
  const lend = (min) => { if (out.cash < min) { out.lent += Math.ceil((min - out.cash) / 50) * 50; out.cash += Math.ceil((min - out.cash) / 50) * 50; } };
  until(AT.car); lend(500); row("job", `${out.job.boss}. She takes home ${$(out.job.home)} a month.`);
  const year = g / 2080; Car.join({ ...who, born: senior.born, age: 22, job: Job.offer(j).title, boss: out.job.boss, since: "2 months", home: "With family", rent: 0, lived: "9 years", phone: "555-0164", email: "dani.c@example.com", saved: Math.floor(out.cash) * 100, score: out.score, bank: out.score > 700 ? 8.5 : 12.75, pay: Car.stub(Math.round(year * 100), 80), need: "" });
  if (!ok("car")) return out;
  const s = saves.car, fixed = (x) => ({ ...x, promise: x.car === "ridge" ? "paper" : null, looked: true, price: Math.min(x.price, Car.lowest({ ...x, looked: true })), extras: [], months: Math.min(48, x.months), rateTalk: "match" }), v = good("car") ? { ...fixed(s), fixed: Car.slips(fixed(s)).map((x) => x.id) } : s, d = Car.paper(v);
  car = { d, v, fixes: Car.repairs(v, d) }; const spent = (s.spent ?? []).reduce((n, x) => n + (x.endsWith("look") ? Car.CHECK : 2500), 0); out.car = { ...Car.car(v.car), pay: d.pay / 100, months: d.months, d, v }; put(-(v.down + spent) / 100);
  row("car", `${out.car.year} ${out.car.make} ${out.car.model}. The payment is ${$(out.car.pay)} a month for ${d.months} months.`);
  until(AT.move); lend(2700); Home.join({ ...who, age: 23, work: Job.offer(j).title, gross: Math.round(g / 12), home: Math.round(out.job.home), saved: Math.floor(out.cash), need: "" }); if (!ok("apartment")) return out;
  const h = good("apartment") ? Home.well(saves.apartment) : saves.apartment, y = Home.year(h), pl = Home.place(h.place); home = { y, month: Home.monthly(h), insure: h.insure ? Home.PLAN : 0, leak: h.insure ? Home.OWN : Home.RUINED }; out.home = { name: pl.name, month: home.month, deposit: pl.deposit, kept: y.kept };
  put(-(y.once + pl.deposit + y.scam)); row("apartment", `${pl.name}. It’s ${$(home.month)} a month with the fees and electricity.`);
  until(AT.end); const since = AT.end - AT.car, paidCar = d.months <= since, n = f.owes ? left(f.owes, College.RATE, f.months, AT.end - AT.grace) : 0, min = out.debt > 0 ? Math.min(out.debt, Math.max(30, out.debt / 100 + (out.debt * apr) / 120000)) : 0;
  out.has = [["In the bank", out.cash], ["Retirement account, with the match", out.saved], [`The ${out.car.make} ${out.car.model}, if she sold it`, Car.worth(v, since) / 100], ["Deposit at her apartment", pl.deposit]];
  out.owes = [["Student loans", n], ["Car loan", Car.owed(d, since) / 100], ["Credit card", out.debt], ["Her parents, who lent it to her", out.lent]]; out.parents = f.parentOwes;
  out.month = [["Apartment, with fees and electricity", home.month], ["Student loans", pay], ["Car payment", paidCar ? 0 : d.pay / 100], ["Credit card, the minimum", min], ...Object.entries(LIVING)];
  const r = (x) => x.map(([p, q]) => [p, Math.round(q)]).filter((x) => x[1]); out.has = r(out.has); out.owes = r(out.owes); out.month = r(out.month); out.home$ = Math.round(out.job.home); out.spare = out.home$ - out.month.reduce((p, x) => p + x[1], 0);
  out.net = out.has.reduce((p, x) => p + x[1], 0) - out.owes.reduce((p, x) => p + x[1], 0); return out;
}
/** From this life with the same big choices and no mistakes to the one that was lived, a paper at a time. Adds up exactly. */
export function ladder(saves) {
  const steps = []; let on = [...CHAPTERS], was = live(saves, on).net; const best = was;
  for (const k of CHAPTERS) { on = on.filter((x) => x !== k); const n = live(saves, on).net; if (n !== was) steps.push({ id: k, cost: was - n, why: "" }); was = n; }
  live(saves); for (const x of steps) x.why = RULES[x.id][0].ladder(saves[x.id]).steps.filter((y) => !["card", "job", "place"].includes(y.id) && y.cost > 0).sort((a, b) => b.cost - a.cost).slice(0, 2).map((y) => y.name).join(". ");
  return { best, steps, end: was };
}
export const start = () => ({ v: 1, at: 0, playing: false, redo: "", was: null, saves: {} });
const RULES = { college: [College, "college"], taxes: [Tax, "signed"], card: [Card, "card"], job: [Job, "job"], car: [Car, "car"], apartment: [Home, "place"] };
/** A save only counts when every chapter before `at` is there and was signed. */
export function upToDate(x) {
  if (!x || x.v !== 1 || !(x.at >= 0 && x.at <= CHAPTERS.length) || !x.saves) return null; const saves = {};
  for (const k of CHAPTERS.slice(0, x.at)) { live(saves); const s = x.saves[k]; if (!s || s.who !== ID || !s[RULES[k][1]]) return null; saves[k] = s; }
  return { ...start(), ...x, saves };
}
