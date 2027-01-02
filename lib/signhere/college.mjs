/** College offers: the rules. Whole dollars, no screen, no clock. The FAFSA is the 2027-28 form; the colleges and the prices are made up. */
export const $ = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
export const PELL = 7395, PELL_MIN = 740, PELL_END = 14790; // the 2026-27 amounts; 2027-28 wasn't announced when this was written
export const RATE = 6.52, PLUS = 9.07, PLUS_YEAR = 20000, PLUS_ALL = 65000, WORK = 2500;
export const LIMITS = [[3500, 5500], [4500, 6500], [5500, 7500], [5500, 7500]]; // subsidized, and everything together, for a student who counts as a dependent
export const PEOPLE = [
  { id: "nia", name: "Nia Coleman", born: "03/11/2009", they: "she", them: "her", need: "Her parents are divorced, and she spends school nights at her dad’s.", family: 2000, job: 3000, cash: 640, want: "Nursing",
    parents: [{ id: "dad", name: "Curtis Coleman", is: "Her dad. She lives with him most of the week.", share: "Pays about 30% of what Nia costs", avail: 47000, cash: 3800, invest: 0, low: false }, { id: "mom", name: "Denise Coleman", is: "Her mom. She pays for most of what Nia needs.", share: "Pays about 70%: insurance, phone, clothes, and $650 a month to Nia’s dad", avail: 0, max: true, cash: 2100, invest: 0, low: true }], right: "mom", plus: true,
    papers: [["Nia’s savings", "$640"], ["Her mom’s checking and savings", "$2,100"], ["Her dad’s checking and savings", "$3,800"], ["Investments, either parent", "None"]] },
  { id: "owen", name: "Owen Hartley", born: "11/02/2008", they: "he", them: "him", need: "His dad says he doesn’t give his information to anybody.", family: 1500, job: 3000, cash: 1450, want: "Welding engineering",
    parents: [{ id: "sis", name: "Kate Hartley", is: "His sister, 27. She offered to do the form with him.", share: "Not his parent", bad: true }, { id: "both", name: "Ron and Ellen Hartley", is: "His parents. They’re married.", share: "Pay for his home and food", avail: 7200, cash: 5200, invest: 0, low: true }], right: "both", plus: false, balks: true,
    papers: [["Owen’s savings", "$1,450"], ["His parents’ checking and savings", "$5,200"], ["Investments", "None"]] },
  { id: "tomas", name: "Tomas Rivera", born: "06/24/2009", they: "he", them: "him", need: "His parents own their house and have saved for retirement.", family: 4000, job: 3000, cash: 1150, want: "Computer science",
    parents: [{ id: "gran", name: "Alma Rivera", is: "His grandmother. She lives with the family.", share: "Not his parent", bad: true }, { id: "both", name: "Luis and Carmen Rivera", is: "His parents. They’re married.", share: "Pay for his home and food", avail: 18400, cash: 1900, invest: 0, low: true }], right: "both", plus: true,
    papers: [["Tomas’s savings", "$1,150"], ["His parents’ checking and savings", "$1,900"], ["Mom’s 401(k), a retirement account", "$58,000"], ["Their house, minus the mortgage", "$50,000"]] },
];
const guests = new Map(); /** Somebody from "One life" sits down at this table. */
export const join = (p) => guests.set(p.id, p);
export const person = (id) => PEOPLE.find((p) => p.id === id) ?? guests.get(id);

export const COLLEGES = [
  { id: "marrow", name: "Marrowfield College", kind: "Private, four years", far: "Nine hours from home", done: 78, costs: [["Tuition", 45800], ["Fees", 1450], ["Housing and food", 14600], ["Books and supplies", 1200], ["Transportation and other", 2900]] },
  { id: "south", name: "South Fork State University", kind: "Public, four years", far: "Two hours from home", done: 58, costs: [["Tuition", 6300], ["Fees", 2050], ["Housing and food", 11800], ["Books and supplies", 1100], ["Transportation and other", 3100]] },
  { id: "creek", name: "Cold Creek Technical College", kind: "Public, two years, then two at South Fork", far: "Fifteen minutes away, living at home", done: 36, costs: [["Tuition", 2900], ["Fees", 650], ["Food at home", 4200], ["Books and supplies", 1150], ["Transportation and other", 1900]] },
];
export const college = (id) => COLLEGES.find((c) => c.id === id);
export const cost = (id) => college(id).costs.reduce((a, [, n]) => a + n, 0);

