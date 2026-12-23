// Money over time as marks on a page. Every view of a thing gives the same
// day, month or item the same mark, by its id, so a calendar can become a
// graph of balances and each day is seen going to its bar. Nothing is worked
// out here: the sums are in cash, loan, grow, plan and xray. Pure.
import { cashOf, type Cash, type CashMonth } from "./cash.ts";
import { add, num, of, sub, zero, type Q } from "./exact.ts";
import { ticksFor } from "./graph.ts";
import { growOf, inOldMoney, type Grow, type Step } from "./grow.ts";
import { aprOf, cardSchedule, schedule, waitingLoan, type Schedule } from "./loan.ts";
import { BASE, type Books } from "./model.ts";
import type { PartIn } from "./parts.ts";
import { planOf, type Plan, type PlanRun } from "./plan.ts";
import type { LoanSide, Obj, ObjOf } from "./schema.ts";
import { show, type Show } from "./units.ts";
import { xrayOf, type Role, type Xray } from "./xray.ts";

export type Loan = ObjOf<"loan">;
export type Choice = ObjOf<"choice">;
export type Diagram = Cash | Loan | Grow | Plan | Xray | Choice;
export const isDiagram = (o: Obj): o is Diagram => "cues" in o;
// good and bad are hatched, so that they are told apart without their colour.
export type Fill = "sheet" | "good" | "bad" | "mint" | "gold" | "blue" | "red" | "ghost" | "quiet" | `#${string}`;
export type Mark = { id: string; x: number; y: number; w: number; h: number; fill: Fill; n?: number; part?: string; bare?: boolean; up?: boolean; lift?: number }; // lift: how much lower its left end is, for a line; n: how far along its part's time it comes; up: it grows from its foot
export type Label = { id: string; x: number; y: number; text: string; size: number; align?: "left" | "center" | "right"; weight?: number; display?: boolean; room?: number; lines?: number; part?: string; n?: number; quiet?: boolean };
export type Rule = { id: string; d: [number, number, number, number]; dash?: boolean; thin?: boolean; heavy?: boolean; part?: string };
export type Pic = { id: string; art: string; x: number; y: number; w: number; h: number; part?: string; faint?: boolean };
export type Layout = { marks: Mark[]; labels: Label[]; rules: Rule[]; pics: Pic[]; why: string[] };
export type Box = { W: number; H: number; u: number; tall: boolean; wide: (text: string, size: number) => number };

export const RUN = "run!", LOW = "low!", GAP = "gap!", NET = "net!", SUM = "sum!", END = "end!", DONE = "done!", CHOSEN = "chosen!", GIVEN = "given!";
const cueNames: Record<string, string> = { [RUN]: "Day by day", [LOW]: "The lowest point", [GAP]: "The difference", [NET]: "What is left in all", [SUM]: "The two sums", [END]: "The last day", [DONE]: "The first one is paid off", [CHOSEN]: "What is chosen", [GIVEN]: "What is given up" };
export function cuesOf(o: Diagram): PartIn[] {
  const cue = (id: string, takes?: number): PartIn => ({ id, name: cueNames[id], at: o.cues[id], takes });
  if (o.kind === "cash") return o.view === "ends" ? [cue(LOW), cue(END)] : [cue(RUN, 2), ...(o.view === "balance" ? [cue(LOW)] : [])];
  if (o.kind === "loan" || o.kind === "grow" || o.kind === "plan") {
    const lines = o.view === "interest" || o.view === "lines" || o.view === "ends";
    return [...o.sides.map((s) => ({ id: s.id, name: s.name, at: s.at, takes: 1.5 })), ...(o.kind !== "plan" && o.diff && lines && o.sides.length > 1 ? [cue(GAP)] : []), ...(o.kind === "loan" && o.sides.length > 1 && (o.view === "payments" || o.view === "owed") ? [cue(DONE)] : []), ...(o.kind === "plan" && o.view === "worth" ? [cue(NET)] : [])];
  }
  if (o.kind === "xray") return [...o.items.map((i) => ({ id: i.id, name: i.name, at: i.at })), ...(o.view === "sums" ? [cue(SUM)] : [])];
  const best = nextBest(o);
  return [...o.options.map((x) => ({ id: x.id, name: x.name, at: x.at })), ...(o.chosen ? [cue(CHOSEN)] : []), ...(best ? [cue(GIVEN)] : [])];
}
// The options are listed best first. What a choice costs is the best of the
// others that could really have been had, and only that one.
export const nextBest = (o: Choice) => (o.chosen ? (o.options.find((x) => x.can && x.id !== o.chosen) ?? null) : null);

export function loanOf(s: LoanSide, books: Books, scenario?: string): { s: Schedule; amount: Q; fee: Q; extra: Q; apr: number | null } | { why: string } {
  const at = s.scenario ?? scenario, bad = (["amount", "rate", "months", "extra", "fee", "payment", "part", "least", "wait"] as const).map((k) => [k, s[k] === undefined ? null : books.value(s[k], at)] as const).find(([k, a]) => a && !a.ok && (s.type === "card" ? k !== "months" && k !== "wait" : k !== "part" && k !== "least" && k !== "payment"));
  if (bad?.[1] && !bad[1].ok) return { why: bad[1].why };
  const v = (k: "amount" | "rate" | "months" | "extra" | "fee" | "payment" | "part" | "least" | "wait") => { const a = s[k] === undefined ? null : books.value(s[k], at); return a?.ok ? a : null; };
  const amount = v("amount")!.v, r = v("rate")!, rate = r.u.dims.month === -1 ? of(Number((r.n * 12).toPrecision(12))) : r.v, extra = v("extra")?.v ?? zero, fee = v("fee")?.v ?? zero;
  const got = s.type === "card" ? cardSchedule({ amount, rate, part: v("part")?.v ?? zero, least: v("least")?.v ?? zero, payment: v("payment")?.v, extra }) : s.type === "student" ? waitingLoan({ amount, rate, months: v("months")!.n, extra, wait: v("wait")?.n ?? 0, covered: s.covered }) : schedule({ amount, rate, months: v("months")!.n, extra });
  return "why" in got ? got : { s: got, amount, fee, extra: s.type === "card" && s.payment === undefined ? zero : extra, apr: aprOf(sub(amount, fee), got.rows) };
}

// ---- What is assumed, in plain words --------------------------------------
const pct = (n: number) => `${Number((n * 100).toFixed(2))}%`;
export function termsOf(o: Diagram, books: Books, scenario?: string): string {
  if (o.termsText) return books.text(o.termsText, scenario);
  const n = (b: Parameters<Books["n"]>[0], per?: string) => { const a = books.value(b, per ?? scenario); return a.ok ? (a.u.dims.month === -1 ? a.n * 12 : a.n) : 0; };
  if (o.kind === "cash") return "Every payment clears on its day, and nothing is charged for going below zero.";
  if (o.kind === "loan") {
    const rates = [...new Set(o.sides.map((s) => n(s.rate, s.scenario)))], fees = o.sides.some((s) => s.fee !== undefined && n(s.fee, s.scenario) > 0), cards = o.sides.every((s) => s.type === "card"), waits = o.sides.some((s) => s.type === "student");
    const first = rates.length === 1 ? `${pct(rates[0])} a year on the note, worked out each month.` : "Interest is worked out each month.";
    return [first, cards ? "Nothing more is bought, and interest runs from the first day." : "Paid at the end of each month.", waits ? "Unpaid interest joins the debt once, when payments begin." : "", fees ? "A fee is taken out at the start." : "No fees."].filter(Boolean).join(" ");
  }
  if (o.kind === "grow") {
    const rates = [...new Set(o.sides.filter((s) => !s.path).map((s) => n(s.rate, s.scenario)))], step = o.every;
    return [rates.length === 1 ? (rates[0] ? `Supposes a return of ${pct(rates[0])} ${o.rateBy === "year" ? "a year" : `a ${step}`}, which nobody can promise.` : "No return at all.") : "Supposed returns, which nobody can promise.", `Put in at the ${o.sides.every((s) => s.begins) ? "start" : "end"} of each ${step}.`, o.sides.some((s) => s.fee !== undefined || s.tax !== undefined) ? "After fees and taxes." : "", o.real ? "In the money of the first day." : ""].filter(Boolean).join(" ");
  }
  if (o.kind === "plan") return `The same ${n(o.months)} months for each. What is not spent ${o.returns !== undefined && n(o.returns) ? `earns ${pct(n(o.returns))} a year` : "stays as cash"}, and what is owned is counted at what it could be sold for.`;
  if (o.kind === "xray") return o.items.some((i) => i.role === "wear" || i.role === "forgone") ? "Value lost and returns given up are estimates. Nobody sends a bill for them." : "";
  return "";
}

