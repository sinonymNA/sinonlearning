// The road: ten legs across the Philippines, from a first good evening to a Filipino saying you are ready to speak. Pure; the day is always passed in.
// Legs 1 to 6 are taught here. Legs 7 to 10 are counted from real voices, real pages and real people, because no app can teach that part.
import { CLIPS } from "./clips.mjs";
import { CLIP, DAYS, GATES, WORDS, lineVoices, meet, voicesOf, wordOf, wordsIn } from "./course.mjs";
import { knows } from "./engine.mjs";
import { WILD } from "./wild.mjs";

/** What the jeepney gets when a gate opens is `prize`. `fact` is something true about the place. */
export const LEGS = [
  { n: 1, id: "manila", place: "Manila", title: "One evening", goal: "Sit down to dinner with a Filipino family and keep up", fact: "Where the road starts, and where it ends.", prize: "headlamps", got: "Chrome headlamps" },
  { n: 2, id: "taal", place: "Taal", title: "Every day", goal: "Shop, ride, tell the time and say what hurts", fact: "A volcano on an island in a lake, in the heart of Tagalog country.", prize: "stripes", got: "Painted stripes" },
  { n: 3, id: "mindoro", place: "Mindoro", title: "Out and about", goal: "Meet friends, talk about work and ask people to slow down", fact: "The first ferry. People here speak Tagalog too.", prize: "horns", got: "Trumpet horns" },
  { n: 4, id: "mayon", place: "Mayon", title: "Telling stories", goal: "Say what happened, in order, and keep people listening", fact: "A nearly perfect cone. Its neighbours grew up with Bikol and use Tagalog with visitors.", prize: "horse", got: "A silver horse" },
  { n: 5, id: "bohol", place: "Bohol", title: "What you think", goal: "Have opinions, make plans, disagree and make up", fact: "More than a thousand round hills that turn brown in the dry months. At home people speak Cebuano.", prize: "flags", got: "Party flags" },
  { n: 6, id: "davao", place: "Davao", title: "The way people really talk", goal: "Joke, argue and use the small words that make you sound like a person", fact: "Fruit country, below Mount Apo, the highest mountain in the Philippines.", prize: "lights", got: "Running lights" },
  { n: 7, id: "siargao", place: "Siargao", title: "Real voices", goal: "Follow sixty recordings of people who weren't slowing down for you", fact: "An island of palms and surf. The lessons stop here and the real thing begins.", prize: "board", got: "A surfboard" },
  { n: 8, id: "palawan", place: "Palawan", title: "Real pages", goal: "Read forty thousand words that somebody wrote for Filipinos", fact: "Limestone cliffs standing in clear water.", prize: "books", got: "A stack of books" },
  { n: 9, id: "banaue", place: "Banaue", title: "Real people", goal: "Spend fifty hours talking", fact: "Rice terraces climbing a mountainside, built by hand by the Ifugao over many generations.", prize: "rice", got: "A sack of mountain rice" },
  { n: 10, id: "home", place: "Manila again", title: "Ready to speak", goal: "Pass five tests that only a Filipino can mark", fact: "The same dinner table. This time you tell the stories.", prize: "star", got: "The lantern on the roof" },
];
export const legOf = (n) => LEGS[n - 1];
/** What has to be reached at each stop of the last legs. */
export const RUNGS = { 7: Array.from({ length: 10 }, (_, i) => (i + 1) * 6), 8: [300, 1000, 2500, 5000, 8000, 12000, 17000, 23000, 31000, 40000], 9: [15, 60, 120, 240, 420, 720, 1080, 1560, 2220, 3000], 10: [1, 2, 3, 4, 5] };
/** The five tests. A Filipino who isn't being polite ticks them off. */
export const TESTS = [
  { id: "story", title: "Tell a story", ask: "Tell a story from your own life for five minutes. No English, and no stopping to look anything up.", sign: "I followed the whole story and never had to help." },
  { id: "phone", title: "Use the phone", ask: "Call someone who has never met you, and get something done: a booking, a price, an address.", sign: "It got done, in Tagalog, without a word of English." },
  { id: "table", title: "Keep up at the table", ask: "Sit with two or more Filipinos talking to each other at full speed for twenty minutes, and join in.", sign: "We didn't slow down, and the answers made sense." },
  { id: "argue", title: "Hold your ground", ask: "Disagree with someone about something that matters, and stay friends.", sign: "I heard real reasons, and I might even have changed my mind." },
  { id: "joke", title: "Make us laugh", ask: "Make a Filipino laugh in Tagalog, on purpose.", sign: "I really laughed. It wasn't politeness." },
];
/** A stop's id: "d14" a day, "g2" a gate, "t2" a talk and "c2" real voices (both beside the road), "r7-3" a rung. */
export const STOPS = LEGS.flatMap((l) => l.n <= 6
  ? [...DAYS.filter((d) => d.leg === l.n).flatMap((d, i) => [{ id: `d${d.n}`, kind: "day", leg: l.n, n: d.n, title: d.title }, ...(i === 3 ? [{ id: `t${l.n}`, kind: "talk", leg: l.n, side: true, title: "Talk to a chatbot" }] : i === 6 ? [{ id: `c${l.n}`, kind: "catch", leg: l.n, side: true, title: "Real voices" }] : [])]), { id: `g${l.n}`, kind: "gate", leg: l.n, title: `The gate at ${l.place}` }]
  : RUNGS[l.n].map((goal, i) => ({ id: `r${l.n}-${i + 1}`, kind: ["ears", "pages", "people", "test"][l.n - 7], leg: l.n, n: i + 1, goal, title: l.n === 7 ? `Voices ${goal - 5} to ${goal}` : l.n === 8 ? `${goal.toLocaleString("en-US")} words read` : l.n === 9 ? span(goal) : TESTS[i].title })));
