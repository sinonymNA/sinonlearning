// The printed page, as HTML: question sheets, answer sheets, keys, rubrics and study guides.
// Pure strings, so that the browser, the PDF script and the tests all make the same paper. The look is in app/apworld/paper.css.
import { DISCLAIMER, REASONS, SKILLS, UNITS, topicName } from "./course.mjs";
import { LETTERS, readPlan, version } from "./packet.mjs";
import { guideOf } from "./guide.mjs";
import { ART } from "./art.mjs";
import { PICTURES } from "./pictures.mjs";
import { ROOM } from "./room.mjs";

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const p = (s, c) => `<p${c ? ` class="${c}"` : ""}>${esc(s)}</p>`, li = (list, c = "") => `<ul${c ? ` class="${c}"` : ""}>${list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
const quote = (s) => String(s).split(/\n+/).map((x) => `<p>${esc(x.trim())}</p>`).join("");
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const KIND = { text: "passage", practice: "passage", image: "image", map: "map", table: "table", chart: "chart" };

export function sourceHtml(s, { words = true, label = "" } = {}) {
  const head = label ? `<h4 class="doc">${esc(label)}</h4>` : "", credit = `<p class="credit">${esc(s.title)}${s.book ? `<span class="book"> ${esc(s.book)}</span>` : ""}</p>`;
  const gloss = words && s.gloss?.length ? `<p class="gloss">${s.gloss.map(([w, m]) => `<b>${esc(w)}:</b> ${esc(m)}`).join("; ")}</p>` : "";
  let body = "";
  if (s.text) body = `<blockquote>${quote(s.text)}</blockquote>`;
  else if (s.img) body = `<img class="pic${s.kind === "map" ? " atlas" : s.img.h > s.img.w * 1.15 ? " tall" : ""}" src="${esc(s.img.src)}" width="${s.img.w}" height="${s.img.h}" alt="${esc(s.alt)}">`;
  else if (s.rows) body = `<table class="data"><thead><tr>${s.head.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${s.rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join("")}</tr>`).join("")}</tbody></table>`;
  else if (s.svg) body = `<div class="figure ${s.kind}">${s.svg}</div>`;
  return `<div class="source ${s.kind}">${head}${s.text ? body + credit : credit + body}${gloss}</div>`;
}
const nameLine = `<div class="names"><span>Name</span><span class="short">Date</span><span class="short">Period</span></div>`;
const top = (title, sub, o = {}) => `<header class="top"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}${o.name === false ? "" : nameLine}${o.legal ? `<p class="legal">${esc(DISCLAIMER)}</p>` : ""}</header>`;
// A packet with no multiple choice starts on its first question, so the name does not take a page of its own.
const opened = (sheets, head) => (sheets ? sheets.replace(/^<section[^>]*>/, (s) => s + head) : "");
const lines = (n) => `<div class="lines">${"<i></i>".repeat(n)}</div>`;
const part = (cls, inner, foot) => `<section class="part ${cls}"${foot ? ` data-foot="${esc(foot)}"` : ""}>${inner}</section>`;

// The classes get a prefix at the very end, so that no other style on the site can reach a sheet.
const dress = (html) => html.replace(/ class="([^"]+)"/g, (_, c) => ` class="${c.trim().split(/\s+/).map((x) => `p-${x}`).join(" ")}"`);

