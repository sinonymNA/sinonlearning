// The printed page as HTML: the test, the answer sheet and the key. Pure strings, so that the page, the PDF and the tests all make the same paper. It shares the look of the AP World sheets (app/apworld/paper.css) and adds its own in app/econ/print.css.
import { LEVELS, TYPES, lessonOf, pointsOf } from "./course.mjs";
import { totals, version } from "./packet.mjs";

const L = "ABCDEFGHIJ", esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"), rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
const dress = (html) => html.replace(/ class="([^"]+)"/g, (_, c) => ` class="${c.trim().split(/\s+/).map((x) => `p-${x}`).join(" ")}"`);
const names = `<div class="names"><span>Name</span><span class="short">Date</span><span class="short">Period</span></div>`;
const top = (title, sub, name = true) => `<header class="top"><h1>${esc(title)}</h1><p>${esc(sub)}</p>${name ? names : ""}</header>`;
const part = (cls, inner, foot) => `<section class="part ${cls}" data-foot="${esc(foot)}">${inner}</section>`;
const NUM = ["", "ONE", "TWO", "THREE", "FOUR", "FIVE"], gaps = (text, put) => { let i = 0; return rich(text).replace(/\{\}/g, () => put(i++)); };

const tableHtml = (t, letters) => `<table class="data"><thead><tr>${letters ? "<th></th>" : ""}${t.head.map((c) => `<th scope="col">${rich(c)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r, i) => `<tr>${letters ? `<td class="let"><b class="ring">${L[i]}</b></td>` : ""}${r.map((c) => `<td>${rich(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const front = (q) => `${q.note ? `<p class="box">${rich(q.note)}</p>` : ""}${q.svg ? `<div class="graph">${q.svg}</div>` : ""}${q.table ? tableHtml(q.table, q.rows) : ""}`;
const four = (list) => `<ol class="ans">${list.map((c, i) => `<li><b>${L[i]}</b><span>${rich(c)}</span></li>`).join("")}</ol>`;
const mcHtml = (q) => `<li value="${q.n}">${front(q)}<p class="stem">${rich(q.stem)}</p>${four(q.choices)}</li>`;
const ASK = { select: (q) => `Choose ${NUM[q.pick]} answers.`, drag: () => "Write a letter from the word bank on each line. You won’t use every word.", match: () => "Write the matching letter on each line.", drop: () => "Circle the choice that fits.", sort: () => "Write each letter in the box where it belongs.", hot: (q) => (q.rows ? "Circle the letter of the line." : "Circle the letter on the graph."), order: (q) => `Number them from 1 to ${q.items.length}.`, parts: () => "Answer both parts." };
const body = {
  select: (q) => `<ol class="ans checks">${q.choices.map((c, i) => `<li><i class="sq"></i><b>${L[i]}</b><span>${rich(c)}</span></li>`).join("")}</ol>`,
  drag: (q) => `<p class="bank">${q.bank.map((w, i) => `<span><b>${L[i]}</b> ${esc(w)}</span>`).join(" ")}</p><p class="fill">${gaps(q.text, () => `<i class="gap"></i>`)}</p>`,
  match: (q) => `<div class="pairs"><ul>${q.left.map((x) => `<li><i class="gap"></i><span>${rich(x)}</span></li>`).join("")}</ul><ul>${q.right.map((x, i) => `<li><b>${L[i]}</b><span>${rich(x)}</span></li>`).join("")}</ul></div>`,
  drop: (q) => `<p class="fill">${gaps(q.text, (i) => `<span class="menu">${q.menus[i].map((m) => `<i>${esc(m)}</i>`).join("")}</span>`)}</p>`,
  sort: (q) => `<ul class="things">${q.items.map((x, i) => `<li><b>${L[i]}</b><span>${rich(x)}</span></li>`).join("")}</ul><table class="boxes n${q.boxes.length}"><thead><tr>${q.boxes.map((b) => `<th scope="col">${rich(b)}</th>`).join("")}</tr></thead><tbody><tr>${q.boxes.map(() => "<td></td>").join("")}</tr></tbody></table>`,
  hot: () => "",
  order: (q) => `<ul class="steps">${q.items.map((x) => `<li><i class="gap"></i><span>${rich(x)}</span></li>`).join("")}</ul>`,
  parts: (q) => `<div class="halves">${q.parts.map((p, i) => `<div><p class="stem"><strong>Part ${L[i]}.</strong> ${rich(p.ask)}</p>${four(p.choices)}</div>`).join("")}</div>`,
};
const teiHtml = (q) => `<div class="one tei ${q.type}"><p class="lead"><b class="no">${q.n}.</b> ${rich(q.stem)} <em>${ASK[q.type](q)}</em> <small>${pointsOf(q)} points</small></p>${front(q)}${body[q.type](q)}</div>`;
const bubbles = (n, right) => { const c = Math.ceil(n / 4 / 5) * 5; return `<div class="bubbles">${Array.from({ length: Math.ceil(n / c) }, (_, k) => `<div>${Array.from({ length: Math.min(c, n - k * c) }, (_, i) => { const at = k * c + i; return `<p><b>${at + 1}</b>${["A", "B", "C", "D"].map((l, j) => `<i${right?.[at] === j ? ' class="on"' : ""}>${l}</i>`).join("")}</p>`; }).join("")}</div>`).join("")}</div>`; };

/** The answer to one of the other questions, in words. */
export function answerOf(q) {
  const at = q.ok; if (q.type === "mc" || q.type === "select" || q.type === "hot") return at.map((i) => L[i]).join(", ");
  if (q.type === "match") return q.left.map((x, i) => `${x}: ${L[at[i]]}`).join("; "); if (q.type === "drag") return at.map((i) => `${L[i]} (${q.bank[i]})`).join(", "); if (q.type === "drop") return at.map((k, i) => q.menus[i][k]).join(", ");
  if (q.type === "sort") return q.boxes.map((b, k) => `${b}: ${at.map((x, i) => (x === k ? L[i] : "")).filter(Boolean).join(", ")}`).join("; "); if (q.type === "order") return `${at.join(", ")} from top to bottom`; return `Part A: ${L[at[0]]}. Part B: ${L[at[1]]}`;
}
const tag = (q) => { const l = lessonOf(q.lesson); return `Lesson ${q.lesson}, ${l.codes.join(" and ")}, level ${q.dok}`; }, typeName = (k) => TYPES.find((t) => t.k === k)?.name ?? "Multiple choice";
function keyHtml(v, title, two, names) {
  const A = v.A, B = v.B, sum = totals([...A.mc, ...A.tei]), place = (q) => (B ? [...B.mc, ...B.tei].find((x) => x.id === q.id) : null), letters = (k) => (v[k].mc.length ? `<div class="letters" style="--r:${Math.ceil(v[k].mc.length / 5)}">${two ? `<h3>Version ${k}</h3>` : ""}<div>${v[k].mc.map((q) => `<span><b>${q.n}</b>${L[q.ok[0]]}</span>`).join("")}</div></div>` : "");
  const row = (q) => { const b = place(q); return `<div class="kq"><p class="stem"><b>${q.n}.</b> ${q.type === "mc" ? `${L[q.ok[0]]}, ${rich(q.choices[q.ok[0]])}` : esc(answerOf(q))} <small>${b ? `Version B: ${b.n}${q.type === "mc" || q.type === "select" ? `, ${answerOf(b)}` : ""}. ` : ""}${q.type === "mc" ? "" : `${typeName(q.type)}. `}${tag(q)}.</small></p><p>${rich(q.why)}</p></div>`; };
  return part("key", `${top(`${title}: key`, `${sum.n} questions, ${sum.points} points`, false)}<table class="data sums"><thead><tr><th>Level</th><th>Points</th><th>Share</th></tr></thead><tbody>${[1, 2, 3].map((d) => `<tr><td>${d}: ${LEVELS[d]}</td><td>${sum.dok[d]}</td><td>${sum.points ? Math.round((sum.dok[d] / sum.points) * 100) : 0}%</td></tr>`).join("")}</tbody></table>${names.map(letters).join("")}${A.mc.length ? `<h2>Multiple choice</h2><p class="note">Two points each.</p><div class="reasons">${A.mc.map(row).join("")}</div>` : ""}${A.tei.length ? `<h2>Other questions</h2><p class="note">Two points each when all of it is right, and one point when most of it is. A multipart question has three points: one for Part A and two for Part B.</p><div class="reasons">${A.tei.map(row).join("")}</div>` : ""}`, "Key");
}
export function packetHtml(bank, plan) {
  const at = new Map(bank.map((q) => [q.id, q])), qs = plan.ids.map((id) => at.get(id)).filter(Boolean), sum = totals(qs), names = plan.two ? ["A", "B"] : ["A"], v = Object.fromEntries(names.map((k) => [k, version(qs, plan.seed, k)]));
  const say = [sum.mc && `${sum.mc} multiple choice`, sum.n - sum.mc && `${sum.n - sum.mc} ${sum.mc ? "other " : ""}question${sum.n - sum.mc === 1 ? "" : "s"}`].filter(Boolean).join(", "), student = names.map((k) => {
    const x = v[k], ver = plan.two ? ` · Version ${k}` : "", foot = `${plan.title}${ver}`, head = top(plan.title, `${say} · ${sum.points} points${ver}`);
    return `<div class="version" data-version="${k}">${x.mc.length ? part("mcq", `${head}${x.tei.length ? `<h2>Part 1: multiple choice</h2><p class="note">Two points each. Choose the best answer.</p>` : ""}<article class="set flow"><ol class="qs">${x.mc.map(mcHtml).join("")}</ol></article>`, foot) : ""}${x.tei.length ? part(x.mc.length ? "others on" : "others", `${x.mc.length ? "" : head}<div class="begin">${x.mc.length ? "<h2>Part 2</h2>" : ""}<p class="note">Read the directions. Every question works a different way.</p>${teiHtml(x.tei[0])}</div>${x.tei.slice(1).map(teiHtml).join("")}`, foot) : ""}${plan.bubble && x.mc.length ? part("answers", `${top(plan.title, `Answer sheet for the multiple choice${ver}`)}${bubbles(x.mc.length)}${x.tei.length ? `<p class="note">Answer questions ${x.mc.length + 1} to ${x.mc.length + x.tei.length} on the test itself.</p>` : ""}`, foot) : ""}</div>`;
  }).join("");
  const known = qs.length && qs.every((q) => q.ok), key = known ? `<div class="version">${keyHtml(v, plan.title, plan.two, names)}${plan.bubble && sum.mc ? names.map((k) => part("answers", `${top(plan.title, `Filled answer sheet${plan.two ? ` · Version ${k}` : ""}`, false)}${bubbles(sum.mc, v[k].mc.map((q) => q.ok[0]))}`, "Key")).join("") : ""}</div>` : "";
  return { student: dress(student), key: dress(key), sum };
}
