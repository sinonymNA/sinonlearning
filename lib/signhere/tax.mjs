/** Sign Here, the first tax return. Pure rules in whole dollars (the IRS lets people round). Tax year 2026; where every number comes from is in SIGNHERE.md. */
export const YEAR = 2026, STANDARD = 16100, DEP_MIN = 1350, DEP_PLUS = 450, TIP_MAX = 25000, GA_RATE = 0.0499, GA_STANDARD = 15000, GA_TIPS = 1750, LATE_MIN = 525, LATE_MONTHS = 6;
const BRACKETS = [[0, 0.1], [12400, 0.12], [50400, 0.22], [105700, 0.24]], r = Math.round;
/** Made-up people. A job pays the same every week it lasts; tips are part of that pay. */
export const PEOPLE = [
  { id: "jada", name: "Jada Pierce", age: 17, born: "04/11/2009", street: "118 Willow Bend", job: "Cashier and camp counselor", dependent: true, saved: 640, need: "She’s in high school and lives with her parents, who pay for most of what she needs and will list her on their own return.", jobs: [{ id: "one", boss: "Parkway Grocers", what: "Cashier", week: 144, weeks: 40 }, { id: "two", boss: "Camp Tallwood", what: "Counselor", week: 560, weeks: 9 }] },
  { id: "marcus", name: "Marcus Hale", age: 20, born: "08/23/2006", street: "9 Depot Street, Apt. 4", job: "Warehouse and diner", dependent: false, saved: 2400, need: "He rents an apartment and pays his own bills. He loads trucks all week and cooks at a diner on weekends.", jobs: [{ id: "one", boss: "Redbird Freight", what: "Loader", week: 496, weeks: 50 }, { id: "two", boss: "Nightowl Diner", what: "Cook", week: 158, weeks: 50 }] },
  { id: "elena", name: "Elena Duarte", age: 23, born: "02/15/2003", street: "540 Linden Court", job: "Restaurant server", dependent: false, saved: 1150, need: "She rents a room and pays her own bills. Most of her pay is tips, and she has a savings account.", jobs: [{ id: "one", boss: "The Copper Spoon", what: "Server", week: 468, weeks: 50, tips: 332 }], interest: { bank: "Lanternway Credit Union", amount: 38 } },
];
const guests = new Map(); export const join = (p) => guests.set(p.id, p);
/** @type {(id: string) => (typeof PEOPLE)[number] | undefined} */
export const person = (id) => PEOPLE.find((p) => p.id === id) ?? guests.get(id);

/** Line 16 the way the Tax Table does it: the tax on the middle of a $50 row (smaller rows under $3,000). */
export const row = (x) => { if (x < 5) return [0, 5]; if (x < 15) return [5, 15]; if (x < 25) return [15, 25]; const w = x < 3000 ? 25 : 50, a = Math.floor(x / w) * w; return [a, a + w]; };
const onIncome = (x, half = false) => BRACKETS.reduce((t, [from, rate], i) => { const k = half ? 2 : 1, a = from / k, b = (BRACKETS[i + 1]?.[0] ?? Infinity) / k; return t + Math.max(0, Math.min(x, b) - a) * rate; }, 0);
export const tax = (x) => { if (x < 5) return 0; const [a, b] = row(x); return Math.floor(onIncome((a + b) / 2) + 0.5 + 1e-9); };

/** What a payroll computer takes from one week's pay: it pretends that the week repeats all year. w4: plain | two (box 2(c)) | exempt. */
export const held = (week, w4) => w4 === "exempt" ? 0 : r(onIncome(Math.max(0, week * 52 - STANDARD / (w4 === "two" ? 2 : 1)), w4 === "two") / 52);
export const heldGa = (week) => r(Math.max(0, week * 52 - GA_STANDARD) * GA_RATE / 52);
export const w2 = (j, w4) => { const pay = j.week * j.weeks, tips = (j.tips ?? 0) * j.weeks; return { id: j.id, boss: j.boss, what: j.what, pay, tips, wages: pay - tips, fed: held(j.week, w4) * j.weeks, ss: r(pay * 6.2) / 100, med: r(pay * 1.45) / 100, ga: heldGa(j.week) * j.weeks }; };

