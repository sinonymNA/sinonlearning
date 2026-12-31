// Marginalia's data and its sums. Pure: the time, the day and the ids are passed in. Everything a writer owns is an "item" with its own time, so two devices can be put together.
export type Mark = { type: "em" | "strong" };
export type Cite = { id: string; src: string; page: string; say: string; claim: string };
export type Node = { type: string; attrs?: Record<string, unknown>; content?: Node[]; marks?: Mark[]; text?: string };
export type Part = { key: string; name: string; target: number; doc: Node; at: number; done: boolean };
type Item = { id: string; at: number; gone?: boolean };
export type Cover = { cloth: string; mark: string };
export type Essay = Item & { kind: "essay"; title: string; category: string; made: number; finished: number; parts: Part[]; keep: string[]; idea: string; cover: Cover };
export type Name = { first: string; last: string };
export type Quote = { id: string; text: string; page: string };
export type Source = Item & { kind: "source"; type: SourceType; made: number; title: string; authors: Name[]; site: string; publisher: string; place: string; date: string; accessed: string; url: string; isbn: string; volume: string; issue: string; pages: string; quotes: Quote[]; notes: string; file: { name: string; size: number } | null };
export type SourceType = "web" | "book" | "article" | "news" | "other";
export type Memo = { id: string; secs: number; text: string };
export type Idea = Item & { kind: "idea"; made: number; question: string; category: string; notes: string; links: string[]; memos: Memo[]; essay: string };
export type BookItem = { id: string; type: "essay"; essay: string } | { id: string; type: "part"; title: string } | { id: string; type: "passage"; title: string; doc: Node };
export type Book = Item & { kind: "book"; title: string; sub: string; target: number; made: number; items: BookItem[]; cover: Cover };
/** What one device wrote on one day. Words are the net growth of each essay that day, so a sentence typed twice is not counted twice and text pasted in is not counted at all. */
export type Day = Item & { kind: "day"; date: string; words: Record<string, number>; ms: number; sessions: number; bySession: Record<string, number> };
export type Version = Item & { kind: "version"; essay: string; why: string; words: number; docs: { key: string; doc: Node }[] };
export type Profile = Item & { kind: "profile"; name: string; pen: string; human: boolean; seen: string[]; last: string };
export type Any = Essay | Source | Idea | Book | Day | Version | Profile;
export type Kind = Any["kind"];
export const KINDS: Kind[] = ["essay", "source", "idea", "book", "day", "version", "profile"];
export const LIMITS = { item: 3_000_000, batch: 6_000_000, items: 20_000, account: 80_000_000, versions: 40 };

export const CATEGORIES = ["History", "Economics", "Geopolitics", "Society", "Religion", "Philosophy", "Science", "Sport", "Personal"];
export const CLOTHS: Record<string, string> = { oxblood: "#5c1d1b", forest: "#1f3d2d", navy: "#1f2c49", tobacco: "#6e4a24", plum: "#46233f", slate: "#34424a", ochre: "#8b6420", ink: "#22201f" };
export const MARKS = ["rule", "star", "laurel", "compass", "sun", "wave"];
export const PARTS = [
  { key: "curiosity", name: "The Curiosity", target: 500, ask: ["What made you want to understand this?", "When did you first notice it?", "What did you believe before you looked?", "Who in your life would care about the answer?"] },
  { key: "investigation", name: "The Investigation", target: 2400, ask: ["What happened?", "What surprised you?", "What evidence challenges your assumptions?", "Who saw it differently, and what did they have to lose?", "What is the one scene a reader would remember?"] },
  { key: "reflection", name: "The Reflection", target: 600, ask: ["What do you understand now that you didn’t understand before?", "What still bothers you?", "What would you tell the person you were at the start?", "Where does this show up today?"] },
];
export const STARTERS: [string, string][] = [
  ["Why are we still angry with Cuba?", "Geopolitics"], ["Who decided we should work 40 hours?", "Economics"], ["When did childhood become a distinct stage of life?", "Society"],
  ["Why did the Philippines become predominantly Catholic?", "Religion"], ["How did the dollar become so powerful?", "Economics"], ["What happens when humans no longer need to work?", "Philosophy"],
];

