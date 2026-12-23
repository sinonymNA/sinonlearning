// The numbers behind an episode: named values, formulas on them, and scenarios
// that change some of them. Asking for a value always gives an answer or a
// reason why there is none; never a NaN. Pure.
import { of, round, sub, type Q } from "./exact.ts";
import { read, refs, renamed, tablesIn, whyNot, work, NoValue, type Got } from "./formula.ts";
import { fits, fromBase, named, show, toBase, unitOf, type Show, type Unit } from "./units.ts";
import { num } from "./exact.ts";
import { readingAt, yearOf } from "./chart.ts";
import { rowAt } from "./data.ts";
import { evidenceIds, noEcon, type Bind, type Econ, type Evidence, type Obj, type Scenario, type Variable } from "./schema.ts";

export type Answer = { ok: true; v: Q; u: Unit; n: number; evidence: Evidence } | { ok: false; why: string; evidence: Evidence };
export const BASE = "base";
const unitFor = (e: Econ, v: Variable) => unitOf(v.unit, v.per, v.code ?? e.code);
const weaker = (a: Evidence, b: Evidence) => (evidenceIds.indexOf(a) > evidenceIds.indexOf(b) ? a : b);

export type Books = {
  econ: Econ;
  get: (id: string, scenario?: string) => Answer;
  value: (b: Bind | undefined, scenario?: string) => Answer;
  n: (b: Bind | undefined, scenario?: string) => number; // 0 when there is no value: for drawing only, next to its reason
  text: (template: string, scenario?: string) => string;
  say: (b: Bind | undefined, scenario?: string, o?: Show) => string;
};
const kept = new WeakMap<Econ, Map<number | undefined, Books>>();
// `now` is the date a scene is at, as a point along a year. "look(jobs, rate, now)"
// is the latest reading by then; it is never a value worked out between two.
export function booksOf(econ: Econ = noEcon, now?: number): Books {
  let shelf = kept.get(econ);
  if (!shelf) kept.set(econ, (shelf = new Map()));
  const had = shelf.get(now);
  if (had) return had;
  const vars = new Map(econ.variables.map((v) => [v.id, v])), sets = new Map(econ.scenarios.map((s) => [s.id, s.set]));
  const done = new Map<string, Answer>(), busy: string[] = [], asked = new Map<string, Answer>();

  function get(id: string, scenario = BASE): Answer {
    if (!sets.has(scenario)) scenario = BASE;
    const key = `${id}@${scenario}`, hit = done.get(key);
    if (hit) return hit;
    const v = vars.get(id);
    if (!v) return { ok: false, why: `There is no number called "${id}".`, evidence: "unknown" };
    if (busy.includes(key)) return { ok: false, why: `${v.name} depends on itself: ${[...busy.slice(busy.indexOf(key)), key].map((k) => vars.get(k.split("@")[0])?.name ?? k).join(" → ")}.`, evidence: v.evidence };
    busy.push(key);
    let out: Answer;
    const set = sets.get(scenario)?.[id];
    if (set !== undefined || !v.formula?.trim()) {
      const n = set !== undefined ? set : v.value;
      const low = v.min !== undefined && n !== null && n < v.min, high = v.max !== undefined && n !== null && n > v.max;
      out = n === null || n === undefined ? { ok: false, why: `${v.name} has no value yet.`, evidence: v.evidence }
        : low || high ? { ok: false, why: `${v.name} has to be ${low ? `at least ${v.min}` : `at most ${v.max}`}.`, evidence: v.evidence }
        : ready(toBase(of(n), v.unit, v.per), unitFor(econ, v), v.evidence);
    } else {
      const a = formula(v.formula, scenario);
      if (!a.ok) out = a;
      else if (!fits(a.u, unitFor(econ, v))) out = { ok: false, why: `${v.name} works out to ${named(a.u)}, but it is marked as ${named(unitFor(econ, v))}.`, evidence: a.evidence };
      else {
        const q = v.round === undefined ? a.v : toBase(round(fromBase(a.v, v.unit, v.per), v.round), v.unit, v.per);
        // Nothing but plain numbers in it: the word of whoever wrote it.
        out = ready(q, unitFor(econ, v), refs(read(v.formula)).length || tablesIn(read(v.formula)).length ? a.evidence : v.evidence);
      }
    }
    busy.pop();
    // What came out while going round in a circle is nobody's final answer.
    if (!busy.length || out.ok) done.set(key, out);
    return out;
  }
  const data = (id: string) => { const d = econ.datasets.find((x) => x.id === id); if (!d) throw new NoValue(`There is no dataset called "${id}".`); return d; };
  const ready = (v: Q, u: Unit, evidence: Evidence): Answer => {
    const n = num(v);
    return Number.isFinite(n) ? { ok: true, v, u, n, evidence } : { ok: false, why: "This number is too large to work out.", evidence };
  };
  function formula(text: string, scenario: string): Answer {
    let evidence: Evidence = "observed";
    try {
      if (!refs(read(text)).length && !tablesIn(read(text)).length) evidence = "illustrative"; // typed straight in: the author's own
      const got = work(read(text), (id, at): Got => {
        if (at && at !== BASE && !sets.has(at)) throw new NoValue(`There is no scenario called "${at}".`);
        const a = get(id, at ?? scenario);
        evidence = weaker(evidence, a.evidence);
        if (!a.ok) throw new NoValue(a.why);
        return { v: a.v, u: a.u };
      }, econ.code, {
        reading: (set, column, at) => {
          const d = data(set), c = d.columns.findIndex((x) => x.id === column), k = d.columns[c];
          evidence = weaker(evidence, d.evidence);
          if (!k) throw new NoValue(`${d.name} has no column called "${column}".`);
          if (at === "now") {
            if (now === undefined) throw new NoValue("This scene has no date yet, so there is no “now”.");
            const i = Math.max(0, d.columns.findIndex((x) => x.kind === "date")), got = readingAt(d.rows.map((r) => ({ x: yearOf(r[i] ?? null) ?? Infinity, y: typeof r[c] === "number" ? (r[c] as number) : null, name: "" })), now);
            if (!got) throw new NoValue(`${d.name} has no reading by then.`);
            return { v: toBase(of(got.y!), k.unit, ""), u: unitOf(k.unit, "", k.code ?? econ.code) };
          }
          const row = rowAt(d, at), v = row?.[c];
          if (!row) throw new NoValue(`${d.name} has no reading for ${at}.`);
          if (typeof v !== "number") throw new NoValue(`The reading of ${k.name} for ${at} is missing.`);
          return { v: toBase(of(v), k.unit, ""), u: unitOf(k.unit, "", k.code ?? econ.code) };
        },
        brackets: (set) => {
          const d = data(set), [a, b] = d.columns.flatMap((c, i) => (c.kind === "number" ? [i] : [])), list = d.rows.flatMap((r) => (typeof r[a] === "number" && typeof r[b] === "number" ? [{ from: of(r[a] as number), rate: toBase(of(r[b] as number), d.columns[b].unit, "") }] : []));
          evidence = weaker(evidence, d.evidence);
          if (list.length !== d.rows.length || !list.length) throw new NoValue(`${d.name} needs a number in both of its first columns: where each part begins, and its rate.`);
          list.sort((x, y) => num(x.from) - num(y.from));
          if (list[0].from.n !== 0n) throw new NoValue(`${d.name} has to begin at zero.`);
          return list;
        },
      });
      return ready(got.v, got.u, evidence);
    } catch (e) {
      const why = whyNot(e);
      if (why === null) throw e;
      return { ok: false, why, evidence };
    }
  }
  function value(b: Bind | undefined, scenario = BASE): Answer {
    if (b === undefined || b === "") return { ok: false, why: "Nothing chosen yet.", evidence: "unknown" };
    const key = `${b}\u0000${scenario}`;
    let a = asked.get(key);
    // A number written straight onto the stage is the author's own.
    if (!a) asked.set(key, (a = typeof b === "number" ? ready(of(b), { dims: {}, kind: "any" }, "illustrative") : formula(b, scenario)));
    return a;
  }
  const say = (b: Bind | undefined, scenario?: string, o: Show = {}) => {
    const a = value(b, scenario);
    return a.ok ? show(a.v, a.u, { code: econ.code, ...o }) : "\u2014";
  };
  const books: Books = {
    econ, get, value, say,
    n: (b, s) => { const a = value(b, s); return a.ok ? a.n : 0; },
    text: (template, scenario) => template.replace(/\{([^{}]+)\}/g, (_, inner: string) => {
      const [f, ...how] = inner.split("|").map((x) => x.trim()), o: Show = {};
      for (const h of how) { if (/^\d$/.test(h)) o.places = Number(h); else if (h === "%" || h === "percent") o.as = "percent"; else if (h === "sign") o.sign = true; else if (h === "short") o.as = "short"; else if (h === "bare") o.as = "bare"; }
      return say(f, scenario, o);
    }),
  };
  if (shelf.size > 40) for (const k of shelf.keys()) if (k !== undefined) shelf.delete(k);
  shelf.set(now, books);
  return books;
}