// ---- Pages ----------------------------------------------------------------
type Page = Layout & { box: Box; head: number; foot: number; say: (v: Q | number, o?: Show) => string };
function page(o: Diagram, books: Books, scenario: string | undefined, box: Box): Page {
  const { W, H, u } = box, out: Page = { marks: [], labels: [], rules: [], pics: [], why: [], box, head: 0, foot: 0, say: (v, s) => show(typeof v === "number" ? of(Math.round(v * 100) / 100) : v, { dims: { [books.econ.code]: 1 }, kind: "plain" }, { code: books.econ.code, ...s }) };
  if (o.title) { out.labels.push({ id: "title", x: 0, y: 34 * u, text: books.text(o.title, scenario), size: 50 * u, weight: 800, room: W }); out.head = 84 * u; }
  const terms = o.terms ? termsOf(o, books, scenario) : "";
  if (terms) { const lines = Math.max(1, Math.ceil(box.wide(terms, 31 * u) / (W * 0.94))); out.foot = (lines * 36 + 18) * u; out.labels.push({ id: "terms", x: 0, y: H - (lines * 18) * u, text: terms, size: 31 * u, weight: 500, room: W, lines, quiet: true }); }
  return out;
}
// A frame for amounts against time, with its lines and their amounts.
type Frame = { x0: number; x1: number; y0: number; y1: number; py: (v: number) => number; tick: number };
function frame(p: Page, key: string, area: { x0: number; x1: number; y0: number; y1: number }, lo: number, hi: number, few = 4): Frame {
  const { u, wide } = p.box, top = hi > lo ? hi : lo + 1, marks = ticksFor(lo, top, few), names = marks.map((v) => p.say(v)), tick = Math.max(0, ...names.map((n) => wide(n, 32 * u))) + 22 * u, x0 = area.x0 + tick, py = (v: number) => area.y1 - ((v - lo) / (top - lo)) * (area.y1 - area.y0);
  marks.forEach((v, i) => { p.rules.push({ id: `${key}y${i}`, d: [x0, py(v), area.x1, py(v)], thin: v !== 0, heavy: v === 0 }); p.labels.push({ id: `${key}y${i}`, x: x0 - 16 * u, y: py(v), text: names[i], size: 32 * u, weight: 500, align: "right" }); });
  return { ...area, x0, py, tick };
}
const span = (list: number[]) => [Math.min(0, ...list), Math.max(0, ...list)] as const;
const everywhere = (books: Books) => [BASE, ...books.econ.scenarios.map((s) => s.id)];
// Boxes in a row, moved apart no more than they have to be.
function apart(list: { at: number; w: number }[], x0: number, x1: number, gap: number): number[] {
  const c = list.map((b) => Math.max(x0 + b.w / 2, b.at));
  for (let i = 1; i < c.length; i++) c[i] = Math.max(c[i], c[i - 1] + (list[i - 1].w + list[i].w) / 2 + gap);
  for (let i = c.length - 1, far = x1; i >= 0; i--) { c[i] = Math.min(c[i], far - list[i].w / 2); far = c[i] - list[i].w / 2 - gap; }
  return c;
}

// The lowest day and the last one, now and in the version it is compared with.
function cashEnds(p: Page, o: Cash, m: CashMonth, books: Books, scenario: string | undefined): Layout {
  const { W, H, u } = p.box, old = o.ghost && o.ghost !== scenario ? cashOf(o, books, o.ghost) : null, g = old && !("why" in old) ? old : null, named = (s?: string) => (s && s !== BASE ? (books.econ.scenarios.find((x) => x.id === s)?.name ?? "") : "As it was");
  const bars = ([["low", LOW, "The lowest day"], ["end", END, `After day ${o.days}`]] as const).flatMap(([key, part, title], i) => [...(g ? [{ r: g, id: "g", name: named(o.ghost) }] : []), { r: m, id: "d", name: g ? named(scenario) : "" }].map((x) => ({ ...x, i, key, part, title, day: key === "low" ? x.r.low.day : o.days, v: key === "low" ? x.r.low.closing : x.r.end })));
  const all = everywhere(books).flatMap((s) => { const r = cashOf(o, books, s); return "why" in r ? [] : [num(r.low.closing), num(r.end)]; }), [lo, hi] = span([...all, ...bars.map((b) => num(b.v))]), top = p.head + 170 * u, bottom = H - p.foot - (lo < 0 ? 92 : 20) * u - (g ? 92 * u : 0), py = (v: number) => bottom - ((v - lo) / Math.max(1e-9, hi - lo)) * (bottom - top), half = W / 2, w = Math.min(half * 0.36, 300 * u), each = g ? half * 0.45 : 0;
  bars.forEach((b, k) => {
    const v = num(b.v), y0 = py(0), y1 = py(v), x = half * (b.i + 0.5) + (g ? (b.id === "g" ? -0.5 : 0.5) * each : 0), n = b.id === "g" || !g ? 0 : 1;
    p.marks.push({ id: b.key === "low" ? `${b.id}${b.day}` : `${b.id}end`, x: x - w / 2, y: Math.min(y0, y1), w, h: Math.max(4 * u, Math.abs(y1 - y0)), fill: v < 0 ? "bad" : "good", part: b.part, n, up: v >= 0 });
    p.labels.push({ id: `${b.id}${b.key}v`, x, y: v < 0 ? y1 + 44 * u : y1 - 44 * u, text: p.say(b.v), size: 60 * u, display: true, align: "center", room: each || half * 0.9, part: b.part, n });
    if (b.name) p.labels.push({ id: `${b.id}${b.key}n`, x, y: H - p.foot - 46 * u, text: b.name, size: 36 * u, weight: 600, align: "center", room: (each || half) * 0.94, lines: 2, part: b.part, n });
    if (k === 0 || bars[k - 1].key !== b.key) p.labels.push({ id: `${b.key}t`, x: half * (b.i + 0.5), y: p.head + 28 * u, text: b.title, size: 44 * u, weight: 800, align: "center", room: half * 0.94, part: b.part });
  });
  p.rules.push({ id: "bzero", d: [0, py(0), W, py(0)], heavy: true });
  return p;
}

