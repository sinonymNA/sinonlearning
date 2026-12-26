// From talking to writing, by fixed rules. Nothing here ever adds a word: it takes out ums, obeys "scratch that" and "new paragraph", and spells the names in the book. The words as they were heard are always kept as well.
export const wordsIn = (t) => (String(t ?? "").match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu) ?? []);
export const count = (t) => wordsIn(t).length;
const ALIKE = [["sean", "shawn", "shaun"], ["isaiah", "isiah", "izaiah"], ["polly", "pollie", "paulie"], ["cathy", "kathy", "cathie"], ["sara", "sarah"], ["jon", "john"], ["steven", "stephen"], ["jeff", "geoff"], ["brian", "bryan"], ["erik", "eric"], ["alan", "allen"], ["katherine", "catherine", "kathryn"], ["lara", "laura"], ["marc", "mark"], ["nick", "nic"], ["ann", "anne"], ["teresa", "theresa"], ["philip", "phillip"], ["hailey", "haley", "hayley"], ["caitlin", "kaitlyn"], ["derek", "derrick"], ["louis", "lewis"], ["jesse", "jessie"]];
const flat = (w) => w.toLowerCase().replace(/(.)\1+/g, "$1");
/** Spell names as the book does. Only a word with a capital, only a sound-alike, and never a name that is in the book itself. `also` is what the listener tends to hear. */
export function named(text, people = []) {
  const own = new Map(); for (const p of people) for (const w of wordsIn(p.name)) own.set(w.toLowerCase(), w);
  const to = new Map(); for (const [low, w] of own) { for (const g of ALIKE) if (g.includes(low)) for (const x of g) if (!own.has(x)) to.set(x, w); }
  for (const p of people) for (const a of String(p.also ?? "").split(",")) { const k = a.trim().toLowerCase(); if (k && !own.has(k)) to.set(k, p.name); }
  let out = text.replace(/\b\p{Lu}[\p{L}]+/gu, (w) => { const low = w.toLowerCase(); if (own.has(low)) return w; if (to.has(low)) return to.get(low); for (const [k, v] of own) if (k.length > 3 && flat(k) === flat(low)) return v; return w; });
  for (const [k, v] of to) if (k.includes(" ")) out = out.replace(new RegExp(`\\b${k.replace(/[^\p{L}\p{N} ]/gu, "")}\\b`, "giu"), v);
  return out;
}
const UM = "u+m+|u+h+m*|e+r+m*|h+m+|m+h+m+";
const STUTTER = "the|a|an|I|and|to|he|she|it|my|was|in|of|we|they|but|so|his|her|at|on|is|I'm|he's|she's|it's|you|with|for|just|like|then|there";
export function tidy(text, people = []) {
  let t = ` ${String(text ?? "").replace(/[ \t]+/g, " ").trim()} `;
  t = t.replace(/[,.]?\s*\b(?:new|next) paragraph\b[,.]?\s*/gi, (m, at) => { const b = t.slice(0, at).trimEnd(); return `${/[.!?…"”]$/.test(b) || !b ? "" : "."}\n\n`; });
  for (let i = 0; i < 30; i++) { // "scratch that" takes back the sentence before it, or the one it is in
    const m = /[,.;:—-]?\s*\b(?:scratch|strike) that\b[,.!]?\s*/i.exec(t); if (!m) break;
    const before = t.slice(0, m.index), whole = /[.!?…]["”]?$/.test(before) || /^[.!?]/.test(m[0]), body = whole ? before.replace(/[.!?…"”]+$/, "") : before, cut = Math.max(...[". ", "! ", "? ", "… ", ".” ", "?” ", "!” ", "\n"].map((s) => { const k = body.lastIndexOf(s); return k < 0 ? -1 : k + s.length; }));
    t = `${body.slice(0, Math.max(0, cut))} ${t.slice(m.index + m[0].length)}`;
  }
  t = t.replace(new RegExp(`([.!?…]["”]?|^|\\n)\\s*(?:${UM})\\b[,.…]*\\s*`, "gi"), "$1 ").replace(new RegExp(`,?\\s+(?:${UM})\\b(?:,|\\.{3}|…)?(?=[\\s.!?])`, "gi"), "");
  t = t.replace(new RegExp(`\\b(${STUTTER})((?:[,]?\\s+)\\1\\b)+`, "gi"), "$1");
  t = named(t, people).replace(/ +([,.!?;:])/g, "$1").replace(/,\s*,/g, ",").replace(/[ \t]{2,}/g, " ").replace(/ *\n+ */g, "\n\n").trim();
  t = t.replace(/([\p{L}\p{N}])'(?=[\p{L}\p{N}])/gu, "$1’").replace(/(^|[\s([—“])"(?=\S)/g, "$1“").replace(/"/g, "”"); // the marks a book uses
  return t.replace(/(^|[.!?…]["”]?\s+|\n\n)(["“]?)(\p{Ll})/gu, (_, a, q, c) => a + q + c.toUpperCase());
}
/** Several stretches of talking as paragraphs: a long silence starts a new one. */
export const paragraphs = (parts) => parts.reduce((t, p) => (!p.text ? t : !t ? p.text : t + (p.gap > 2.2 ? "\n\n" : " ") + p.text), "");

/** Which words somebody else put in, and which of the writer's own are gone. */
export function compare(mine, theirs) {
  const key = (w) => w.toLowerCase().replace(/[’'.-]/g, ""), A = wordsIn(mine), B = wordsIn(theirs), a = A.map(key), b = B.map(key); let s = 0, e = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++; while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const n = a.length - s - e, m = b.length - s - e, W = m + 1, T = new Uint16Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * W + j] = a[s + i] === b[s + j] ? T[(i + 1) * W + j + 1] + 1 : Math.max(T[(i + 1) * W + j], T[i * W + j + 1]);
  const added = [], lost = []; let i = 0, j = 0;
  while (i < n || j < m) { if (i < n && j < m && a[s + i] === b[s + j]) { i++; j++; } else if (j < m && (i >= n || T[i * W + j + 1] >= T[(i + 1) * W + j])) added.push(B[s + j++]); else lost.push(A[s + i++]); }
  return { added, lost, same: a.length ? Math.round(((a.length - lost.length) / a.length) * 100) : 100 };
}