export const ASK = ["status", "level", "refuse", "parent", "scash", "pcash", "pinv", "sok", "pok"];
export const start = (who = "nia") => ({ v: 1, who, step: 0, form: {}, dad: "", helped: false, sent: false, at: 0, free: {}, seen: false, college: "", work: true, loans: {}, signed: "" });
export const clean = (x) => { const n = String(x ?? "").replace(/[$,\s]/g, ""); return n === "" || !/^\d+(\.\d+)?$/.test(n) ? null : Math.round(Number(n)); };
export const parent = (s) => person(s.who).parents.find((x) => x.id === s.form.parent);
/** What the form itself won't take: an empty box, somebody who isn't a parent, a parent who hasn't agreed. */
export const stop = (s, k) => {
  const v = s.form[k], off = s.form.refuse === "yes" && ["parent", "pcash", "pinv", "pok"].includes(k);
  if (off) return ""; if (["scash", "pcash", "pinv"].includes(k)) return clean(v) === null ? "Fill this in. Enter 0 if the answer is zero." : "";
  if (k === "parent" && parent(s)?.bad) return "Sisters, brothers, grandparents, aunts and uncles don’t count as parents on this form unless they adopted the student.";
  if (k === "status" && v && v !== "single") return `${person(s.who).name.split(" ")[0]} has never been married.`; if (k === "level" && v && v !== "first") return "This is for the first year of college.";
  if (k === "pok" && person(s.who).balks && s.dad !== "ok") return "His dad has to agree to this himself. Talk to him first.";
  return v ? "" : "Fill this in.";
};
export const stops = (s) => ASK.filter((k) => stop(s, k));
/** What it takes without a word, though it isn't right. This is what the counselor sees. */
export const slip = (s, k) => {
  const p = person(s.who), first = p.name.split(" ")[0], f = s.form, par = parent(s);
  if (k === "refuse" && f.refuse === "yes") return "“Yes” here means no Pell Grant and no subsidized loan. Giving information doesn’t make a parent pay for college, and it’s worth one more talk.";
  if (f.refuse === "yes" && k !== "scash") return "";
  if (k === "parent" && par && par.id !== p.right) return `The form wants the parent who pays for more of ${first}’s support, even if ${first} lives with the other one.`;
  if (k === "scash" && clean(f.scash) !== (p.cash < 1000 ? 0 : p.cash)) return p.cash < 1000 ? "Read the small print under the box. Cash under $1,000 isn’t included." : `${first}’s savings are ${$(p.cash)}.`;
  if (k === "pcash" && par && clean(f.pcash) !== par.cash) return `Checking and savings come to ${$(par.cash)}.`;
  if (k === "pinv" && par && clean(f.pinv) !== par.invest) return "Retirement accounts and the home a family lives in don’t go here. The words under the box say so.";
  return "";
};
export const slips = (s) => ASK.filter((k) => slip(s, k));
export const fixed = (s) => { const p = person(s.who), par = p.parents.find((x) => x.id === p.right); return { ...s, dad: "ok", form: { status: "single", level: "first", refuse: "no", parent: p.right, scash: String(p.cash < 1000 ? 0 : p.cash), pcash: String(par.cash), pinv: "0", sok: true, pok: true } }; };

/** The Student Aid Index, by a shortened formula with the real one's shape: a rising share of what is left after living costs. */
const STEPS = [[20600, .22], [5200, .25], [5200, .29], [5300, .34], [5300, .4], [Infinity, .47]];
export function sai(s) {
  const f = s.form, par = parent(s); if (f.refuse === "yes" || !par || par.bad) return null; if (par.max) return 0;
  let left = Math.max(0, par.avail + .12 * ((clean(f.pcash) ?? 0) + (clean(f.pinv) ?? 0))), out = 0; for (const [room, share] of STEPS) { const x = Math.min(left, room); out += x * share; left -= x; }
  return Math.round(out + .2 * (clean(f.scash) ?? 0));
}
export function pell(s) { const i = sai(s); if (i === null || i >= PELL_END) return 0; if (i <= 0) return PELL; const n = Math.round((PELL - i) / 5) * 5; return n >= PELL_MIN ? n : parent(s).low ? PELL_MIN : 0; }
const grant = (i) => i === null ? 0 : i <= 0 ? 11500 : i <= 2500 ? 9500 : i <= 5000 ? 8000 : i <= 8000 ? 5500 : 2000;
/** One college's offer, line by line. kind: free, loan or work. `as` is what the letter calls it. */
export function offer(s, id) {
  const i = sai(s), P = pell(s), sub = i === null ? 0 : 3500, out = [], add = (k, kind, as, n, why) => { if (n > 0) out.push({ id: k, kind, as, n, why }); };
  if (id === "marrow") { add("merit", "free", "Founders Award", 24000, "This is a scholarship. It stays only with a 3.5 average."); add("grant", "free", "Marrowfield Opportunity Award", grant(i), "This is a grant from the college."); }
  else { add("hope", "free", "HOPE Scholarship", college(id).costs[0][1], "This is a scholarship from the state. It stays only with a 3.0 average."); if (id === "south" && i !== null && i <= 3000) add("access", "free", "South Fork Access Grant", 1500, "This is a grant from the university."); }
  add("pell", "free", "Federal Pell Grant", P, "A grant from the government, and it isn’t paid back.");
  if (id === "creek") return out; const plain = id === "south";
  add("sub", "loan", plain ? "Federal Direct Subsidized Loan" : "Dir Sub", sub, "“Sub” is short for subsidized loan. It has to be paid back, and the government covers the interest during college.");
  add("unsub", "loan", plain ? "Federal Direct Unsubsidized Loan" : "Dir Unsub", 5500 - sub, "“Unsub” is short for unsubsidized loan. It has to be paid back, and interest starts right away.");
  if (i !== null) add("work", "work", plain ? "Federal Work-Study (a job)" : "FWS", WORK, "This is work-study, a part-time job. The money comes in a paycheck after the hours are worked.");
  if (id === "marrow") add("plus", "loan", "Fed PLUS", Math.min(PLUS_YEAR, cost(id) - out.reduce((a, x) => a + x.n, 0)), "PLUS is a loan that the parent takes out and pays back.");
  return out;
}
export const free = (s, id) => offer(s, id).filter((x) => x.kind === "free").reduce((a, x) => a + x.n, 0);
export const net = (s, id) => cost(id) - free(s, id);