function cashPage(o: Cash, books: Books, scenario: string | undefined, box: Box): Layout {
  const p = page(o, books, scenario, box), { W, H, u, tall, wide } = box, m = cashOf(o, books, scenario);
  if ("why" in m) { p.why.push(m.why); return p; }
  p.why.push(...m.notes);
  // What is there at the start, at worst and at the end stays in its place in both views.
  const stat = (id: string, x: number, name: string, value: string, align: "left" | "center" | "right", part?: string) => { p.labels.push({ id: `${id}n`, x, y: p.head + 18 * u, text: name, size: 34 * u, weight: 600, align, part, room: W * 0.31 }, { id: `${id}v`, x, y: p.head + 68 * u, text: value, size: 66 * u, display: true, align, part, room: W * 0.31 }); };
  if (o.view === "ends") return cashEnds(p, o, m, books, scenario);
  stat("start", 0, "At the start", p.say(m.start), "left");
  stat("end", W, `After day ${o.days}`, p.say(m.end), "right", RUN);
  const top = p.head + 122 * u, bottom = H - p.foot, colour = (w: string): Fill => (w === "in" ? "mint" : w === "out" ? "red" : "gold"), signed = (e: { way: string; amount: Q }) => p.say(e.way === "in" ? e.amount : { n: -e.amount.n, d: e.amount.d }, { sign: true });
  if (o.view === "calendar") {
    const cols = tall ? (o.days > 40 ? 7 : 5) : o.days > 35 ? 10 : 7, rows = Math.ceil(o.days / cols), gap = 10 * u, w = (W - gap * (cols - 1)) / cols, h = (bottom - top - gap * (rows - 1)) / rows;
    for (const d of m.days) {
      const i = d.day - 1, x = (i % cols) * (w + gap), y = top + Math.floor(i / cols) * (h + gap), k = d.moves.length, n = i / o.days;
      p.marks.push({ id: `d${d.day}`, x, y, w, h, fill: "sheet", n, part: RUN });
      const deep = (h - 46 * u) / Math.max(1, k);
      d.moves.forEach((e, j) => {
        const Y = y + 46 * u + j * deep, two = deep > 74 * u;
        p.marks.push({ id: `e${e.key}`, x, y: Y, w, h: deep, fill: colour(e.way), n, part: RUN });
        p.labels.push({ id: `e${e.key}n`, x: two ? x + w / 2 : x + 12 * u, y: two ? Y + deep * 0.28 : Y + deep / 2, text: e.name, size: 34 * u, weight: 700, align: two ? "center" : "left", room: two ? w - 14 * u : w * 0.46, n, part: RUN }, { id: `e${e.key}v`, x: two ? x + w / 2 : x + w - 10 * u, y: two ? Y + deep * 0.68 : Y + deep / 2, text: signed(e), size: two ? 42 * u : 34 * u, display: two, weight: 800, align: two ? "center" : "right", room: two ? w - 14 * u : w * 0.5, n, part: RUN });
      });
      p.labels.push({ id: `n${d.day}`, x: x + 12 * u, y: y + 24 * u, text: String(d.day), size: 32 * u, weight: 700, n, part: RUN });
    }
    return p;
  }
  const all = everywhere(books).flatMap((s) => { const r = cashOf(o, books, s); return "why" in r ? [] : [num(r.start), ...r.days.map((d) => num(d.closing))]; }), [lo, hi] = span(all);
  const moves = m.days.flatMap((d) => d.moves), tile = (e: (typeof moves)[number]) => Math.max(wide(e.name, 32 * u) * 1.05, wide(signed(e), 40 * u) * 1.12) + 26 * u, tall_ = 92 * u, over = moves.filter((e) => e.way === "in"), under = moves.filter((e) => e.way !== "in");
  const f = frame(p, "b", { x0: 0, x1: W, y0: top + (over.length ? tall_ + 34 * u : 14 * u), y1: bottom - (under.length ? tall_ + 84 * u : 50 * u) }, lo, hi, 4), slot = (f.x1 - f.x0) / o.days, cx = (d: number) => f.x0 + slot * (d - 0.5), zero_ = f.py(0), least = 5 * u;
  const bars = (days: typeof m.days, id: string, ghost?: boolean) => days.forEach((d) => { const v = num(d.closing), y = f.py(v); p.marks.push({ id: `${id}${d.day}`, x: cx(d.day) - slot * 0.42, y: v < 0 ? zero_ : Math.min(y, zero_ - least), w: slot * 0.84, h: Math.max(least, Math.abs(y - zero_)), fill: ghost ? "ghost" : v < 0 ? "bad" : "good", n: (d.day - 1) / o.days, part: RUN, up: true }); });
  if (o.ghost && o.ghost !== scenario) { const g = cashOf(o, books, o.ghost); if (!("why" in g)) bars(g.days.filter((d, i) => num(d.closing) !== num(m.days[i].closing)), "g", true); }
  bars(m.days, "d");
  for (let d = 1; d <= o.days; d++) p.labels.push({ id: `n${d}`, x: cx(d), y: f.y1 + 26 * u, text: d === 1 || d % 5 === 0 ? String(d) : "", size: 32 * u, weight: 600, align: "center" });
  for (const [list, y, way] of [[over, top, 1], [under, bottom - tall_, -1]] as const) {
    const xs = apart(list.map((e) => ({ at: cx(e.day), w: tile(e) })), 0, W, 10 * u);
    list.forEach((e, i) => {
      const w = tile(e), x = xs[i], day = m.days[e.day - 1], v = num(day.closing), n = (e.day - 1) / o.days;
      p.marks.push({ id: `e${e.key}`, x: x - w / 2, y, w, h: tall_, fill: colour(e.way), n, part: RUN });
      p.rules.push({ id: `e${e.key}`, d: [x, way > 0 ? y + tall_ : y, cx(e.day), way > 0 ? Math.min(f.py(Math.max(0, v)), zero_) - 8 * u : f.y1 + 48 * u], part: RUN });
      p.labels.push({ id: `e${e.key}n`, x, y: y + 26 * u, text: e.name, size: 32 * u, weight: 700, align: "center", room: w - 12 * u, n, part: RUN }, { id: `e${e.key}v`, x, y: y + 64 * u, text: signed(e), size: 40 * u, display: true, align: "center", room: w - 12 * u, n, part: RUN });
    });
  }
  stat("low", W / 2, m.short ? `Short on day ${m.short.day}, by` : `Lowest, after day ${m.low.day}`, p.say(m.short ? { n: -m.short.closing.n, d: m.short.closing.d } : m.low.closing), "center", LOW);
  if (m.short) { let e = m.short.day; while (e < o.days && num(m.days[e].closing) < 0) e++; const y0 = zero_ + 10 * u, y1 = f.py(num(m.short.closing)), x = cx(e) + slot * 0.8; p.rules.push({ id: "low", d: [x, y0, x, y1], heavy: true, part: LOW }); p.labels.push({ id: "lows", x: x + 18 * u, y: (y0 + y1) / 2, text: "No money for this", size: 38 * u, weight: 800, part: LOW, room: Math.max(120 * u, W - x - 18 * u), lines: 2 }); }
  return p;
}