// ---- questions with four answers
const range = (a, b) => (a === b ? `Question ${a} refers` : `Questions ${a}–${b} refer`);
function mcqSheet(v, o) {
  return v.map((s) => `<article class="set"><div class="with"><h3>${range(s.first, s.first + s.questions.length - 1)} to the ${KIND[s.source.kind]} below.</h3>${sourceHtml(s.source, o)}</div><ol class="qs" start="${s.first}">${s.questions.map((q) => `<li value="${q.n}"><p class="stem">${esc(q.stem)}</p><ol class="ans">${q.answers.map((a, i) => `<li><b>${LETTERS[i]}</b><span>${esc(a.text)}</span></li>`).join("")}</ol></li>`).join("")}</ol></article>`).join("");
}
export function bubbles(n, right = null) {
  const cols = n <= 20 ? 2 : n <= 60 ? 3 : 4, per = Math.ceil(n / cols), out = [];
  for (let c = 0; c < cols; c++) out.push(`<div>${Array.from({ length: Math.max(0, Math.min(per, n - c * per)) }, (_, i) => { const k = c * per + i; return `<p><b>${k + 1}</b>${LETTERS.map((l) => `<i${right?.[k] === l ? ' class="on"' : ""}>${l}</i>`).join("")}</p>`; }).join("")}</div>`);
  return `<div class="bubbles">${out.join("")}</div>`;
}
const flat = (v) => v.flatMap((s) => s.questions);
function mcqKey(va, vb, title) {
  const a = flat(va), grid = (v, name) => `<div class="letters"><h3>${name}</h3><div style="--r:${Math.ceil(flat(v).length / 5)}">${flat(v).map((q) => `<span><b>${q.n}</b> ${q.key}</span>`).join("")}</div></div>`;
  let out = part("key letterpage", `${top(title, "Multiple-choice answers", { name: false })}${grid(va, vb ? "Version A" : "Answers")}${vb ? grid(vb, "Version B") + `<p class="note">Version B has the same questions in another order. The reasons are numbered as in Version A: ${flat(vb).map((q) => `B${q.n} = A${a.find((x) => x.id === q.id).n}`).join(", ")}.</p>` : ""}`, "Key");
  out += part("key reasons", `<h2>Why each answer is right or wrong</h2>${va.map((s) => `<article class="kset"><h3>${range(s.first, s.first + s.questions.length - 1).replace(/ refers?$/, "")}: ${esc(s.source.title)}</h3>${s.questions.map((q) => `<div class="kq"><p class="stem"><b>${q.n}. ${q.key}</b> ${esc(q.stem)} <small>${q.topic} · ${esc(SKILLS[q.skill])}</small></p><dl>${q.answers.map((x, i) => `<div${x.right ? ' class="yes"' : ""}><dt>${LETTERS[i]}</dt><dd>${x.right ? `<b>${esc(x.text)}.</b> ` : ""}${esc(x.why)}</dd></div>`).join("")}</dl></div>`).join("")}</article>`).join("")}`, "Key");
  return out;
}

// ---- short answers
const saqSheet = (list, o) => list.map((x, i) => part(o.lines ? "saq" : i ? "saq on" : "saq", `${i ? "" : `<h2>Short answer</h2><p class="note">Answer every part in complete sentences. Name a specific example each time and say how it answers the question. You do not need a thesis.</p>`}<article class="one"><h3>${list.length > 1 ? `Question ${i + 1}` : "Question"}</h3>${x.source ? sourceHtml(x.source, o) : ""}<ol class="abc">${x.parts.map((q) => `<li><p><b>${q.letter}</b> ${esc(q.ask)}</p>${o.lines ? lines(5) : ""}</li>`).join("")}</ol></article>`, o.foot)).join("");
const saqKey = (list) => part("key", `<h2>Short answer: how to score it</h2><p class="note">Each part is worth one point, for three points in all. Give the point for any correct answer that says how or why, including good ones that are not on this list.</p>${list.map((x, i) => `<article class="kone"><h3>${list.length > 1 ? `Question ${i + 1}` : "Question"} <small>${x.topics.join(", ")}</small></h3>${x.parts.map((q, k) => `<div class="kpart"><p><b>${q.letter}</b> ${esc(q.ask)}</p><p class="lab">Ways to earn the point</p>${li(q.earns)}<p class="lab">An answer that earns it</p><p class="sample">${esc(x.full[k])}</p></div>`).join("")}<div class="weak"><p class="lab">An answer that falls short</p><p class="sample">${x.weak.text.map((w, k) => `<b>${"ABC"[k]}</b> ${esc(w)}`).join(" ")}</p>${p(x.weak.why)}</div></article>`).join("")}`, "Key");

