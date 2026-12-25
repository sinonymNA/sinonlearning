// The written form of the bank, and how it is read. One text file per unit.
//
//   @@ id | kind | who, what, when | book | where the text is (W:title, G:number, or -)
//   << first words ... last words      a piece copied from the real text by the build
//   (or plain lines: a passage written for practice, a table, a picture or a map)
//   ^^ hard word: what it means; next word: what it means
//   ?? 1.1 CLM The question
//   + right answer || why it is right
//   - wrong answer || why it is wrong        (three of these)
//
//   == SAQ id | 1.1 1.2 | kind      then an optional @@ stimulus, then
//   A. part / a> points that earn it, separated by ;; / S: a full answer / L: an answer that falls short || why
//   == LEQ id | 1.1 1.2 | CAUS
//   P: C: T: N: E: R: X: and sometimes M: (paragraphs separated by ¶)
//   == DBQ id | 3.1 3.2 | CCOT      P: C: T: O: G: X: M: and six or seven @@ documents, each with H: how to use it and S: why its author matters
//   A picture, or a map made at the time, is SI:id (Smithsonian) or MET:number (Met); its lines are what it shows in words and, if wanted, crop left top width height (0 to 1; a fifth number makes a dark scan lighter)
export const KINDS = ["text", "practice", "image", "map", "table", "chart"];
const LETTER = /^([A-C])\.\s+(.*)$/;

function source(line, at) {
  const [id, kind, title, book, ref] = line.slice(2).split("|").map((s) => s.trim());
  if (!id || !KINDS.includes(kind) || !title) throw new Error(`line ${at}: a source needs an id, a kind and a title: ${line}`);
  return { id, kind, title, book: book && book !== "-" ? book : "", ref: ref && ref !== "-" ? ref : "", pulls: [], body: [], notes: {} };
}
const two = (s, at) => { const i = s.indexOf("||"); if (i < 0) throw new Error(`line ${at}: no reason given: ${s}`); return [s.slice(0, i).trim(), s.slice(i + 2).trim()]; };

export function parseUnit(text, unit) {
  const out = { unit, sets: [], saq: [], leq: [], dbq: [] };
  let src = null, q = null, item = null, field = null, set = null;
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i], l = raw.trim(), at = i + 1;
    if (l.startsWith("#!")) continue; // a note to the writer
    if (l.startsWith("==")) {
      const [head, topics, extra] = l.slice(2).split("|").map((s) => s.trim()), [type, id] = head.split(/\s+/);
      item = { type, id, topics: topics.split(/\s+/), extra: extra ?? "", parts: [], fields: {}, docs: [] }; src = q = set = null; field = null;
      ({ SAQ: out.saq, LEQ: out.leq, DBQ: out.dbq })[type].push(item);
      continue;
    }
    if (l.startsWith("@@")) {
      src = source(l, at); q = null; field = null;
      if (item) item.docs.push(src); else { set = { ...{ id: src.id }, source: src, questions: [] }; out.sets.push(set); }
      continue;
    }
    if (l.startsWith("<<")) { if (!src) throw new Error(`line ${at}: a quotation without a source`); src.pulls.push(l.slice(2).trim()); continue; }
    if (l.startsWith("??")) {
      const m = /^\?\?\s+([\d.,]+)\s+([A-Z]{3})\s+(.*)$/.exec(l); if (!m || !set) throw new Error(`line ${at}: a question needs a topic, a skill and a source: ${l}`);
      q = { topic: m[1], skill: m[2], stem: m[3], right: null, wrong: [] }; set.questions.push(q); src = null; continue;
    }
    if (q && /^[+-]\s/.test(l)) { const [text, why] = two(l.slice(1), at); if (l[0] === "+") q.right = { text, why }; else q.wrong.push({ text, why }); continue; }
    if (item) {
      const part = LETTER.exec(l), f = /^([a-zA-Z])(:|>)\s*(.*)$/.exec(l);
      if (item.type === "SAQ" && part) { item.parts.push({ letter: part[1], ask: part[2], earns: [] }); src = null; field = null; continue; }
      if (f && f[2] === ">" && item.type === "SAQ") { const p = item.parts.find((x) => x.letter === f[1].toUpperCase()); if (!p) throw new Error(`line ${at}: no part ${f[1]}`); p.earns = f[3].split(";;").map((s) => s.trim()).filter(Boolean); continue; }
      if (f && f[2] === ":") {
        if (item.type === "DBQ" && src && (f[1] === "H" || f[1] === "S")) { src.notes[f[1]] = f[3]; field = null; continue; }
        item.fields[f[1]] = f[3]; field = f[1]; src = null; continue;
      }
      if (field && l) { item.fields[field] += " " + l; continue; }
    }
    if (src && l.startsWith("^^")) { src.gloss = l.slice(2).trim(); continue; } // hard words, explained under the source
    if (src) { src.body.push(raw.trimEnd()); continue; }
    if (l) throw new Error(`line ${at}: not understood: ${l.slice(0, 80)}`);
  }
  const tidy = (s) => { s.body = s.body.join("\n").trim(); };
  out.sets.forEach((s) => tidy(s.source)); [...out.saq, ...out.dbq, ...out.leq].forEach((x) => x.docs.forEach(tidy));
  return out;
}