const stride = (n: number) => [1, 2, 3, 6, 12].find((k) => n / k <= 122) ?? 12;
// One panel for each side, one above the other, or side by side.
function panels(p: Page, count: number, across: boolean): { x: number; y: number; w: number; h: number }[] {
  const { W, H, u } = p.box, gap = (across ? 70 : 34) * u, n = Math.max(1, count), room = H - p.head - p.foot;
  return Array.from({ length: n }, (_, i) => (across ? { x: (i * (W + gap)) / n, y: p.head, w: (W - gap * (n - 1)) / n, h: room } : { x: 0, y: p.head + (i * (room + gap)) / n, w: W, h: (room - gap * (n - 1)) / n }));
}
function keyLine(p: Page, y: number, list: [string, Fill, string][], x1: number) {
  const { u, wide } = p.box; let x = x1;
  for (const [id, fill, name] of [...list].reverse()) { const w = wide(name, 34 * u) * 1.05; x -= w; p.labels.push({ id: `k${id}`, x, y, text: name, size: 34 * u, weight: 700 }); x -= 42 * u; p.marks.push({ id: `k${id}`, x, y: y - 15 * u, w: 30 * u, h: 30 * u, fill }); x -= 30 * u; }
  return x;
}
type Line = { id: string; name: string; from: number; pts: { k: number; v: number }[]; fill: Fill; end: string };
// Lines of amounts over the same months on one scale.
function linesPage(p: Page, key: string, lines: Line[], count: number, every: number, [lo, hi]: readonly [number, number], unit: string, diff: { a: number; b: number; text: string; name: string } | null, mark: string) {
  const { W, H, u, wide } = p.box, room = Math.min(W * 0.34, Math.max(...lines.map((l) => Math.max(Math.max(Math.min(wide(l.name, 38 * u), W * 0.2), wide(l.name, 38 * u) * 0.64), wide(l.end, 46 * u) * 1.15)), diff ? Math.max(wide(diff.text, 46 * u) * 1.15, wide(diff.name, 34 * u) * 0.62) : 0) + 40 * u), f = frame(p, key, { x0: 0, x1: W - room, y0: p.head + 20 * u, y1: H - p.foot - 74 * u }, lo, hi, 5), slot = (f.x1 - f.x0) / count, thick = 10 * u;
  axisOf(p, key, f, count, unit);
  for (const l of lines) {
    let last = l.pts[0];
    l.pts.forEach((q, i) => { const y = f.py(q.v), w = Math.min(every, count) * slot, x = f.x0 + (q.k - every) * slot, before = f.py(i ? l.pts[i - 1].v : l.from); p.marks.push({ id: `${l.id}:${mark}${q.k}`, x, y: y - thick / 2, w: w + 1, h: thick, lift: before - y, fill: l.fill, n: q.k / count, part: l.id, bare: true }); last = q; });
    if (last.k < count) p.rules.push({ id: `${key}${l.id}end`, d: [f.x0 + last.k * slot + 6 * u, f.py(last.v), f.x1, f.py(last.v)], dash: true, part: l.id });
  }
  // What each comes to, and between two of them what lies between.
  const ends: { y: number; put: (y: number) => void }[] = lines.map((l) => ({ y: f.py(l.pts[l.pts.length - 1].v), put: (y) => { p.labels.push({ id: `${l.id}v`, x: f.x1 + 24 * u, y: y - 14 * u, text: l.end, size: 46 * u, display: true, part: l.id, n: 1, room: room - 24 * u }, { id: `${l.id}n`, x: f.x1 + 24 * u, y: y + (wide(l.name, 37 * u) > room - 24 * u ? 54 : 36) * u, text: l.name, size: 36 * u, weight: 700, part: l.id, n: 1, room: room - 24 * u, lines: 2 }); } }));
  if (diff) {
    const ya = f.py(diff.a), yb = f.py(diff.b);
    p.rules.push({ id: "gap", d: [f.x1 + 6 * u, ya, f.x1 + 6 * u, yb], heavy: true, part: GAP });
    ends.push({ y: (ya + yb) / 2, put: (y) => { p.labels.push({ id: "gapv", x: f.x1 + 24 * u, y: y - 14 * u, text: diff.text, size: 46 * u, display: true, part: GAP, room: room - 24 * u }, { id: "gapn", x: f.x1 + 24 * u, y: y + (wide(diff.name, 35 * u) > room - 24 * u ? 52 : 34) * u, text: diff.name, size: 34 * u, weight: 600, part: GAP, room: room - 24 * u, lines: 2 }); } });
  }
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 150 * u);
  for (let i = ends.length - 1, far = H - p.foot - 70 * u; i >= 0; i--) { ends[i].y = Math.min(ends[i].y, far); far = ends[i].y - 150 * u; }
  ends.forEach((e) => e.put(e.y));
}
function axisOf(p: Page, key: string, f: Frame, count: number, unit: string, name = true) {
  const { u } = p.box, slot = (f.x1 - f.x0) / count, by = unit === "year" ? (count > 30 ? 10 : count > 12 ? 5 : 1) : count > 240 ? 60 : count > 84 ? 24 : count > 14 ? 12 : count > 6 ? 3 : 1;
  for (let k = by; k <= count; k += by) p.labels.push({ id: `${key}x${k}`, x: f.x0 + k * slot - (unit === "month" && by > 1 ? 0 : slot / 2), y: f.y1 + 28 * u, text: String(k), size: 32 * u, weight: 500, align: "center" });
  if (name) p.labels.push({ id: `${key}x`, x: f.x1, y: f.y1 + 62 * u, text: unit === "year" ? "Years" : "Months", size: 32 * u, weight: 700, align: "right" });
}