// ---- Who uses what ----------------------------------------------------------
const holes = (text: string) => [...text.matchAll(/\{([^{}|]+)/g)].map((m) => m[1].trim());
export const speaksOfNow = (o: unknown): boolean => { let found = false; eachBind(o, (t) => { found ||= /\bnow\b/.test(t); }); return found; };
const names = (text: string) => { try { return refs(read(text)); } catch { return []; } };
// Fields that hold a value rather than words. No other field may have these names.
export const bindKeys = new Set(["value", "total", "qty", "each", "was", "repeat", "max", "formula", "shift", "price", "tax", "px", "py", "start", "stop", "cursor",
  "amount", "day", "days", "rate", "months", "extra", "fee", "payment", "part", "least", "wait", "month", "worth", "growth", "monthly", "first", "last", "draw", "drawFrom", "steps", "inflation", "cash", "pay", "spend", "rent", "rentRise", "down", "term", "upkeep", "selling", "returns", "shock", "shockMonth", "times"]);
export function eachBind(o: unknown, see: (text: string, put: (next: string | number) => void, template: boolean, key: string) => void, key = "", put: (v: string | number) => void = () => {}) {
  if (typeof o === "string") {
    if (bindKeys.has(key)) see(o, put, false, key);
    else if (o.includes("{")) see(o, put, true, key);
  } else if (Array.isArray(o)) o.forEach((x, i) => eachBind(x, see, key, (v) => { o[i] = v; }));
  else if (o && typeof o === "object") for (const [k, x] of Object.entries(o)) eachBind(x, see, k, (v) => { (o as Record<string, unknown>)[k] = v; });
}
export function namesIn(o: unknown): Set<string> {
  const found = new Set<string>();
  eachBind(o, (text, _, template) => (template ? holes(text) : [text]).forEach((f) => names(f).forEach((r) => found.add(r.id))));
  return found;
}
// The datasets something reads, by its formulas or as a line of a chart.
export const dataIn = (o: unknown): Set<string> => { const found = new Set<string>(); eachBind(o, (text, _, template) => (template ? holes(text) : [text]).forEach((f) => { try { tablesIn(read(f)).forEach((d) => found.add(d)); } catch { /* not a formula yet */ } })); return found; };
export const dependsOn = (v: Variable) => [...new Set(v.formula ? names(v.formula).map((r) => r.id) : [])];
// Everything that changes when this number does, through any chain of formulas.
export function followers(econ: Econ, id: string): string[] {
  const out = new Set<string>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const v of econ.variables) if (!out.has(v.id) && v.id !== id && dependsOn(v).some((d) => d === id || out.has(d))) { out.add(v.id); grew = true; }
  }
  return [...out];
}
export function usedIn(econ: Econ, scenes: { id: string; objects?: Obj[] }[], id: string): { scene: string; object: Obj }[] {
  const all = new Set([id, ...followers(econ, id)]);
  return scenes.flatMap((s) => (s.objects ?? []).filter((o) => [...namesIn(o)].some((n) => all.has(n))).map((object) => ({ scene: s.id, object })));
}
export const loopIn = (econ: Econ, id: string, formula: string) => {
  const next = { ...econ, variables: econ.variables.map((v) => (v.id === id ? { ...v, formula } : v)) }, a = booksOf(next).get(id);
  return a.ok ? null : a.why;
};

