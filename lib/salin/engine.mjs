// Salin's rules: what is remembered, what comes back when, and how a pour runs. Pure: the day and the dice are always passed in.
import { CLIP, DAYS, WORDS, meet, wordOf, wordsIn } from "./course.mjs";
import { start, tidyRoad } from "./road.mjs";

/** Days until a word comes back, by how many times in a row it has been remembered on time. */
export const GAPS = [0, 1, 3, 7, 16, 35, 80];
export const fresh = () => ({ v: 1, words: {}, done: {}, trial: false, tally: { pour: [0, 0], plain: [0, 0] }, first: null, mine: [], road: start() });
const whole = (n, lo, hi, or) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : or);
/** Makes whatever the browser kept safe to use. */
export function tidy(raw) {
  const st = fresh(); if (!raw || typeof raw !== "object") return st;
  st.road = tidyRoad(raw.road);
  if (Array.isArray(raw.mine)) { const seen = new Set(); for (const m of raw.mine.slice(0, 6000)) if (m && typeof m.id === "string" && m.id.startsWith("my:") && typeof m.tl === "string" && typeof m.en === "string" && !seen.has(m.id)) { seen.add(m.id); st.mine.push({ id: m.id.slice(0, 70), tl: m.tl.slice(0, 60), en: m.en.slice(0, 90) }); } }
  for (const w of [...WORDS, ...st.mine]) { const x = raw.words?.[w.id]; if (x && typeof x === "object") st.words[w.id] = { box: whole(x.box, 0, GAPS.length - 1, 0), due: whole(x.due, 0, 1e6, 0), seen: whole(x.seen, 0, 1e6, 0), last: x.last === true, way: x.way === "plain" ? "plain" : "pour", asked: whole(x.asked, 0, 1e6, 0) }; }
  for (const d of DAYS) if (Number.isFinite(raw.done?.[d.n])) st.done[d.n] = whole(raw.done[d.n], 0, 1e6, 0);
  st.trial = raw.trial === true;
  for (const k of ["pour", "plain"]) { const t = raw.tally?.[k]; if (Array.isArray(t)) { const n = whole(t[1], 0, 1e6, 0); st.tally[k] = [whole(t[0], 0, n, 0), n]; } }
  st.first = Number.isFinite(raw.first) ? whole(raw.first, 0, 1e6, null) : null;
  return st;
}
/** The number of a calendar day where the person is, so that "tomorrow" starts at their midnight. */
export const dayOf = (ms, offsetMinutes = 0) => Math.floor((ms - offsetMinutes * 60000) / 86400000);

/** One answer. Being right early changes nothing, because only remembering after a gap shows that a word has stayed. */
export function answer(st, id, right, today, way) {
  const old = st.words[id], tally = { pour: [...st.tally.pour], plain: [...st.tally.plain] };
  let w;
  if (!old) w = { box: right ? 1 : 0, due: today + (right ? 1 : 0), seen: today, last: right, way: way ?? "pour", asked: today };
  else {
    if (old.asked < today && old.seen < today) { tally[old.way][1]++; if (right) tally[old.way][0]++; } // the first answer of a later day is the one that counts in the test
    w = { ...old, last: right, asked: today };
    if (!right) { w.box = 0; w.due = today; } else if (old.due <= today) { w.box = Math.min(old.box + 1, GAPS.length - 1); w.due = today + GAPS[w.box]; }
  }
  return { ...st, tally, words: { ...st.words, [id]: w } };
}
export const knows = (st, id) => st.words[id]?.last === true;
/** A word of the course or one of your own. */
export const find = (st, id) => wordOf(id) ?? st.mine.find((w) => w.id === id);
export const dueNow = (st, today) => [...WORDS, ...st.mine].filter((w) => st.words[w.id] && st.words[w.id].due <= today).sort((a, b) => st.words[a.id].box - st.words[b.id].box || st.words[a.id].due - st.words[b.id].due).map((w) => w.id);
export const nextDay = (st) => DAYS.find((d) => st.done[d.n] === undefined)?.n ?? null;
export const finish = (st, n, today) => ({ ...st, done: { ...st.done, [n]: st.done[n] ?? today }, first: st.first ?? today });