function loanPage(o: Loan, books: Books, scenario: string | undefined, box: Box): Layout {
  const p = page(o, books, scenario, box), { u, tall, W, H, wide } = box;
  const read = (s: string | undefined) => o.sides.map((x) => ({ x, r: loanOf(x, books, s) })), now = read(scenario), ok = now.flatMap(({ x, r }) => { if ("why" in r) { p.why.push(`${books.text(x.name, scenario) || "This loan"}: ${r.why}`); return []; } return [{ x, r }]; }), every = everywhere(books).flatMap((s) => read(s).flatMap(({ r }) => ("why" in r ? [] : [r])));
  if (!ok.length) return p;
  const N = Math.max(...every.map((r) => r.s.months), 1), k = stride(N), name = (x: LoanSide) => books.text(x.name, scenario);
  // Months gathered in threes, sixes or years when there are too many to see.
  const groups = (s: Schedule) => Array.from({ length: Math.ceil(s.rows.length / k) }, (_, g) => { const l = s.rows.slice(g * k, g * k + k), mean = (f: "interest" | "paid") => l.reduce((a, r) => a + num(r[f]), 0) / l.length; return { g, to: g * k + l.length, interest: mean("interest"), paid: mean("paid"), closing: num(l[l.length - 1].closing) }; });
  if (o.view === "interest") {
    const lines = ok.map(({ x, r }, i): Line => { let sum = 0; const cum = r.s.rows.map((m) => (sum += num(m.interest))); return { id: x.id, name: name(x), fill: (x.color as Fill | undefined) ?? (i === 0 ? "blue" : i === 1 ? "red" : "gold"), from: 0, end: p.say(r.s.interest), pts: groups(r.s).map((g) => ({ k: g.to, v: cum[g.to - 1] })) }; });
    const [a, b] = ok, d = ok.length === 2 && o.diff ? sub(b.r.s.interest, a.r.s.interest) : null;
    linesPage(p, "i", lines, N, k, span(every.map((r) => num(r.s.interest))), "month", d ? { a: num(a.r.s.interest), b: num(b.r.s.interest), text: p.say({ n: d.n < 0n ? -d.n : d.n, d: d.d }), name: d.n === 0n ? "no difference in interest" : "more in interest" } : null, "i");
    return p;
  }
  const across = o.view === "calendar" && !tall, boxes = panels(p, o.sides.length, across), most = Math.max(...every.map((r) => Math.max(...r.s.rows.map((m) => num(m.paid))))), worth = (m: number) => (o.worth === undefined ? 0 : books.n(o.worth, scenario) * (1 + yearRate(books, o.growth, scenario)) ** (m / 12));
  const deepest = Math.max(...every.flatMap((r) => r.s.rows.map((m) => num(m.opening))), o.view === "own" ? Math.max(worth(0), worth(N)) : 0);
  o.sides.forEach((x, i) => {
    const r = ok.find((q) => q.x === x)?.r, b = boxes[i], id = x.id, wrap = tall || across, headH = (wrap ? 122 : 74) * u;
    if (!r) return;
    p.labels.push({ id: `${id}n`, x: b.x, y: b.y + 26 * u, text: name(x), size: 44 * u, weight: 800, room: wrap ? b.w : b.w * 0.36, part: id });
    const each = add(r.s.payment, r.extra), pays = x.type === "card" && x.payment === undefined ? `${p.say(r.s.payment)} at first` : `${p.say(each)} a month`, cost = `${p.say(r.s.interest)} interest`;
    p.labels.push({ id: `${id}v`, x: wrap ? b.x : b.x + b.w * 0.38, y: wrap ? b.y + 84 * u : b.y + 26 * u, text: pays, size: 44 * u, display: true, room: b.w * (wrap ? 0.54 : 0.3), part: id }, { id: `${id}i`, x: b.x + b.w, y: wrap ? b.y + 84 * u : b.y + 26 * u, text: o.view === "own" || o.view === "owed" ? "" : cost, size: 40 * u, weight: 800, align: "right", room: b.w * (wrap ? 0.42 : 0.3), part: id, n: 1 });
    const list = groups(r.s), y0 = b.y + headH, foot = i === o.sides.length - 1 || across ? 78 * u : 42 * u;
    if (o.view === "calendar") {
      const perRow = N > 122 ? 60 / k : 12 / k, rows = Math.ceil(N / k / perRow), side = 62 * u, w = (b.w - side) / perRow, h = Math.min(w * 1.7, (b.y + b.h - y0 - 74 * u) / rows), gap = Math.min(8 * u, w * 0.12);
      list.forEach((g) => { const X = b.x + side + (g.g % perRow) * w, Y = y0 + Math.floor(g.g / perRow) * h, W_ = w - gap, share = g.paid ? Math.max(0, Math.min(1, g.interest / g.paid)) : 0, n = g.g / (N / k); p.marks.push({ id: `${id}:p${g.to}`, x: X, y: Y, w: W_ * (1 - share), h: h - gap, fill: "blue", n, part: id }, { id: `${id}:i${g.to}`, x: X + W_ * (1 - share), y: Y, w: W_ * share, h: h - gap, fill: "red", n, part: id }); });
      for (let q = 0; q < Math.ceil(r.s.months / k / perRow); q++) p.labels.push({ id: `${id}r${q}`, x: b.x + side - 14 * u, y: y0 + (q + 0.45) * h, text: String(N > 122 ? q * 5 + 1 : q + 1), size: Math.min(34 * u, h * 0.6), weight: 700, align: "right", part: id });
      if (!i) keyLine(p, H - p.foot - 30 * u, [["p", "blue", "Pays off the loan"], ["i", "red", "Interest"]], W);
      if (!i) p.labels.push({ id: "yr", x: 0, y: H - p.foot - 30 * u, text: "One row, one year", size: 34 * u, weight: 500, room: W * 0.4 });
      if (!i && N > 122) p.labels[p.labels.length - 1].text = "One row, five years";
      return;
    }
    const f = frame(p, `${o.view}${i}`, { x0: b.x, x1: b.x + b.w - (o.view === "own" ? 250 * u : 8 * u), y0: y0 + 10 * u, y1: b.y + b.h - foot }, 0, o.view === "payments" ? most : deepest, 3), slot = (f.x1 - f.x0) / N, last = i === o.sides.length - 1;
    axisOf(p, `${o.view}${i}`, f, N, "month", last);
    list.forEach((g) => {
      const X = f.x0 + g.g * k * slot, w = Math.max(1, Math.min(k, g.to - g.g * k) * slot - Math.min(3 * u, slot * k * 0.16)), n = g.to / N, bar = (key: string, from: number, to: number, fill: Fill) => p.marks.push({ id: `${id}:${key}${g.to}`, x: X, y: f.py(Math.max(from, to)), w, h: Math.max(0, f.py(Math.min(from, to)) - f.py(Math.max(from, to))), fill, n, part: id, bare: slot * k < 14 * u, up: true });
      if (o.view === "payments") { const main = Math.max(0, g.paid - g.interest); bar("p", 0, main, "blue"); bar("i", main, main + g.interest, "red"); }
      else if (o.view === "owed") { bar("p", 0, g.closing, "blue"); }
      else { const v = worth(g.to); bar("p", 0, g.closing, "blue"); bar("i", g.closing, v, v >= g.closing ? "good" : "bad"); }
    });
    // Beside a loan that ends sooner, months with nothing to pay.
    if (o.view !== "own" && o.sides.length > 1 && (N - r.s.months) * slot > 260 * u) { const x0 = f.x0 + r.s.months * slot, room = f.x1 - x0 - 30 * u; p.labels.push({ id: `${id}d`, x: (x0 + f.x1) / 2, y: (f.y0 + f.y1) / 2, text: `Nothing left to pay after ${r.s.months} months`, size: 40 * u, weight: 700, align: "center", room, lines: 3, part: DONE }); }
    if (o.view === "own") {
      const at = Math.min(N, Math.max(0, o.month === undefined ? r.s.months : Math.round(books.n(o.month, scenario)))), owe = at < 1 ? num(r.amount) : num(r.s.rows[Math.min(at, r.s.months) - 1].closing), v = worth(at), X = f.x0 + at * slot, tx = f.x1 + 20 * u, room = b.x + b.w - tx;
      p.rules.push({ id: `${id}at`, d: [X, f.y0 - 6 * u, X, f.y1], heavy: true });
      const rows = [["w", `Worth ${p.say(Math.round(v))}`], ["o", `Owed ${p.say(Math.round(owe))}`], ["e", v >= owe ? `Yours ${p.say(Math.round(v - owe))}` : `Owed beyond its worth ${p.say(Math.round(owe - v))}`], ["t", `Interest so far ${p.say(Math.round(r.s.rows.slice(0, at).reduce((s, m) => s + num(m.interest), 0)))}`]], step = Math.min(104 * u, (f.y1 - f.y0) / 4);
      rows.forEach(([key, text], q) => p.labels.push({ id: `${id}${key}`, x: tx, y: f.y0 + (q + 0.5) * step, text, size: 36 * u, weight: q === 2 ? 800 : 600, room, lines: 2, part: id, n: 1 }));
      p.labels.push({ id: `${id}m`, x: b.x + b.w, y: b.y + 26 * u, text: `After ${at} months`, size: 40 * u, weight: 700, align: "right", room: b.w * 0.3 });
    } else if (last || across) { void 0; }
  });
  if (o.view === "payments") {
    const y = H - p.foot - 16 * u; keyLine(p, y, [["p", "blue", "Pays off the loan"], ["i", "red", "Interest"]], W - wide("Months", 34 * u) - 60 * u);
  }
  return p;
}
const yearRate = (books: Books, b: Loan["growth"], scenario?: string) => { if (b === undefined) return 0; const a = books.value(b, scenario); return a.ok ? (a.u.dims.month === -1 ? a.n * 12 : a.n) : 0; };

