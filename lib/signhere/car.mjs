// "Sign Here", form one: buying a used car. Everything here is pure: no clock, no chance but the seed, no pictures.
// All money is whole cents. The people, the cars, the dealer and the banks are made up; the forms and the sums are real.
export const TAX = 0.07, FEES = 3800, DOC = 69900, LIMIT = 0.2, KEEP = 40000, CHECK = 15000, TERMS = [36, 48, 60, 72, 84];

/** What a loan costs: `borrowed` in cents, `apr` in percent. Every payment is the same whole number of cents. */
export function loan(borrowed, apr, months) {
  const r = apr / 1200, pay = borrowed <= 0 ? 0 : Math.round(r ? (borrowed * r) / (1 - (1 + r) ** -months) : borrowed / months), total = pay * months;
  return { borrowed, apr, months, pay, total, charge: total - Math.max(0, borrowed) };
}
/** What is still owed after `n` payments. */
export function owed(l, n) { let b = l.borrowed; for (let i = 0; i < Math.min(n, l.months); i++) b += Math.round((b * l.apr) / 1200) - l.pay; return n >= l.months ? 0 : Math.max(0, b); }

/** A pay stub for two weeks. The two income taxes are an example of what is held back; the other two are fixed rates. */
export function stub(rate, hours) {
  const gross = rate * hours, year = (gross * 26) / 100, over = Math.max(0, year - 16100), fed = Math.round(((Math.min(over, 12400) * 0.1 + Math.max(0, over - 12400) * 0.12) / 26) * 100), state = Math.round(((Math.max(0, year - 12000) * 0.0519) / 26) * 100), ss = Math.round(gross * 0.062), med = Math.round(gross * 0.0145);
  return { rate, hours, gross, fed, state, ss, med, net: gross - fed - state - ss - med, month: Math.round((gross * 26) / 12), monthNet: Math.round(((gross - fed - state - ss - med) * 26) / 12) };
}

export const PEOPLE = [
  { id: "maya", name: "Maya Brooks", born: "04/17/2007", age: 19, job: "Front desk", boss: "Oakline Dental", since: "1 year 4 months", street: "118 Pecan Row, Apt 6", home: "Rent", rent: 65000, lived: "10 months", phone: "555-0142", email: "maya.b@example.com", saved: 320000, score: 702, bank: 8.75, pay: stub(1650, 80), need: "Her old car died, and the bus to work takes 70 minutes each way." },
  { id: "andre", name: "Andre Ellis", born: "09/02/2004", age: 22, job: "Warehouse lead", boss: "Redbird Freight", since: "2 years", street: "27 Quarry Street", home: "Rent", rent: 82000, lived: "2 years", phone: "555-0177", email: "a.ellis@example.com", saved: 220000, score: 628, bank: 13.95, pay: stub(1900, 80), need: "He works the night shift, when no bus runs. Two late card payments hurt his credit." },
  { id: "sofia", name: "Sofia Reyes", born: "01/23/2008", age: 18, job: "Cashier", boss: "Greenway Market", since: "7 months", street: "940 Mill Creek Drive", home: "With family", rent: 0, lived: "6 years", phone: "555-0119", email: "sofia.r@example.com", saved: 260000, score: 0, bank: 21.5, helped: 9.25, pay: stub(1500, 64), need: "She starts at the technical college in two weeks, 18 miles away." },
];
export const AUNT = { name: "Lucia Reyes", tie: "Sofia’s aunt", score: 741 };

