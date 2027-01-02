import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { EVENTS, better, fit, inOrder, parse, sheetOf, show } from "../../lib/nextlap/marks.mjs";
import { choose, nice, shelves } from "../../lib/nextlap/schools.mjs";
import { byDate, daysTo, hunt, match, when } from "../../lib/nextlap/money.mjs";
import { gradeOf, letter, mailto, mayReply, ready } from "../../lib/nextlap/letter.mjs";
import { clean } from "../../lib/nextlap/facts.mjs";
import { cardOf, pack, unpack } from "../../lib/nextlap/card.mjs";
import { musts, next } from "../../lib/nextlap/plan.mjs";
import { more, objectFor, opens, stepOf, story } from "../../lib/nextlap/story.mjs";
const book = JSON.parse(readFileSync(new URL("../../public/nextlap/colleges.json", import.meta.url))), { schools, est } = book, UGA = schools.find((s) => s.id === 139959);
const me = (x = {}) => ({ name: "Sam Example", sex: "m", grad: 2027, marks: {}, lead: "", film: "", gpa: "", major: "", tick: [], schools: {}, money: {}, coachName: "", coachEmail: "", done: [], ...x }), HOME = { name: "Example High", short: "Example", city: "Exampleville, Georgia", la: 34, lo: -84 };
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.011, `${a} is not ${b}`);