// What is wrong with a unit, in words. An empty list is what a unit needs to be let in.
export function faults(u, topics) {
  const bad = [], ids = new Set(), stems = new Set();
  const once = (id) => { if (ids.has(id)) bad.push(`${id}: used twice`); ids.add(id); };
  const seen = (s, where) => { if (!s.body && !s.pulls.length) bad.push(`${where}: the source is empty`); if (s.kind === "text" && !s.ref) bad.push(`${where}: a real source needs a place it was copied from`); if (s.kind === "practice" && !/written for (this|practice)/i.test(s.title)) bad.push(`${where}: say that it was written for practice`); };
  for (const s of u.sets) {
    once(s.id); seen(s.source, s.id);
    if (s.questions.length < 3 || s.questions.length > 4) bad.push(`${s.id}: ${s.questions.length} questions`);
    s.questions.forEach((q, i) => {
      const w = `${s.id} q${i + 1}`, all = [q.right, ...q.wrong].filter(Boolean).map((x) => x.text);
      if (!q.right || q.wrong.length !== 3) bad.push(`${w}: needs one right and three wrong answers`);
      if (new Set(all.map((x) => x.toLowerCase())).size !== all.length) bad.push(`${w}: two answers are the same`);
      if (!topics.includes(q.topic)) bad.push(`${w}: no topic ${q.topic}`);
      if (stems.has(q.stem + all[0])) bad.push(`${w}: asked before`); stems.add(q.stem + all[0]);
      if (/\b(all|none) of the above\b/i.test(all.join(" "))) bad.push(`${w}: all or none of the above`);
      [q.right, ...q.wrong].forEach((x) => { if (x && x.why.length < 12) bad.push(`${w}: a reason is missing`); });
    });
  }
  for (const x of u.saq) { once(x.id); x.docs.forEach((d) => seen(d, x.id)); if (x.parts.length !== 3 || x.parts.some((p) => p.earns.length < 2)) bad.push(`${x.id}: three parts, each with two or more ways to earn it`); if (!x.fields.S || !x.fields.L?.includes("||")) bad.push(`${x.id}: sample answers`); if (x.topics.some((t) => !topics.includes(t))) bad.push(`${x.id}: topic`); }
  for (const x of u.leq) { once(x.id); for (const k of "PCTNERX") if (!x.fields[k]) bad.push(`${x.id}: ${k} is missing`); if ((x.fields.E ?? "").split(";;").length < 5) bad.push(`${x.id}: needs five pieces of evidence`); if (!["CAUS", "COMP", "CCOT"].includes(x.extra)) bad.push(`${x.id}: reasoning`); if (x.topics.some((t) => !topics.includes(t))) bad.push(`${x.id}: topic`); }
  for (const x of u.dbq) { once(x.id); for (const k of "PCTOGXM") if (!x.fields[k]) bad.push(`${x.id}: ${k} is missing`); x.docs.forEach((d, i) => { seen(d, `${x.id} doc ${i + 1}`); if (!d.notes.H || !d.notes.S) bad.push(`${x.id} doc ${i + 1}: notes`); }); if (x.docs.length < 6 || x.docs.length > 7) bad.push(`${x.id}: ${x.docs.length} documents instead of six or seven`); if (x.docs.every((d) => d.kind === "text")) bad.push(`${x.id}: needs a picture, a map, a chart or a table`); }
  return bad;
}
// A student who always picks the longest answer should do no better than one who guesses.
export function longest(u) { const qs = u.sets.flatMap((s) => s.questions); return qs.filter((q) => q.wrong.every((w) => w.text.length < q.right.text.length)).length / Math.max(1, qs.length); }
