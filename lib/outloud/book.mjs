// The book as plain data: chapters that are written, scenes that have been talked, cards with questions waiting, and notes. Pure: ids and times are passed in.
import { count } from "./tidy.mjs";
export const LIMITS = { bytes: 12e6, chapters: 400, text: 600000, scenes: 1500, answers: 120, books: 20 };
export const emptyBook = (id, title, at) => ({ id, title, at, goal: 80000, people: [], chapters: [], scenes: [], cards: [], notes: [], log: [], gone: [] });
const str = (v, n) => (typeof v === "string" ? v.replace(/\u0000/g, "").slice(0, n) : ""), num = (v, a, b, d) => (Number.isFinite(+v) && v !== null ? Math.min(b, Math.max(a, +v)) : d), arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
const ID = /^[a-z0-9]{4,24}$/, items = (v, n, make) => arr(v, n).filter((x) => x && ID.test(x.id)).map((x) => ({ id: x.id, at: num(x.at, 0, 9e15, 0), ...make(x) }));
const asks = (v) => arr(v, 40).map((q) => ({ q: str(q?.q, 600).trim(), nudge: str(q?.nudge, 400).trim() })).filter((q) => q.q);
/** Rebuild a book from anywhere (a file, the account, an old version). Unknown things are dropped; null when it is not a book. */
export function cleanBook(j) {
  if (!j || typeof j !== "object" || !ID.test(j.id) || !str(j.title, 200).trim()) return null;
  return {
    id: j.id, title: str(j.title, 200).trim(), at: num(j.at, 0, 9e15, 0), goal: Math.round(num(j.goal, 1000, 1e6, 80000)),
    people: arr(j.people, 80).map((p) => ({ name: str(p?.name, 60).trim(), also: str(p?.also, 200).trim() })).filter((p) => p.name),
    chapters: items(j.chapters, LIMITS.chapters, (c) => ({ title: str(c.title, 200), text: str(c.text, LIMITS.text), marks: arr(c.marks, 200).map((m) => str(m, 160)).filter(Boolean) })),
    scenes: items(j.scenes, LIMITS.scenes, (s) => ({ title: str(s.title, 200), kind: ["scene", "talk", "find"].includes(s.kind) ? s.kind : "scene", who: str(s.who, 60), made: num(s.made, 0, 9e15, 0), text: typeof s.text === "string" ? str(s.text, LIMITS.text) : null, placed: ID.test(s.placed) ? s.placed : null,
      answers: arr(s.answers, LIMITS.answers).filter((a) => a && ID.test(a.id)).map((a) => ({ id: a.id, q: str(a.q, 600), raw: str(a.raw, 60000), text: str(a.text, 60000), seconds: num(a.seconds, 0, 7200, 0), state: ["wait", "done", "none"].includes(a.state) ? a.state : "done" })) })),
    cards: items(j.cards, 200, (c) => ({ title: str(c.title, 200), kind: ["scene", "talk", "find"].includes(c.kind) ? c.kind : "scene", who: str(c.who, 60), questions: asks(c.questions) })),
    notes: items(j.notes, 1000, (n) => ({ text: str(n.text, 5000) })).filter((n) => n.text),
    log: arr(j.log, 2000).map((l) => ({ t: num(l?.t, 0, 9e15, 0), words: Math.round(num(l?.words, 0, 1e6, 0)), seconds: Math.round(num(l?.seconds, 0, 1e6, 0)) })).filter((l) => l.t), gone: arr(j.gone, 5000).filter((g) => ID.test(g)),
  };
}
const HEAD = /^\s*(?:#{1,3}\s*)?((?:chapter|part)\b.{0,60}|prologue|epilogue|\d{1,3}|[IVXL]{1,6})\s*[.:]?\s*$/i;
/** A pasted manuscript as chapters. A line that is only a number, "Chapter 3" or "Prologue" starts one. */
export function split(text) {
  const lines = String(text).replace(/\r\n?/g, "\n").replace(/[\u200b\ufeff]/g, "").split("\n"), out = []; let title = "", body = [];
  const push = () => { const t = body.join("\n").replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n\n").trim(); if (t) out.push({ title, text: t }); body = []; };
  const loose = lines.filter((l) => l.trim()).length > 6 && !/\n\s*\n/.test(text.replace(/\r/g, "")); // one line, one paragraph
  for (const l of lines) { const m = HEAD.exec(l); if (m && l.trim()) { push(); title = /^\d+$|^[IVXL]+$/i.test(m[1]) ? `Chapter ${m[1]}` : m[1].trim(); } else body.push(l + (loose ? "\n" : "")); } push();
  if (out.length > 1 && !out[0].title && count(out[0].text) < 25) return { title: out[0].text.split("\n")[0].trim(), chapters: out.slice(1) }; // a title page
  return { title: "", chapters: out.map((c, i) => ({ ...c, title: c.title || (i ? `Chapter ${i + 1}` : out.length > 1 ? "Opening" : "Chapter 1") })) };
}
export const wordsOf = (b) => b.chapters.reduce((n, c) => n + count(c.text), 0);
export const roughText = (s) => s.text ?? s.answers.map((a) => a.text.trim()).filter(Boolean).join("\n\n");
export const roughWords = (b) => b.scenes.filter((s) => s.kind === "scene" && !s.placed).reduce((n, s) => n + count(roughText(s)), 0);
/** The end of what is written, to hear before starting: whole paragraphs, not many words. */
export function lastLines(text, most = 60) { const ps = String(text ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean), out = []; let n = 0; for (const p of ps.reverse()) { const w = count(p); if (out.length && n + w > most) break; out.unshift(w > most * 1.6 ? p.split(/(?<=[.!?…]["”]?)\s+/).slice(-3).join(" ") : p); n += w; if (n >= most) break; } return out.join("\n\n"); }
/** Names that keep turning up, offered to the writer and never added by themselves. */
export function namesIn(text, most = 14) {
  const n = new Map(), skip = new Set("I The A An And But So If In On At He She It We They You My His Her Our Their This That These Those There Then When Where What Who Why How Not No Yes As Of For From With To Just Now Maybe Well Oh Hey Okay Even Every Everyone Everybody Someone Some All Most One Two Three Next Last After Before While Because Instead Still Once Here Hello Sheriff Mayor Miss Mister Mr Mrs Ms Dr God Mom Dad Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December English American States United University College City Project Lake Town Hall Is Was Are Were Do Did Does Have Has Had Can Could Will Would Should Let Looks Anyway Anyways Thank Thanks Tonight Today People Live Good Take".split(" "));
  for (const m of String(text).matchAll(/(?<=[\p{Ll},;”"’'] )(\p{Lu}\p{Ll}{2,})\b/gu)) if (!skip.has(m[1])) n.set(m[1], (n.get(m[1]) ?? 0) + 1);
  return [...n].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, most).map(([w]) => w);
}
/** Two devices, one book. Each chapter, scene, card and note is taken from whoever changed it last; a chapter changed on both since they last met is kept twice, because writing is never thrown away. */
export function merge(mine, other, since, idOf) {
  const a = mine.at >= other.at ? mine : other, b = a === mine ? other : mine, gone = [...new Set([...a.gone, ...b.gone])], dead = new Set(gone), out = { ...a, gone };
  for (const k of ["chapters", "scenes", "cards", "notes"]) {
    const theirs = new Map(b[k].map((x) => [x.id, x])), list = [];
    for (const x of a[k]) { const y = theirs.get(x.id); theirs.delete(x.id); if (dead.has(x.id)) continue; const [win, lose] = !y || x.at >= y.at ? [x, y] : [y, x]; list.push(win);
      if (k === "chapters" && lose && lose.at > since && win.at > since && lose.text.trim() && lose.text !== win.text && !win.text.includes(lose.text.trim())) list.push({ ...lose, id: idOf(), title: `${lose.title} (from your other device)` }); }
    b[k].forEach((x, i) => { if (!theirs.has(x.id) || dead.has(x.id)) return; const before = b[k][i - 1], at = before ? list.findIndex((y) => y.id === before.id) + 1 : 0; if (at) list.splice(at, 0, x); else list.push(x); });
    out[k] = list;
  }
  out.log = [...new Map([...b.log, ...a.log].map((l) => [l.t, l])).values()].sort((x, y) => x.t - y.t);
  out.people = [...a.people, ...b.people.filter((p) => !a.people.some((q) => q.name.toLowerCase() === p.name.toLowerCase()))]; out.at = Math.max(a.at, b.at); return out;
}
export const plainText = (b) => [b.title, ...b.chapters.map((c) => `${c.title}\n\n${c.text}`)].join("\n\n\n") + "\n";

const x = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
/** A Word file in the usual manuscript form: Times 12, double spaced, each chapter on a new page. Opens in Google Docs. JSZip is passed in. */
export function docx(b, JSZip) {
  const z = new JSZip(), p = (t, style) => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${t.split("\n").map((l, i) => `<w:r>${i ? "<w:br/>" : ""}<w:t xml:space="preserve">${x(l)}</w:t></w:r>`).join("")}</w:p>`;
  const body = p(b.title, "Title") + b.chapters.map((c) => p(c.title, "Heading1") + c.text.split(/\n{2,}/).filter((t) => t.trim()).map((t) => p(t.trim(), "Normal")).join("")).join(""), NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  z.file("[Content_Types].xml", `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`);
  z.file("_rels/.rels", `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  z.file("word/_rels/document.xml.rels", `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  const F = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>', st = (id, name, ppr, rpr) => `<w:style w:type="paragraph" ${id === "Normal" ? 'w:default="1" ' : ""}w:styleId="${id}"><w:name w:val="${name}"/><w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${F}${rpr}</w:rPr></w:style>`;
  z.file("word/styles.xml", `${H}<w:styles ${NS}>${st("Normal", "Normal", '<w:spacing w:line="480" w:lineRule="auto"/><w:ind w:firstLine="720"/>', '<w:sz w:val="24"/>')}${st("Title", "Title", '<w:spacing w:before="4800" w:line="480" w:lineRule="auto"/><w:jc w:val="center"/>', '<w:b/><w:sz w:val="40"/>')}${st("Heading1", "heading 1", '<w:keepNext/><w:pageBreakBefore/><w:spacing w:before="1440" w:after="480"/><w:jc w:val="center"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="28"/>')}</w:styles>`);
  z.file("word/document.xml", `${H}<w:document ${NS}><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`); return z;
}
/** The words of a Word file, a paragraph at a time. JSZip is passed in. */
export async function readDocx(data, JSZip) {
  const z = await JSZip.loadAsync(data), f = z.file("word/document.xml"); if (!f) throw new Error("That is not a Word file.");
  const un = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(x?)([0-9a-f]+);/gi, (_, h, n) => String.fromCodePoint(parseInt(n, h ? 16 : 10))).replace(/&amp;/g, "&");
  return [...(await f.async("string")).replace(/<w:del\b[\s\S]*?<\/w:del>/g, "").matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => un(m[0].replace(/<w:pPr>[\s\S]*?<\/w:pPr>/, "").replace(/<w:tab\/>/g, " ").replace(/<w:br[^>]*\/>/g, "\n").replace(/<w:(?:instrText|delText)[^>]*>[\s\S]*?<\/w:\w+>/g, "").replace(/<[^>]+>/g, "")).trim()).filter(Boolean).join("\n\n");
}