/** `value` is what the car is really worth and what the state taxes; `floor` is the lowest the dealer takes. */
export const CARS = [
  { id: "arlo", year: 2019, make: "Halvern", model: "Arlo", kind: "sedan", paint: "#2f6f8f", miles: 71400, stock: "H2207", vin: "SAMPLE0VIN0000207", sticker: 1499500, value: 1310000, floor: 1345000, warranty: "limited", labor: 50, parts: 50, systems: "Engine and transmission", lasts: "30 days or 1,000 miles, whichever comes first", other: null,
    says: "It had one owner and it drives like a dream.", history: "Two owners, no accidents, and regular oil changes.", look: "The car is in good shape, but the tires are almost worn out and a new set costs about $480.", later: [{ id: "tires", name: "New tires", month: 9, cost: 48000, covered: false }] },
  { id: "ridge", year: 2016, make: "Tarrant", model: "Ridge", kind: "suv", paint: "#8a3b2e", miles: 118900, stock: "T1190", vin: "SAMPLE0VIN0001190", sticker: 1399500, value: 1080000, floor: 1160000, warranty: "asis", other: null,
    says: "The AC just needs a little gas, and we’ll take care of that for you.", history: "Four owners and a rear-end accident in 2021. It was sold at auction last month.", look: "The transmission slips when it’s warm, and a rebuild costs about $3,400. The AC needs a new compressor, which is about $900.", later: [{ id: "ac", name: "New AC compressor", month: 2, cost: 90000, covered: false, promise: true }, { id: "trans", name: "Transmission rebuild", month: 7, cost: 340000, covered: true }] },
  { id: "pico", year: 2021, make: "Marlow", model: "Pico", kind: "hatch", paint: "#d8a21c", miles: 38200, stock: "M3382", vin: "SAMPLE0VIN0003382", sticker: 1799500, value: 1630000, floor: 1665000, warranty: "asis", other: "maker",
    says: "Two other people are looking at this one, so it may not be here tomorrow.", history: "One owner and no accidents. The maker’s engine warranty runs to 60,000 miles.", look: "Nothing needs fixing, and the tires and brakes are good.", later: [] },
];
const guests = new Map(); export const join = (p) => guests.set(p.id, p);
/** @type {(id: string) => (typeof PEOPLE)[number] | undefined} */
export const person = (id) => PEOPLE.find((p) => p.id === id) ?? guests.get(id);
export const car = (id) => CARS.find((c) => c.id === id);

/** What the finance office sells. `cover` is what it really does. */
export const EXTRAS = [
  { id: "service", name: "Service contract, 36 months", price: 249500, pitch: "One big repair and this pays for itself.", cover: "Pays for many big repairs after a $200 deductible. The FTC’s window form tells you to ask about price, coverage and exclusions." },
  { id: "gap", name: "GAP coverage", price: 89500, pitch: "If it’s totaled, you could owe thousands.", cover: "If the car is wrecked or stolen, pays the part of the loan that is more than the car is worth. Your own insurer may sell it for less." },
  { id: "paint", name: "Paint and fabric protection", price: 69900, pitch: "Keeps it looking like today.", cover: "A spray-on coating that you can buy yourself for a few dollars." },
  { id: "etch", name: "VIN etching and key replacement", price: 39900, pitch: "Thieves stay away from it.", cover: "A number scratched on the glass, and a new key if you lose yours." },
];
export const DEDUCTIBLE = 20000;

export const RATE_UP = 2; // what the dealer adds on top of the bank’s rate unless the buyer knows better
/** The bank's own rate for this buyer, and the one the dealer starts with. */
export const bankRate = (s) => { const p = person(s.who); return p.helped && s.cosign ? p.helped : p.bank; };
export const dealerRate = (s) => bankRate(s) + (s.rateTalk === "match" ? 0 : s.rateTalk === "push" ? 1 : RATE_UP);

export const start = (who = "maya", seed = 1) => ({ v: 1, step: 0, who, seed, car: null, looked: false, history: false, promise: null, union: false, cosign: false, app: {}, appTries: 0, opened: null, price: 0, offers: 0, down: 0, months: 84, rateTalk: null, sawTotal: false, extras: EXTRAS.map((x) => x.id), fixed: [], wrongTaps: 0, signed: "", walked: false });

/** The dealer's answer to an offer for the price. Knowing about a repair is worth money at the table. */
export function answer(s, offer) {
  const c = car(s.car), floor = c.floor - (s.looked && c.later.length ? Math.min(60000, c.later.reduce((a, x) => a + x.cost, 0) / 4) : 0);
  if (offer >= s.price) return { price: s.price, kind: "same" };
  if (offer >= floor) return { price: offer, kind: "deal" };
  if (s.offers >= 2) return { price: Math.min(s.price, floor + 20000), kind: "last" };
  return { price: Math.max(floor + 20000, Math.round((s.price + Math.max(offer, floor)) / 2 / 5000) * 5000), kind: offer < floor * 0.8 ? "laugh" : "counter" };
}
export const lowest = (s) => answer({ ...s, price: 99999999, offers: 9 }, 0).price - 20000;

