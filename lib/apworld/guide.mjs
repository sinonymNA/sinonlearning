// Reads the written study guides (guides/u1.mjs to u9.mjs) into plain data. Pure and public: no questions from the bank in here.
import { UNITS, topicName } from "./course.mjs";
import u1 from "./guides/u1.mjs"; import u2 from "./guides/u2.mjs"; import u3 from "./guides/u3.mjs";
import u4 from "./guides/u4.mjs"; import u5 from "./guides/u5.mjs"; import u6 from "./guides/u6.mjs";
import u7 from "./guides/u7.mjs"; import u8 from "./guides/u8.mjs"; import u9 from "./guides/u9.mjs";

const cut = (s, by) => { const i = s.indexOf(by); if (i < 0) throw new Error(`"${by}" is missing in: ${s.slice(0, 70)}`); return [s.slice(0, i).trim(), s.slice(i + by.length).trim()]; };

export function parseGuide(text, unit) {
  const g = { unit, big: "", years: [], tables: [], wrong: [], ask: [], topics: [] };
  let t = null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("## ")) { t = { id: line.slice(3).trim(), ask: "", tell: [], terms: [], facts: [], watch: "", quick: null }; g.topics.push(t); continue; }
    const [kind, rest] = cut(line, ":");
    if (kind === "BIG") g.big = rest;
    else if (kind === "YEAR") { const [when, what] = cut(rest, "|"); g.years.push({ when, what }); }
    else if (kind === "TABLE") { const [title, ...head] = rest.split("|").map((x) => x.trim()); g.tables.push({ title, head, rows: [] }); }
    else if (kind === "ROW") g.tables.at(-1).rows.push(rest.split("|").map((x) => x.trim()));
    else if (kind === "WRONG") { const [no, yes] = cut(rest, "||"); g.wrong.push({ no, yes }); }
    else if (kind === "ASK") g.ask.push(rest);
    else if (kind === "Q") t.ask = rest;
    else if (kind === "TELL") t.tell.push(rest);
    else if (kind === "TERM") { const [word, more] = cut(rest, "="), [meaning, why] = cut(more, "~"); t.terms.push({ word, meaning, why }); }
    else if (kind === "FACT") t.facts.push(rest);
    else if (kind === "WATCH") t.watch = rest;
    else if (kind === "TRY") { const [ask, answer] = cut(rest, "||"); t.quick = { ask, answer }; }
    else throw new Error(`Unknown line in the guide for Unit ${unit}: ${line.slice(0, 70)}`);
  }
  return g;
}
export const GUIDES = [u1, u2, u3, u4, u5, u6, u7, u8, u9].map((text, i) => parseGuide(text, i + 1));
export const guideOf = (unit) => GUIDES[unit - 1] ?? null;
export function topicOf(id) {
  const unit = Number(String(id).split(".")[0]), topic = guideOf(unit)?.topics.find((t) => t.id === id);
  return topic ? { ...topic, unit, name: topicName(id), unitName: UNITS[unit - 1].name } : null;
}
// What is missing or uneven in the guides. The test expects an empty list.
export function guideFaults() {
  const out = [];
  GUIDES.forEach((g, i) => {
    const want = UNITS[i].topics.map((_, k) => `${i + 1}.${k + 1}`), have = g.topics.map((t) => t.id);
    if (want.join() !== have.join()) out.push(`Unit ${i + 1}: topics are ${have.join(" ")}`);
    if (!g.big || g.years.length < 8 || g.wrong.length < 4 || g.ask.length < 3 || !g.tables.length) out.push(`Unit ${i + 1}: something is missing at the top`);
    for (const tb of g.tables) for (const r of tb.rows) if (r.length !== tb.head.length) out.push(`Unit ${i + 1}: "${tb.title}" has a row with ${r.length} cells, not ${tb.head.length}`);
    for (const t of g.topics) if (!t.ask || t.tell.length < 2 || t.terms.length < 5 || t.facts.length < 2 || !t.watch || !t.quick?.answer) out.push(`${t.id}: something is missing`);
  });
  return out;
}
