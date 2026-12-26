// Reads a screenplay: the plain lines a chatbot sends back. Nothing in it is a
// file format it could get wrong. It says who, where and what happens, and
// everything that is missing is filled in here: people who were never
// introduced, sentences without shots, shots that are held for too long. Pure.
import type { Act1, Deed, Mood, Player, PlayShot } from "./schema.ts";
import { geese, heavy } from "./gags.ts";
import { deadly, travels } from "./stage.ts";
import { buildFor, deedFor, dressedAs, extras, frameFor, hash, heldFor, hourFor, moodFor, placeFor, regionFor, skyFor, yearIn } from "./words.ts";

type Raw = Record<string, unknown>;
export const PACE = 2.75; // words a second, a little quicker than a long film
const LONGEST = 2.6, SHORTEST = 0.85; // a cut before anybody looks away
const CALMER = 3.6; // a lesson gives people time to look and think
const clean = (l: string) => l.replace(/\*\*|__|`/g, "").replace(/^[\s>#]+/, "").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim();
const HEAD = /^(TITLE|CAST|CHARACTERS|PLACE|SETTING|SCENE|SAY|NARRATOR|NARRATION|VO|VOICEOVER|MAP|PHOTO|PICTURE|BIG|NUMBER|PAUSE|CHAPTER|PART|WORD|NEW WORD|STEPS|CLASS QUESTION|QUESTION|SOURCES?|CHECK THESE|CHECK|MUSIC|MOOD|LOOK|THE END|END)\b\s*(?:\d+|\([^)]*\))?\s*(?:[:：]\s*(.*)|)$/i;
export const isScreenplay = (text: string) => text.split(/\r?\n/).filter((l) => /^\s*[-•*]*\s*(SAY|NARRATOR|NARRATION|VO|VOICEOVER)\s*(\d+|\([^)]*\))?\s*[:：]/i.test(clean(l))).length > 0;

const cap = (s: string) => s.replace(/(^|\s)\S/g, (c) => c.toUpperCase());
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 4, six: 4 };
const CROWD = /\b(crowds?|townspeople|everyone|everybody|people|villagers|mob|onlookers|passers-?by|audience|the (whole )?town)\b/i;
const singular = (w: string) => { const s = w.toLowerCase(); return s === "men" ? "man" : s === "women" ? "woman" : s === "children" ? "child" : s === "thieves" ? "thief" : s === "spies" ? "spy" : /men$/.test(s) ? s.replace(/men$/, "man") : /[^s]s$/.test(s) ? s.slice(0, -1) : s; };

const WORN = /^\s+(?:in|with|wearing)\s+(?:an?\s+)?(?:[a-z-]+\s+){0,3}(?:hat|robe|dress|coat|cap|suit|shirt|jacket|beard|uniform|crown|helmet|turban|hair|glasses|apron)\b/i;

const PLAIN = new RegExp(`^${extras.source}( \\d)?$`, "i");
// "Frank Wills" is called Frank in one line and Wills in the next, and nobody writes the whole name every time.
const TITLES = /^(the|mr|mrs|ms|miss|dr|sir|lady|lord|king|queen|prince|princess|captain|emperor|empress|president|general|professor|doctor|judge|old|young|big|little|chief|saint|st|von|van|de|la|el|and|of)$/i;
const partsOf = (name: string) => (/^(the|an?)\s/i.test(name) ? [] : name.replace(/\(.*?\)|"[^"]*"/g, " ").split(/[\s.]+/).filter((w) => /^[A-Z\u00C0-\u00DE][\w'\u00C0-\u024F-]{2,}$/.test(w) && !TITLES.test(w) && !new RegExp(`^${extras.source}$`, "i").test(w)));
// The people of the film. Somebody who turns up unannounced is dressed by what they are called.
export class Company {
  list: Player[] = [];
  place = "";
  settled = false; // nobody new comes in: a sentence is acted out by those who are there
  add(name: string, about: string): Player {
    const had = this.list.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (had) return had;
    const p = dressedAs(name, about, this.place); this.list.push(p); return p;
  }
  // Everybody named in some words, and where. "the guard" is the guard of the cast, if there is one.
  named(text: string): { names: string[]; at: number; end: number }[] {
    const hits: { names: string[]; at: number; end: number }[] = [], free = (a: number, b: number) => !hits.some((h) => a < h.end && b > h.at);
    for (const p of [...this.list].sort((a, b) => b.name.length - a.name.length)) for (const n of new Set([p.name, p.name.replace(/^(the|mr\.?|mrs\.?|king|queen|captain|emperor|professor)\s+/i, "")])) if (n.length > 1) for (const m of text.matchAll(new RegExp(`(?:\\bthe\\s+)?\\b${esc(n)}\\b(?!'s\\b)`, "gi"))) if (free(m.index, m.index + m[0].length) && !(PLAIN.test(p.name) && WORN.test(text.slice(m.index + m[0].length)))) hits.push({ names: [p.name], at: m.index, end: m.index + m[0].length });
    // A part of a name, as long as only one of them has it. It has to be written like a name: "Will" is one and "will" is not.
    for (const p of this.list) for (const n of partsOf(p.name)) if (n !== p.name && this.list.filter((q) => partsOf(q.name).includes(n)).length === 1) for (const m of text.matchAll(new RegExp(`(?<![\\w-])${esc(n)}(?![\\w-]|'s\\b)`, "g"))) if (free(m.index, m.index + m[0].length)) hits.push({ names: [p.name], at: m.index, end: m.index + m[0].length });
    for (const m of text.matchAll(new RegExp(`(?:\\b(the|a|an|one|two|three|four|five|six|another|some|several)\\s+)?(?:(?:angry|british|chinese|young|old|poor|rich|local|other|scared|armed)\\s+)*${extras.source}(?!'s\\b)`, "gi"))) {
      // "a man in a black hat" is somebody else than "a man in a red hat", and the hat is not in anybody's hand.
      const worn = WORN.exec(text.slice(m.index + m[0].length))?.[0] ?? "", end = m.index + m[0].length + worn.length, word = m[2]; if (!free(m.index, end) || CROWD.test(word)) continue;
      const force = /^police$/i.test(word), one = force ? "police officer" : singular(word), many = force || one !== word.toLowerCase() ? (NUMBERS[(m[1] ?? "").toLowerCase()] ?? 2) : 1, known = this.list.filter((p) => new RegExp(`\\b${one}`, "i").test(`${p.name} ${p.about}`) && !/ \d$/.test(p.name));
      const same = this.list.filter((p) => new RegExp(`\\b${one}`, "i").test(p.name)); // "the officers" are the two who were here before
      if (this.settled && !known.length) continue;
      const other = many === 1 && worn ? (known.find((p) => p.about.endsWith(worn.trim())) ?? (known.length ? this.add(`${cap(one)} ${known.length + 1}`, m[0].replace(/^(the|a|an)\s+/i, "") + worn) : undefined)) : undefined, names = other ? [other.name] : many > 1 && !worn && same.length >= many ? same.slice(0, many).map((p) => p.name) : many === 1 && known.length ? [known[0].name] : Array.from({ length: Math.min(4, many) }, (_, i) => this.add(`${cap(one)}${i ? ` ${i + 1}` : ""}`, m[0].replace(/^(the|a|an|one|two|three|four|five|six|another|some|several)\s+/i, "") + worn).name);
      hits.push({ names, at: m.index, end });
    }
    return hits.sort((a, b) => a.at - b.at);
  }
}