export const taxOf = (c) => Math.round(c.value * TAX);
/** Every line of a deal, added up the way the contract does it. */
export function deal({ car: id, price, down, months, apr, extras }) {
  const c = car(id), tax = taxOf(c), add = EXTRAS.filter((x) => extras.includes(x.id)), more = add.reduce((a, x) => a + x.price, 0), cash = price + tax + FEES + DOC + more, l = loan(Math.max(0, cash - down), apr, months);
  return { ...l, price, tax, fees: FEES, doc: DOC, add, more, cash, down, sale: l.total + down };
}
/** What was agreed at the desk and in the finance office. */
export const agreed = (s) => deal({ car: s.car, price: s.price, down: s.down, months: s.months, apr: dealerRate(s), extras: s.extras });
/** Would the lender take it? The limit is this game's: a payment of no more than a fifth of the pay before taxes. */
export const lends = (s, d = agreed(s)) => d.pay <= person(s.who).pay.month * LIMIT;

/** Mistakes on the paper: three, chosen by the seed from those that make sense for this deal. */
export function slips(s) {
  const all = [], spare = EXTRAS.find((x) => !s.extras.includes(x.id) && (x.id === "paint" || x.id === "etch")) ?? EXTRAS.find((x) => !s.extras.includes(x.id));
  all.push({ id: "apr", line: "apr", told: `The rate you agreed to was ${dealerRate(s).toFixed(2)}%.` });
  if (spare) all.push({ id: "extra", line: `x-${spare.id}`, extra: spare.id, told: `You said no to this: ${spare.name}.` });
  if (s.months < 84) all.push({ id: "months", line: "months", told: `You agreed to ${s.months} payments.` });
  if (s.down >= 100000) all.push({ id: "down", line: "down", told: `You agreed to pay ${usd(s.down)} down.` });
  if (car(s.car).sticker - s.price >= 20000) all.push({ id: "price", line: "price", told: `The price you agreed on was ${usd(s.price)}.` });
  const out = s.promise === "paper" ? [{ id: "owe", line: "owe", told: "Dale said the AC repair would be in writing, and this line is blank." }] : [];
  let r = (s.seed * 2654435761) >>> 0; while (out.length < 3 && all.length) { r = (Math.imul(r ^ (r >>> 15), 2246822519) + 1) >>> 0; out.push(all.splice(r % all.length, 1)[0]); }
  return out;
}
/** The contract as it is printed now, with the mistakes that nobody has caught. */
export function paper(s) {
  const left = slips(s).filter((x) => !s.fixed.includes(x.id)), has = (id) => left.find((x) => x.id === id);
  return { left, owe: s.promise === "paper" && !has("owe"), ...deal({ car: s.car, price: has("price") ? car(s.car).sticker : s.price, down: s.down - (has("down") ? 50000 : 0), months: has("months") ? s.months + 12 : s.months, apr: dealerRate(s) + (has("apr") ? 1.5 : 0), extras: has("extra") ? [...s.extras, has("extra").extra] : s.extras }) };
}

/** What breaks later and what the buyer pays for it. */
export function repairs(s, d = paper(s)) {
  const service = d.add.some((x) => x.id === "service");
  return car(s.car).later.map((x) => x.promise && d.owe ? { ...x, paid: 0, why: "The dealer paid because the promise was in writing." } : x.covered && service ? { ...x, paid: DEDUCTIBLE, why: "Your service contract paid all but $200." } : { ...x, paid: x.cost, why: x.promise ? (s.promise === "word" ? "Dale said they would take care of it, but it was never in writing." : "It was not part of the deal.") : x.covered ? "As is means that the repair is yours." : "Normal wear is always yours." });
}

