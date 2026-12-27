// The written questions, one line each, turned into the bank: the open part (questions) and the locked part (answers and reasons).
//   # 6.3                                               the lesson that the next lines belong to
//   @sd ; D2=right                                      a picture for the next question (draw.mjs)
//   @note Theo sells donuts for $3.                     a box with words for the next question
//   2 | stem | right | wrong | wrong | wrong | why      four answers, the right one first. The number is the depth of knowledge
//   2 select | stem | +right | wrong | +right | why     2 match | stem | left = right | ... | why ("= extra" is a right side too many)
//   2 drag | stem | words with {gaps} | extra ; extra | why        2 drop | stem | words with {right/wrong} | why
//   2 sort | stem | Box: thing ; thing | Box: thing | why          2 order | stem | first | second | third | why
//   2 hot | stem | why   (the picture has spots=right,wrong,... or a table row with a star)
//   3 parts | story | ask ; right ; wrong ; wrong | ask ; right ; wrong ; wrong | why
import { lessonIds, pointsOf } from "./course.mjs";
import { figure } from "./draw.mjs";

const GAP = /\{([^}]+)\}/g, L = "ABCDEFGHIJ";
export function parse(text) {
  const out = [], wrong = []; let lesson = "", fig = null, note = null, count = {};
  text.split("\n").forEach((raw, i) => {
    const line = raw.trim(), bad = (m) => wrong.push(`${lesson || "?"} line ${i + 1}: ${m}`); if (!line || line.startsWith("//")) return;
    if (line[0] === "#") { lesson = line.slice(1).trim(); if (!lessonIds.includes(lesson)) bad("no such lesson"); return; }
    if (line.startsWith("@note ")) { note = line.slice(6).trim(); return; } if (line[0] === "@") { fig = line.slice(1); return; }
    const m = /^([123])(?:\s+(\w+))?\s*\|\s*(.*)$/.exec(line); if (!m) { bad("not understood"); return; }
    const f = m[3].split(/\s+\|\s+/).map((s) => s.trim()), type = m[2] ?? "mc", why = f.pop(), stem = f.shift(), q = { id: `${lesson}-${(count[lesson] = (count[lesson] ?? 0) + 1)}`, lesson, dok: +m[1], type, stem, why }; if (note) q.note = note; if (fig) q.fig = fig; note = fig = null;
    if (!stem || !why) return bad("a stem or a reason is missing");
    if (type === "mc") { if (f.length !== 4) return bad(`${f.length} answers`); q.choices = f; }
    else if (type === "select") { q.choices = f.map((c) => c.replace(/^\+/, "")); q.good = f.map((c, k) => (c[0] === "+" ? k : -1)).filter((k) => k >= 0); if (q.good.length < 2 || q.good.length >= f.length - 1 || f.length < 5) return bad("needs five answers or more, two right ones or more"); }
    else if (type === "match") { const p = f.map((x) => x.split(/\s*=\s+/)); q.left = p.filter((x) => x[0]).map((x) => x[0]); q.right = [...p.filter((x) => x[0]), ...p.filter((x) => !x[0])].map((x) => x[1]); if (q.right.some((r) => !r) || q.left.length < 3) return bad("a pair is not whole"); }
    else if (type === "drag") { q.text = f[0]; const own = [...q.text.matchAll(GAP)].map((x) => x[1]); q.bank = [...new Set(own), ...(f[1] ? f[1].split(/\s*;\s*/) : [])]; q.fits = own.map((x) => q.bank.indexOf(x)); if (own.length < 2 || new Set(q.bank).size !== q.bank.length) return bad("too few gaps, or a word twice"); }
    else if (type === "drop") { q.text = f[0]; q.menus = [...q.text.matchAll(GAP)].map((x) => x[1].split("/")); if (q.menus.length < 2 || q.menus.some((x) => x.length < 2)) return bad("needs two menus with two words or more"); }
    else if (type === "sort") { q.boxes = []; q.items = []; q.in = []; f.forEach((b, k) => { const at = b.indexOf(":"); q.boxes.push(b.slice(0, at)); for (const it of b.slice(at + 1).split(/\s*;\s*/)) { q.items.push(it.trim()); q.in.push(k); } }); if (q.boxes.length < 2 || q.items.length < 4) return bad("too little to sort"); }
    else if (type === "order") { q.items = f; if (f.length < 3) return bad("too little to order"); }
    else if (type === "hot") { if (!q.fig || !(/spots=/.test(q.fig) || /;\s*\*/.test(q.fig))) return bad("no spots in the picture"); }
    else if (type === "parts") { q.parts = f.map((x) => { const [ask, ...c] = x.split(/\s*;\s*/); return { ask, choices: c }; }); if (q.parts.length !== 2 || q.parts.some((x) => x.choices.length < 3)) return bad("needs two parts with three answers or more"); }
    else return bad(`no kind of question called ${type}`);
    try { if (q.fig) figure(q.fig); } catch (e) { bad(e.message); }
    out.push(q);
  });
  return { questions: out, wrong };
}
/** The lists of a question that stand in a secret order. */
export const listsOf = (q) => (q.type === "mc" || q.type === "select" ? [q.choices.length] : q.type === "match" ? [q.right.length] : q.type === "drag" ? [q.bank.length] : q.type === "drop" ? q.menus.map((m) => m.length) : q.type === "sort" || q.type === "order" ? [q.items.length] : q.type === "parts" ? q.parts.map((p) => p.choices.length) : /spots=/.test(q.fig) ? [figure(q.fig).spots] : []);
/** `order` holds, for each list, which written thing stands in each place. It comes from real chance and is kept with the answers. */
export function split(questions, order) {
  const key = {}, open = questions.map((q) => {
    const at = order[q.id], n = listsOf(q); if (n.some((x, i) => at?.[i]?.length !== x)) throw new Error(`${q.id} has no order`);
    const put = (list, i = 0) => at[i].map((k) => list[k]), base = { id: q.id, lesson: q.lesson, dok: q.dok, type: q.type, stem: q.stem, ...(q.note ? { note: q.note } : {}) }; let right;
    if (q.type === "hot") { const letters = []; at?.[0]?.forEach((k, place) => { letters[k] = L[place]; }); const d = figure(q.fig, letters); Object.assign(base, d.svg ? { svg: d.svg, spots: d.spots } : { table: d.table, rows: true, spots: d.table.rows.length }); right = d.svg ? [at[0].indexOf(0)] : [d.star]; }
    else if (q.fig) { const d = figure(q.fig); Object.assign(base, d.svg ? { svg: d.svg } : { table: d.table }); }
    if (q.type === "mc") { base.choices = put(q.choices); right = [at[0].indexOf(0)]; }
    if (q.type === "select") { base.choices = put(q.choices); base.pick = q.good.length; right = q.good.map((g) => at[0].indexOf(g)).sort((a, b) => a - b); }
    if (q.type === "match") { base.left = q.left; base.right = put(q.right); right = q.left.map((_, i) => at[0].indexOf(i)); }
    if (q.type === "drag") { base.text = q.text.replace(GAP, "{}"); base.bank = put(q.bank); right = q.fits.map((k) => at[0].indexOf(k)); }
    if (q.type === "drop") { base.text = q.text.replace(GAP, "{}"); base.menus = q.menus.map((m, i) => put(m, i)); right = q.menus.map((_, i) => at[i].indexOf(0)); }
    if (q.type === "sort") { base.boxes = q.boxes; base.items = put(q.items); right = at[0].map((k) => q.in[k]); }
    if (q.type === "order") { base.items = put(q.items); right = at[0].map((k) => k + 1); }
    if (q.type === "parts") { base.parts = q.parts.map((p, i) => ({ ask: p.ask, choices: put(p.choices, i) })); right = q.parts.map((_, i) => at[i].indexOf(0)); }
    key[q.id] = { right, why: q.why }; return base;
  });
  return { open, key };
}
export const join = (open, key) => open.map((q) => (key[q.id] ? { ...q, ...key[q.id], ok: key[q.id].right, right: q.right ?? key[q.id].right } : q));
export const countOf = (qs) => ({ all: qs.length, mc: qs.filter((q) => q.type === "mc").length, points: qs.reduce((a, q) => a + pointsOf(q), 0), types: qs.reduce((a, q) => ({ ...a, [q.type]: (a[q.type] ?? 0) + 1 }), {}), dok: qs.reduce((a, q) => ({ ...a, [q.dok]: (a[q.dok] ?? 0) + 1 }), {}) });