export function span(min) { if (min < 60) return `${min} minutes`; const h = Math.floor(min / 60); return `${h} ${h === 1 ? "hour" : "hours"}`; }

/* ---- what is kept about the road */
const fit = (n, lo, hi, or) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : or), clean = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
export const start = () => ({ gates: {}, side: {}, ears: {}, signed: {}, read: 0, talks: [], time: { app: 0, listen: 0, read: 0 } });
export function tidyRoad(raw) {
  const r = start(); if (!raw || typeof raw !== "object") return r;
  for (const l of LEGS) if (Number.isFinite(raw.gates?.[l.n])) r.gates[l.n] = fit(raw.gates[l.n], 0, 1e6, 0);
  for (const s of STOPS) if (s.side && Number.isFinite(raw.side?.[s.id])) r.side[s.id] = fit(raw.side[s.id], 0, 1e6, 0);
  for (const w of WILD) if (Number.isFinite(raw.ears?.[w.id])) r.ears[w.id] = fit(raw.ears[w.id], 0, 1e6, 0);
  for (const t of TESTS) if (Number.isFinite(raw.signed?.[t.id])) r.signed[t.id] = fit(raw.signed[t.id], 0, 1e6, 0);
  r.read = fit(raw.read, 0, 1e8, 0);
  if (Array.isArray(raw.talks)) r.talks = raw.talks.filter((t) => t && Number.isFinite(t.day) && Number.isFinite(t.min)).slice(-3000).map((t) => ({ day: fit(t.day, 0, 1e6, 0), min: fit(t.min, 1, 600, 1), person: t.person === true }));
  for (const k of ["app", "listen", "read"]) r.time[k] = fit(raw.time?.[k], 0, 1e7, 0);
  return r;
}
/** Minutes spent talking to people. A chatbot is practice and counts as time, but not as people. */
export const spoken = (st, all = false) => st.road.talks.reduce((s, t) => s + (all || t.person ? t.min : 0), 0);
export const hours = (st) => (st.road.time.app + st.road.time.listen + st.road.time.read + spoken(st, true)) / 60;
export const known = (st) => Object.values(st.words).filter((w) => w.last).length;