const months = (n) => n < 25000 ? 120 : n < 50000 ? 180 : n < 100000 ? 240 : 300; // the Tiered Standard plan, for loans made from July 2026
export const payment = (n, rate, m = months(n)) => { const r = rate / 1200; return n <= 0 ? 0 : (n * r) / (1 - (1 + r) ** -m); };
/** Four years: what is borrowed each year, by whom, and what it comes to. The first year is the student's own choice; later years go on the same way. */
export function four(s, id = s.college, loans = s.loans) {
  const p = person(s.who), at = (y) => (id === "creek" ? (y < 2 ? "creek" : "south") : id), offers = sai(s) !== null, works = (y) => (s.work && offers && at(y) !== "creek" ? WORK : 0);
  const need = (y) => Math.max(0, net(s, at(y)) - p.family - p.job - works(y)), cap = (y) => (at(y) === "creek" ? [0, 0] : [offers ? LIMITS[y][0] : 0, LIMITS[y][1]]);
  const chosen = loans && id !== "creek" && loans.sub !== undefined, n0 = need(0), c0 = cap(0), take = chosen ? loans.sub + loans.unsub + loans.plus : 0, extra = chosen ? Math.max(0, take - n0) : 0, needPlus = Math.max(0, n0 + extra - c0[1]), spare = chosen ? Math.max(0, loans.plus - needPlus) : 0, direct = chosen ? loans.sub + loans.unsub : 0, last = chosen && direct > 0 && loans.sub < Math.min(c0[0], direct) ? loans.sub / direct : 1;
  let sub = 0, unsub = 0, grown = 0, plus = 0, plusGrown = 0, short = 0, price = 0; const years = [];
  for (let y = 0; y < 4; y++) {
    const want = need(y) + (at(y) === "creek" ? 0 : extra), [cs, ct] = cap(y); let pl = Math.min(want, Math.max(spare, want - ct)); const d = want - pl, su = Math.min(cs, d * last), un = d - su; if (pl > PLUS_YEAR || plus + pl > PLUS_ALL || (pl > 0 && !p.plus)) { const ok = p.plus ? Math.max(0, Math.min(PLUS_YEAR, PLUS_ALL - plus)) : 0; short += pl - ok; pl = ok; }
    sub += su; unsub += un; grown += un * (1 + (RATE / 100) * (4 - y)); plus += pl; plusGrown += pl * (1 + (PLUS / 100) * (4 - y)); price += net(s, at(y)); years.push({ at: at(y), net: net(s, at(y)), need: need(y), sub: su, unsub: un, plus: pl });
  }
  const owes = Math.round(sub + grown), parentOwes = Math.round(plusGrown), m = months(owes), pm = months(parentOwes), pay = payment(owes, RATE), parentPay = payment(parentOwes, PLUS), interest = Math.round(pay * m - sub - unsub + parentPay * pm - plus) || 0;
  return { years, price, sub, unsub, plus, owes, parentOwes, months: m, parentMonths: pm, pay, parentPay, interest, all: price + interest, short: Math.round(short), extra };
}
export const needs = (s) => four({ ...s, loans: {} }).years[0].need;
/** From the same college with everything done right to what was signed, a choice at a time. Adds up exactly. */
export function ladder(s) {
  const best = { ...fixed(s), work: true, loans: {} }, a = four(best), w = four({ ...s, work: true, loans: {} }), n = four({ ...s, loans: {} }), end = four(s), steps = [];
  const add = (id, name, c) => { if (c) steps.push({ id, name, cost: c }); };
  add("fafsa", "Grants lost to the mistake on the FAFSA", w.all - a.all); add("work", "Turning down the work-study job", n.all - w.all); add("loans", end.extra > 0 ? "Interest on borrowing more than the bill" : "Interest from taking the costlier loan first", end.all - n.all);
  return { best: a.all, steps, end: end.all };
}
/** Can this one be paid for at all? */
export const reach = (s, id) => four({ ...s, loans: {}, work: true }, id, {}).short;
export const upToDate = (x) => x && x.v === 1 && person(x.who) && x.step >= 0 && x.step <= 6 && (x.step < 2 || x.sent) && (x.step < 5 || college(x.college)) && x.form && x.loans ? { ...start(x.who), ...x } : null;