/** From the best deal this buyer could get on this car to the one they signed, one choice at a time. The steps add up exactly. */
export function ladder(s) {
  const d = paper(s), real = { down: s.down, months: Math.min(48, d.months), apr: bankRate(s), price: Math.min(lowest({ ...s, looked: true }), d.price), extras: [] }, at = { ...real, car: s.car }, steps = [];
  const go = (id, name, change) => { const was = deal(at).sale; Object.assign(at, change); const cost = deal(at).sale - was; if (cost) steps.push({ id, name, cost }); }, best = deal(at);
  go("price", "Price above the lowest he would take", { price: d.price });
  for (const x of d.add) go(x.id, x.name, { extras: [...at.extras, x.id] });
  go("months", `${d.months} months in place of ${real.months}`, { months: d.months });
  go("apr", "A higher rate than the bank’s own", { apr: d.apr });
  if (d.down !== s.down) go("lost", "Down payment that was never counted", { down: d.down });
  const lost = s.down - d.down; if (lost) { const x = steps.find((y) => y.id === "lost"); if (x) x.cost += lost; else steps.push({ id: "lost", name: "Down payment that was never counted", cost: lost }); }
  const fixes = repairs(s, d).filter((x) => x.paid); for (const f of fixes) steps.push({ id: f.id, name: f.name, cost: f.paid });
  return { best: best.sale, signed: d.sale + lost, all: best.sale + steps.reduce((a, x) => a + x.cost, 0), steps };
}
/** Worth and owed, month by month. Cars lose about 15% of their worth a year in this game. */
export const worth = (s, n) => Math.round(car(s.car).value * 0.85 ** (n / 12));
export function curve(s) { const d = paper(s); return Array.from({ length: d.months / 6 + 1 }, (_, i) => ({ month: i * 6, owed: owed(d, i * 6), worth: worth(s, i * 6) })); }

/** The credit application: what each box should hold, read from the buyer's folder. */
const plain = (t) => String(t ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
export const BOXES = ["name", "born", "street", "boss", "job", "since", "income", "rent"];
export const cents = (t) => { const n = Number(String(t ?? "").replace(/[$,\s]/g, "")); return String(t ?? "").trim() === "" || !Number.isFinite(n) ? null : Math.round(n * 100); };
const months = (t) => { const s = String(t ?? "").toLowerCase(), y = /(\d+)\s*(y|yr)/.exec(s), m = /(\d+)\s*(m|mo)/.exec(s); return y || m ? (y ? +y[1] * 12 : 0) + (m ? +m[1] : 0) : null; };
/** One box: null when right, else what to do about it. */
export function wrong(s, box) {
  const p = person(s.who), t = s.app[box]; if (!String(t ?? "").trim()) return "Fill this in.";
  if (box === "born") { const d = String(t).split(/\D+/).filter(Boolean).map(Number); const want = p.born.split("/").map(Number); return d.length === 3 && d[0] === want[0] && d[1] === want[1] && (d[2] === want[2] || d[2] === want[2] % 100) ? null : "Copy it from the ID as month, day, year."; }
  if (box === "since") return months(t) === months(p.since) ? null : "Copy it from the pay stub in years and months.";
  if (box === "rent") return cents(t) === p.rent ? null : p.rent ? "Look at the folder again." : "Write 0 if there is no rent.";
  if (box === "income") { const n = cents(t), g = p.pay; if (n === null) return "Write a number."; if (Math.abs(n - g.month) <= 1000) return null; if (Math.abs(n - g.gross) <= 200 || Math.abs(n - g.net) <= 200) return "That’s two weeks of pay, and this box asks for a month."; if (Math.abs(n - g.monthNet) <= 1000 || Math.abs(n - g.net * 2) <= 500) return "That’s pay after taxes, and gross means before taxes."; if (Math.abs(n - g.gross * 2) <= 500) return "A year has 26 paychecks, so multiply one by 26 and divide by 12."; if (n > g.month) return "That’s more than the pay stub shows, and lying on a loan application can be a crime."; return "Gross pay on the stub, times 26, divided by 12."; }
  const want = { name: p.name, street: p.street, boss: p.boss, job: p.job }[box]; return plain(t) === plain(want) ? null : "Check the spelling in the folder.";
}
export const appDone = (s) => BOXES.every((b) => !wrong(s, b));
export const usd = (c, whole = false) => `${c < 0 ? "-" : ""}$${(Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 })}`;
/** Anything read back from the device must be whole and make sense. */
export function upToDate(x) { if (!x || x.v !== 1 || !person(x.who) || (x.car && !car(x.car)) || !(x.step >= 0 && x.step <= 6) || (x.step > 1 && !x.car)) return null; return { ...start(x.who, x.seed || 1), ...x }; }