test("marks are read the way people write them, and shown back the same", () => {
  for (const [ev, t, v] of [["DT", "142-3", 43.3578], ["DT", "142'3\"", 43.3578], ["DT", "142", 43.2816], ["HJ", "5-10.75", 1.79705], ["100", "11.24", 11.24], ["800", "2:04.5", 124.5], ["1600", "4:35", 275], ["3200", "10:05.2", 605.2]]) near(parse(ev, t), v);
  for (const [ev, t] of [["100", "abc"], ["DT", ""], ["800", "x:10"]]) assert.equal(parse(ev, t), null);
  for (const [ev, t] of [["LJ", "20-4.25"], ["SP", "46-7"], ["HJ", "6-1.5"], ["DT", "150-0"], ["TJ", "42-3.75"]]) assert.equal(show(ev, parse(ev, t)), `${t.split("-")[0]}′ ${t.split("-")[1]}″`);
  assert.equal(show("800", 124.5), "2:04.50"); assert.equal(show("1600", 275), "4:35"); assert.equal(show("800", 119.999), "2:00");
});
test("the 2026 Georgia sheet is in the file as printed", () => {
  const s = UGA.mk.m; assert.deepEqual(s["100"], { 1: 10.25, 2: 10.35, 3: 10.5 }); near(s.DT[3], parse("DT", "169-11")); near(UGA.mk.w.SP[1], parse("SP", "53-5.75")); assert.equal(show("LJ", s.LJ[1]), "25′ 5.25″"); assert.equal(show("DT", s.DT[2]), "185′ 4″");
  const f = fit(me({ marks: { DT: parse("DT", "186-0") } }), UGA, est); assert.equal(f.level, 2); assert.ok(f.sheet.own); assert.equal(fit(me({ marks: { DT: parse("DT", "169-10") } }), UGA, est).level, null);
});
test("every sheet has steps that go the right way, and every school has an honest source", () => {
  assert.ok(schools.length > 1300); assert.equal(new Set(schools.map((s) => s.id)).size, schools.length);
  const check = (ev, st, who) => { const k = Object.keys(st).map(Number).sort(); for (let i = 1; i < k.length; i++) assert.ok(!better(ev, st[k[i]], st[k[i - 1]]), `${who} ${ev} ${JSON.stringify(st)}`); };
  for (const s of schools) for (const x of ["m", "w"]) { if (s.mk) for (const [ev, st] of Object.entries(s.mk[x] ?? {})) { assert.ok(EVENTS.some((e) => e[0] === ev), ev); check(ev, st, s.n); } const sh = sheetOf(s, est, x); assert.equal(sh.borrowed ?? false, !sh.own && ["JUCO", "OTH"].includes(s.l)); }
  for (const [l, e] of Object.entries(est)) for (const x of ["m", "w"]) for (const [ev, st] of Object.entries(e[x])) check(ev, st, l);
  for (const s of schools.filter((s) => s.mk)) assert.ok(/^https?:/.test(s.mk.u ?? "") || s.mk.n, s.n);
});
test("a shelf's number is the number its See all opens, and borrowed marks never count", () => {
  const m = me({ marks: { DT: parse("DT", "150-0") } }), sh = shelves(schools, m, est, HOME); assert.ok(sh.length > 6);
  for (const s of sh.filter((x) => x.f.reach)) { const l = choose(schools, { ...s.f, team: 1 }, m, est, HOME); assert.equal(l.length, s.count, s.title); for (const x of l) assert.ok(!["JUCO", "OTH"].includes(x.l) || x.mk); if (s.f.reach === "2") for (const x of l) assert.ok(!["D3", "IVY"].includes(x.l)); }
  assert.equal(nice("University of North Carolina-Asheville").includes("  "), false); assert.equal(nice("Embry-Riddle Aeronautical University-Daytona Beach"), "Embry-Riddle Aeronautical University, Daytona Beach");
});
test("scholarships match on ticks, and a GPA rule shuts the door", () => {
  const s = { must: ["first", "stem"], any: null, g: 3, d: "2027-02-07" }; assert.equal(match(s, me({ tick: ["first", "stem"] })), "fit"); assert.equal(match(s, me({ tick: ["first"] })), "one"); assert.equal(match(s, me()), null); assert.equal(match(s, me({ tick: ["first", "stem"], gpa: "2.5" })), null); assert.equal(match({ must: [] }, me()), "open"); assert.equal(match({ must: ["girl"] }, me()), null); assert.equal(match({ must: ["girl"] }, me({ sex: "w" })), "fit");
  assert.equal(daysTo("2027-01-02", "2027-02-07"), 36); assert.equal(when(s, "2027-02-08"), "Closed"); assert.equal(when(s, "2027-02-07"), "Due today");
  assert.deepEqual([{ d: "2027-01-01" }, { d: null }, { d: "2027-03-01" }, { d: "2027-02-01" }].sort(byDate("2027-01-15")).map((x) => x.d), ["2027-02-01", "2027-03-01", null, "2027-01-01"]); assert.ok(hunt(["Welding"], 2027)[0].includes('"Welding"'));
});
test("the email carries the facts, waits for the student's own words, and knows the June 15 rule", () => {
  const m = me({ marks: { 100: 11.4, DT: 45.72 }, lead: "DT", coachName: "Pat Coach", coachEmail: "pat@example.edu" }), l = letter({ me: m, school: "Test State", coach: { name: "Jo Smith" }, own: "MY OWN PART", home: HOME, now: "2027-01-02" });
  assert.equal(inOrder(m)[0][0], "DT"); assert.ok(l.subject.includes("Discus 150′ 0″")); for (const t of ["Dear Coach Smith,", "I am a senior at Example High", "MY OWN PART", "Pat Coach"]) assert.ok(l.body.includes(t), t); assert.ok(!/undefined|null/.test(l.body));
  const b = letter({ me: m, school: "Test State", coach: {}, own: "", home: HOME, now: "2027-01-02", kind: "better", old: { DT: 43.2816, 100: 11.4 } }); assert.ok(b.body.includes("It was 142′ 0″")); assert.ok(!b.body.includes("100"));
  assert.ok(!ready("I love your school.")); assert.ok(ready("I watched your throwers at the conference meet and I liked how they helped each other."));
  assert.equal(gradeOf(2027, "2027-01-02"), "senior"); assert.equal(gradeOf(2027, "2026-08-02"), "senior"); assert.equal(gradeOf(2029, "2027-01-02"), "sophomore"); assert.equal(mayReply(2029, "2027-06-14"), false); assert.equal(mayReply(2029, "2027-06-15"), true);
  const u = mailto("a@b.edu", l, "c@d.edu"); assert.ok(u.startsWith("mailto:a@b.edu?cc=c%40d.edu&subject=")); assert.ok(u.includes("%0D%0A"));
});
test("the team's notes hold public work addresses only", () => {
  const c = (b) => clean({ kind: "coach", ref: "139959", body: b }); assert.ok(c({ name: "Jo Smith", email: "jo@uni.edu" }).body); assert.ok(c({ name: "Jo Smith", email: "jo@gmail.com" }).error); assert.ok(c({ name: "Jo", email: "x" }).error); assert.ok(clean({ kind: "athlete", ref: "a", body: {} }).error); assert.ok(clean({ kind: "sheet", ref: "139959", body: { url: "javascript:alert(1)" } }).error);
  assert.deepEqual(Object.keys(clean({ kind: "check", ref: "a-b", body: { student: "x" } }).body), ["ok"]);
});
test("a card says nothing about what a student ticked, and a bad one is refused", async () => {
  const m = me({ marks: { DT: 45 }, lead: "DT", tick: ["foster", "cancer"], money: { "secret-fund": "todo" }, schools: { 139959: { st: "wrote", on: "2026-12-01", to: "private@x.edu" } } }), c = cardOf(m, [{ id: "secret-fund", n: "Secret Fund", d: "2027-02-01" }], "2027-01-02"), t = JSON.stringify(c);
  for (const w of ["foster", "cancer", "ecret", "private@x"]) assert.ok(!t.includes(w), w); const back = await unpack(await pack(c)); assert.equal(back.name, m.name); assert.deepEqual(back.marks, { DT: 45 }); assert.deepEqual(back.money, [{ st: "todo", d: "2027-02-01" }]); assert.equal(back.schools["139959"].st, "wrote");
  assert.equal(await unpack("nonsense"), null); const evil = await unpack(await pack({ ...c, film: "javascript:x", marks: { DT: "9", "<b>": 1 } })); assert.equal(evil.film, ""); assert.deepEqual(evil.marks, {});
});
test("the plan puts an unanswered coach and the next date first", () => {
  const money = [{ id: "a", n: "A", d: "2027-02-01" }, { id: "b", n: "B", d: "2027-01-10" }, { id: "c", n: "C", d: "2026-12-01" }], m = me({ money: { a: "todo", b: "todo", c: "todo" }, schools: { 139959: { st: "wrote", on: "2026-12-20" }, 100654: { st: "wrote", on: "2026-12-30" } } });
  assert.deepEqual(next(m, money, "2027-01-02").map((x) => x.id), [139959, "b", "a"]); assert.equal(next({ ...m, grad: 2030 }, money, "2027-01-02")[0].id, "b"); assert.ok(musts(m, "2027-01-02").length >= 4); assert.ok(musts(me({ grad: 2030 }), "2027-01-02").length < 3);
});
test("nothing that belongs to the team is in the open", () => {
  const enc = readFileSync(new URL("../../public/nextlap/team.enc", import.meta.url), "utf8"); assert.ok(!/scholarship|"home"|"money"/i.test(enc));
  const dir = new URL("../../.nextlap/", import.meta.url); if (!existsSync(new URL("home.json", dir))) return; const home = JSON.parse(readFileSync(new URL("home.json", dir))), codes = JSON.parse(readFileSync(new URL("codes.json", dir)));
  for (const f of ["lib/nextlap/hashes.json", "public/nextlap/team.enc", "components/nextlap/Home.tsx", "components/nextlap/Coach.tsx", "components/nextlap/Door.tsx", "NEXTLAP.md", "AGENTS.md", "scripts/nextlap-build.mjs", "scripts/nextlap-colleges.py"]) { const u = new URL(`../../${f}`, import.meta.url); if (!existsSync(u)) continue; const t = readFileSync(u, "utf8"); for (const w of [codes.team, codes.coach]) assert.ok(!t.includes(w), `${f} gives away a code`); if (/nextlap/i.test(f) || f === "NEXTLAP.md") assert.ok(!t.includes(home.name), `${f} names the school`); }
});