function growPage(o: Grow, books: Books, scenario: string | undefined, box: Box): Layout {
  const p = page(o, books, scenario, box), { u, tall, W, H } = box;
  const read = (s: string | undefined) => o.sides.map((x) => ({ x, r: growOf(o, x, books, s), s: x.scenario ?? s })), ok = read(scenario).flatMap(({ x, r, s }) => { if ("why" in r) { p.why.push(`${books.text(x.name, scenario) || "This one"}: ${r.why}`); return []; } return [{ x, r, s }]; }), every = everywhere(books).flatMap((s) => read(s).flatMap(({ r, s: at }) => ("why" in r ? [] : [{ r, s: at }])));
  if (!ok.length) return p;
  const N = Math.max(...every.map(({ r }) => r.steps.length)), k = stride(N), name = (x: { name: string }) => books.text(x.name, scenario), real = (v: Q, s: string | undefined, n: number) => num(v) * inOldMoney(o, books, s, n), top = span(every.flatMap(({ r, s }) => r.steps.flatMap((q) => [real(q.balance, s, q.step), real(sub(q.put, q.drawn), s, q.step)]))), unit = o.every;
  const cut = (steps: Step[], s: string | undefined) => steps.filter((q) => q.step % k === 0 || q.step === steps.length).map((q) => { const bal = real(q.balance, s, q.step), put = Math.max(0, real(sub(q.put, q.drawn), s, q.step)); return { q, bal, put, made: bal - put }; });
  if (o.view === "lines") {
    const lines = ok.map(({ x, r, s }, i): Line => { const l = cut(r.steps, s); return { id: x.id, name: name(x), fill: (x.color as Fill | undefined) ?? (i === 0 ? "blue" : i === 1 ? "red" : "gold"), from: num(r.start), end: p.say(l[l.length - 1].bal), pts: l.map((q) => ({ k: q.q.step, v: q.bal })) }; }), [a, b] = lines, va = a?.pts.at(-1)?.v ?? 0, vb = b?.pts.at(-1)?.v ?? 0;
    linesPage(p, "g", lines, N, k, top, unit, o.diff && lines.length === 2 ? { a: va, b: vb, text: p.say(Math.abs(va - vb)), name: "between them" } : null, "m");
    return p;
  }
  if (o.view === "ends") {
    const two = o.diff && ok.length === 2;
    const f = frame(p, "e", { x0: 0, x1: W, y0: p.head + (two ? 176 : 90) * u, y1: H - p.foot - 76 * u }, top[0], top[1], 4), n = ok.length, size = (f.x1 - f.x0) / n, w = Math.min(size * 0.42, 300 * u);
    ok.forEach(({ x, r, s }, i) => {
      const l = cut(r.steps, s), e = l[l.length - 1], X = f.x0 + size * (i + 0.36) - w / 2, low = Math.min(e.put, e.bal), seg = (key: string, a: number, b: number, fill: Fill) => p.marks.push({ id: `${x.id}:${key}${e.q.step}`, x: X, y: f.py(Math.max(a, b)), w, h: Math.abs(f.py(a) - f.py(b)), fill, n: 0, part: x.id, up: true });
      seg("p", 0, low, "gold"); seg("m", low, e.made >= 0 ? e.bal : e.put, e.made >= 0 ? "good" : "bad");
      const tx = X + w + 20 * u, room = f.x0 + size * (i + 1) - tx, py = f.py(low / 2), my = Math.min(py - 104 * u, f.py((low + Math.max(e.bal, e.put)) / 2));
      p.labels.push({ id: `${x.id}v`, x: X + w / 2, y: f.py(Math.max(e.bal, e.put)) - 44 * u, text: p.say(e.bal), size: 58 * u, display: true, align: "center", room: size * 0.8, part: x.id, n: 1 }, { id: `${x.id}n`, x: f.x0 + size * (i + 0.36), y: f.y1 + 40 * u, text: name(x), size: 40 * u, weight: 700, align: "center", room: size * 0.94, part: x.id },
        { id: `${x.id}a`, x: tx, y: py - 20 * u, text: p.say(e.put), size: 42 * u, display: true, room, part: x.id, n: 1 }, { id: `${x.id}an`, x: tx, y: py + 24 * u, text: "put in", size: 34 * u, weight: 600, room, part: x.id, n: 1 }, { id: `${x.id}b`, x: tx, y: my - 20 * u, text: p.say(Math.abs(e.made)), size: 42 * u, display: true, room, part: x.id, n: 1 }, { id: `${x.id}bn`, x: tx, y: my + 24 * u, text: e.made >= 0 ? "earned" : "lost", size: 34 * u, weight: 600, room, part: x.id, n: 1 });
    });
    // What lies between the two, split into what was put in and what it made.
    if (two) { const [a, b] = ok.map(({ r, s }) => cut(r.steps, s).at(-1)!), up = a.bal >= b.bal ? 1 : -1, put = up * (a.put - b.put), made = up * (a.made - b.made), part = (v: number, word: string) => `${p.say(Math.abs(v))} ${v < 0 ? "less" : "more"} ${word}`; p.labels.push({ id: "gapv", x: 0, y: p.head + 34 * u, text: `${p.say(Math.abs(a.bal - b.bal))} between them`, size: 48 * u, weight: 800, part: GAP, room: W * 0.46 }, { id: "gapn", x: W, y: p.head + 34 * u, text: `${part(put, "put in")}, ${part(made, "earned")}`, size: 40 * u, weight: 600, align: "right", part: GAP, room: W * 0.52, lines: 2 }); }
    return p;
  }
  const boxes = panels(p, o.sides.length, false);
  o.sides.forEach((x, i) => {
    const got = ok.find((q) => q.x === x), b = boxes[i], id = x.id;
    if (!got) return;
    const l = cut(got.r.steps, got.s), e = l[l.length - 1], headH = (tall ? 118 : 74) * u, last = i === o.sides.length - 1, f = frame(p, `s${i}`, { x0: b.x, x1: b.x + b.w - 8 * u, y0: b.y + headH + 10 * u, y1: b.y + b.h - (last ? 78 : 42) * u }, top[0], top[1], 3), slot = (f.x1 - f.x0) / N;
    p.labels.push({ id: `${id}n`, x: b.x, y: b.y + 26 * u, text: name(x), size: 44 * u, weight: 800, room: b.w * (tall ? 1 : 0.4), part: id }, { id: `${id}v`, x: b.x + b.w, y: b.y + (tall ? 80 : 26) * u, text: `${p.say(e.put)} put in, ${p.say(Math.abs(e.made))} ${e.made >= 0 ? "earned" : "lost"}`, size: 42 * u, weight: 800, align: "right", room: b.w * (tall ? 1 : 0.56), part: id, n: 1 });
    axisOf(p, `s${i}`, f, N, unit, last);
    l.forEach((q, j) => { const from = j ? l[j - 1].q.step : 0, X = f.x0 + from * slot, w = Math.max(1, (q.q.step - from) * slot - Math.min(5 * u, slot * k * 0.16)), low = Math.min(q.put, q.bal), bar = (key: string, a: number, z: number, fill: Fill) => p.marks.push({ id: `${id}:${key}${q.q.step}`, x: X, y: f.py(Math.max(a, z)), w, h: Math.abs(f.py(a) - f.py(z)), fill, n: q.q.step / N, part: id, bare: slot * k < 14 * u, up: true }); bar("p", 0, low, "gold"); bar("m", low, Math.max(q.put, q.bal), q.made >= 0 ? "good" : "bad"); });
  });
  keyLine(p, H - p.foot - 16 * u, [["p", "gold", "Put in"], ["i", ok.some((q) => cut(q.r.steps, q.s).at(-1)!.made < 0) ? "bad" : "good", ok.some((q) => cut(q.r.steps, q.s).at(-1)!.made < 0) ? "Gained or lost" : "Earned"]], W - box.wide(unit === "year" ? "Years" : "Months", 34 * u) - 60 * u);
  return p;
}

