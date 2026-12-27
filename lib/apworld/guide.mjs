// Reads the written study guides (guides/u1.mjs to u9.mjs) into plain data. Pure and public: no questions from the bank in here.
import { UNITS, topicName } from "./course.mjs";
import { dice, shuffled } from "./packet.mjs";
import u1 from "./guides/u1.mjs"; import u2 from "./guides/u2.mjs"; import u3 from "./guides/u3.mjs";
import u4 from "./guides/u4.mjs"; import u5 from "./guides/u5.mjs"; import u6 from "./guides/u6.mjs";
import u7 from "./guides/u7.mjs"; import u8 from "./guides/u8.mjs"; import u9 from "./guides/u9.mjs";

const cut = (s, by) => { const i = s.indexOf(by); if (i < 0) throw new Error(`"${by}" is missing in: ${s.slice(0, 70)}`); return [s.slice(0, i).trim(), s.slice(i + by.length).trim()]; };
const cells = (s, by = "|") => s.split(by).map((x) => x.trim());

// A topic: Q the question of the page. OPEN the first words, which set the scene for somebody who knows nothing yet. SHORT the answer to Q in two sentences. *Stars* mark a new word at the place where it is explained. PIC caption || what to look for (the picture itself is in pictures.txt). H heading | paragraph. MAP or CHART (with BAR lines). TIME date | what. TERM word = meaning ~ why it matters.
// SORT a table for thinking, with ROW lines. FACT, WATCH. MC question || right || wrong || wrong || wrong || why. SL what the short-answer question is about. SA part || an answer that earns the point.
export function parseGuide(text, unit) {
  const g = { unit, big: "", years: [], tables: [], wrong: [], ask: [], topics: [] };
  let t = null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## ")) { t = { id: line.slice(3).trim(), ask: "", open: "", short: "", pic: null, tell: [], art: null, times: [], terms: [], sort: null, facts: [], watch: "", mc: [], sa: { lead: "", parts: [] } }; g.topics.push(t); continue; }
    const [kind, rest] = cut(line, ":");
    if (kind === "BIG") g.big = rest;
    else if (kind === "YEAR") { const [when, what] = cut(rest, "|"); g.years.push({ when, what }); }
    else if (kind === "TABLE") { const [title, ...head] = cells(rest); g.tables.push({ title, head, rows: [] }); }
    else if (kind === "ROW") (t ? t.sort : g.tables.at(-1)).rows.push(cells(rest));
    else if (kind === "WRONG") { const [no, yes] = cut(rest, "||"); g.wrong.push({ no, yes }); }
    else if (kind === "ASK") g.ask.push(rest);
    else if (kind === "Q") t.ask = rest;
    else if (kind === "OPEN") t.open = rest;
    else if (kind === "SHORT") t.short = rest;
    else if (kind === "PIC") { const [caption, look] = cut(rest, "||"); t.pic = { caption, look }; }
    else if (kind === "H") { const [head, text] = cut(rest, "|"); t.tell.push({ head, text }); }
    else if (kind === "MAP") { const [title, spec] = cut(rest, "|"); t.art = { kind: "map", title, spec }; }
    else if (kind === "CHART") { const [title, unit, max, from] = cells(rest); t.art = { kind: "chart", title, unit, max: +max, from, bars: [] }; }
    else if (kind === "BAR") { const [label, v, hot] = cells(rest); t.art.bars.push([label, +v, !!hot]); }
    else if (kind === "TIME") { const [when, what] = cut(rest, "|"); t.times.push({ when, what }); }
    else if (kind === "TERM") { const [word, more] = cut(rest, "="), [meaning, why] = cut(more, "~"); t.terms.push({ word, meaning, why }); }
    else if (kind === "SORT") { const [title, ...head] = cells(rest); t.sort = { title, head, rows: [] }; }
    else if (kind === "FACT") t.facts.push(rest);
    else if (kind === "WATCH") t.watch = rest;
    else if (kind === "MC") { const [stem, right, w1, w2, w3, why] = cells(rest, "||"); if (!why) throw new Error(`${t.id}: a question without its reason: ${stem}`); t.mc.push({ stem, right, wrong: [w1, w2, w3], why }); }
    else if (kind === "SL") t.sa.lead = rest;
    else if (kind === "SA") { const [ask, answer] = cut(rest, "||"); t.sa.parts.push({ ask, answer }); }
    else throw new Error(`Unknown line in the guide for Unit ${unit}: ${line.slice(0, 70)}`);
  }
  // The letters come from the topic's own name, so that the page, the paper and the answers always agree.
  for (const x of g.topics) { const r = dice(`guide:${x.id}`), at = shuffled([0, 1, 2, 3], r); x.mc = x.mc.map((q, i) => { const others = shuffled(q.wrong, r), place = at[i % 4]; others.splice(place, 0, q.right); return { stem: q.stem, choices: others, right: place, why: q.why }; }); }
  return g;
}
export const GUIDES = [u1, u2, u3, u4, u5, u6, u7, u8, u9].map((text, i) => parseGuide(text, i + 1));
export const guideOf = (unit) => GUIDES[unit - 1] ?? null;
export function topicOf(id) {
  const unit = Number(String(id).split(".")[0]), topic = guideOf(unit)?.topics.find((t) => t.id === id);
  return topic ? { ...topic, unit, name: topicName(id), unitName: UNITS[unit - 1].name } : null;
}
// What is missing or uneven in the guides. The test expects an empty list.
export function guideFaults(guides = GUIDES) {
  const out = [];
  guides.forEach((g) => {
    const want = UNITS[g.unit - 1].topics.map((_, k) => `${g.unit}.${k + 1}`), have = g.topics.map((t) => t.id);
    if (want.join() !== have.join()) out.push(`Unit ${g.unit}: topics are ${have.join(" ")}`);
    if (!g.big || g.years.length < 8 || g.wrong.length < 4 || g.ask.length < 3 || !g.tables.length) out.push(`Unit ${g.unit}: something is missing at the top`);
    for (const tb of [...g.tables, ...g.topics.map((t) => t.sort).filter(Boolean)]) for (const r of tb.rows) if (r.length !== tb.head.length) out.push(`Unit ${g.unit}: "${tb.title}" has a row with ${r.length} cells, not ${tb.head.length}`);
    for (const t of g.topics) {
      const need = { "a question": t.ask, "an opening": t.open, "a short answer to its question": t.short, "a picture": t.pic?.look, "three parts to the story": t.tell.length === 3, "a map or chart": t.art, "four dates": t.times.length >= 4, "six terms": t.terms.length >= 6, "a table": t.sort?.rows.length >= 3, "three facts": t.facts.length >= 3, "a warning": t.watch, "four questions": t.mc.length === 4, "a short-answer question": t.sa.lead && t.sa.parts.length === 3 };
      for (const [k, v] of Object.entries(need)) if (!v) out.push(`${t.id}: without ${k}`);
      for (const q of t.mc) if (new Set(q.choices.map((c) => c.toLowerCase())).size !== 4) out.push(`${t.id}: two answers alike in "${q.stem}"`);
    }
  });
  return out;
}