// ---- Changing the numbers ---------------------------------------------------
export const slugId = (name: string, taken: Iterable<string>) => {
  const used = new Set(taken), stem = name.normalize("NFKD").replace(/[^A-Za-z0-9]+(\w?)/g, (_, c: string) => c.toUpperCase()).replace(/^[^A-Za-z_]+/, "").replace(/^./, (c) => c.toLowerCase()).slice(0, 24) || "number";
  let id = stem;
  for (let i = 2; used.has(id) || id === BASE; i++) id = stem + i;
  return id;
};
export const withVariable = (e: Econ, id: string, patch: Partial<Variable>): Econ => ({ ...e, variables: e.variables.map((v) => (v.id === id ? { ...v, ...patch } : v)) });
export const addVariable = (e: Econ, v: Omit<Partial<Variable>, "id"> & { name: string }): [Econ, string] => {
  const id = slugId(v.name, e.variables.map((x) => x.id));
  return [{ ...e, variables: [...e.variables, { unit: "money", per: "", value: null, evidence: "illustrative", note: "", start: v.value ?? null, ...v, id }] }, id];
};
// Changes a number where it is being looked at: in the original, or in one scenario only.
export function setNumber(e: Econ, id: string, value: number | null, scenario = BASE): Econ {
  if (scenario === BASE || !e.scenarios.some((s) => s.id === scenario)) return withVariable(e, id, { value });
  return { ...e, scenarios: e.scenarios.map((s) => (s.id === scenario ? { ...s, set: { ...s.set, [id]: value } } : s)) };
}
export const resetNumber = (e: Econ, id: string, scenario = BASE): Econ => {
  if (scenario === BASE) return { ...e, variables: e.variables.map((v) => (v.id === id && v.start !== undefined ? { ...v, value: v.start } : v)) };
  return { ...e, scenarios: e.scenarios.map((s) => (s.id === scenario ? { ...s, set: Object.fromEntries(Object.entries(s.set).filter(([k]) => k !== id)) } : s)) };
};
export function addScenario(e: Econ, name: string, from = BASE): [Econ, string] {
  const id = slugId(name, e.scenarios.map((s) => s.id));
  return [{ ...e, scenarios: [...e.scenarios, { id, name, note: "", set: { ...(e.scenarios.find((s) => s.id === from)?.set ?? {}) } }] }, id];
}
export type Change = { id: string; name: string; from: Answer; to: Answer; chosen: boolean };
// What is different between two scenarios: what was changed, and what followed from it.
export function changes(e: Econ, a: string, b: string): Change[] {
  const books = booksOf(e), set = (s: string) => e.scenarios.find((x: Scenario) => x.id === s)?.set ?? {};
  return e.variables.map((v) => ({ id: v.id, name: v.name, from: books.get(v.id, a), to: books.get(v.id, b), chosen: v.id in set(a) || v.id in set(b) }))
    .filter((c) => (c.from.ok && c.to.ok ? sub(c.from.v, c.to.v).n !== 0n : c.from.ok !== c.to.ok));
}
// Copies the numbers some objects use, so that changing the copies leaves the others alone.
export function ownNumbers(e: Econ, objects: Obj[]): [Econ, Obj[]] {
  const need = new Set<string>();
  const dig = (id: string) => { if (need.has(id)) return; const v = e.variables.find((x) => x.id === id); if (!v) return; need.add(id); dependsOn(v).forEach(dig); };
  namesIn(objects).forEach(dig);
  const taken = new Set(e.variables.map((v) => v.id)), to = new Map<string, string>();
  for (const id of need) { let k = 2; while (taken.has(`${id}_${k}`)) k++; taken.add(`${id}_${k}`); to.set(id, `${id}_${k}`); }
  const swap = (text: string) => [...to].reduce((t, [a, b]) => renamed(t, a, b), text);
  const copies = e.variables.filter((v) => need.has(v.id)).map((v) => ({ ...v, id: to.get(v.id)!, formula: v.formula && swap(v.formula) }));
  const scenarios = e.scenarios.map((s) => ({ ...s, set: { ...s.set, ...Object.fromEntries(Object.entries(s.set).flatMap(([k, v]) => (to.has(k) ? [[to.get(k)!, v]] : []))) } }));
  const next = structuredClone(objects);
  eachBind(next, (text, put, template) => put(template ? text.replace(/\{([^{}|]+)/g, (_, f: string) => "{" + swap(f)) : swap(text)));
  return [{ ...e, variables: [...e.variables, ...copies], scenarios }, next];
}
// Cuts the link: the number stays as it reads now, and no longer follows. An
// amount of money keeps its sign ("$5"), so that it still reads as money.
export const typed = (books: Books, b: Bind, scenario?: string): Bind => { const a = books.value(b, scenario); return a.ok ? asTyped(Number(a.n.toPrecision(12)), a.u.dims[books.econ.code] === 1) : 0; };
export const asTyped = (n: number, money: boolean): Bind => (money ? `${n < 0 ? "-" : ""}$${Math.abs(n)}` : n);
// A number that is simply written there, as opposed to one that is worked out.
export const plainIn = (b: Bind | undefined): { n: number; money: boolean } | null => { if (typeof b === "number") return { n: b, money: false }; const m = /^\s*(-?)\$(\d+(?:\.\d+)?)\s*$/.exec(b ?? ""); return m ? { n: Number(m[2]) * (m[1] ? -1 : 1), money: true } : null; };