// Dollar bills are only for where people had dollars.
const paperOf = (place: string) => (/^(american|modern)$/.test(regionFor(place) ?? "") ? "bill" : "note");

// "a giant letter falls on James", "coins rain from the sky", "| RAIN: fish"
const ENORMOUS = /\b(?:an?|the|one)\s+(?:giant|huge|enormous|gigantic|massive)\s+([a-z][a-z ]{1,22}?)\s+(?:falls?|drops?|crashes?|lands?|comes? down)\b(?=[^.;]*\b(?:on|onto|sky|top|down)\b)[^,;.]*?(?:\bfrom the sky\b)?/i;
const CRUSHING = /\b(?:an?|the|one)\s+(?:giant|huge|enormous|gigantic|massive)\s+([a-z][a-z ]{1,22}?)\s+(?:squash\w*|squish\w*|flatten\w*|crush\w*|lands? on|falls? on|drops? on)\b[^,;.]*/i;
const POURING = /\b(?:it(?:'s| is)? (?:rains|raining|starts raining)|raining)\s+([a-z ]{2,24})|\b([a-z]+)\s+(?:rain|rains|pour|pours|fall|falls|shower)\s+(?:down\s+)?(?:from the sky|from above|down|everywhere|on (?:everyone|everybody|them))/i;
const NOBODY = /^(The|An?|His|Her|Their|Its?|This|That|These|Those|Some|Many|Every\w*|Nobody|Nothing|Rain|Snow|Smoke|Fire|Money|Prices?|Time|Night|Day|Close|Wide|Two|Three|Four|Five|Another|One|She|He|They|We|You|Both|All|Then|Suddenly|Meanwhile|Inside|Outside|Behind|People|Banks?|America\w*|Congress|Government)\b/;
type Read = { shot: PlayShot; crowd: number };
// Two people it takes: whoever is not named is found among those who are there.
const needs: Partial<Record<Deed, true>> = { teach: true, whisper: true, give: true, take: true, trade: true, grab: true, push: true, shake: true, chase: true, fight: true };
const alone = new Set<Deed>(["phone", "surrender", "open", "shut", "tape", "peel"]);
const BESIDE = /\b(?:at|beside|next to|near|behind|in front of|by|around|against|through|to|towards?|into|from)\s+(.+)$/i, seesIt = new Set<Deed>(["point", "look", "gasp", "think", "walk", "enter", "leave", "run", "sneak", "hide", "stand", "talk", "wave", "tremble", "shrug", "nod", "laugh", "cry", "refuse", "bow", "march"]);
// The verb and the thing together say what is meant: a door is never carried, a phone is spoken into, and what somebody points at is not in their hand.
function meant(deed: Deed, thing: string | undefined, rest: string, raw: string, year: number | null, others: boolean): { does: Deed; thing?: string; near?: string } {
  const old = year !== null && year < 1995, call = thing === "phone" && old ? "telephone" : thing === "lantern" && year !== null && year >= 1925 && !/\b(paper|red) lantern|candle/i.test(raw) ? "flashlight" : thing;
  if (deed === "phone") return year !== null && year < 1880 ? { does: "shout" } : { does: "phone", thing: old ? "telephone" : "phone" };
  if (deed === "grab" && thing && !others) return thing === "door" ? { does: "open", near: "door" } : { does: "take", thing: call };
  if (deed === "read" && thing === "door") return { does: "look", near: "door" };
  if (deed === "open" || deed === "shut" || deed === "tape" || (deed === "peel" && /\b(door|latch|lock)\b/i.test(raw))) return { does: deed, near: "door" };
  if (thing === "door") return { does: deed === "take" || deed === "carry" || deed === "show" ? "open" : deed, near: "door" };
  const at = BESIDE.exec(rest); if (thing && !HUGE.has(thing) && ((at && seesIt.has(deed) && heldFor(at[1])) || deed === "look" || deed === "point")) return { does: deed, near: call };
  return { does: deed, thing: call };
}
const HUGE = new Set(["stone", "car", "truck", "horse", "camel", "wagon", "train", "cannon", "ship", "sailship", "junk", "steamship", "chest", "barrel", "house", "shop", "factory", "bank", "castle"]);
export function readShot(line: string, who: Company, last: string[]): Read {
  let text = clean(line).replace(/^(?:[-•*–]|\d+[.)]|shot\s*\d*\s*:)\s*/i, ""), says = "", big = "", crowd = 0;
  const tag = /\s*(?:\|\s*([^|]*)|\[([^\]]*)\]|\(([^)]*)\))\s*$/, tags: string[] = [];
  for (let m = tag.exec(text); m; m = tag.exec(text)) { tags.push(m[1] ?? m[2] ?? m[3] ?? ""); text = text.slice(0, m.index); }
  const words = /\b(?:big(?: words?| text)?|text|number|on screen)\s*[:=]\s*"?([^"|]+)"?/i, loud = words.exec(`${tags.join(" | ")}`) ?? words.exec(text);
  if (loud) { big = loud[1].trim().slice(0, 28); text = text.replace(loud[0], ""); }
  text = text.replace(/"([^"]+)"/g, (_, q: string) => { says ||= q.trim().split(/\s+/).slice(0, 6).join(" ").slice(0, 48); return " "; });
  const money = (x: string | null) => (x === "bill" ? paperOf(who.place) : (x ?? undefined)) as PlayShot["rain"], fell = ENORMOUS.exec(text) ?? CRUSHING.exec(text), giant = fell ? money(heldFor(`giant ${fell[1]}`)) : undefined, sky = /\brain(?:s|ing)?\s*[:=]\s*([a-z ]+)/i.exec(tags.join(" | ")) ?? (giant ? null : POURING.exec(text)), rain = sky ? money(heldFor(sky[1] ?? sky[2])) : undefined;
  if (rain) text = text.replace(POURING, " "); if (giant) { const on = who.named(text.slice(fell!.index)).flatMap((h) => h.names)[0]; text = text.replace(fell![0], on ? "" : " ").replace(/\s{2,}/g, " "); if (on && !deedFor(blank(text, who.named(text)))) text = `${on} looks up`; }
  const frame = tags.map(frameFor).find(Boolean) ?? (/^\s*(?:close[- ]?up (?:of|on)|zoom in on)\b/i.test(text) ? "close" : null), mood0 = moodFor(tags.join(" "));
  if (CROWD.test(text)) crowd = 9;
  // A name the cast forgot: "Martha grabs a phone" brings in Martha.
  const stranger = /^\s*([A-Z][a-z\u00C0-\u024F]{2,}(?: [A-Z][a-z\u00C0-\u024F]{2,})?)\s+(?=[a-z])/.exec(text)?.[1];
  if (stranger && !who.settled && who.list.length < 12 && !who.named(stranger).length && !CROWD.test(stranger) && !NOBODY.test(stranger) && !heldFor(stranger) && (deedFor(text.replace(stranger, "")) ?? { at: 9 }).at < 2) who.add(stranger, "");
  const parts = text.split(/\s*(?:;|,|\.(?=\s|$)|\bwhile\b|\bthen\b|\bas\b(?=\s+(?:the\s+)?[a-z]+\s+\w+)|\bbut\b|\band\b)\s*/i).filter((s) => s.trim()), acts: Act1[] = [];
  let subjects: string[] = [], waiting: string[] = [];
  for (const raw of parts) {
    const all = who.named(raw), verb = deedFor(blank(raw, all)), group = /^\s*(they|both|the two|everyone|everybody|all)\b/i.test(raw);
    const before = all.filter((h) => verb && h.at < verb.at).flatMap((h) => h.names), after = all.filter((h) => !verb || h.at >= verb.at).flatMap((h) => h.names);
    if (!verb) { if (all.length) waiting.push(...after); continue; }
    if (before.length || waiting.length) subjects = [...new Set([...waiting, ...before])]; else if (group) subjects = last.length ? [...last] : subjects; else if (!subjects.length) subjects = after.length && verb.at < 4 ? [] : last.slice(0, 1);
    waiting = [];
    const rest = raw.slice(verb.end), found0 = heldFor(blank(rest, all.map((h) => ({ ...h, at: h.at - verb.end, end: h.end - verb.end })))) ?? undefined, found = found0 === "bill" ? paperOf(who.place) : found0, thing = found === "coin" && !/\b(coins?|silver|gold)\b/i.test(rest) && /\b((1[89]|20)\d\d|today|modern)\b/i.test(who.place) ? paperOf(who.place) : found, mood = moodFor(raw) ?? mood0 ?? undefined;
    const act = meant(verb.deed, thing, rest, raw, yearIn(who.place), after.some((n) => !before.includes(n)));
    // What the whole town does, nobody of the cast does alone.
    if (!before.length && CROWD.test(raw.slice(0, verb.at))) { subjects = []; continue; }
    if (!subjects.length) { if (CROWD.test(raw)) continue; subjects = last.slice(0, 1); }
    for (const name of subjects) {
      const to = alone.has(act.does) ? undefined : after.find((n) => n !== name) ?? ((needs[act.does] && act.does === verb.deed && !(act.does === "push" && thing)) || /\b(him|her|them|each other)\b/i.test(rest) ? [...subjects, ...last].find((n) => n !== name) : undefined);
      const had = acts.find((a) => a.who === name), soft = had && /^(stand|look|nod|think|shrug|gasp)$/.test(had.does) && !had.thing;
      // One body does one thing at a time: a mood is added, a second deed only replaces standing still.
      if (had) { if (mood) had.mood = mood; if (act.thing) had.thing ??= act.thing; if (act.near) had.near ??= act.near; if (soft && act.does !== "stand") { if (had.does === "nod" && !had.mood) had.mood = "happy"; had.does = act.does; } if (to) had.to ??= to; }
      else acts.push({ who: name, does: act.does, ...(to ? { to } : {}), ...(act.thing ? { thing: act.thing as Act1["thing"] } : {}), ...(act.near ? { near: act.near as Act1["near"] } : {}), ...(mood ? { mood } : {}) });
    }
  }
  if (waiting.length && !acts.length) for (const n of waiting) acts.push({ who: n, does: "think", ...(mood0 ? { mood: mood0 } : {}) });
  if (says) { const by = acts.find((a) => /talk|shout|whisper|teach|refuse/.test(a.does)) ?? acts[0]; if (by) by.says = says; }
  // Whoever something is done to is in the picture as well.
  for (const a of [...acts]) if (a.to && !acts.some((b) => b.who === a.to)) acts.push({ who: a.to, does: "stand" });
  const held0 = !acts.length && !giant && !rain ? (heldFor(text) ?? undefined) : undefined, held = held0 === "bill" ? paperOf(who.place) : held0, thing = held === "coin" && !/\b(coins?|silver|gold)\b/i.test(text) && /\b((1[89]|20)\d\d|today|modern)\b/i.test(who.place) ? paperOf(who.place) : held;
  return { shot: { frame: frame ?? (thing ? "thing" : "auto"), acts: acts.slice(0, 6), ...(rain ? { rain } : {}), ...(giant ? { giant } : {}), ...(thing ? { thing } : {}), big, line: clean(line).replace(/^(?:[-•*–]|\d+[.)]|shot\s*\d*\s*:)\s*/i, "").slice(0, 240), carry: false }, crowd };
}
const blank = (s: string, hits: { at: number; end: number }[]) => hits.reduce((t, h) => t.slice(0, Math.max(0, h.at)) + "_".repeat(Math.max(0, Math.min(t.length, h.end) - Math.max(0, h.at))) + t.slice(Math.max(0, h.end)), s);