// ---- essays
const point = (name, n, does, here) => `<tr><th scope="row">${name}<span>${many(n, "point")}</span></th><td>${esc(does)}${here ? `<div class="here">${here}</div>` : ""}</td></tr>`;
const lab = (t) => `<p class="lab">${esc(t)}</p>`, sample = (s) => `<p class="sample">${esc(s)}</p>`;
const essay = (m) => (m?.length ? `<div class="model"><h4>A model essay</h4>${m.map((x) => p(x)).join("")}</div>` : "");
const leqSheet = (list, o) => part("leq", `<h2>Long essay</h2><p class="note">${list.length > 1 ? "Choose ONE question. " : ""}Take 40 minutes. Start with a thesis that answers the question and gives your reasons, set the scene with wider context, use at least two specific pieces of evidence, and explain how they prove your point.</p>${list.map((x, i) => `<article class="one"><h3>${list.length > 1 ? `Question ${i + 1}` : "Question"}</h3><p class="ask">${esc(x.ask)}</p></article>`).join("")}${o.lines ? `<div class="plan"><p>Thesis</p><p>Context</p><p>Evidence and how it helps</p></div>` : ""}`, o.foot);
const leqKey = (list) => list.map((x, i) => part("key", `${i ? "" : "<h2>Long essay: how to score it</h2>"}<article class="kone"><h3>${esc(x.ask)} <small>${x.topics.join(", ")} · ${REASONS[x.reason]}</small></h3><table class="rubric"><tbody>
${point("Thesis", 1, "Answers the question with a claim that can be argued and gives a line of reasoning.", lab("Earns it") + sample(x.thesis) + lab("Does not earn it") + sample(x.weak.text) + p(x.weak.why))}
${point("Context", 1, "Describes a wider development that matters for the question, in more than a phrase.", sample(x.context))}
${point("Evidence", 2, "One point for two specific and relevant examples. The second point is for using them to support the argument.", li(x.evidence))}
${point("Reasoning", 1, `Uses ${REASONS[x.reason].toLowerCase()} to give the argument its shape.`, p(x.reasoning))}
${point("Complexity", 1, "Shows a deep understanding all through the essay, for example by weighing causes, explaining an exception or using four or more pieces of evidence well.", p(x.complex))}</tbody></table>${essay(x.model)}</article>`, "Key")).join("");
const dbqSheet = (list, o) => list.map((x, i) => part("dbq", `<h2>Document question${list.length > 1 ? ` ${i + 1}` : ""}</h2><p class="ask">${esc(x.ask)}</p><p class="note">Take 60 minutes, with about 15 for reading. Write an essay with a thesis and wider context. Use at least four documents to support your argument and one piece of evidence that is not in them. For at least two documents, explain why the author's point of view, purpose, situation or audience matters.</p>${x.docs.map((d, k) => `<article class="docu">${sourceHtml(d, { ...o, label: `Document ${k + 1}` })}</article>`).join("")}`, o.foot)).join("");
const dbqKey = (list) => list.map((x, i) => part("key", `<h2>Document question${list.length > 1 ? ` ${i + 1}` : ""}: how to score it</h2><article class="kone"><h3>${esc(x.ask)} <small>${x.topics.join(", ")} · ${REASONS[x.reason]}</small></h3><table class="rubric"><tbody>
${point("Thesis", 1, "Answers the question with a claim that can be argued and gives a line of reasoning.", sample(x.thesis))}
${point("Context", 1, "Describes a wider development that matters for the question, in more than a phrase.", sample(x.context))}
${point("Documents", 2, "One point for using the content of three documents. The second point is for using at least four to support the argument.", p(`One way to group them: ${x.groups}`))}
${point("Outside evidence", 1, "Explains one specific piece of evidence that is not in the documents and connects it to the argument.", li(x.outside, "row"))}
${point("Sourcing", 1, "For two documents, explains how or why the point of view, purpose, situation or audience matters.", "")}
${point("Complexity", 1, "Shows a deep understanding all through the essay, for example by weighing both sides, using every document well or explaining an exception.", p(x.complex))}</tbody></table><h4>The documents</h4><table class="docs"><thead><tr><th scope="col">Document</th><th scope="col">How it can be used</th><th scope="col">Why the source matters</th></tr></thead><tbody>${x.docs.map((d, k) => `<tr><th scope="row">${k + 1}<span>${esc(d.title)}</span></th><td>${esc(d.use)}</td><td>${esc(d.who)}</td></tr>`).join("")}</tbody></table>${essay(x.model)}</article>`, "Key")).join("");