function planPage(o: Plan, books: Books, box: Box): Layout {
  const p = page(o, books, undefined, box), { u, W, H, tall } = box;
  const ok = o.sides.flatMap((x) => { const r = planOf(o, books, x.scenario); if ("why" in r) { p.why.push(`${books.text(x.name, x.scenario) || "This version"}: ${r.why}`); return []; } return [{ x, r }]; });
  if (!ok.length) return p;
  const N = Math.max(...ok.map(({ r }) => r.rows.length - 1)), name = (x: { name: string; scenario: string }) => books.text(x.name, x.scenario);
  if (o.view !== "worth") {
    const k = stride(N), pick = (r: PlanRun["rows"][number]) => num(o.view === "cash" ? r.liquid : r.net), lines = ok.map(({ x, r }, i): Line => ({ id: x.id, name: name(x), fill: (x.color as Fill | undefined) ?? (i === 0 ? "blue" : i === 1 ? "red" : "gold"), from: pick(r.rows[0]), end: p.say(Math.round(pick(r.rows[r.rows.length - 1]))), pts: r.rows.slice(1).filter((q) => q.month % k === 0 || q.month === r.rows.length - 1).map((q) => ({ k: q.month, v: pick(q) })) }));
    linesPage(p, o.view, lines, N, k, span(ok.flatMap(({ r }) => r.rows.map(pick))), "month", null, "c");
    return p;
  }
  const at = o.month === undefined ? N : Math.max(0, Math.min(N, Math.round(books.n(o.month)))), ends = ok.map(({ x, r }) => ({ x, e: r.rows[Math.min(at, r.rows.length - 1)] })), ups = ends.map(({ e }) => Math.max(0, num(e.liquid)) + num(e.owned)), downs = ends.map(({ e }) => num(e.owed) + Math.max(0, -num(e.liquid)));
  const f = frame(p, "w", { x0: 0, x1: W, y0: p.head + 40 * u, y1: H - p.foot - 150 * u }, -Math.max(...downs), Math.max(...ups), 5), size = (f.x1 - f.x0) / ends.length, w = Math.min(size * (tall ? 0.27 : 0.36), 300 * u);
  ends.forEach(({ x, e }, i) => {
    const X = f.x0 + size * (i + (tall ? 0.17 : 0.34)) - w / 2, tx = X + w + 18 * u, room = f.x0 + size * (i + 1) - tx, liq = num(e.liquid), seg = (key: string, a: number, b: number, fill: Fill) => p.marks.push({ id: `${x.id}:${key}`, x: X, y: f.py(Math.max(a, b)), w, h: Math.abs(f.py(a) - f.py(b)), fill, n: 0, part: x.id, up: Math.max(a, b) > 0 });
    seg("l", 0, liq, liq < 0 ? "bad" : "mint"); seg("o", Math.max(0, liq), Math.max(0, liq) + num(e.owned), "blue"); seg("d", Math.min(0, liq), Math.min(0, liq) - num(e.owed), "red");
    const rows = [["l", liq, "cash", f.py(liq / 2)], ["o", num(e.owned), "owned", f.py(Math.max(0, liq) + num(e.owned) / 2)], ["d", num(e.owed), "owed", f.py(Math.min(0, liq) - num(e.owed) / 2)]].filter((q) => Math.abs(q[1] as number) > 0.5) as [string, number, string, number][];
    rows.sort((a, b) => a[3] - b[3]).forEach((q, j, l) => { if (j) q[3] = Math.max(q[3], l[j - 1][3] + 54 * u); });
    rows.forEach(([key, v, word, y]) => p.labels.push({ id: `${x.id}${key}`, x: tx, y: Math.abs(y - f.py(0)) < 34 * u ? f.py(0) + (y <= f.py(0) ? -34 : 34) * u : y, text: `${p.say(Math.round(v))} ${word}`, size: 40 * u, weight: 800, room, part: x.id, n: 1 }));
    p.labels.push({ id: `${x.id}n`, x: f.x0 + size * (i + 0.5), y: f.y1 + 44 * u, text: name(x), size: 42 * u, weight: 800, align: "center", room: size * 0.94, part: x.id }, { id: `${x.id}t`, x: f.x0 + size * (i + 0.5), y: f.y1 + 106 * u, text: `${p.say(Math.round(num(e.net)))} in all`, size: 54 * u, display: true, align: "center", room: size * 0.94, part: NET });
  });
  p.labels.push({ id: "at", x: W, y: p.head + 14 * u, text: `After ${at} months`, size: 38 * u, weight: 700, align: "right" });
  return p;
}

