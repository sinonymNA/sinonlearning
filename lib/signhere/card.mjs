/** The credit card: the rules. Everything in whole cents, no screen, no clock. Every bank, price and person is made up. */
export const usd = (c, whole = false) => { const n = c / 100; return `$${n.toLocaleString("en-US", whole ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; };
/** spare: what is left each month, in dollars. */
export const PEOPLE = [
  { id: "dre", name: "Dre Mathis", born: "04/17/2008", age: 19, income: 10400, house: 61000, spare: 110, buy: "a laptop for school", thing: "laptop", price: 900, from: "Voltbox Electronics", need: "His old laptop died two weeks before summer classes." },
  { id: "lena", name: "Lena Ortiz", born: "09/02/2006", age: 20, income: 18700, house: 54000, spare: 150, buy: "a new transmission for her car", thing: "transmission", price: 1150, from: "Mill Street Auto", need: "Her car needs a transmission, and she drives it to work." },
  { id: "caleb", name: "Caleb Moore", born: "01/25/2005", age: 22, income: 31500, house: 31500, spare: 200, buy: "a couch and a bed", thing: "furniture", price: 1600, from: "Harlow’s Furniture", need: "He just moved, and he’s sleeping on the floor." },
];
const guests = new Map(); export const join = (p) => guests.set(p.id, p);
export const person = (id) => PEOPLE.find((p) => p.id === id) ?? guests.get(id);
/** apr in hundredths of a percent. promo: months with interest counted but not charged. */
export const CARDS = [
  { id: "store", name: "ClearPath Card", bank: "ClearPath Bank", apr: 3199, year: 0, promo: 12, big: "No interest for 12 months*", small: "*If paid in full within 12 months. Interest will be charged to your account from the purchase date if the purchase balance is not paid in full within 12 months." },
  { id: "summit", name: "Summit Rewards", bank: "Summit National Bank", apr: 2749, year: 95, promo: 0, big: "Get a $200 bonus!", small: "Bonus is paid after you spend $3,000 on purchases in the first three months." },
  { id: "union", name: "Lanternway Card", bank: "Lanternway Credit Union", apr: 1790, year: 0, promo: 0, big: "17.90% APR. No annual fee.", small: "For members. Anybody who lives or works in the county can join with $5 in savings." },
];
export const card = (id) => CARDS.find((c) => c.id === id);
export const LATE = 3000, FLOOR = 3000, PROTECT = 89, LAPSE = 5, SKIP = 7; // the late fee, the smallest minimum, cents for each $100 owed, the month nobody saw the bill, and the month the bank offers to skip
export const MONTHS = ["June 2027", "July 2027", "August 2027", "September 2027", "October 2027", "November 2027", "December 2027", "January 2028", "February 2028", "March 2028", "April 2028", "May 2028"];
const interest = (bal, apr) => Math.round((bal * apr) / 120000);
export const start = (who = "dre") => ({ v: 1, who, step: 0, at: "store", card: "", income: "", protect: true, auto: false, pays: [], signed: "" });
export const clean = (x) => { const n = String(x ?? "").replace(/[$,\s]/g, ""); return n === "" || !/^\d+(\.\d+)?$/.test(n) ? null : Math.round(Number(n)); };
/** Why the bank sends the application back. */
export function back(s) {
  const p = person(s.who), v = clean(s.income); if (!v) return "Fill this in."; if (v === p.income) return "";
  if (v === p.house && p.age < 21) return `That’s what everybody in the house makes. Until 21, a card goes by your own income, unless somebody older signs with you.`;
  return v > p.income ? `${p.name.split(" ")[0]} made ${usd(p.income * 100, true)}. Writing down more than that on a bank’s form is a crime.` : `The pay stubs come to ${usd(p.income * 100, true)}.`;
}
/** One statement after another. how: min, half, all or skip. Stops when nothing is owed. */
function run(s, pays, { after = null, cap = 600 } = {}) {
  const p = person(s.who), c = card(s.card), out = []; let bal = p.price * 100, held = 0, paid = 0, charged = 0, fees = 0, newInterest = 0, newFees = 0;
  for (let i = 0; i < cap && bal > 0; i++) {
    const m = i + 1, how = pays[i] ?? after; newFees = (c.year && i % 12 === 0 ? c.year * 100 : 0) + (i ? newFees : 0); bal += c.year && i % 12 === 0 ? c.year * 100 : 0; if (c.year && i % 12 === 0) fees += c.year * 100;
    const min = Math.min(bal, Math.max(FLOOR, Math.round(bal / 100) + newInterest + newFees)), spare = p.spare * 100;
    const st = { m, name: MONTHS[i], bal, interest: newInterest, fees: newFees, min, held, pay: null, late: false }; out.push(st); if (!how) break;
    const late = m === LAPSE && !s.auto, want = { min, half: Math.max(min, Math.round(spare / 2)), all: Math.max(min, spare), skip: 0 }[how], pay = Math.min(bal, want); st.pay = pay; st.late = late; paid += pay; bal -= pay; newInterest = 0; newFees = 0;
    if (bal <= 0) break;
    const int = interest(bal, c.apr); if (c.promo && m < c.promo) held += int; else if (c.promo && m === c.promo) { newInterest = held + int; held = 0; } else newInterest = int;
    if (late) newFees += LATE; if (s.protect) newFees += Math.round((bal / 10000) * PROTECT); charged += newInterest; fees += newFees; bal += newInterest + newFees;
  }
  return { out, bal, paid, charged, fees };
}
export const statements = (s) => run(s, s.pays).out;
export const now = (s) => statements(s).at(-1);
export const over = (s) => { const r = run(s, s.pays); return r.bal <= 0 || s.pays.length >= 12; };
/** What the ways of paying come to this month. */
export const ways = (s) => { const n = now(s), sp = person(s.who).spare * 100; return { min: n.min, half: Math.min(n.bal, Math.max(n.min, Math.round(sp / 2))), all: Math.min(n.bal, Math.max(n.min, sp)) }; };
/** To the end: whatever is still owed after the year goes on being paid the way the last month was. */
export function whole(s) {
  const last = s.pays.filter((x) => x !== "skip").at(-1) ?? "min", r = run(s, s.pays, { after: last }), price = person(s.who).price * 100;
  return { paid: r.paid, extra: r.paid - price, months: r.out.length, interest: r.charged, fees: r.fees, done: r.bal <= 0 };
}
/** Where it stands after some months of paying the way the last month was paid. */
export const after = (s, n) => { const r = run(s, s.pays, { after: s.pays.filter((x) => x !== "skip").at(-1) ?? "min", cap: n }); return { paid: r.paid, owes: Math.max(0, r.bal) }; };
/** The box the law wants on a statement: only the minimum, or an even payment that ends it in three years. */
export function warning(bal, apr) {
  let b = bal, paid = 0, m = 0, int = 0; while (b > 0 && m < 1200) { const min = Math.min(b, Math.max(FLOOR, Math.round(b / 100) + int)); paid += min; b -= min; int = interest(b, apr); b += int; m++; }
  const r = apr / 120000, each = Math.round((bal * r) / (1 - (1 + r) ** -36)); return { months: m, paid, each, three: each * 36 };
}
const ALL = Array(12).fill("all");
export const well = (s, id = s.card) => ({ ...s, card: id, protect: false, auto: true, pays: ALL });
export const best = (s) => CARDS.map((c) => c.id).sort((a, b) => whole(well(s, a)).paid - whole(well(s, b)).paid)[0];
/** From the cheapest way to buy it with a card to this one. */
export function ladder(s) {
  const top = whole(well(s, best(s))).paid, steps = []; let x = well(s), was = whole(x).paid; const add = (id, name, c) => { if (c) steps.push({ id, name, cost: c }); }, go = (id, name, y) => { x = { ...x, ...y }; const n = whole(x).paid; add(id, name, n - was); was = n; };
  add("card", "Choosing this card", was - top); go("pays", "Paying less than was possible", { pays: s.pays.map((y) => (y === "skip" ? "all" : y)) }); go("skip", "Skipping December", { pays: s.pays }); go("protect", "Payment protection", { protect: s.protect }); go("auto", "The late fee", { auto: s.auto });
  return { best: top, steps, end: was };
}
export const upToDate = (x) => x && x.v === 1 && person(x.who) && x.step >= 0 && x.step <= 4 && (x.step < 2 || card(x.card)) ? { ...start(x.who), ...x } : null;