const heard = CLIP.flatMap((l) => wordsIn(l.tl));
/** How much of the conversation is made of words you got right the last time you were asked: a count, never a guess. */
export const share = (st) => Math.round((100 * heard.filter((id) => knows(st, id)).length) / heard.length);
export const shareAfter = (n) => Math.round((100 * heard.filter((id) => wordOf(id).day <= n).length) / heard.length);

/** Dice that can be repeated. */
export function dice(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function mix(list, roll) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** Four meanings, one of them right, the others from words that were met close by. */
export function choices(id, roll, n = 4) {
  const me = wordOf(id), near = mix(WORDS.filter((w) => w.id !== id && w.en !== me.en && Math.abs(w.day - me.day) <= 1), roll).slice(0, n - 1);
  return mix([me, ...near], roll).map((w) => w.id);
}
/** Which of today's words are poured. In the test, every other one is learned from a still card instead. */
export const poured = (ids, trial) => (trial ? ids.filter((_, i) => i % 2 === 0) : ids);

/** How long each kind of showing lasts, in milliseconds at normal speed. */
export const BEATS = { meet: 3600, flash: 1700, gap: 3000, land: 1500, rush: 760 };
/** The pour, one showing after another: meet each word, see it faster, say it before it lands, then all of it twice at full speed. */
export function pour(ids, roll, speed = 1) {
  const out = [], put = (kind, list) => list.forEach((id) => out.push({ kind, id, ms: Math.round((BEATS[kind] + (kind === "meet" && wordOf(id).forms ? 1800 : 0)) / speed), ...(kind === "gap" ? { land: Math.round((BEATS.gap - BEATS.land) / speed) } : {}) }));
  let before = null; const turn = () => { let a = mix(ids, roll); if (a.length > 1 && a[0] === before) a = [...a.slice(1), a[0]]; before = a.at(-1); return a; }; // never the same word twice running
  before = ids.at(-1); put("meet", ids); put("flash", turn()); put("gap", turn()); put("rush", turn()); put("rush", turn());
  return out;
}
/** Where a word turns round in the eye: the letter that stays still while words fly past. */
export const pivot = (w) => { const n = w.replace(/[^\p{L}]/gu, "").length; return n <= 1 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : 3; };
/** The words of a story one by one, with a breath after each sentence. */
export const flow = (lines, wpm) => lines.flatMap((l, i) => l.tl.split(" ").map((text, k, all) => ({ text, line: i, ms: Math.round((60000 / wpm) * (k === all.length - 1 ? 2.1 : /[,]$/.test(text) ? 1.5 : text.length > 7 ? 1.25 : 1)) })));
/** The tiles of a sentence, and whether an order says the same thing. */
export const tiles = (tl) => tl.replace(/[.,!?]/g, "").split(" ");
export const saysIt = (tl, order) => { const a = tiles(tl); return a.length === order.length && a.every((t, i) => t.toLowerCase() === order[i].toLowerCase()); };
/** Which piece of a sentence holds which word of the course. */
export const wordsAt = (tl) => tl.split(" ").map((t, i) => { const id = meet(t.toLowerCase().replace(/[^a-zñ-]/g, "")); return id && id[0] !== "=" ? { i, id } : null; }).filter(Boolean);
/** What the test of pouring against cards can honestly say. */
/** @param {{pour:number[], plain:number[]}} tally */
export function verdict(tally) {
  const [a, n] = tally.pour, [b, m] = tally.plain;
  if (n < 20 || m < 20) return { ready: false, need: Math.max(20 - n, 20 - m) };
  const p = a / n, q = b / m, give = 1.96 * Math.sqrt((p * (1 - p)) / n + (q * (1 - q)) / m); return { ready: true, pour: Math.round(p * 100), plain: Math.round(q * 100), better: p - q > give ? "pour" : q - p > give ? "plain" : null };
}
