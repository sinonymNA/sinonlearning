// From the written units to the bank the site uses: plain fields, sources with their text, pictures and drawings.
// Pure: quotations, land and picture sizes come in from the build.
import { parseUnit, faults } from "./parse.mjs";
import { chartSvg, mapSvg } from "./draw.mjs";
import { UNITS } from "./course.mjs";

const list = (s) => (s ?? "").split(";;").map((x) => x.trim()).filter(Boolean);
const pair = (s) => { const i = s.indexOf("||"); return { text: s.slice(0, i).trim(), why: s.slice(i + 2).trim() }; };
const paras = (s) => (s ? s.split("¶").map((x) => x.trim()).filter(Boolean) : []);
const parted = (s) => { const m = /^A\.\s+([\s\S]*?)\s+B\.\s+([\s\S]*?)\s+C\.\s+([\s\S]*)$/.exec(s.trim()); if (!m) throw new Error(`a sample answer without A., B. and C.: ${s.slice(0, 60)}`); return [m[1], m[2], m[3]]; };

export function sourceOf(s, tools, say) {
  const out = { id: s.id, kind: s.kind, title: s.title, book: s.book };
  if (s.gloss) out.gloss = s.gloss.split(";").map((g) => { const i = g.indexOf(":"); return i < 0 ? null : [g.slice(0, i).trim(), g.slice(i + 1).trim()]; }).filter(Boolean);
  if (s.kind === "text") { out.text = tools.pulled[s.id]; if (!out.text) say(`${s.id}: the quotation has not been copied in`); }
  else if (s.kind === "practice") out.text = s.body;
  else if (s.kind === "table") { const rows = s.body.split("\n").map((r) => r.split("|").map((c) => c.trim())); out.head = rows[0]; out.rows = rows.slice(1); if (rows.some((r) => r.length !== rows[0].length)) say(`${s.id}: a row of the table has the wrong number of cells`); }
  else if (s.kind === "image") {
    const [alt, crop] = s.body.split("\n"), name = s.ref.replace(/^SI:/, "");
    out.alt = alt.trim(); const pic = tools.picture(name, crop ? crop.replace(/^crop\s+/, "").trim().split(/\s+/).map(Number) : null);
    if (!pic) say(`${s.id}: no picture ${name}`); else out.img = pic;
  } else {
    const spec = JSON.parse(s.body), key = s.id.replace(/\W/g, "_");
    if (s.kind === "chart") out.svg = chartSvg(spec, s.title, key);
    else { const m = mapSvg(spec, spec.box[2] - spec.box[0] > 120 ? tools.far : tools.near, s.title, key); out.svg = m.svg; if (m.missing.length) say(`${s.id}: no land called ${m.missing.join(", ")}`); }
  }
  return out;
}
export function buildBank(texts, tools) {
  const wrong = [], say = (x) => wrong.push(x), units = [];
  for (const [i, text] of texts.entries()) {
    const n = i + 1, u = parseUnit(text, n), topics = UNITS[i].topics.map((_, k) => `${n}.${k + 1}`), src = (s) => sourceOf(s, tools, say);
    faults(u, topics).forEach(say);
    units.push({
      unit: n,
      sets: u.sets.map((s) => ({ id: s.id, source: src(s.source), questions: s.questions.map((q, k) => ({ id: `${s.id}.${k + 1}`, ...q })) })),
      saq: u.saq.map((x) => { const weak = pair(x.fields.L); return { id: x.id, topics: x.topics, about: x.extra, source: x.docs[0] ? src(x.docs[0]) : null, parts: x.parts, full: parted(x.fields.S), weak: { text: parted(weak.text), why: weak.why } }; }),
      leq: u.leq.map((x) => ({ id: x.id, topics: x.topics, reason: x.extra, ask: x.fields.P, context: x.fields.C, thesis: x.fields.T, weak: pair(x.fields.N), evidence: list(x.fields.E), reasoning: x.fields.R, complex: x.fields.X, model: paras(x.fields.M) })),
      dbq: u.dbq.map((x) => ({ id: x.id, topics: x.topics, reason: x.extra.split(/\s+/)[0], short: /short/.test(x.extra), ask: x.fields.P, context: x.fields.C, thesis: x.fields.T, outside: list(x.fields.O), groups: x.fields.G, complex: x.fields.X, model: paras(x.fields.M), docs: x.docs.map((d) => ({ ...src(d), use: d.notes.H, who: d.notes.S })) })),
    });
  }
  return { units, wrong };
}
export const countOf = (units) => ({ mcq: units.reduce((a, u) => a + u.sets.reduce((b, s) => b + s.questions.length, 0), 0), sets: units.reduce((a, u) => a + u.sets.length, 0), saq: units.reduce((a, u) => a + u.saq.length, 0), leq: units.reduce((a, u) => a + u.leq.length, 0), dbq: units.reduce((a, u) => a + u.dbq.length, 0) });
