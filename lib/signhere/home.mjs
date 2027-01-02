/** The first apartment: the rules. Whole dollars, no screen, no clock. Every place, landlord and price is made up. */
export const $ = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
export const PEOPLE = [
  { id: "imani", name: "Imani Fields", age: 22, work: "Dental assistant", gross: 3320, home: 2740, saved: 3600, need: "She’s moving out of her mom’s house to be closer to work." },
  { id: "theo", name: "Theo Lang", age: 20, work: "Stock clerk", gross: 3180, home: 2630, saved: 2700, need: "His roommate is getting married, so he needs a place by August." },
  { id: "renee", name: "Renee Castillo", age: 24, work: "Bank teller", gross: 3900, home: 3170, saved: 4500, dog: true, need: "She’s looking for a place that will take her dog, Biscuit." },
];
const guests = new Map(); export const join = (p) => guests.set(p.id, p);
export const person = (id) => PEOPLE.find((p) => p.id === id) ?? guests.get(id);
/** fees are added to the rent every month, once is paid at the start and never comes back. dog: [a month, once] or null for no dogs. */
export const PLACES = [
  { id: "foundry", name: "The Foundry Lofts", who: "Leasing office", rent: 995, ad: "From $995", fees: [["Trash pickup at the door", 35], ["Amenity fee", 60], ["Internet package, required", 85]], power: 120, deposit: 500, once: [["Application", 75], ["Administration fee", 250]], dog: [35, 300], firm: true,
    says: "“The $995 is the base rent. Everybody also pays for trash, amenities and the internet package, so it’s $1,175. Electricity is separate.”" },
  { id: "alder", name: "14 Alder Street, upstairs", who: "Mr. Whitlock", rent: 1095, ad: "$1,095 a month", fees: [], power: 110, deposit: 1095, once: [], dog: [20, 0],
    says: "“Water and trash are in the rent. You pay for electricity, about $110. I want a month’s rent as the deposit, and you’ll get that back.”" },
  { id: "parkside", name: "Parkside Garden Apartments", who: "Ms. Ivey, manager", rent: 1050, ad: "$1,050 a month", fees: [["Water", 45], ["Trash", 15]], power: 115, deposit: 600, once: [["Application", 50]], dog: null,
    says: "“It’s $1,110 with water and trash. Electricity is yours. We don’t take dogs, and the application is $50.”" },
  { id: "house", name: "Whole house, 3 bedrooms", who: "“David”", rent: 700, ad: "$700!!!", scam: 900, says: "“I am overseas for my job so I can not show it. The keys will come by mail. Many people are asking. Send the $900 deposit today with gift cards and it is yours, God bless.”" },
];
export const place = (id) => PLACES.find((p) => p.id === id);
export const monthly = (s, id = s.place) => { const p = place(id); return p.rent + p.fees.reduce((a, [, n]) => a + n, 0) + p.power + (person(s.who).dog ? p.dog?.[0] ?? 0 : 0); };
const once = (s, id) => { const p = place(id); return p.once.reduce((a, [, n]) => a + n, 0) + (person(s.who).dog ? p.dog?.[1] ?? 0 : 0); };
/** What has to be paid before the keys: the first month without electricity, the deposit, and the fees. */
export const moveIn = (s, id = s.place) => monthly(s, id) - place(id).power + place(id).deposit + once(s, id);
/** Why a landlord says no, or nothing. */
export function no(s, id) {
  const p = place(id), who = person(s.who); if (p.scam) return ""; if (who.dog && !p.dog) return "No dogs here.";
  if (who.gross < p.rent * 3) return `They want to see pay of three times the rent, which is ${$(p.rent * 3)} a month.`;
  return moveIn(s, id) > who.saved - (s.scam ? 900 : 0) ? "There isn’t enough saved to move in." : "";
}
export const WATER = 640, LATE = [50, 25, 6], HEATER = "water heater";
/** The lease. bad: changing it, or knowing about it, saves money. */
export const LEASE = [
  { id: "rent", t: "Rent is due on the first of the month. After the fifth it is late.", say: "“That’s in every lease. You have five days before there’s a fee.”" },
  { id: "late", t: "A late payment costs $50, plus $25 for each day until it is paid.", bad: true, say: "“The daily part is a lot, you’re right. I’ll cross it out and leave the $50.”", to: "A late payment costs $50." },
  { id: "fix", t: "Tenant takes the unit as it is and pays for all repairs, including heating, plumbing and appliances.", bad: true, say: "“Somebody gave me that lease years ago. Georgia makes the landlord keep the place livable anyway. I’ll change it.”", to: "Landlord keeps the heating, plumbing and appliances working and pays for repairs the tenant did not cause." },
  { id: "deposit", t: "The security deposit is returned within 30 days after the tenant moves out, less any damage, with a written list.", say: "“That’s the law here. If I keep any of it, I have to say what for.”" },
  { id: "clean", t: "$90 of the deposit is kept for cleaning in every case.", bad: true, say: "“If you leave it clean, I don’t need that. I’ll take it out.”", to: "Nothing is kept for cleaning if the unit is left clean." },
  { id: "enter", t: "Landlord may enter at any time without notice.", bad: true, free: true, say: "“How about a day’s notice, unless there’s a flood or a fire?”", to: "Landlord gives 24 hours’ notice before entering, except in an emergency." },
  { id: "noise", t: "Quiet hours are from 10 p.m. to 7 a.m.", say: "“That protects you too. The neighbor downstairs has a drum set.”" },
  { id: "renew", t: "This lease renews for 12 more months unless the tenant gives written notice 90 days before it ends.", bad: true, say: "“Ninety days is long. Let’s make it 30, and month to month after the year.”", to: "After 12 months this lease goes month to month. Either side can end it with 30 days’ notice." },
  { id: "sublet", t: "Tenant may not rent the unit to somebody else without the landlord’s permission.", say: "“I want to know who’s living here. Ask me first, and I’ll usually say yes.”" },
];
export const line = (id) => LEASE.find((l) => l.id === id);
/** A big company won't change its lease, but it has to keep the place livable anyway, and somebody who knows about a date can keep it. */
export const reply = (s, id) => { const l = line(id); if (!l.bad || !place(s.place).firm) return l.say; return { late: "“We can’t change the standard lease. If a paycheck is ever late, tell us before the fifth and there’s no daily fee.”", fix: "“That’s our standard wording, but Georgia law says we keep the heat and plumbing working. I’ll put that in an email to you.”", clean: "“We can’t take that out. I can add a line that says it’s waived if you leave the unit clean and have photos.”", enter: "“We do knock and we do email the day before. I’ll note it.”", renew: "“We can’t change it. Put a reminder in your phone for May 2, and send the notice then.”" }[id]; };
export const changed = (s, id) => s.lines.includes(id);
/** The walk-through: what was already wrong. cost: what the landlord asks for it a year later. */
export const SPOTS = [
  { id: "stain", name: "Dark stain on the carpet", cost: 110 }, { id: "hole", name: "Hole in the wall", cost: 65 }, { id: "blind", name: "Two broken blinds", cost: 30 }, { id: "burn", name: "Burn mark on the counter", cost: 0 }, { id: "crack", name: "Crack in the window", cost: 0 },
];
export const PAINT = 95, MESS = 90, CLEANING = 90;
/** The list that comes with the deposit, a year later. */
export function charges(s) {
  return [...SPOTS.filter((x) => x.cost).map((x) => ({ id: x.id, name: { stain: "Carpet stain", hole: "Wall repair", blind: "Replace two blinds" }[x.id], n: x.cost, win: s.list.includes(x.id), why: s.list.includes(x.id) ? "It was on the move-in list, so it comes back." : "It wasn’t on the move-in list. There’s no way to show it was already there." })),
    { id: "paint", name: "Repaint the bedroom, faded", n: PAINT, win: true, why: "Paint fades by itself. That’s ordinary wear, and a landlord can’t charge for it." },
    ...(changed(s, "clean") && s.clean ? [] : [{ id: "clean", name: "Cleaning fee, as in the lease", n: CLEANING, win: false, why: changed(s, "clean") ? "The line was changed only for a clean apartment, and this one wasn’t." : "It’s in the lease that was signed." }]),
    ...(s.clean ? [] : [{ id: "mess", name: "Trash left behind, oven and bathroom cleaned", n: MESS, win: false, why: "The landlord has photos of it." }])];
}
export const kept = (s) => Math.min(place(s.place).deposit, charges(s).filter((c) => !(c.win && s.dispute.includes(c.id))).reduce((a, c) => a + c.n, 0));
export const start = (who = "imani") => ({ v: 1, who, step: 0, at: "foundry", asked: [], scam: false, place: "", lines: [], taps: [], list: [], insure: null, clean: null, dispute: [], sent: false, signed: "" });
export const PLAN = 14, RUINED = 1300, OWN = 250; // renter's insurance for a month, what the leak ruins, and the part the insurance leaves
export const mistakes = (s) => ({ late: changed(s, "late") ? LATE[0] : LATE[0] + LATE[1] * LATE[2], fix: changed(s, "fix") ? 0 : WATER, renew: changed(s, "renew") ? 0 : 2 * (monthly(s) - place(s.place).power) });
/** A year in the place, everything counted. */
export function year(s) { const m = mistakes(s), rent = 12 * monthly(s), on = once(s, s.place), leak = s.insure ? OWN + PLAN * 12 : RUINED, k = kept(s), scam = s.scam ? 900 : 0; return { rent, once: on, ...m, leak, kept: k, scam, all: rent + on + m.late + m.fix + m.renew + leak + k + scam }; }
const BAD = LEASE.filter((l) => l.bad).map((l) => l.id);
export const well = (s, id = s.place) => { const x = { ...s, place: id, scam: false, lines: [...new Set([...s.lines, ...BAD])], list: SPOTS.map((y) => y.id), insure: true, clean: true }; return { ...x, dispute: charges(x).filter((c) => c.win).map((c) => c.id) }; };
export const open = (s) => PLACES.filter((p) => !p.scam && !no({ ...s, scam: false }, p.id)).map((p) => p.id);
export const best = (s) => open(s).sort((a, b) => year(well(s, a)).all - year(well(s, b)).all)[0];
/** From the cheapest good year to this one, a choice at a time. */
export function ladder(s) {
  const top = year(well(s, best(s))).all, steps = []; let now = well(s), was = year(now).all; const add = (id, name, c) => { if (c) steps.push({ id, name, cost: c }); }, go = (id, name, x) => { now = { ...now, ...x }; const n = year(now).all; add(id, name, n - was); was = n; }; add("place", "Renting a place that costs more", was - top);
  go("scam", "The deposit sent to “David”", { scam: s.scam }); const un = (id) => ({ lines: changed(s, id) ? now.lines : now.lines.filter((x) => x !== id) });
  go("late", "$25 a day for the late rent", un("late")); go("fix", "The water heater, in the lease", un("fix")); go("renew", "Two more months, from the 90-day notice", un("renew")); go("insure", "No insurance when the ceiling leaked", { insure: !!s.insure }); go("clean", "Cleaning charges", { ...un("clean"), clean: !!s.clean }); go("list", "Old damage that wasn’t on the list", { list: s.list }); go("dispute", "Charges nobody argued with", { dispute: s.dispute });
  return { best: top, steps, end: was };
}
export const upToDate = (x) => x && x.v === 1 && person(x.who) && x.step >= 0 && x.step <= 6 && (x.step < 2 || open({ ...start(x.who) }).includes(x.place)) ? { ...start(x.who), ...x } : null;
