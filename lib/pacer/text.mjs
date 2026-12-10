// Turning loose text into paragraphs, and the rules for cleaning what a PDF gives us. Pure ESM.
/** Plain text or pasted text -> paragraphs. Blank lines separate paragraphs; single line breaks inside a paragraph are re-flowed; a line ending in a hyphen is rejoined. */
export function textToParas(text) {
  const t = String(text || "").replace(/\r\n?/g, "\n").replace(/­/g, ""), blocks = t.split(/\n\s*\n+/), out = [];
  for (const b of blocks) {
    const lines = b.split("\n").map((l) => l.trim()).filter(Boolean); if (!lines.length) continue; let s = "";
    for (const l of lines) { if (!s) s = l; else if (/[a-z]-$/.test(s) && /^[a-z]/.test(l)) s = s.slice(0, -1) + l; else s += " " + l; }
    s = s.replace(/\s+/g, " ").trim(); if (s) out.push({ text: s, kind: s.length < 70 && !/[.!?,;]$/.test(s) && lines.length === 1 ? "h" : "p" });
  }
  return out;
}
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const pct = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; };
const normKey = (s) => s.toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, " ").trim();
// the size most of a line's letters are set in (so one big drop cap does not make the whole line look like a heading)
function bodySize(items) {
  const sized = items.filter((i) => String(i.str).trim()); if (!sized.length) return 10;
  const total = sized.reduce((a, i) => a + String(i.str).trim().length, 0); let acc = 0;
  for (const i of [...sized].sort((a, b) => a.h - b.h)) { acc += String(i.str).trim().length; if (acc >= total / 2) return i.h; }
  return sized[0].h;
}
// words that start with A or I and are common enough that a drop cap + the rest of the word should be glued ("A" + "fter" -> "After")
const A_I_WORDS = new Set("a about above across act actually add afraid after afternoon again against age ago agree ahead air alarm all allow almost alone along already also although always am amazing among amount an and angry animal another answer any anyone anything anyway apart appear are area arm around arrive as ask asleep at attention away awful awake aware i idea if ignore imagine immediately important in inch inside instead interest interesting into invent is isn it its itself".split(" "));
/** Put the drop cap back on its word. "I" + "glared" -> "I glared"; "W" + "hat's" -> "What's"; "A" + "fter" -> "After". Only A and I can be one-letter words, so only they are checked against a word list. */
export function fixDropCap(text, cap) {
  const m = text.match(/^(\S+)(.*)$/s); if (!m) return text; const first = m[1], rest = m[2], letters = first.replace(/[^A-Za-z']/g, "");
  if (text.startsWith(cap)) { const after = text.slice(cap.length); const c = cap.toUpperCase(); if (c === "A" || c === "I") { const w = (cap + (after.match(/^[A-Za-z']*/)?.[0] || "")).toLowerCase(); if (!/^\s/.test(after) && !A_I_WORDS.has(w.replace(/'.*$/, ""))) return cap + " " + after; } return text; }
  const c = cap.toUpperCase(); if (c === "A" || c === "I") { const w = (cap + letters).toLowerCase().replace(/'.*$/, ""); if (!A_I_WORDS.has(w)) return cap + " " + text; }
  return cap + text;
}
/** pdf.js text items -> paragraphs. pages: [{ height, items: [{ str, x, y, h }] }] with y measured from the BOTTOM of the page (pdf.js convention).
 *  Rebuilds lines, drops running headers/footers and page numbers, rejoins hyphenated words, splits paragraphs by spacing, marks big lines as headings, and joins paragraphs that run across a page break. */
export function pagesToParas(pages) {
  const perPage = pages.map((pg) => {
    const items = pg.items.filter((it) => String(it.str).trim() !== "" || it.gap).sort((a, b) => b.y - a.y || a.x - b.x), lines = [];
    for (const it of items) { const L = lines.find((l) => Math.abs(l.y - it.y) <= Math.max(2, it.h * 0.45)); if (L) L.items.push(it); else lines.push({ y: it.y, items: [it] }); }
    return lines.map((l) => {
      l.items.sort((a, b) => a.x - b.x);
      const h = bodySize(l.items); let s = "", prevEnd = null, cap = "", afterCap = false;
      l.items.forEach((it, n) => {
        const w = it.w ?? it.str.length * it.h * 0.5, t = String(it.str).trim();
        // a lone big capital at the start of a line is a drop cap: it belongs to the word that follows
        if (n === 0 && t.length === 1 && /[A-Za-z]/.test(t) && it.h > h * 1.3) cap = t;
        else if (n > 0 && prevEnd !== null && it.x - prevEnd > it.h * 0.18 && !s.endsWith(" ") && !it.str.startsWith(" ") && !(afterCap && cap)) s += " ";
        afterCap = n === 0 && !!cap; s += it.str; prevEnd = it.x + w;
      });
      let text = s.replace(/\s+/g, " ").trim(); if (cap) text = fixDropCap(text, cap);
      return { text, y: l.y, x: l.items[0].x, h, end: prevEnd ?? 0, height: pg.height };
    }).filter((l) => l.text);
  });
  // running headers and footers: the same text (digits ignored) in the top or bottom band of many pages
  const zone = (l) => (l.y > l.height * 0.9 ? "top" : l.y < l.height * 0.1 ? "bottom" : ""), seen = new Map();
  perPage.forEach((lines) => { for (const k of new Set(lines.filter(zone).map((l) => zone(l) + normKey(l.text)))) seen.set(k, (seen.get(k) || 0) + 1); });
  const minRepeat = Math.max(3, Math.ceil(pages.length * 0.4)), pageNum = /^(page\s*)?[-–—]?\s*\d{1,4}\s*[-–—]?(\s*(of|\/)\s*\d{1,4})?$/i;
  const kept = perPage.map((lines) => lines.filter((l) => { const z = zone(l); if (!z) return true; if (pageNum.test(l.text)) return false; return !(pages.length >= 3 && (seen.get(z + normKey(l.text)) || 0) >= minRepeat); }));
  const bodyH = median(kept.flat().map((l) => l.h)) || 10, paras = [];
  let pendingCross = null;
  kept.forEach((lines, pageIdx) => {
    if (!lines.length) return; const left = pct(lines.map((l) => l.x), 0.15), gaps = []; for (let i = 1; i < lines.length; i++) gaps.push(lines[i - 1].y - lines[i].y); const gap = median(gaps) || bodyH * 1.3, maxEnd = Math.max(...lines.map((l) => l.end));
    let cur = null; const flush = () => { if (cur && cur.text) paras.push(cur); cur = null; };
    lines.forEach((l, i) => {
      const head = l.h > bodyH * 1.22 && l.text.length < 120, prev = lines[i - 1], bigGap = prev && prev.y - l.y > gap * 1.45, indent = prev && l.x > left + bodyH * 1.1 && /[.!?”"']$/.test(prev.text), shortPrev = prev && prev.end < maxEnd * 0.62 && /[.!?”"']$/.test(prev.text);
      if (head) { flush(); paras.push({ text: l.text, kind: "h", pg: pageIdx }); return; }
      if (!cur || bigGap || indent || shortPrev) { flush(); cur = { text: l.text, kind: "p", pg: pageIdx }; if (i === 0 && pendingCross && /^[a-z]/.test(l.text)) { cur = pendingCross; cur.text = /[a-z]-$/.test(cur.text) ? cur.text.slice(0, -1) + l.text : cur.text + " " + l.text; pendingCross = null; paras.pop?.(); } return; }
      cur.text = /[a-z]-$/.test(cur.text) && /^[a-z]/.test(l.text) ? cur.text.slice(0, -1) + l.text : cur.text + " " + l.text;
    });
    flush(); const last = paras[paras.length - 1]; pendingCross = last && last.kind === "p" && !/[.!?”"')\]]$/.test(last.text) ? last : null;
  });
  return paras.map(({ text, kind, pg }) => ({ text, kind, pg }));
}