/** The sounds a leg needs, and whether every one of them has been recorded. A leg without its voices stays closed, because the lessons are made of sound. */
export const soundsOf = (leg) => { const days = DAYS.filter((d) => d.leg === leg); return [...new Set([...days.flatMap((d) => [...WORDS.filter((w) => w.day === d.n).flatMap((w) => voicesOf(w.id).map((v) => `w-${w.id}.${v}`)), ...d.lines.flatMap((l, i) => lineVoices(d.n, i).map((v) => `${l.id}.${v}`)), ...d.story.map((l) => `${l.id}.${l.who}`)]), ...(leg <= 6 ? GATES[leg - 1].flatMap((g) => [`${g.id}.${g.who}`, `${g.reply.id}.jun`]) : [])])]; };
export const VOICED = LEGS.map((l) => soundsOf(l.n).every((k) => k in CLIPS));

/* ---- where you are */
const reached = (st, leg) => ({ 7: Object.keys(st.road.ears).length, 8: st.road.read, 9: spoken(st), 10: Object.keys(st.road.signed).length })[leg];
export const passed = (st, leg) => (leg <= 6 ? st.road.gates[leg] !== undefined : reached(st, leg) >= RUNGS[leg].at(-1));
/** A leg opens when the one before it is finished. */
export const open = (st, leg) => leg === 1 || passed(st, leg - 1);
export const isDone = (st, s) => (s.kind === "day" ? st.done[s.n] !== undefined : s.kind === "gate" ? passed(st, s.leg) : s.side ? st.road.side[s.id] !== undefined : reached(st, s.leg) >= s.goal);
/** "done", "over" (skipped by passing the gate), "next", "open" or "shut". */
export function stateOf(st, s) {
  if (isDone(st, s)) return "done"; if (!open(st, s.leg)) return "shut"; if (s.kind === "day" && passed(st, s.leg)) return "over"; if (s.side) return "open";
  const n = nextStop(st); return n?.id === s.id ? "next" : s.kind === "gate" ? "open" : "shut";
}
/** The next stop on the road, or null when all of it is behind you. */
export const nextStop = (st) => STOPS.find((s) => !s.side && !isDone(st, s) && !(s.kind === "day" && passed(st, s.leg))) ?? null;
export const progress = (st, leg) => { const all = STOPS.filter((s) => s.leg === leg && !s.side); return leg <= 6 && passed(st, leg) ? 1 : all.filter((s) => isDone(st, s)).length / all.length; };
const gateWords = GATES.map((g, i) => (i ? g.flatMap((x) => [x.tl, x.reply.tl]) : CLIP.map((c) => c.tl)).flatMap((t) => wordsIn(t)));
/** How much of the conversation at a leg's gate is made of words you got right the last time you were asked. */
export const ahead = (st, leg) => Math.round((100 * gateWords[leg - 1].filter((id) => knows(st, id)).length) / gateWords[leg - 1].length);
export const HEARTS = 3;

/** The share of the road that is behind you, out of a hundred. */
export const whole = (st) => { const main = STOPS.filter((s) => !s.side); return Math.floor((100 * main.filter((s) => isDone(st, s) || (s.kind === "day" && passed(st, s.leg))).length) / main.length); };

/* ---- things that move you along */
const on = (st, change) => ({ ...st, road: { ...st.road, ...change } });
export const passGate = (st, leg, today) => on(st, { gates: { ...st.road.gates, [leg]: st.road.gates[leg] ?? today } });
export const didSide = (st, id, today) => on(st, { side: { ...st.road.side, [id]: st.road.side[id] ?? today } });
export const caught = (st, id, today) => on(st, { ears: { ...st.road.ears, [id]: st.road.ears[id] ?? today } });
export const didRead = (st, count, min) => { const n = fit(count, 0, 50000, 0); return on(st, { read: st.road.read + n, time: { ...st.road.time, read: st.road.time.read + fit(min, 0, 600, 0) } }); };
export const didTalk = (st, min, person, today) => on(st, { talks: [...st.road.talks, { day: today, min: fit(min, 1, 600, 1), person: person === true }] });
export const didListen = (st, min) => on(st, { time: { ...st.road.time, listen: st.road.time.listen + fit(min, 1, 600, 1) } });
export const minute = (st) => on(st, { time: { ...st.road.time, app: st.road.time.app + 1 } });
export const sign = (st, id, today) => on(st, { signed: { ...st.road.signed, [id]: st.road.signed[id] ?? today } });