/** The pile of mail, in order. `tax` papers belong with the return. */
export const mail = (p) => [
  { id: "stub", from: p.jobs[0].boss, kind: "stub" }, { id: "one", from: p.jobs[0].boss, kind: "w2", tax: true }, { id: "settle", from: "Fairlight Tax Settlement Desk", kind: "scam" },
  ...(p.jobs[1] ? [{ id: "two", from: "noreply@staffportal.example", kind: "email", tax: true }] : []), ...(p.interest ? [{ id: "int", from: p.interest.bank, kind: "int", tax: true }] : []), { id: "card", from: "Goldcrest Card Services", kind: "card" },
];
export const papers = (p) => mail(p).filter((m) => m.tax).map((m) => m.id);

/** Every line of the return for the papers that were kept. `tips`: Schedule 1-A was filled out. */
export function lines(s, kept = s.kept, tips = s.a1) {
  const p = person(s.who), got = p.jobs.filter((j) => kept.includes(j.id)).map((j) => w2(j, s.w4)), sum = (k) => got.reduce((a, x) => a + x[k], 0), l = {};
  l["1a"] = sum("pay"); l["2b"] = p.interest && kept.includes("int") ? p.interest.amount : 0; l["9"] = l["1a"] + l["2b"]; l["11a"] = l["9"];
  l["12e"] = p.dependent ? Math.min(STANDARD, Math.max(DEP_MIN, l["1a"] + DEP_PLUS)) : STANDARD; l["13a"] = tips ? Math.min(TIP_MAX, sum("tips")) : 0; l["14"] = l["12e"] + l["13a"]; l["15"] = Math.max(0, l["11a"] - l["14"]); l["16"] = tax(l["15"]);
  l["25a"] = sum("fed"); l["34"] = Math.max(0, l["25a"] - l["16"]); l["37"] = Math.max(0, l["16"] - l["25a"]);
  const gaTips = tips ? Math.min(GA_TIPS, sum("tips")) : 0, base = Math.max(0, l["11a"] - GA_STANDARD - gaTips), owed = r(base * GA_RATE), out = sum("ga");
  return { l, w2s: got, fed: l["25a"] - l["16"], ga: { agi: l["11a"], tips: gaTips, base, tax: owed, held: out, net: out - owed } };
}
export const net = (x) => x.fed + x.ga.net;
export const dollars = (t) => { const n = Number(String(t ?? "").replace(/[$,\s]/g, "")); return String(t ?? "").trim() === "" || !Number.isFinite(n) ? null : r(n); };
export const ASK = ["1a", "2b", "9", "12e", "13a", "15", "16", "25a", "end"], MAY_BE_BLANK = ["2b", "13a"];
export const want = (s, k) => { const x = lines(s); return k === "end" ? Math.abs(x.fed) : x.l[k]; };
export const right = (s, k) => { const n = dollars(s.form[k]); return (n === null && MAY_BE_BLANK.includes(k) ? 0 : n) === want(s, k); };

/** Says what is wrong with a box without giving the answer away; "" when it is right. */
export function wrong(s, k) {
  const p = person(s.who), x = lines(s), n = dollars(s.form[k]);
  if (k === "status") return s.form.status === "single" ? "" : s.form.status ? `${p.name.split(" ")[0]} isn’t married and has no children.` : "Check one box.";
  if (k === "digital") return s.form.digital === "no" ? "" : s.form.digital ? "Nothing in the folder shows any crypto." : "Everybody has to answer this one.";
  if (k === "dep") return !!s.form.dep === p.dependent ? "" : p.dependent ? "Her parents can claim her, so this box has to be checked." : "Nobody else pays this person’s bills, so nobody can claim them.";
  if (k === "tp") return !s.a1 || (x.w2s.some((w) => w.tips) ? n === x.w2s[0].tips : !n) ? "" : x.w2s.some((w) => w.tips) ? "Look for code TP in box 12 of the W-2." : "There are no tips on these W-2s, so leave it blank.";
  if (right(s, k)) return ""; if (n === null) return "Fill this in.";
  const one = x.w2s[0];
  if (k === "1a") return x.w2s.length > 1 && x.w2s.some((w) => w.pay === n) ? "That’s only one of the W-2s, and this line wants the total." : one && n === one.wages ? "That’s box 3. Use box 1 on the W-2." : "Add up box 1 from every W-2.";
  if (k === "2b") return p.interest ? "Look at box 1 of the 1099-INT." : "No bank sent a 1099-INT, so leave it blank.";
  if (k === "9") return "Add line 1z and line 2b.";
  if (k === "12e") return p.dependent ? n === STANDARD ? "That’s for people nobody can claim. Use the worksheet for dependents." : "Use the worksheet: earned income plus $450." : "Look at the list in the margin, under “Single.”";
  if (k === "13a") return s.a1 ? "Copy line 44 of Schedule 1-A." : "This line stays blank without a Schedule 1-A.";
  if (k === "15") return "Line 11b minus line 14, and never less than 0.";
  if (k === "16") return x.l["15"] === 0 ? "There is no tax on a taxable income of 0." : "Find the row of the table that line 15 falls in.";
  if (k === "25a") return x.w2s.length > 1 && x.w2s.some((w) => w.fed === n) ? "That’s only one of the W-2s, and this line wants the total." : "Add up box 2 from every W-2.";
  return x.fed >= 0 ? "Line 33 minus line 24c." : "Line 24c minus line 33.";
}
export const checks = (s) => ["status", "digital", "dep", ...(s.a1 ? ["tp"] : []), ...ASK];
export const done = (s) => checks(s).every((k) => !wrong(s, k));