// No shot is held until it is dull, and none is gone before it is seen.
export function paceShots(shots: PlayShot[], seconds: number, longest = LONGEST): PlayShot[] {
  let list = shots.slice(0, Math.max(1, Math.floor(seconds / SHORTEST)));
  const want = Math.min(16, Math.ceil(seconds / longest));
  for (let k = 0; list.length < want && k < 16; k++) {
    // The shot with the most to see is looked at twice.
    const runs = list.map((s, i) => ({ i, n: s.carry ? -1 : 1 + list.slice(i + 1).findIndex((x) => !x.carry) })).filter((r) => r.n >= 0), held = (i: number) => { let n = 1; while (list[i + n]?.carry) n++; return n; };
    const at = runs.reduce((b, r) => (held(r.i) < held(b) || (held(r.i) === held(b) && list[r.i].acts.length > list[b].acts.length) ? r.i : b), runs[0].i), end = at + held(at);
    list = [...list.slice(0, end), { ...list[at], frame: "auto", big: "", line: "", giant: undefined, tag: undefined, carry: true, acts: list[at].acts.map(({ says: _, ...a }) => a) }, ...list.slice(end)];
  }
  return list;
}

const count = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const lengthOf = (say: string) => Math.max(1.4, Math.round((count(say) / PACE + 0.25) * 10) / 10);
const ride = /\bby\s+(ship|sea|boat|train|rail|plane|air|land|foot|army|horse|camel)\b/i, rides: Record<string, string> = { sea: "ship", boat: "ship", rail: "train", air: "plane", foot: "land", horse: "land", camel: "land" };
function mapOf(text: string): Raw {
  const by = ride.exec(text), t = text.replace(ride, "").replace(/^(show|from)\s+/i, ""), way = t.split(/\s*(?:→|->|\bto\b|–>)\s*/i).map((s) => s.trim().replace(/[.,]+$/, "")).filter(Boolean);
  return way.length > 1 ? { type: "map", headline: `${way[0]} to ${way[way.length - 1]}`, pins: way, routes: [{ from: way[0], to: way[way.length - 1], ...(way.length > 2 ? { via: way.slice(1, -1) } : {}), by: by ? (rides[by[1].toLowerCase()] ?? by[1].toLowerCase()) : "ship" }] } : { type: "map", headline: way[0] ?? "", pins: (way[0] ?? "").split(/\s*(?:;|\band\b)\s*/).filter(Boolean) };
}
// "street in Guangzhou, China, 1800, day": where and when, as it is written on the picture.
function signOf(text: string): string {
  const after = /^[^,]*?\b(?:in|at|near|on|outside|inside)\s+(.+)$/i.exec(text)?.[1] ?? text.split(",").slice(1).join(","), bits = after.split(",").map((s) => s.trim()).filter((s) => s && !/^(day(time)?|noon|morning|dawn|sunrise|evening|sunset|dusk|night|midnight|afternoon|clear|sunny|rain\w*|snow\w*|fog\w*|storm\w*|winter|summer|(busy|crowded|quiet|empty).*)$/i.test(s));
  if (/^(sea|ocean|town|city|village|\d+)$/i.test(bits[0] ?? "") && bits.length < 3) return bits.slice(1).filter((x) => /[a-z]/i.test(x)).join(", ");
  // "the Watergate building in Washington DC, United States, 1972": the place, the town and the year, and the country only where there is room.
  const year = bits.find((x) => /\b\d{3,4}\b/.test(x)) ?? "", where = bits.filter((x) => x !== year).flatMap((x) => x.split(/\s+in\s+/i)).map((x) => x.replace(/^the\s+/i, "")), max = 44 - (year ? year.length + 2 : 0);
  const list: string[] = []; for (const w of where.slice(0, 3)) if ([...list, w].join(", ").length <= max) list.push(w); else if (!list.length) list.push(w.slice(0, max).replace(/\s+\S*$/, "")); else break;
  const sign = [...list, year].filter(Boolean).join(", "); return sign ? sign[0].toUpperCase() + sign.slice(1) : "";
}