/* ---- your own words, from pages and people */
export const ownId = (tl) => `my:${clean(tl, 60).toLowerCase()}`;
/** Reads "salita = word" lines, with or without bullets and numbers. Course words and doubles are left out. */
export function readList(text) {
  const out = [], seen = new Set();
  for (const line of String(text ?? "").split(/\n/)) { const m = line.replace(/\*\*|`/g, "").replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").match(/^([^=:–—]{1,60}?)\s*(?:=|:|–|—)\s*(.{1,90})$/); if (!m) continue; const tl = clean(m[1], 60), en = clean(m[2], 90), id = ownId(tl); if (!/\p{L}/u.test(tl) || seen.has(id) || wordOf(tl.toLowerCase().replace(/ /g, ""))) continue; seen.add(id); out.push({ tl, en }); }
  return out.slice(0, 40);
}
export function keepWords(st, list, today) {
  const mine = [...st.mine], words = { ...st.words };
  for (const { tl, en } of list) { const id = ownId(tl), t = clean(tl, 60), e = clean(en, 90); if (!t || !e) continue; const i = mine.findIndex((w) => w.id === id); if (i >= 0) mine[i] = { ...mine[i], en: e }; else if (mine.length < 6000) { mine.push({ id, tl: t, en: e }); words[id] = { box: 0, due: today, seen: today, last: false, way: "pour", asked: today }; } }
  return { ...st, mine, words };
}
export const dropWord = (st, id) => { const words = { ...st.words }; delete words[id]; return { ...st, words, mine: st.mine.filter((w) => w.id !== id) }; };

/* ---- reading anything */
/** A page cut into words and the space between them. Each word is "sure" (you know it), "met" (taught, not holding yet), "new", or "name" (names, numbers and small helpers). */
export function page(text, st) {
  const mine = new Map(st.mine.map((w) => [w.tl.toLowerCase(), w.id])), out = []; let first = true;
  for (const t of String(text ?? "").slice(0, 60000).split(/([\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*)/u)) {
    if (!t) continue; if (!/^\p{L}/u.test(t)) { out.push({ t, k: "gap" }); if (/[.!?\n"“]/.test(t)) first = true; continue; }
    const low = t.toLowerCase().normalize("NFD").replace(/[\u0300\u0301\u0302]/g, "").normalize("NFC"), own = mine.get(low) ?? mine.get(t.toLowerCase()), id = own ?? meet(low);
    if (id && id[0] !== "=") out.push({ t, k: knows(st, id) ? "sure" : "met", id }); else out.push({ t, k: id || (!first && /^\p{Lu}/u.test(t)) ? "name" : "new" });
    first = false;
  }
  return out;
}
export function tally(tokens) { const w = tokens.filter((x) => x.k !== "gap"), n = w.length, sure = w.filter((x) => x.k === "sure" || x.k === "name").length; return { n, sure, pct: n ? Math.round((100 * sure) / n) : 0, fresh: new Set(w.filter((x) => x.k === "new").map((x) => x.t.toLowerCase())).size }; }
/** What a share of known words feels like. The marks are from studies of English, so they are a guide. */
export const feel = (pct) => (pct >= 98 ? "Easy reading. You can guess the rest." : pct >= 90 ? "Hard work, but you'll follow it." : pct >= 70 ? "You'll get the gist. Tap the words that keep coming back." : "Too hard for now. Take a story made from your words instead.");

/* ---- a partner to talk to. The prompt is copied by hand into whatever chatbot a person already uses; nothing is sent from here. */
export const SCENES = {
  1: ["You are Lola Rosa. I have just arrived at your door for dinner, and you have never met me.", "You are Ana. We are at the table and you want to know about my family.", "You are Ben. I have to leave early and you want me to stay."],
  2: ["You sell fruit and fish at the market in Taal. I want a good price.", "You drive a jeepney. I am not sure where to get off.", "You are a friend. I don't feel well and you want to help."],
  3: ["You are a friend. We are trying to agree on a day, a time and a film.", "You are the new teacher at my school and we are having coffee.", "You found an umbrella on the ferry and want to know whose it is."],
  4: ["You are my neighbour. Something strange happened last night and you want the whole story.", "You are Lola Rosa. We are cooking and the dish tastes wrong.", "You are a friend. I am back from a trip and you want to hear everything."],
  5: ["You are a friend who disagrees with me about what makes a good life.", "You are Ana. I forgot your birthday.", "You are my cousin. We are planning a wedding with very little money."],
  6: ["You are Kuya Ben, who never stops teasing me.", "You are my boss. The project is late and you want to know why.", "You are a radio host asking me why I learn Tagalog, and you interrupt."],
  7: ["You are whoever you like. Pick a small everyday problem and pull me into it.", "Interview me about my work as if for a newspaper.", "Argue with me about whether life was better before phones."],
};
export const scenesFor = (leg) => SCENES[Math.min(7, leg)];
const mineSure = (st) => [...WORDS.filter((w) => knows(st, w.id)).map((w) => w.tl), ...st.mine.filter((w) => knows(st, w.id)).map((w) => w.tl)];
export function talkPrompt(st, leg, scene) {
  const words = mineSure(st), easy = leg <= 6;
  return `You are my Tagalog conversation partner. Stay in this role: ${scene}

How to talk with me
- Speak only Tagalog, the way people in Manila really talk. ${easy ? "Keep each turn to one or two short sentences." : "Talk at a normal length, and use everyday Taglish where people would."}
- ${easy ? "Build your sentences from the words I know, listed below, in any form. Add at most one new word in a turn, and put its English in brackets the first time." : "Don't simplify. If I say Pakiulit, say it again in other words."}
- End every turn with something I have to answer. Then stop and wait for me.
- Don't correct me while we talk. If you can't tell what I meant, say Ha? and ask again, as a person would.
- Keep going until I write Tapos na, or for about ten minutes.

When we finish, switch to English and give me
1. One thing I did well, quoting what I said.
2. My three most useful mistakes: what I said, what a Filipino would say, and why, in one line each.
3. Up to eight words I needed and didn't have, one on each line, exactly like this: salita = word

${words.length ? `The words I know (${words.length}): ${words.join(", ")}.` : "I am a complete beginner, so start with greetings and teach me as we go."}

Start now with your first line.`;
}
/** Asks a chatbot for something to read that is just hard enough. */
export function storyPrompt(st, about) {
  const words = mineSure(st), n = Math.min(400, Math.max(80, words.length * 2)), topic = clean(about, 120);
  return `Write me a story in natural, everyday Tagalog, about ${n} words long${topic ? `, about ${topic}` : ""}.

- Use the words I know, listed below, in any form. Add about eight words I don't know, and use each of those at least twice, so that I can work them out.
- Short sentences, a real ending, and something that surprises me.
- Give the story first, with no title and no English in it. After it, write WORDS on a line of its own, and then the new words, one on each line, exactly like this: salita = word

${words.length ? `The words I know (${words.length}): ${words.join(", ")}.` : "I am a complete beginner, so use only the simplest words."}`;
}
/** Splits what the chatbot gave back into the story and its list of words. */
export function readStory(text) { const s = String(text ?? "").replace(/\r/g, ""), m = s.match(/\n\s*[*#_]*\s*WORDS\s*:?\s*[*#_]*\s*\n/i); return m ? { story: s.slice(0, m.index).trim(), words: readList(s.slice(m.index + m[0].length)) } : { story: s.trim(), words: [] }; }
