// Puts packets together: which questions, in which order, with which letters. Pure: the seed is passed in.
import { UNITS } from "./course.mjs";

export function dice(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6d2b79f5; let t = Math.imul(h ^ (h >>> 15), 1 | h); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const shuffled = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const LETTERS = ["A", "B", "C", "D"];

// Letters for a run of questions: each letter about as often as the others, and never more than three in a row.
export function letters(n, r) {
  const out = [];
  while (out.length < n) out.push(...shuffled([0, 1, 2, 3], r));
  for (let i = 3; i < n; i++) if (out[i] === out[i - 1] && out[i] === out[i - 2] && out[i] === out[i - 3]) { const j = out.findIndex((x, k) => k > i && x !== out[i]); if (j > 0) [out[i], out[j]] = [out[j], out[i]]; }
  return out.slice(0, n);
}
const place = (q, at, r) => { const w = shuffled(q.wrong, r); w.splice(at, 0, { ...q.right, right: true }); return w; };

// Sets for a number of questions, spread over the chosen units (by their weight on the exam) and topics.
// A set stays whole, and the last sets are picked so that no question is left alone with a long source.
const fits = (left) => ![1, 2, 5].includes(left);
export function chooseSets(sets, topics, count, seed, skip = new Set()) {
  const r = dice(`${seed}:sets`), want = new Set(topics), weight = (t) => { const w = UNITS[+t.split(".")[0] - 1].weight; return (w[0] + w[1]) / 2; };
  const pool = shuffled(sets.map((s) => ({ s, qs: s.questions.filter((q) => want.has(q.topic)) })).filter((x) => x.qs.length && !skip.has(x.s.id)), r), byTopic = {}, byUnit = {}, out = [];
  let left = count;
  while (left > 0 && pool.length) {
    const whole = pool.filter((x) => fits(left - x.qs.length)), from = whole.length ? whole : pool;
    const cost = ({ s, qs }) => { const u = qs[0].topic.split(".")[0], t = qs.reduce((a, q) => a + (byTopic[q.topic] ?? 0), 0) / qs.length; return ((byUnit[u] ?? 0) / weight(qs[0].topic)) * 40 + t * 2 + (qs.length < 2 ? 3 : qs.length < s.questions.length ? 0.5 : 0) + (left - qs.length === 1 ? 50 : 0); };
    const best = from.reduce((a, x) => { const c = cost(x); return c < a.c ? { x, c } : a; }, { x: from[0], c: Infinity }).x; pool.splice(pool.indexOf(best), 1);
    const qs = best.qs.slice(0, left); qs.forEach((q) => { byTopic[q.topic] = (byTopic[q.topic] ?? 0) + 1; }); const u = qs[0].topic.split(".")[0]; byUnit[u] = (byUnit[u] ?? 0) + qs.length; left -= qs.length; out.push({ id: best.s.id, qs: qs.map((q) => q.id) });
  }
  return out.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}
// Writing prompts that fit the topics, those that match best first, and no two alike where it can be helped.
export function chooseItems(items, topics, count, seed, skip = new Set()) {
  const r = dice(`${seed}:${items[0]?.id ?? ""}`), want = new Set(topics), used = {}, pool = shuffled(items.filter((x) => !skip.has(x.id) && x.topics.some((t) => want.has(t))), r), out = [];
  while (out.length < count && pool.length) {
    const cost = (x) => x.topics.filter((t) => !want.has(t)).length * 0.6 + x.topics.reduce((a, t) => a + (used[t] ?? 0), 0) + out.filter((o) => (o.reason && o.reason === x.reason) || (o.about && o.about === x.about)).length * 0.8 + out.filter((o) => o.id.split(".")[0] === x.id.split(".")[0]).length * 0.7 + (x.short ? 1.5 : 0);
    const best = pool.reduce((a, x) => (cost(x) < cost(a) ? x : a), pool[0]); pool.splice(pool.indexOf(best), 1); best.topics.forEach((t) => { used[t] = (used[t] ?? 0) + 1; }); out.push(best);
  }
  return out.map((x) => x.id);
}

// A plan is what a teacher asked for, as plain data: it can be kept and printed again, and it never holds a question itself.
export const NOTHING = { mcq: 0, saq: 0, leq: 0, dbq: 0 };
export function fillPlan(units, ask, skip = new Set()) {
  const all = (k) => units.flatMap((u) => u[k]), sets = all("sets"), { topics, count, seed } = ask;
  return { ...ask, sets: count.mcq ? chooseSets(sets, topics, count.mcq, seed, skip) : [], saq: count.saq ? chooseItems(all("saq"), topics, count.saq, seed, skip) : [], leq: count.leq ? chooseItems(all("leq"), topics, count.leq, seed, skip) : [], dbq: count.dbq ? chooseItems(all("dbq"), topics, count.dbq, seed, skip) : [] };
}
// One pick exchanged for another of its kind. Gives the same plan back when there is nothing left to change to.
export function swapPick(units, plan, kind, id, turn, skip = new Set()) {
  const seed = `${plan.seed}:${id}:${turn}`, have = new Set([...skip, ...(kind === "sets" ? plan.sets.map((s) => s.id) : plan[kind])]), all = units.flatMap((u) => u[kind]);
  if (kind !== "sets") { const old = all.find((x) => x.id === id), near = plan.topics.filter((t) => old.topics.includes(t)), next = chooseItems(all, near, 1, seed, have)[0] ?? chooseItems(all, plan.topics, 1, seed, have)[0]; return next ? { ...plan, [kind]: plan[kind].map((x) => (x === id ? next : x)) } : plan; }
  const old = plan.sets.find((s) => s.id === id), size = old.qs.length, unit = id.split(".")[0], r = dice(seed), want = new Set(plan.topics);
  const pool = shuffled(all.filter((s) => !have.has(s.id)).map((s) => ({ id: s.id, qs: s.questions.filter((q) => want.has(q.topic)).map((q) => q.id) })).filter((s) => s.qs.length), r).sort((a, b) => Math.abs(a.qs.length - size) - Math.abs(b.qs.length - size) || (b.id.split(".")[0] === unit) - (a.id.split(".")[0] === unit));
  return pool.length ? { ...plan, sets: plan.sets.map((s) => (s.id === id ? pool[0] : s)) } : plan;
}
// The questions a plan stands for. Anything the bank no longer has is left out.
export function readPlan(units, plan) {
  const find = (k, id) => units[+(/\d+/.exec(id)?.[0] ?? 1) - 1]?.[k].find((x) => x.id === id);
  return { sets: plan.sets.map((s) => { const x = find("sets", s.id); return x && { ...x, questions: x.questions.filter((q) => s.qs.includes(q.id)) }; }).filter(Boolean), ...Object.fromEntries(["saq", "leq", "dbq"].map((k) => [k, plan[k].map((id) => find(k, id)).filter(Boolean)])) };
}
// One printed version: numbered questions with letters. Version B has the same questions in another order.
export function version(sets, seed, name = "A") {
  const r = dice(`${seed}:${name}`), order = name === "A" ? sets : shuffled(sets, r), total = order.reduce((a, s) => a + s.questions.length, 0), at = letters(total, r);
  let n = 0;
  return order.map((s) => ({ ...s, first: n + 1, questions: s.questions.map((q) => { const i = n++; return { ...q, n: n, answers: place(q, at[i], r), key: LETTERS[at[i]] }; }) }));
}
export const keyOf = (v) => v.flatMap((s) => s.questions.map((q) => ({ n: q.n, key: q.key, topic: q.topic, skill: q.skill })));

// How many of each kind there are for some topics, and what a packet is called when nobody has named it.
export function stock(units, topics) {
  const want = new Set(topics), n = (k) => units.reduce((a, u) => a + u[k].filter((x) => x.topics.some((t) => want.has(t))).length, 0);
  return { mcq: units.reduce((a, u) => a + u.sets.reduce((b, s) => b + s.questions.filter((q) => want.has(q.topic)).length, 0), 0), saq: n("saq"), dbq: n("dbq"), leq: n("leq") };
}
export function nameOf(topics, what) {
  const ns = [...new Set(topics.map((t) => +t.split(".")[0]))].sort((a, b) => a - b), run = ns.length > 1 && ns.at(-1) - ns[0] === ns.length - 1;
  if (ns.length === 9 || !ns.length) return `AP World ${what}`;
  if (topics.length === 1) return `Topic ${topics[0]} ${what}`;
  return `${ns.length === 1 ? `Unit ${ns[0]}` : run ? `Units ${ns[0]}–${ns.at(-1)}` : `Units ${ns.slice(0, -1).join(", ")} and ${ns.at(-1)}`} ${what}`;
}