// ---- study guides
// A topic is two sides of one sheet: learn it, then use it. `scripts/apworld-fit.mjs` measures that each side fits.
const LET = "ABCD", ABC = "ABC", table = (tb, cls) => `<table class="${cls}"><thead><tr>${tb.head.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${tb.rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join("")}</tr>`).join("")}</tbody></table>`;
const pictureHtml = (t) => { const x = PICTURES[t.id]; return `<figure class="shot"><img src="${x.src}" width="${x.w}" height="${x.h}" alt="${esc(x.alt)}"><figcaption>${esc(t.pic.caption)}<small>${esc(x.credit)}</small></figcaption><p class="look"><b>Look closely</b> ${esc(t.pic.look)}</p></figure>`; };
const artHtml = (t) => { const x = ART[t.id]; return `<figure class="art"><figcaption>${esc(t.art.title)}${t.art.spec?.includes("fill=") ? " <span>borders simplified</span>" : ""}</figcaption><img src="${x.src}" width="${x.w}" height="${x.h}" alt="${esc(x.alt)}">${t.art.from ? `<small>${esc(t.art.from)}</small>` : ""}</figure>`; };
const told = (s) => `<p>${esc(s).replace(/\*([^*]+)\*/g, "<b>$1</b>")}</p>`;
export const topicHtml = (t, unitName) => `<article class="topic two"><section class="leaf"><header><p class="over">Topic ${t.id}${unitName ? ` · ${esc(unitName)}` : ""}</p><h2>${esc(topicName(t.id))}</h2><p class="bigq">${esc(t.ask)}</p></header><div class="story"><div class="main"${ROOM[t.id] ? ` style="--g:${ROOM[t.id][0]};--m:${ROOM[t.id][1]}"` : ""}><section>${told(t.open)}</section>${t.tell.map((x) => `<section><h3>${esc(x.head)}</h3>${told(x.text)}</section>`).join("")}${artHtml(t)}</div><div class="side">${pictureHtml(t)}<section><h3>Dates</h3><dl class="when">${t.times.map((x) => `<div><dt>${esc(x.when)}</dt><dd>${esc(x.what)}</dd></div>`).join("")}</dl></section><section><h3>Words to know</h3><dl class="words">${t.terms.map((x) => `<div><dt>${esc(x.word)}</dt> <dd>${esc(x.meaning)}</dd></div>`).join("")}</dl></section></div></div><p class="short"><b>In short</b> ${esc(t.short)}</p></section><section class="leaf use"><header><p class="over">Topic ${t.id} · ${esc(topicName(t.id))}</p><h2>Now use it</h2></header><div><h3>${esc(t.sort.title)}</h3>${table(t.sort, "data")}</div><div class="pair"><div><h3>Evidence for an essay</h3>${li(t.facts)}</div><div><h3>Watch out</h3>${p(t.watch)}</div></div><div><h3>Practice questions</h3><div class="duo">${[0, 2].map((from) => `<ol class="qs">${t.mc.slice(from, from + 2).map((q, i) => `<li value="${from + i + 1}"><p>${esc(q.stem)}</p><ol class="ans">${q.choices.map((c, k) => `<li><b>${LET[k]}</b><span>${esc(c)}</span></li>`).join("")}</ol></li>`).join("")}</ol>`).join("")}</div></div><div class="write"><h3>Short answer</h3>${p(t.sa.lead)}${t.sa.parts.map((x, i) => `<div class="abc"><b>${ABC[i]}</b><p>${esc(x.ask)}</p></div><div class="room"><i></i><i></i></div>`).join("")}</div><footer class="flip"><p><b>Answers</b> ${t.mc.map((q, i) => `<b>${i + 1} ${LET[q.right]}</b> ${esc(q.why)}`).join(" ")}</p><p><b>One good short answer</b> ${t.sa.parts.map((x, i) => `<b>${ABC[i]}</b> ${esc(x.answer)}`).join(" ")}</p></footer></section></article>`;
export function unitHtml(g) {
  const u = UNITS[g.unit - 1];
  return `<article class="topic unit"><header><p class="over">Unit ${g.unit} · ${u.from}–${u.to} · ${u.weight[0]}–${u.weight[1]}% of the exam</p><h2>${esc(u.name)}</h2></header>${p(g.big, "lead")}<div class="pair"><div><h3>Dates to know</h3><table class="years"><tbody>${g.years.map((y) => `<tr><th scope="row">${esc(y.when)}</th><td>${esc(y.what)}</td></tr>`).join("")}</tbody></table></div><div><h3>Common mistakes</h3><dl class="mistakes">${g.wrong.map((w) => `<dt>${esc(w.no)}</dt><dd>${esc(w.yes)}</dd>`).join("")}</dl><h3>Big questions to argue about</h3>${li(g.ask)}</div></div>${g.tables.map((tb) => `<h3>${esc(tb.title)}</h3>${table(tb, "data")}`).join("")}</article>`;
}
export const guideHtml = (topics, withUnits = true) => {
  const units = [...new Set(topics.map((t) => +t.split(".")[0]))].sort((a, b) => a - b);
  return dress(part("guide", units.map((n) => { const g = guideOf(n); return (withUnits ? unitHtml(g) : "") + g.topics.filter((t) => topics.includes(t.id)).map((t) => topicHtml(t, UNITS[n - 1].name)).join(""); }).join(""), "Study guide"));
};

// ---- a whole packet, from a plan. `student` is what goes on the desks and `key` is what stays with the teacher (empty when the bank came without its answers).
export function packetHtml(units, plan) {
  const got = readPlan(units, plan), o = { words: plan.words !== false, lines: plan.lines !== false }, n = got.sets.reduce((a, s) => a + s.questions.length, 0), two = plan.two && n > 0, names = two ? ["A", "B"] : ["A"], v = Object.fromEntries(names.map((k) => [k, version(got.sets, plan.seed, k)]));
  const what = [n && many(n, "multiple-choice question"), got.saq.length && many(got.saq.length, "short-answer question"), got.dbq.length && many(got.dbq.length, "document question"), got.leq.length && many(got.leq.length, "long essay")].filter(Boolean).join(", ");
  const sheets = names.map((k) => {
    const foot = `${plan.title}${two ? ` · Version ${k}` : ""}`, writing = saqSheet(got.saq, { ...o, foot }) + (got.dbq.length ? dbqSheet(got.dbq, { ...o, foot }) : "") + (got.leq.length ? leqSheet(got.leq, { ...o, foot }) : "");
    return `<div class="version" data-version="${k}">${n ? part("mcq", `${top(plan.title, `${what}${two ? ` · Version ${k}` : ""}`, { legal: true })}${got.saq.length + got.leq.length + got.dbq.length ? "<h2>Multiple choice</h2>" : ""}${mcqSheet(v[k], o)}`, foot) : opened(writing, top(plan.title, `${what}${two ? ` · Version ${k}` : ""}`, { legal: true })) || part("mcq", top(plan.title, what, { legal: true }), foot)}${n ? writing : ""}${plan.bubble && n ? part("answers", `${top(plan.title, `Answer sheet${two ? ` · Version ${k}` : ""}`)}${bubbles(n)}`, foot) : ""}</div>`;
  }).join("");
  const known = [got.sets[0]?.questions[0]?.why, got.saq[0]?.full, got.leq[0]?.thesis, got.dbq[0]?.thesis].some(Boolean), key = !known ? "" : `<div class="version">${n ? mcqKey(v.A, v.B, plan.title) : ""}${plan.bubble && n ? names.map((k) => part("key answers", `${top(plan.title, `Filled answer sheet${two ? ` · Version ${k}` : ""}`, { name: false })}${bubbles(n, flat(v[k]).map((q) => q.key))}`, "Key")).join("") : ""}${((marks) => (n ? marks : opened(marks, top(plan.title, "For the teacher", { name: false }))))((got.saq.length ? saqKey(got.saq) : "") + (got.dbq.length ? dbqKey(got.dbq) : "") + (got.leq.length ? leqKey(got.leq) : ""))}</div>`;
  return { student: dress(sheets), key: dress(key), count: { mcq: n, saq: got.saq.length, leq: got.leq.length, dbq: got.dbq.length } };
}