/** Ways to send it in. Company prices are made up. */
export const UPSELLS = [
  { id: "deluxe", name: "Deluxe upgrade", price: 44, says: "Good news! You qualify for Deluxe.", pitch: "Most people with a W-2 choose Deluxe, with live tips from our tax team.", yes: "Upgrade to Deluxe", no: "Continue with the free version" },
  { id: "state", name: "Georgia return", price: 39, says: "Your state return is ready to add.", pitch: "Your free federal return doesn’t include Georgia.", yes: "Add Georgia", no: "Leave and use IRS Free File", leave: true },
  { id: "audit", name: "Audit protection", price: 35, says: "What if the IRS has questions?", pitch: "Without protection you could face an audit alone.", yes: "Protect me", no: "No, leave me unprotected" },
  { id: "later", name: "Paying the fees out of the refund", price: 40, says: "Pay nothing today!", pitch: "We’ll take our fees out of your refund for you.", yes: "Pay nothing today", no: "Pay by card now" },
];
export const SHOP = 149, ADVANCE = 59;
/** What went wrong or cost money, a step at a time, from the best possible year-end to the real one. It adds up exactly. */
export function ladder(s) {
  const p = person(s.who), all = papers(p), best = net(lines(s, all, true)), full = net(lines(s, all, s.a1)), filed = lines(s), had = net(lines(s)), steps = [], add = (id, name, cost) => cost > 0 && steps.push({ id, name, cost });
  add("tips", "Schedule 1-A, left out", best - full); add("paper", "The tax paper that was left out", full - had);
  if (s.via === "tallow") for (const u of UPSELLS) if (s.adds.includes(u.id)) add(u.id, u.name, u.price); if (s.via === "shop") add("shop", "Corner Tax, for sending it", SHOP); if (s.refundBy === "advance") add("advance", "Getting the refund today", ADVANCE);
  const owed = Math.max(0, -filed.fed); if (s.payBy === "october" || s.payBy === "skip") { add("pay", "Paying six months late", r(owed * 0.005 * LATE_MONTHS)); if (s.payBy === "skip") add("file", "Not filing until October", Math.max(r(owed * 0.225), Math.min(LATE_MIN, owed))); }
  return { best, steps, end: best - steps.reduce((a, x) => a + x.cost, 0), letter: Math.max(0, had - full) };
}
/** What each W-4 would have done to the same year. */
export const w4s = (s) => ["plain", "two", "exempt"].map((w4) => ({ w4, fed: lines({ ...s, w4 }, papers(person(s.who)), true).fed }));
export const start = (who = "jada") => ({ v: 1, who, step: 0, w4: "plain", at: 0, kept: [], form: {}, a1: false, tries: 0, via: null, screen: 0, adds: [], refundBy: null, payBy: null, signed: "" });
export const $ = (n) => `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-US")}`;
export function upToDate(x) { if (!x || x.v !== 1 || !person(x.who) || !(x.step >= 0 && x.step <= 6) || !["plain", "two", "exempt"].includes(x.w4) || !Array.isArray(x.kept) || (x.step > 2 && !x.kept.includes("one") && !x.kept.includes("two"))) return null; return { ...start(x.who), ...x }; }