const roleFill: Record<Role, Fill> = { cost: "red", kept: "blue", back: "mint", wear: "bad", forgone: "gold" }, roleNames: Record<Role, string> = { cost: "Paid and gone", kept: "Paid, and yours", back: "Got back", wear: "Value lost", forgone: "Return given up" };
export { roleNames };
function xrayPage(o: Xray, books: Books, scenario: string | undefined, box: Box): Layout {
  const p = page(o, books, scenario, box), { u, W, H, tall } = box, x = xrayOf(o, books, scenario);
  p.why.push(...x.notes);
  const top = p.head + 6 * u, bottom = H - p.foot, fill = (i: (typeof x.items)[number]): Fill => (o.items.find((q) => q.id === i.id)?.color as Fill | undefined) ?? roleFill[i.role];
  if (o.view === "apart") {
    // The thing in the middle, or on top in a tall picture, and its parts around it.
    const list = x.items, half = tall ? list.length : Math.ceil(list.length / 2), w = tall ? W : W * 0.31, picH = tall ? (bottom - top) * 0.36 : bottom - top, y0 = tall ? top + picH + 24 * u : top, rows = tall ? list.length : half, h = Math.min(150 * u, (bottom - y0) / Math.max(1, rows) - 14 * u), step = (bottom - y0) / Math.max(1, rows);
    const cx = W / 2, cy = top + picH / 2;
    p.pics.push({ id: "it", art: o.art, x: cx, y: cy, w: tall ? W * 0.7 : W * 0.31, h: picH * (tall ? 0.94 : 0.62) });
    list.forEach((i, j) => {
      const right = !tall && j >= half, row = tall ? j : right ? j - half : j, X = right ? W - w : 0, Y = y0 + (row + 0.5) * step - h / 2, wide_ = tall;
      p.marks.push({ id: `${i.id}:a`, x: X, y: Y, w, h, fill: "sheet", part: i.id }, { id: `${i.id}:b`, x: X, y: Y, w: 22 * u, h, fill: fill(i), part: i.id });
      p.labels.push({ id: `${i.id}n`, x: X + 42 * u, y: Y + h * (wide_ ? 0.3 : 0.26), text: i.name, size: 40 * u, weight: 700, room: wide_ ? w * 0.6 : w - 56 * u, part: i.id }, { id: `${i.id}r`, x: X + 42 * u, y: Y + h * (wide_ ? 0.72 : 0.84), text: roleNames[i.role], size: 32 * u, weight: 500, room: wide_ ? w * 0.6 : w - 56 * u, part: i.id }, { id: `${i.id}v`, x: wide_ ? X + w - 22 * u : X + 42 * u, y: Y + h * (wide_ ? 0.5 : 0.56), text: p.say(i.v), size: 46 * u, display: true, align: wide_ ? "right" : "left", room: wide_ ? w * 0.34 : w - 56 * u, part: i.id });
      if (!tall) p.rules.push({ id: `${i.id}`, d: right ? [X - 6 * u, Y + h / 2, cx + W * 0.11, cy + (Y + h / 2 - cy) * 0.35] : [X + w + 6 * u, Y + h / 2, cx - W * 0.11, cy + (Y + h / 2 - cy) * 0.35], part: i.id });
    });
    return p;
  }
  // Two stacks from one line: what was handed over, and what is gone for good.
  const paid = x.items.filter((i) => i.role === "cost" || i.role === "kept"), gone = x.items.filter((i) => i.role !== "kept" && i.role !== "back"), back = x.items.filter((i) => i.role === "back"), sum = (l: typeof x.items) => l.reduce((s, i) => s + num(i.v), 0), resale = num(x.back) > 0 ? num(sub(x.outlay, x.cost)) : 0;
  const high = Math.max(sum(paid), sum(gone) + Math.max(0, resale), 1), low = sum(back), foot = 188 * u, headY = 128 * u, y0 = top + headY, y1 = bottom - foot, py = (v: number) => y1 - ((v + low) / (high + low)) * (y1 - y0), w = W * (tall ? 0.2 : 0.15), left = W * (tall ? 0.03 : 0.08), right = W * (tall ? 0.53 : 0.56);
  const column = (X: number, list: typeof x.items, key: string, from = 0) => { let at = from; const names: Label[] = []; for (const i of list) { const v = num(i.v), a = at, b = at + v; at = b; p.marks.push({ id: `${i.id}:${key}`, x: X, y: py(b), w, h: py(a) - py(b), fill: fill(i), part: i.id }); names.push({ id: `${i.id}${key}l`, x: X + w + 20 * u, y: py((a + b) / 2), text: `${i.name} ${p.say(i.v)}`, size: 36 * u, weight: 600, room: W * (tall ? 0.24 : 0.24), lines: tall ? 2 : 1, part: i.id }); } names.sort((a, b) => b.y - a.y); const need = (tall ? 86 : 44) * u; if (names[0] && !from) names[0].y = Math.min(names[0].y, py(0) - need * 0.52); for (let q = 1; q < names.length; q++) names[q].y = Math.min(names[q].y, names[q - 1].y - need); p.labels.push(...names); return at; };
  column(left, paid, "a");
  let under = 0;
  for (const i of back) { const v = num(i.v); p.marks.push({ id: `${i.id}:a`, x: left, y: py(-under), w, h: py(-under - v) - py(-under), fill: fill(i), part: i.id }); p.labels.push({ id: `${i.id}al`, x: left + w + 20 * u, y: py(-under - v / 2), text: `${i.name} ${p.say({ n: -i.v.n, d: i.v.d }, { sign: true })}`, size: 36 * u, weight: 600, room: W * 0.24, lines: 2, part: i.id }); under += v; }
  const most = column(right, gone, "b");
  if (resale > 0) { p.marks.push({ id: "lost:b", x: right, y: py(most + resale), w, h: py(most) - py(most + resale), fill: "bad", part: SUM }); p.labels.push({ id: "lost", x: right + w + 20 * u, y: py(most + resale / 2), text: `Lost between buying and selling ${p.say(resale)}`, size: 36 * u, weight: 600, room: W * 0.24, lines: 2, part: SUM }); }
  p.rules.push({ id: "base", d: [0, py(0), W, py(0)], heavy: true });
  p.labels.push({ id: "an", x: left, y: top + 18 * u, text: "Money handed over", size: 38 * u, weight: 700, room: W * 0.42 }, { id: "av", x: left, y: top + 66 * u, text: p.say(x.outlay), size: 58 * u, display: true, part: SUM }, { id: "bn", x: right, y: top + 18 * u, text: "What it really cost", size: 38 * u, weight: 700, room: W * 0.42 }, { id: "bv", x: right, y: top + 66 * u, text: p.say(x.economic), size: 58 * u, display: true, part: SUM });
  const bits = [p.say(x.outlay), ...(num(x.kept) ? [`− ${p.say(x.kept)} still yours`] : []), ...(num(x.forgone) ? [`+ ${p.say(x.forgone)} given up`] : []), `= ${p.say(x.economic)}`];
  p.labels.push({ id: "sumn", x: 0, y: bottom - foot + 78 * u, text: "How the two agree", size: 34 * u, weight: 600, part: SUM }, { id: "sum", x: 0, y: bottom - foot + 134 * u, text: bits.join("  "), size: 46 * u, weight: 800, room: W, lines: tall ? 2 : 1, part: SUM });
  return p;
}

function choicePage(o: Choice, books: Books, scenario: string | undefined, box: Box): Layout {
  const p = page(o, books, scenario, box), { u, W, H } = box, n = Math.max(1, o.options.length), gap = 18 * u, top = p.head, h = Math.min(210 * u, (H - top - p.foot - gap * (n - 1)) / n), best = nextBest(o), pad = Math.max(0, (H - top - p.foot - h * n - gap * (n - 1)) / 2);
  if (o.chosen && !best && o.options.length > 1) p.why.push("Nothing else on the list could have been had, so nothing is given up.");
  o.options.forEach((x, i) => {
    const Y = top + pad + i * (h + gap), on = x.id === o.chosen, lost = best?.id === x.id, side = h * 0.9, tag = W * 0.24, value = x.value === undefined ? "" : books.say(x.value, scenario);
    p.marks.push({ id: `${x.id}`, x: 0, y: Y, w: W, h, fill: "sheet", part: x.id });
    if (on) p.marks.push({ id: `${x.id}on`, x: 0, y: Y, w: W, h, fill: "mint", part: CHOSEN });
    if (lost) p.marks.push({ id: `${x.id}on`, x: 0, y: Y, w: W, h, fill: "gold", part: GIVEN });
    p.labels.push({ id: `${x.id}i`, x: 34 * u, y: Y + h / 2, text: String(i + 1), size: 56 * u, display: true, part: x.id });
    if (x.prop) p.pics.push({ id: x.id, art: x.prop, x: 90 * u + side / 2, y: Y + h * 0.47, w: side, h: h * 0.74, part: x.id });
    const tx = 100 * u + (x.prop ? side + 16 * u : 0), room = W - tx - tag - 30 * u, two = !!x.says && h > 110 * u;
    p.labels.push({ id: `${x.id}n`, x: tx, y: Y + h * (two ? 0.34 : 0.5), text: books.text(x.name, scenario), size: 50 * u, weight: 800, room, part: x.id });
    if (two) p.labels.push({ id: `${x.id}s`, x: tx, y: Y + h * 0.7, text: books.text(x.says, scenario), size: 36 * u, weight: 500, room, lines: h > 170 * u ? 2 : 1, part: x.id });
    const word = !x.can ? "Not possible" : on ? "Chosen" : lost ? "What it costs" : "";
    p.labels.push({ id: `${x.id}v`, x: W - 28 * u, y: Y + h * (word ? 0.32 : 0.5), text: value, size: 52 * u, display: true, align: "right", room: tag, part: x.id }, { id: `${x.id}w`, x: W - 28 * u, y: Y + h * (value ? 0.72 : 0.5), text: word, size: 38 * u, weight: 800, align: "right", room: tag, part: on ? CHOSEN : lost ? GIVEN : x.id });
    if (!x.can) p.rules.push({ id: `${x.id}x`, d: [tx, Y + h * (two ? 0.35 : 0.5), tx + Math.min(room, box.wide(books.text(x.name, scenario), 50 * u) * 1.04), Y + h * (two ? 0.35 : 0.5)], heavy: true, part: x.id });
  });
  return p;
}

export function layoutOf(o: Diagram, books: Books, scenario: string | undefined, box: Box): Layout {
  switch (o.kind) {
    case "cash": return cashPage(o, books, scenario, box);
    case "loan": return loanPage(o, books, scenario, box);
    case "grow": return growPage(o, books, scenario, box);
    case "plan": return planPage(o, books, box);
    case "xray": return xrayPage(o, books, scenario, box);
    case "choice": return choicePage(o, books, scenario, box);
  }
}