// "old man, Chinese teacher, gray beard, blue robe": the part that says what somebody is.
const roleOf = (about: string) => { const bits = about.split(/\s*,\s*/).filter((x) => x && !/\b(hair|beard|bald|robe|coat|hat|cap|shirt|dress|suit|jacket|pants|trousers|skirt|apron|glasses|uniform|crown|turban|helmet|scarf|vest|tunic|wrap|mustache|tall|short|thin|fat)\b/i.test(x)), best = bits.find((x) => !/^(an? )?(very )?(old|young|middle-aged|\d+)( ?-?(man|woman|boy|girl|years?|old|year-old))*$/i.test(x)) ?? ""; return best.length > 2 && best.length < 40 ? best : ""; };
// "reserves = the money a bank keeps ready"
function wordOf(text: string): Raw | null { const m = /^"?([^=:–—]{2,40}?)"?\s*(?:=|:|–|—|\s-\s|\bmeans\b)\s*(.+)$/.exec(text); return m ? { word: { term: m[1].trim(), means: m[2].trim().replace(/\.$/, "").slice(0, 140) } } : null; }
// "rates go up > loans cost more > prices slow down"
function stepsOf(text: string): Raw | null { const steps = text.split(/\s*(?:→|->|=>|>)\s*/).map((x) => x.trim().replace(/[.,]$/, "").slice(0, 40)).filter(Boolean).slice(0, 5); return steps.length > 1 ? { steps } : null; }
// "Why? | A: ... | B: ... | ANSWER: B". In a lesson the question is for everybody who watches.
function questionOf(text: string, lesson: boolean): Raw {
  const [question, ...rest] = text.split("|").map((x) => x.trim()), said = rest.find((x) => /^answer\s*[:=]/i.test(x))?.replace(/^answer\s*[:=]\s*/i, "") ?? "", choices = rest.filter((x) => x && !/^answer\s*[:=]/i.test(x)).map((x) => x.replace(/^\(?[A-D]\s*[.:)]\s*/i, "")).slice(0, 4);
  const letter = /^\(?([A-D])\b(?:[.:)]|$)/i.exec(said)?.[1], answer = (letter && choices["ABCD".indexOf(letter.toUpperCase())]) || said;
  return { type: "question", audience: lesson ? "all" : "class", durationInSeconds: choices.length ? 18 : lesson ? 15 : 12, question, ...(choices.length > 1 ? { choices } : {}), ...(answer ? { answer } : {}), narrationText: "" };
}
export type Screenplay = { meta: Raw; scenes: Raw[]; missed: string[] }; // missed: shots that nobody could act out
export function readScreenplay(text: string): Screenplay {
  const who = new Company(), scenes: { say: string; shots: Read[]; special?: Raw; place: string; question?: string; board?: Raw }[] = [], sources: string[] = [];
  let title = "", part: "cast" | "sources" | "skip" | "" = "", place = "", score = "", look = "", open = -1, waiting: Raw | undefined, board: Raw | undefined, chapters = 0, last: string[] = [];
  const known: string[] = [], missed: string[] = [];
  const lines = text.split(/\r?\n/).map(clean).filter((l) => l && !/^(-{3,}|={3,}|json|text|plaintext)$/i.test(l));
  // The place is known before anybody gets dressed.
  who.place = lines.flatMap((l) => { const h = HEAD.exec(l.replace(/^[-•*]\s*/, "")); return h && /^(PLACE|SETTING|TITLE)/i.test(h[1]) ? [h[2] ?? ""] : []; }).join(", ");
  for (const line of lines) {
    // A weak chatbot copies the rules back after its story, and the story is over by then.
    if (scenes.length > 1 && /^(how the lines work|step \d)\b/i.test(line)) break;
    const h = HEAD.exec(line.replace(/^[-•*]\s*/, ""));
    if (h && /^(what the narrator says|what kind of place)\b/i.test(h[2] ?? "")) continue;
    if (h && (h[2] !== undefined || /^(cast|characters|sources?|check|check these|end|the end)$/i.test(h[1]))) {
      const key = h[1].toUpperCase(), rest = (h[2] ?? "").trim(); part = "";
      if (key === "TITLE") title = rest.replace(/^"|"$/g, "");
      else if (key === "CAST" || key === "CHARACTERS") part = "cast";
      else if (/^SOURCE/.test(key)) { part = "sources"; if (rest) sources.push(rest); }
      else if (/^CHECK|END$/.test(key)) part = "skip";
      else if (/^(PLACE|SETTING|SCENE)$/.test(key)) { if (rest) { place = rest; last = []; open = -1; } }
      else if (key === "MUSIC" || key === "MOOD") score = rest.toLowerCase();
      else if (key === "LOOK") look = rest.toLowerCase();
      else if (/^(SAY|NARRATOR|NARRATION|VO|VOICEOVER)$/.test(key)) { const say = rest.replace(/^"|"$/g, "").trim(); if (say) { scenes.push({ say, shots: [], place, ...(waiting ? { special: waiting } : {}), ...(board ? { board } : {}) }); open = scenes.length - 1; waiting = undefined; board = undefined; } }
      else if (/^(PAUSE|CLASS QUESTION|QUESTION)$/.test(key)) { if (rest) { scenes.push({ say: "", shots: [], place, question: rest }); open = -1; } }
      else if (/^(CHAPTER|PART)$/.test(key)) { if (rest) { chapters++; board = { ...board, chapter: `${chapters}. ${rest.replace(/^\d+\s*[.:)-]\s*/, "")}`.slice(0, 60) }; open = -1; } }
      else if (/^(NEW )?WORD$/.test(key) || key === "STEPS") {
        // It belongs to the sentence above it, or to the next one when nothing has been said yet.
        const x = key === "STEPS" ? stepsOf(rest) : wordOf(rest), s = scenes[open]; if (x && s) s.board = { ...s.board, ...x }; else if (x) board = { ...board, ...x };
      }
      else if (key === "BIG" || key === "NUMBER") { const s = scenes[open]; if (s) { const x = s.shots[s.shots.length - 1]; if (x) x.shot.big ||= rest.slice(0, 28); else s.shots.push({ shot: { frame: "auto", acts: [], big: rest.slice(0, 28), line: "", carry: false }, crowd: 0 }); } }
      else { // MAP or PHOTO, under its sentence or just above it
        const x = key === "MAP" ? mapOf(rest) : { type: "framedClip", frameStyle: "fullBleed", find: rest.split("|")[0].trim(), article: rest.split("|")[1]?.trim(), caption: "" }, s = scenes[open];
        if (s && !s.special && !s.shots.length) s.special = x; else waiting = x;
      }
      continue;
    }
    if (part === "skip") continue;
    if (part === "sources") { sources.push(line.replace(/^[-•*\d.)\s]+/, "")); continue; }
    if (part === "cast") { const m = /^(?:[-•*]\s*|\d+[.)]\s*)?([^:=(–—]{2,40}?)\s*(?:[:=–—]|\s-\s|\()\s*(.+?)\)?$/.exec(line); if (m && who.list.length < 12) { const joke = /["]([^"]{3,60})["]/.exec(m[2])?.[1]?.trim() ?? "", p = who.add(m[1].trim(), m[2].replace(/,?\s*"[^"]*"/g, "").trim()); if (joke) p.joke = joke; known.push(m[1].trim()); } continue; }
    // Anything else under a sentence is something to see.
    const s = scenes[open]; if (!s) continue;
    who.place = place;
    const got = readShot(line, who, last); if (!got.shot.acts.length && (got.shot.rain || got.shot.giant)) got.shot.acts = last.slice(0, got.shot.giant ? 1 : 2).map((n) => ({ who: n, does: "gasp" as const })); if (got.shot.rain || got.shot.giant || got.shot.acts.length || got.shot.thing || got.shot.big || got.crowd) { s.shots.push(got); if (got.shot.acts.length) last = [...new Set([...got.shot.acts.map((a) => a.who), ...last])].slice(0, 5); } else if (/[a-z]/i.test(line)) missed.push(got.shot.line);
  }
  const signed = new Set<string>(), met = new Set<string>();  let  before: Read | null = null;
  const lesson = scenes.some((s) => s.board), straight = heavy.test([title, ...scenes.map((s) => s.say)].join(" "));
  const made = scenes.map((s, at): Raw => {
    if (s.question !== undefined) return questionOf(s.question, lesson);
    const seconds = lengthOf(s.say);
    if (s.special) return { ...s.special, narrationText: s.say, durationInSeconds: Math.max(3, seconds) };
    who.place = s.place;
    // A sentence that came without pictures is acted out as it stands.
    if (!s.shots.length) { who.settled = who.list.length > 0; const got = readShot(s.say, who, []); who.settled = false; const there = before?.shot.acts.map((a) => a.who) ?? []; s.shots.push(got.shot.acts.length || got.shot.thing ? got : there.length ? { shot: { frame: "auto", acts: there.slice(0, 2).map((n, i) => ({ who: n, does: (i ? "look" : ["think", "talk", "shrug"][at % 3]) as Deed })), big: "", line: "", carry: false }, crowd: before?.crowd ?? 0 } : { shot: { frame: "wide", acts: known.slice(0, 2).map((n) => ({ who: n, does: "look" as const })), big: "", line: "", carry: false }, crowd: 6 }); }
    before = s.shots[s.shots.length - 1];
    const cuts = paceShots(s.shots.map((x) => x.shot), seconds, lesson ? CALMER : LONGEST), names = [...new Set(cuts.flatMap((c) => c.acts.flatMap((a) => (a.to ? [a.who, a.to] : [a.who]))))], sign = signOf(s.place), id = placeFor(s.place) ?? "street", all = `${s.place} ${title}`;
    const fresh = sign && !signed.has(s.place); if (fresh) signed.add(s.place);
    // Everybody gets a card once: the first time they do something, and never two at a time.
    const sad = deadly.test(`${s.say} ${cuts.map((c) => c.line).join(" ")}`), each = seconds / cuts.length;
    // One thing to read at a time.
    cuts.forEach((c, i) => { if (!c.big || !c.acts.some((a) => a.says)) return; const to = cuts.findIndex((x, n) => n !== i && !x.big && !x.acts.some((a) => a.says)); if (to >= 0) { cuts[to] = { ...cuts[to], big: c.big }; cuts[i] = { ...c, big: "" }; } });
    const full = !!(s.board?.word || s.board?.steps); if (full) cuts.forEach((c, i) => { cuts[i] = { ...c, big: "" }; });
    let carded = sad || straight || !!s.board || each < 1.35;
    cuts.forEach((c, i) => { if (carded || c.carry || c.acts.some((a) => a.says) || c.big || c.giant || c.rain || !c.acts.length) return; const a = c.acts.find((x) => x.does !== "stand" && !travels.has(x.does) && !met.has(x.who)), p = a && who.list.find((x) => x.name === a.who), text = p && (p.joke || roleOf(p.about)); if (!p || !text || PLAIN.test(p.name)) return; met.add(p.name); cuts[i] = { ...c, tag: { who: p.name, text }, ...(c.frame === "auto" && c.acts.filter((x) => x.does !== "stand").length === 1 && !c.acts.some((x) => x.to || x.near) ? { frame: "close" as const } : {}) }; carded = true; });
    return { type: "play", ...s.board, wild: !straight, mild: true, goose: sad, narrationText: s.say, durationInSeconds: seconds, where: s.place, place: id, build: buildFor(s.place) ?? buildFor(all) ?? "european", hour: hourFor(s.place) ?? "day", sky: skyFor(s.place) ?? "clear", seed: hash(s.place.toLowerCase()) % 10000, sign: fresh ? sign : "", crowd: Math.max(0, ...s.shots.map((x) => x.crowd), /\b(busy|crowded|market|festival)\b/i.test(s.place) ? 6 : 0), cast: who.list.filter((p) => names.includes(p.name)), cuts };
  });
  // The goose drops by once ("goose" said until here whether somebody dies).
  const acted = made.filter((s) => s.type === "play"), visits = geese(acted.map((s) => ({ sad: !!s.goose })), true); acted.forEach((s, i) => { s.goose = visits[i] && !straight; });
  if (sources.length) made.push({ type: "credits", audience: "class", durationInSeconds: 5, people: [{ role: "Researched, written and told by", name: "" }], sources: sources.slice(0, 20), narrationText: "" });
  const table = ["toys", "clay", "comic", "studio", "banknote", "collage"].find((l) => look.includes(l.replace(/s$/, "")));
  return { meta: { title: title || "Untitled story", transition: "cut", grain: false, captions: "bold", score: score || "curious", narrator: lesson ? { pace: 1.05, rest: 0.7 } : { pace: 1.14, rest: 0.55 }, ...(table ? { table } : {}) }, scenes: made, missed };
}
export const moodOf = (a: Act1): Mood | undefined => a.mood;