// ---- making ----
export const emptyDoc = (): Node => ({ type: "doc", content: [{ type: "paragraph" }] });
export const coverFor = (id: string): Cover => { let n = 7; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0; const cl = Object.keys(CLOTHS); return { cloth: cl[n % cl.length], mark: MARKS[(n >>> 4) % MARKS.length] }; };
export const newEssay = (id: string, title: string, category: string, at: number, idea = ""): Essay => ({ id, kind: "essay", at, title, category, made: at, finished: 0, idea, keep: [], cover: coverFor(id), parts: PARTS.map((p) => ({ key: p.key, name: p.name, target: p.target, doc: emptyDoc(), at, done: false })) });
export const newSource = (id: string, at: number, more: Partial<Source> = {}): Source => ({ type: "web", title: "", authors: [], site: "", publisher: "", place: "", date: "", accessed: "", url: "", isbn: "", volume: "", issue: "", pages: "", quotes: [], notes: "", file: null, ...more, id, kind: "source", at, made: at });
export const newIdea = (id: string, question: string, category: string, at: number): Idea => ({ id, kind: "idea", at, made: at, question, category, notes: "", links: [], memos: [], essay: "" });
export const newBook = (id: string, title: string, at: number): Book => ({ id, kind: "book", at, made: at, title, sub: "", target: 70000, items: [], cover: coverFor(id) });
export const newProfile = (at: number): Profile => ({ id: "profile", kind: "profile", at, name: "", pen: "", human: false, seen: [], last: "" });
export const newDay = (date: string, device: string, at: number): Day => ({ id: `day:${date}:${device}`, kind: "day", at, date, words: {}, ms: 0, sessions: 0, bySession: {} });

