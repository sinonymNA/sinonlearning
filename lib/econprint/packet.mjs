// Puts a test together from the bank. Pure: the seed is passed in, and the same seed gives the same test and the same key.
import { dice, shuffled } from "../apworld/packet.mjs";
import { MIXES, TYPES, UNITS, lessonOf, pointsOf } from "./course.mjs";
export { dice, shuffled };
const byId = (a, b) => a.localeCompare(b, "en", { numeric: true });
const pool = (bank, plan, skip) => { const want = new Set(plan.lessons); return bank.filter((q) => want.has(q.lesson) && !skip.has(q.id)); };
/** One question at a time, always the one that is needed most: a unit, a lesson, a kind or a level that has had few so far. */
function draw(from, n, r, levels, used) {
  const list = shuffled(from, r), out = [], left = { ...levels };
  while (out.length < n && list.length) {
    const cost = (q) => (used.unit[q.lesson.split(".")[0]] ?? 0) * 3 + (used.lesson[q.lesson] ?? 0) * 4 + (q.type === "mc" ? 0 : (used.type[q.type] ?? 0) * 5) + (left[q.dok] > 0 ? 0 : 60), best = list.reduce((a, q) => { const c = cost(q); return c < a.c ? { q, c } : a; }, { q: list[0], c: Infinity }).q;
    list.splice(list.indexOf(best), 1); out.push(best); left[best.dok] = (left[best.dok] ?? 0) - 1; const u = best.lesson.split(".")[0]; used.unit[u] = (used.unit[u] ?? 0) + 1; used.lesson[best.lesson] = (used.lesson[best.lesson] ?? 0) + 1; used.type[best.type] = (used.type[best.type] ?? 0) + 1;
  }
  return out;
}
/** Seven other questions hold two multipart ones, as sixteen points for seven questions asks for. The levels are counted in points, over the whole test. */
export function choose(bank, plan, skip = new Set()) {
  const r = dice(`${plan.seed}:pick`), all = pool(bank, plan, skip), used = { unit: {}, lesson: {}, type: {} }, share = MIXES[plan.mix]?.share ?? MIXES.test.share, kinds = new Set(plan.types), want = plan.count, out = [];
  if (want.tei) {
    const rest = all.filter((q) => q.type !== "mc" && kinds.has(q.type)), two = rest.filter((q) => q.type === "parts"), single = rest.filter((q) => q.type !== "parts"); let n = kinds.size === 1 && kinds.has("parts") ? want.tei : Math.max(Math.round((want.tei * 2) / 7), want.tei - single.length); n = Math.min(n, two.length);
    // two multipart questions of the same level, so that the points of every level stay even
    if (n) { const lv = share[2] > 0 && r() < 0.5 ? 3 : 2; out.push(...draw(two, n, r, { [lv]: n }, used)); }
    const m = want.tei - out.length; out.push(...draw(single, m, r, { 1: Math.round(m * share[0]), 2: Math.ceil(m * share[1]), 3: Math.round(m * share[2]) }, used));
  }
  if (want.mc) {
    const done = { 1: 0, 2: 0, 3: 0 }; out.forEach((q) => { done[q.dok] += pointsOf(q); }); const P = want.mc * 2 + out.reduce((a, q) => a + pointsOf(q), 0), one = Math.min(want.mc, Math.max(0, Math.round((share[0] * P - done[1]) / 2))), three = Math.min(want.mc - one, Math.max(0, Math.round((share[2] * P - done[3]) / 2)));
    out.push(...draw(all.filter((q) => q.type === "mc"), want.mc, r, { 1: one, 2: want.mc - one - three, 3: three }, used));
  }
  return out.map((q) => q.id).sort(byId);
}
export const fillPlan = (bank, plan, skip) => ({ ...plan, ids: choose(bank, plan, skip) });
export function swap(bank, plan, id, turn, skip = new Set()) {
  const old = bank.find((q) => q.id === id), have = new Set([...skip, ...plan.ids]), free = shuffled(pool(bank, plan, have).filter((q) => (old.type === "mc" ? q.type === "mc" : q.type !== "mc" && plan.types.includes(q.type))), dice(`${plan.seed}:${id}:${turn}`));
  const near = (q) => (q.lesson === old.lesson ? 0 : q.lesson.split(".")[0] === old.lesson.split(".")[0] ? 1 : 3) + (q.dok === old.dok ? 0 : 1) + ((q.type === "parts") === (old.type === "parts") ? 0 : 2), next = free.sort((a, b) => near(a) - near(b))[0];
  return next ? { ...plan, ids: plan.ids.map((x) => (x === id ? next.id : x)).sort(byId) } : plan;
}
export function stock(bank, lessons, types) { const want = new Set(lessons), t = new Set(types), qs = bank.filter((q) => want.has(q.lesson)); return { mc: qs.filter((q) => q.type === "mc").length, tei: qs.filter((q) => q.type !== "mc" && t.has(q.type)).length }; }
export function totals(qs) { const by = (k) => qs.reduce((a, q) => ({ ...a, [k(q)]: (a[k(q)] ?? 0) + pointsOf(q) }), {}); return { n: qs.length, points: qs.reduce((a, q) => a + pointsOf(q), 0), mc: qs.filter((q) => q.type === "mc").length, dok: { 1: 0, 2: 0, 3: 0, ...by((q) => q.dok) }, unit: by((q) => q.lesson.split(".")[0]) }; }
/** One printed version. A goes in the order of the course, B is mixed, and the four answers change places in both. */
export function version(qs, seed, name = "A") {
  const r = dice(`${seed}:${name}`), mix = (list) => (name === "A" ? list : shuffled(list, r)); let n = 0;
  const one = (q) => { n++; if (q.type !== "mc" && q.type !== "select") return { ...q, n }; const at = shuffled(q.choices.map((_, i) => i), r); return { ...q, n, choices: at.map((i) => q.choices[i]), ...(q.ok ? { ok: q.ok.map((k) => at.indexOf(k)).sort((a, b) => a - b) } : {}) }; };
  return { mc: mix(qs.filter((q) => q.type === "mc")).map(one), tei: mix(qs.filter((q) => q.type !== "mc")).map(one) };
}
export function nameOf(lessons, what) {
  const us = [...new Set(lessons.map((l) => +l.split(".")[0]))].sort((a, b) => a - b); if (us.length === 7 || !us.length) return `Economics ${what}`; if (lessons.length === 1) return `${lessonOf(lessons[0]).title.replace(/[.]/g, "")} ${what}`.replace(/\? /, "? ");
  return us.length === 1 ? `Unit ${us[0]} ${what}` : `${us.at(-1) - us[0] === us.length - 1 ? `Units ${us[0]}–${us.at(-1)}` : `Units ${us.slice(0, -1).join(", ")} and ${us.at(-1)}`} ${what}`;
}
export const allTypes = TYPES.map((t) => t.k), unitName = (n) => UNITS[n - 1].name;