test("the story counts what the finder counts, and never a junior college or a D3 scholarship", () => {
  const m = me({ marks: { DT: parse("DT", "150-0"), LJ: 7 } }), t = story(m, "DT", schools, est, HOME), by = (s) => fit({ ...m, marks: { DT: m.marks.DT } }, s, est);
  const real = schools.filter((s) => s.tm && !by(s).sheet.borrowed && by(s).level); assert.equal(t.total, real.length); assert.equal(t.walk.length + t.pay.length, t.total);
  assert.ok(t.pay.length && t.pay.every((s) => !["D3", "IVY"].includes(s.l))); assert.ok([...t.walk, ...t.pay, ...t.ahead.map((a) => a.s)].every((s) => !by(s).sheet.borrowed));
  for (const a of t.ahead) { assert.ok(better("DT", a.want, t.mark), a.s.n); if (["D3", "IVY"].includes(a.s.l)) assert.equal(a.kind, "walk"); }
  assert.equal(t.first, null); assert.equal(story(m, "HJ", schools, est, HOME), null);
});
test("a better mark opens more, and the named gaps add up", () => {
  const t = story(me({ marks: { DT: parse("DT", "150-0") }, schools: { [UGA.id]: { st: "want" } } }), "DT", schools, est, HOME); let last = -1;
  for (let i = 0; i < 40; i++) { const o = opens(t, t.mark + i * stepOf("DT") * 3), n = o.walk.length + o.pay.length; assert.ok(n >= last); last = n; }
  assert.equal(opens(t, t.mark).last.length, 0); assert.ok(opens(t, t.rungs[0].want).walk.length + opens(t, t.rungs[0].want).pay.length >= t.rungs[0].n);
  assert.ok(t.far.some((a) => a.s.id === UGA.id)); for (const a of t.far) near(a.want - t.mark, a.d); assert.equal(more("DT", t.mark, t.rungs[0].want), "20′ 0″ farther");
});
test("the story copes with nothing reached, everything reached and a clock", () => {
  const low = story(me({ marks: { DT: parse("DT", "60-0") } }), "DT", schools, est, HOME); assert.equal(low.total, 0); assert.ok(low.first && low.rungs.length);
  const top = story(me({ sex: "w", marks: { SP: parse("SP", "60-0") } }), "SP", schools, est, HOME); assert.ok(top.total > 900); assert.equal(top.rungs.length, 0); assert.equal(top.far.length, 0);
  const run = story(me({ sex: "w", marks: { 800: 145 } }), "800", schools, est, HOME); assert.ok(run.ahead.every((a) => a.want < 145)); assert.match(more("800", 145, 143.5), /1\.50 seconds faster/); assert.ok(run.rungs.every((r, i) => !i || r.want <= run.rungs[i - 1].want));
  for (const [k] of EVENTS) { assert.ok(stepOf(k) > 0); assert.ok(["disc", "shot", "hurdle", "medal", "watch"].includes(objectFor(k))); }
});