// ---- reading a piece of writing ----
export const countWords = (s: string) => s.match(/[\p{L}\p{N}]+(?:[’'‑.,-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
export function textOf(n: Node | undefined): string { if (!n) return ""; if (n.type === "text") return n.text ?? ""; if (n.type === "cite") return ""; if (n.type === "hard_break") return "\n"; const inner = (n.content ?? []).map(textOf); return n.type === "doc" || n.type === "blockquote" ? inner.join("\n") : inner.join(""); }
export const wordsIn = (n: Node | undefined) => countWords(textOf(n));
export function citesIn(n: Node | undefined, out: Cite[] = []): Cite[] { if (!n) return out; if (n.type === "cite") { const a = n.attrs ?? {}; out.push({ id: String(a.id ?? ""), src: String(a.src ?? ""), page: String(a.page ?? ""), say: String(a.say ?? ""), claim: String(a.claim ?? "") }); } n.content?.forEach((c) => citesIn(c, out)); return out; }
export const essayWords = (e: Essay) => e.parts.reduce((n, p) => n + wordsIn(p.doc), 0);
export const essayTarget = (e: Essay) => e.parts.reduce((n, p) => n + p.target, 0);
export const essayCites = (e: Essay) => e.parts.flatMap((p) => citesIn(p.doc));
/** Sources of an essay, in the order a reader meets them, then the ones only kept beside it. */
export const essaySources = (e: Essay) => [...new Set([...essayCites(e).map((c) => c.src).filter(Boolean), ...e.keep])];
export const status = (p: Part): "Complete" | "Writing" | "Unstarted" => (p.done || (p.target > 0 && wordsIn(p.doc) >= p.target * 0.95) ? "Complete" : wordsIn(p.doc) ? "Writing" : "Unstarted");
export const share = (have: number, want: number) => (want > 0 ? Math.min(100, Math.round((have / want) * 100)) : have ? 100 : 0);
export const bookWords = (b: Book, essays: Map<string, Essay>) => b.items.reduce((n, i) => n + (i.type === "essay" ? (essays.has(i.essay) ? essayWords(essays.get(i.essay)!) : 0) : i.type === "passage" ? wordsIn(i.doc) : 0), 0);

// ---- days ----
export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const num = (date: string) => { const [y, m, d] = date.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
export const daysBetween = (a: string, b: string) => num(b) - num(a);
export const dayWords = (d: Day) => Object.values(d.words).reduce((n, w) => n + Math.max(0, w), 0);
/** Days in a row, ending today or yesterday: an evening that has not started yet breaks nothing. */
export function streak(dates: Iterable<string>, today: string) { const have = new Set([...dates].map(num)); let d = num(today), n = 0; if (!have.has(d)) d--; while (have.has(d)) { n++; d--; } return n; }

export type Life = { words: number; month: number; today: number; finished: Essay[]; open: Essay[]; finishedWords: number; allWords: number; sources: number; sessions: number; hours: number; streak: number; days: number; since: string; dates: Map<string, number> };
export function lifeOf(items: Any[], today: string): Life {
  const live = items.filter((i) => !i.gone), days = live.filter((i): i is Day => i.kind === "day"), essays = live.filter((i): i is Essay => i.kind === "essay"), dates = new Map<string, number>();
  for (const d of days) dates.set(d.date, (dates.get(d.date) ?? 0) + dayWords(d));
  const wrote = [...dates].filter(([, w]) => w > 0).map(([d]) => d).sort(), finished = essays.filter((e) => e.finished).sort((a, b) => a.finished - b.finished), sum = (f: (d: string) => boolean) => [...dates].reduce((n, [d, w]) => n + (f(d) ? w : 0), 0);
  const firsts = [...wrote.slice(0, 1), ...live.filter((i) => "made" in i).map((i) => dayOf(new Date((i as Essay).made)))].sort();
  return { words: sum(() => true), month: sum((d) => d.slice(0, 7) === today.slice(0, 7)), today: dates.get(today) ?? 0, finished, open: essays.filter((e) => !e.finished).sort((a, b) => b.at - a.at), finishedWords: finished.reduce((n, e) => n + essayWords(e), 0), allWords: essays.reduce((n, e) => n + essayWords(e), 0), sources: live.filter((i) => i.kind === "source").length, sessions: days.reduce((n, d) => n + d.sessions, 0), hours: Math.round(days.reduce((n, d) => n + d.ms, 0) / 360000) / 10, streak: streak(wrote, today), days: wrote.length, since: firsts[0] ?? today, dates };
}
export const essaySessions = (id: string, items: Any[]) => items.reduce((n, i) => n + (i.kind === "day" && !i.gone ? i.bySession[id] ?? 0 : 0), 0);

// ---- words for people ----
export const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
export function span(from: string, to: string) { const d = Math.max(0, daysBetween(from, to)); if (d < 14) return many(Math.max(1, d + 1), "day"); if (d < 60) return many(Math.round(d / 7), "week"); if (d < 350) return many(Math.round(d / 30.4), "month"); return many(Math.max(1, Math.floor((d + 15) / 365.25)), "year"); }
export const legacy = (l: Life, today: string) => l.finished.length
  ? [many(l.finished.length, "essay"), many(l.finishedWords, "word"), many(l.sources, "source"), `${span(l.since, today)} of curiosity`]
  : [many(l.open.length, "essay under way", "essays under way"), many(l.allWords, "word"), many(l.sources, "source"), `${span(l.since, today)} of curiosity`];
export const hello = (hour: number) => (hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
/** The line under the greeting: always something true about the writer's own work. */
const SPELT = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven"];
export function greeting(l: Life, today: string, last: string) {
  if (last && daysBetween(last, today) >= 14) return "Your work is exactly where you left it.";
  const oldest = l.open.concat(l.finished).map((e) => dayOf(new Date(e.made))).sort()[0];
  if (l.month >= 100 && oldest && daysBetween(oldest, today) >= 7) return `You’ve written ${many(l.month, "word")} this month. ${cap(span(oldest, today)).replace(/^\d+/, (n) => SPELT[Number(n)] ?? n)} ago, these were just questions.`;
  if (l.month >= 1) return `You’ve written ${many(l.month, "word")} this month.`;
  if (l.finished.length) return `${cap(many(l.finished.length, "finished essay"))} on the shelf, and room for the next.`;
  if (l.open.length) return "Your question is on the desk.";
  return "Every essay begins with a question. What’s yours?";
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export type Cheer = { id: string; text: string };
/** Quiet lines that are true because of what was just written. `seen` holds the ones already said. */
export function cheers(l: Life, before: number, sessionWords: number, today: string, seen: string[]): Cheer[] {
  const out: Cheer[] = [], add = (id: string, on: boolean, text: string) => { if (on && !seen.includes(id)) out.push({ id, text }); };
  add(`250:${today}`, before < 250 && sessionWords >= 250, "That’s about one manuscript page, written just now.");
  add(`1000:${today}`, before < 1000 && sessionWords >= 1000, "A thousand words. This idea wasn’t on paper when you sat down.");
  for (const [n, text] of [[10000, "You’ve written 10,000 words here. That’s about 40 manuscript pages."], [50000, "You’ve written 50,000 words here. That’s longer than The Great Gatsby."], [100000, "You’ve written 100,000 words here."], [1000000, "One million words. A life in letters."]] as const) add(`all:${n}`, l.words >= n, text);
  add("fin:70000", l.finishedWords >= 70000, "Your finished essays add up to the length of a full nonfiction book.");
  return out;
}
export const finishLine = (e: Essay, l: Life, sessions: number) => ({ title: `Essay No. ${Math.max(1, l.finished.findIndex((x) => x.id === e.id) + 1)} is complete.`, facts: [many(essayWords(e), "word"), many(new Set(essayCites(e).map((c) => c.src).filter(Boolean)).size, "source"), many(sessions, "writing session")], total: `You now have ${many(l.finishedWords, "word")} of finished work.` });

export type Award = { id: string; name: string; what: string; have: number; want: number };
export function awards(l: Life, books: Book[], essays: Map<string, Essay>): Award[] {
  const biggest = Math.max(0, ...books.filter((b) => !b.gone).map((b) => bookWords(b, essays)));
  return [["first", "First Draft", "Complete your first essay", l.finished.length, 1], ["researcher", "Researcher", "Collect 50 sources", l.sources, 50], ["essayist", "Essayist", "Complete 10 essays", l.finished.length, 10], ["archivist", "Archivist", "Collect 250 sources", l.sources, 250], ["scholar", "Scholar", "Write 50,000 words", l.words, 50000], ["manuscript", "Manuscript", "Assemble a 70,000-word collection", biggest, 70000], ["century", "Century", "Complete 100 essays", l.finished.length, 100], ["letters", "A Life in Letters", "Write 1 million words", l.words, 1000000]].map(([id, name, what, have, want]) => ({ id, name, what, have, want }) as Award);
}

// ---- keeping it safe: only known shapes get in ----
const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.slice(0, max) : ""), n0 = (v: unknown, max = 1e15) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.round(v))) : 0), list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []), obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {}), strs = (v: unknown, max: number, len = 80) => list(v, max).map((x) => str(x, len)).filter(Boolean);
const okId = (v: unknown) => typeof v === "string" && /^[\w:.-]{1,80}$/.test(v);
export const safeUrl = (v: unknown) => { const s = str(v, 3000).trim(); return /^https?:\/\//i.test(s) ? s : ""; };
function inline(v: unknown): Node | null {
  const n = obj(v); if (n.type === "hard_break") return { type: "hard_break" };
  if (n.type === "cite") { const a = obj(n.attrs); return okId(a.id) ? { type: "cite", attrs: { id: a.id, src: str(a.src, 80), page: str(a.page, 80), say: str(a.say, 4000), claim: str(a.claim, 2000) } } : null; }
  if (n.type !== "text" || typeof n.text !== "string" || !n.text) return null;
  const marks = list(n.marks, 4).map((m) => obj(m).type).filter((t): t is Mark["type"] => t === "em" || t === "strong").map((type) => ({ type })); return { type: "text", text: n.text, ...(marks.length ? { marks } : {}) };
}
const block = (v: unknown, deep = true): Node | null => { const n = obj(v), t = String(n.type); if (t === "horizontal_rule") return { type: t }; if (t === "blockquote" && deep) { const c = list(n.content, 5000).map((x) => block(x, false)).filter((x): x is Node => x?.type === "paragraph"); return c.length ? { type: t, content: c } : null; } if (t !== "paragraph" && t !== "heading") return null; const c = list(n.content, 20000).map(inline).filter(Boolean) as Node[]; return { type: t, ...(c.length ? { content: c } : {}) }; };
export function cleanDoc(v: unknown): Node { const c = list(obj(v).content, 20000).map((x) => block(x)).filter(Boolean) as Node[]; return c.length ? { type: "doc", content: c } : emptyDoc(); }
const cleanCover = (v: unknown, id: string): Cover => { const c = obj(v), d = coverFor(id); return { cloth: typeof c.cloth === "string" && c.cloth in CLOTHS ? c.cloth : d.cloth, mark: MARKS.includes(c.mark as string) ? (c.mark as string) : d.mark }; };
const nums = (v: unknown) => Object.fromEntries(Object.entries(obj(v)).filter(([k, n]) => okId(k) && typeof n === "number" && Number.isFinite(n)).slice(0, 500)) as Record<string, number>;
export function cleanItem(v: unknown): Any | null {
  const x = obj(v), kind = x.kind as Kind; if (!okId(x.id) || !KINDS.includes(kind)) return null; const id = x.id as string, base = { id, at: n0(x.at), ...(x.gone === true ? { gone: true } : {}) }, made = n0(x.made);
  switch (kind) {
    case "essay": { const parts = list(x.parts, 12).map((p) => { const o = obj(p); return { key: str(o.key, 40) || "part", name: str(o.name, 120), target: n0(o.target, 1e6), doc: cleanDoc(o.doc), at: n0(o.at), done: o.done === true }; }); return { ...base, kind, title: str(x.title, 400), category: str(x.category, 60), made, finished: n0(x.finished), idea: str(x.idea, 80), keep: strs(x.keep, 2000), cover: cleanCover(x.cover, id), parts: parts.length ? parts : newEssay(id, "", "", 0).parts }; }
    case "source": { const f = obj(x.file); return { ...base, kind, made, type: (["web", "book", "article", "news", "other"] as const).find((t) => t === x.type) ?? "web", title: str(x.title, 800), authors: list(x.authors, 40).map((a) => ({ first: str(obj(a).first, 120), last: str(obj(a).last, 200) })).filter((a) => a.last), site: str(x.site, 300), publisher: str(x.publisher, 300), place: str(x.place, 200), date: str(x.date, 40), accessed: str(x.accessed, 40), url: safeUrl(x.url), isbn: str(x.isbn, 20), volume: str(x.volume, 40), issue: str(x.issue, 40), pages: str(x.pages, 60), notes: str(x.notes, 100000), quotes: list(x.quotes, 1000).map((q) => ({ id: str(obj(q).id, 80), text: str(obj(q).text, 20000), page: str(obj(q).page, 80) })).filter((q) => q.id), file: f.name ? { name: str(f.name, 300), size: n0(f.size) } : null }; }
    case "idea": return { ...base, kind, made, question: str(x.question, 600), category: str(x.category, 60), notes: str(x.notes, 100000), links: list(x.links, 300).map(safeUrl).filter(Boolean), essay: str(x.essay, 80), memos: list(x.memos, 200).map((m) => ({ id: str(obj(m).id, 80), secs: n0(obj(m).secs), text: str(obj(m).text, 50000) })).filter((m) => m.id) };
    case "book": return { ...base, kind, made, title: str(x.title, 300), sub: str(x.sub, 300), target: n0(x.target, 1e7), cover: cleanCover(x.cover, id), items: list(x.items, 1000).map((i): BookItem | null => { const o = obj(i); if (!okId(o.id)) return null; const iid = o.id as string; return o.type === "essay" ? { id: iid, type: "essay", essay: str(o.essay, 80) } : o.type === "part" ? { id: iid, type: "part", title: str(o.title, 300) } : o.type === "passage" ? { id: iid, type: "passage", title: str(o.title, 300), doc: cleanDoc(o.doc) } : null; }).filter((i): i is BookItem => !!i) };
    case "day": return /^\d{4}-\d\d-\d\d$/.test(String(x.date)) ? { ...base, kind, date: x.date as string, words: nums(x.words), ms: n0(x.ms, 864e5), sessions: n0(x.sessions, 1000), bySession: nums(x.bySession) } : null;
    case "version": return { ...base, kind, essay: str(x.essay, 80), why: str(x.why, 200), words: n0(x.words), docs: list(x.docs, 12).map((d) => ({ key: str(obj(d).key, 40), doc: cleanDoc(obj(d).doc) })) };
    case "profile": return { ...base, kind, name: str(x.name, 80), pen: str(x.pen, 120), human: x.human === true, seen: strs(x.seen, 3000), last: str(x.last, 10) };
  }
}

// ---- two devices ----
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Puts two copies of one item together. The newer one wins, part by part for an essay; writing that loses comes back as `lost`, to be kept as a version, and is never dropped in silence. */
export function mergeItem(a: Any, b: Any): { item: Any; lost: { key: string; doc: Node }[] } {
  const [old, now] = a.at <= b.at ? [a, b] : [b, a]; if (same(a, b)) return { item: now, lost: [] };
  if (old.kind === "essay" && now.kind === "essay") {
    if (now.gone || old.gone) return { item: now, lost: now.gone ? now.parts.length ? old.parts.filter((p) => wordsIn(p.doc)).map(({ key, doc }) => ({ key, doc })) : [] : [] };
    const lost: { key: string; doc: Node }[] = [], parts = now.parts.map((p) => { const q = old.parts.find((x) => x.key === p.key); if (!q || same(p.doc, q.doc)) return p; const [l, w] = q.at > p.at ? [p, q] : [q, p]; if (wordsIn(l.doc)) lost.push({ key: l.key, doc: l.doc }); return w; });
    return { item: { ...now, parts, keep: [...new Set([...now.keep, ...old.keep])] }, lost };
  }
  if (old.kind === "profile" && now.kind === "profile") return { item: { ...now, name: now.name || old.name, pen: now.pen || old.pen, seen: [...new Set([...old.seen, ...now.seen])], last: old.last > now.last ? old.last : now.last }, lost: [] };
  if (old.kind === "source" && now.kind === "source" && !now.gone) return { item: { ...now, quotes: [...now.quotes, ...old.quotes.filter((q) => !now.quotes.some((x) => x.id === q.id || x.text === q.text))] }, lost: [] };
  if (old.kind === "idea" && now.kind === "idea" && !now.gone) return { item: { ...now, links: [...new Set([...now.links, ...old.links])], memos: [...now.memos, ...old.memos.filter((m) => !now.memos.some((x) => x.id === m.id))] }, lost: [] };
  return { item: now, lost: [] };
}
/** Which saved versions to let go of: the last ten always stay, then one a day, up to the limit. */
export function thin(versions: Version[]): string[] { const v = [...versions].sort((a, b) => b.at - a.at), keep = new Set<string>(), days = new Set<string>(); v.forEach((x, i) => { const d = dayOf(new Date(x.at)); if (i < 10 || x.why || (!days.has(d) && keep.size < LIMITS.versions)) keep.add(x.id); days.add(d); }); return v.filter((x, i) => !keep.has(x.id) || i >= LIMITS.versions * 2).map((x) => x.id); }
