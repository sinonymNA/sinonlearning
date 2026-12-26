// Reads what a chatbot sent back. It is nearly right far more often than it is
// right, so one bad value costs that value and not the episode, and the
// author's words are never what is lost. The Code tool stays strict: it uses
// readStoryboard. Pure; checked by arcade-server/tests/studioProcess.test.mjs.
import { isScreenplay, readScreenplay } from "./play/script.ts";
import { creditsOf } from "./credits.ts";
import { inNames, paced, staged, type World } from "./direct.ts";
import { linkIn } from "./links.ts";
import { EARLY, landOnWords, namedAt, narrationTimes } from "./moments.ts";
import { parseStoryboard, storyboardSchema, type Scene, type Storyboard } from "./schema.ts";
import { readingTime } from "./script.ts";
import { goesWith } from "./table/labels.ts";
import { acts, lookIds, type Act, groundIds, rideIds } from "./table/schema.ts";
import { folkFor, thingFor } from "./table/things.ts";
import { themes, type Theme } from "./themes.ts";
import { tidyBoard } from "./tidy.ts";

type Raw = Record<string, unknown>;
export type Answer = { ok: true; storyboard: Storyboard; mended: number; lost: string[]; missed?: string[] } | { ok: false; error: string };
export const CUT_OFF = "The chatbot's answer stops before the end. Ask it to send the file again in two parts, and paste both parts here together.";

// Every whole {…} in a text, however much talk there is around them. `open`
// says that the last one never ended.
function blocks(text: string): { found: string[]; open: boolean } {
  const found: string[] = [];
  let depth = 0, from = 0, quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === "\\") i++;
      else if (c === '"') quoted = false;
    } else if (c === '"' && depth) quoted = true;
    else if (c === "{" && !depth++) from = i;
    else if (c === "}" && depth && !--depth) found.push(text.slice(from, i + 1));
  }
  return { found, open: depth > 0 };
}
// Commas before a bracket, comments, and line breaks inside words: common, and
// not allowed in JSON.
function plainJson(text: string): string {
  let out = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === "\\") out += c + (text[++i] ?? "");
      else if (/[\n\r\t]/.test(c)) out += " ";
      else {
        out += c;
        if (c === '"') quoted = false;
      }
    } else if (c === '"') {
      quoted = true;
      out += c;
    } else if (c === "/" && text[i + 1] === "/") while (i + 1 < text.length && text[i + 1] !== "\n") i++;
    else if (c === "/" && text[i + 1] === "*") i = text.indexOf("*/", i + 2) < 0 ? text.length : text.indexOf("*/", i + 2) + 1;
    else if (c === "," && /^\s*[}\]]/.test(text.slice(i + 1, i + 200))) continue;
    else out += c;
  }
  return out;
}
const isRaw = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);

// What the prompt allows and the schema does not have: "when" names the words
// at which something lands, because a chatbot can quote but cannot count seconds.
type Cue = { put: (s: Scene, at: number) => Scene; words: string };
function cuesIn(raw: Raw): Cue[] {
  const cues: Cue[] = [], list = (k: string) => (Array.isArray(raw[k]) ? (raw[k] as unknown[]).filter(isRaw) : []);
  for (const l of list("layers")) {
    const id = l.id as string;
    if (typeof l.when === "string") cues.push({ words: l.when, put: (s, at) => ({ ...s, layers: s.layers.map((x) => (x.id === id ? { ...x, start: at } : x)) }) });
    if (typeof l.until === "string") cues.push({ words: l.until, put: (s, at) => ({ ...s, layers: s.layers.map((x) => (x.id === id && at > x.start + 0.6 ? { ...x, end: at } : x)) }) });
  }
  if (raw.type === "tabletop") {
    list("parts").forEach((p, i) => typeof p.when === "string" && cues.push({ words: p.when, put: (s, at) => (s.type === "tabletop" ? { ...s, parts: s.parts.map((x, k) => (k === i ? { ...x, at } : x)) } : s) }));
    if (typeof raw.turnWhen === "string") cues.push({ words: raw.turnWhen, put: (s, at) => (s.type === "tabletop" ? { ...s, turnAt: at } : s) });
  }
  // Moments of its own for anything that has them: a step of a battle, a pin, a line, a land.
  for (const k of ["phases", "pins", "routes", "areas", "events", "highlights", "items"]) list(k).forEach((p, i) => {
    const same = (x: { label?: string; title?: string }) => (x.title ?? x.label ?? "") === (p.title ?? p.label ?? ""); // the list may have changed since
    if (typeof p.when === "string") cues.push({ words: p.when, put: (s, at) => { const now = (s as unknown as Record<string, { label?: string; title?: string }[]>)[k]; if (!now) return s; const n = now[i] && same(now[i]) ? i : now.findIndex(same); return n < 0 ? s : ({ ...s, [k]: now.map((x, q) => (q === n ? { ...x, at } : x)) } as Scene); } });
  });
  list("shots").forEach((c, i) => typeof c.when === "string" && cues.push({ words: c.when, put: (s, at) => ({ ...s, shots: s.shots.map((x, k) => (k === i ? { ...x, at } : x)) }) }));
  if (typeof raw.hushWhen === "string") cues.push({ words: raw.hushWhen, put: (s, at) => ({ ...s, hushAt: at }) });
  return cues;
}

// Links as links, and nothing else where a picture goes.
function pictureLinks(v: unknown): void {
  if (Array.isArray(v)) return v.forEach(pictureLinks);
  if (!isRaw(v)) return;
  if ("mediaUrl" in v) {
    const said = String(v.mediaUrl ?? ""), url = /^(\/studio\/|media:)/.test(said) ? said : linkIn(said);
    if (!url && said.trim() && "caption" in v && !v.caption) v.caption = `Find: ${said.replace(/^find:\s*/i, "")}`;
    v.mediaUrl = url;
  }
  Object.values(v).forEach(pictureLinks);
}

// A chatbot says "$4.50", "hamburger" and "before/after". The table wants a
// number, one of its own things and one of its acts.
const said = (v: unknown) => { const n = typeof v === "string" ? parseFloat(v.replace(/[^0-9.\-]/g, "")) * (/\btrillion|\dt\b/i.test(v) ? 1e12 : /\bbillion|\db\b/i.test(v) ? 1e9 : /\bmillion|\dm\b/i.test(v) ? 1e6 : /\bthousand|\dk\b/i.test(v) ? 1e3 : 1) : v; return typeof n === "number" && Number.isFinite(n) ? Math.abs(n) : undefined; };
const actWords: [Act, RegExp][] = [["voyage", /voyage|journey|sail|travel|route|expedition|crossing|caravan/], ["clash", /clash|battle|fight|armies|fleets|siege|duel|two sides/], ["split", /split|slice|cut|share|breakdown|pie|divide/], ["pass", /pass|chain|hand|supply line/], ["crowd", /crowd|market|demand|shortage|queue|line up/], ["scale", /scale|balance|weigh|trade.?off|choice/], ["price", /price|change|rise|fall|before|inflat/], ["stacks", /stack|pile|compare|bar|tower|column/], ["show", /show|hero|intro|open|object/]];
const grounds: [string, RegExp][] = [["sea", /sea|ocean|water|naval|lake|harbo/], ["sand", /sand|desert/], ["snow", /snow|ice|winter/], ["wall", /wall|castle|siege|city|fort/], ["field", /./]];
function setTable(s: Raw): void {
  if (s.act !== undefined && !(acts as readonly unknown[]).includes(s.act)) s.act = actWords.find(([, w]) => w.test(String(s.act).toLowerCase()))?.[0] ?? "show";
  for (const k of ["from", "to", "goods", "goodsThen", "buyers", "buyersThen"]) if (k in s) { const n = said(s[k]); if (n === undefined) delete s[k]; else s[k] = /goods|buyers/.test(k) ? Math.round(n) : n; }
  const dress = (x: Raw) => { for (const [k, f] of [["thing", thingFor], ["who", folkFor]] as const) if (k in x) { if (k === "thing" && Array.isArray(s.own) && s.own.some((o) => isRaw(o) && o.id === x[k])) continue; const id = f(String(x[k] ?? "")); if (id) x[k] = id; else delete x[k]; } };
  dress(s);
  if (typeof s.number === "number") s.number = String(s.number);
  if (!Array.isArray(s.parts)) for (const k of ["stops", "sides"]) if (Array.isArray(s[k])) { s.parts = s[k]; delete s[k]; }
  if (s.ride !== undefined && !(rideIds as readonly unknown[]).includes(s.ride)) { const id = thingFor(String(s.ride)); s.ride = id && (rideIds as readonly string[]).includes(id) ? id : "auto"; }
  if (s.ground !== undefined && !(groundIds as readonly unknown[]).includes(s.ground)) s.ground = grounds.find(([, w]) => w.test(String(s.ground).toLowerCase()))?.[0] ?? "field";
  if (Array.isArray(s.parts)) {
    s.parts = s.parts.map((p) => (typeof p === "string" ? { label: p } : p)).filter(isRaw);
    for (const p of s.parts as Raw[]) { p.label ??= p.name ?? ""; if (s.unit === undefined && typeof p.amount === "string") { if (/%/.test(p.amount)) { s.unit = ""; s.after ??= "%"; } } const n = said(p.amount ?? p.value); if (n === undefined) delete p.amount; else p.amount = n; dress(p); if (s.act === "voyage" && Array.isArray(p.coords) && !(p.coords.length === 2 && p.coords.every((n) => typeof n === "number" && Number.isFinite(n)) && Math.abs(p.coords[0]) <= 180 && Math.abs(p.coords[1]) <= 85)) delete p.coords; }
    if (!s.thing && s.act !== "stacks" && s.act !== "voyage" && s.act !== "clash") { const first = (s.parts as Raw[]).find((p) => p.thing); if (first) s.thing = first.thing; }
  }
}

type Issue = { path: PropertyKey[]; code: string; minimum?: unknown; maximum?: unknown; origin?: string; expected?: string };
// Puts right, or takes out, the one value an issue is about.
function mendOne(root: Raw, issue: Issue): void {
  const path = [...issue.path];
  const at = (n: number) => path.slice(0, n).reduce<unknown>((o, k) => (o as Raw | undefined)?.[k as string], root);
  const key = path[path.length - 1] as string, owner = at(path.length - 1) as Raw | unknown[] | undefined, value = at(path.length);
  if (path.length > 2 && isRaw(owner)) {
    if (typeof value === "string" && issue.expected === "number" && Number.isFinite(parseFloat(value))) return void (owner[key] = parseFloat(value.replace(/,/g, "")));
    if (typeof value === "number" && issue.expected === "string") return void (owner[key] = String(value));
    if (typeof value === "string" && issue.expected === "array") return void (owner[key] = [value]);
    if (issue.origin === "number" && issue.code === "too_big") return void (owner[key] = issue.maximum);
    if (issue.origin === "number" && issue.code === "too_small") return void (owner[key] = issue.minimum);
    if (Array.isArray(value) && issue.code === "too_big") return void (owner[key] = value.slice(0, issue.maximum as number));
    if (value !== undefined) return void delete owner[key];
  }
  // Something it cannot do without is missing: the thing it belongs to goes.
  let n = path.length - 1;
  if (Array.isArray(owner) && path.length > 3) return void owner.splice(Number(key), 1);
  while (n > 2) {
    const up = at(n - 1), k = path[n - 1];
    if (Array.isArray(up)) return void up.splice(Number(k), 1);
    if (isRaw(up) && up[k as string] !== undefined) return void delete up[k as string];
    n--;
  }
  // A scene that cannot be drawn keeps its words.
  if (path[0] === "scenes" && typeof path[1] === "number") {
    const s = (root.scenes as unknown[])[path[1]], words = isRaw(s) ? s.narrationText : "";
    return void ((root.scenes as unknown[])[path[1]] = { type: "canvas", durationInSeconds: 5, narrationText: typeof words === "string" ? words : "" });
  }
  if (path[0] === "meta") root.meta = path.length > 1 && isRaw(root.meta) ? Object.fromEntries(Object.entries(root.meta).filter(([k]) => k !== path[1])) : {};
}

// `world` is given where there is one: the names of countries, the coastlines
// and the land. Without it the names of cities are still found.
export function readAnswer(text: string, world: World = { countries: [] }): Answer {
  // Phones and some chat apps bend the quotes.
  const straight = /[“”]\s*(scenes|type)\s*[“”]\s*:/.test(text) ? text.replace(/[“”]/g, '"') : text;
  const { found, open } = blocks(straight), parts: Raw[] = [];
  let wrong = "";
  for (const b of found) {
    try {
      const v = JSON.parse(plainJson(b)) as unknown;
      if (isRaw(v) && Array.isArray(v.scenes)) parts.push(v);
      else if (isRaw(v) && typeof v.type === "string" && "durationInSeconds" in v) parts.push({ scenes: [v] });
    } catch (e) {
      if (/scenes|narrationText/.test(b)) wrong = (e as Error).message;
    }
  }
  // Part of an episode would pass for the whole of it, so it is not opened.
  if (open) return { ok: false, error: CUT_OFF };
  if (wrong) return { ok: false, error: `The chatbot's file has a mistake in it that Movy cannot repair. Tell the chatbot: “Your JSON is not valid (${wrong}). Send the whole file again.”` };
  if (!parts.length && isScreenplay(text)) parts.push(readScreenplay(text) as unknown as Raw);
  if (!parts.length) return { ok: false, error: "There is no storyboard in that. Copy the chatbot's whole last answer." };
  const scenes = parts.flatMap((p) => p.scenes as unknown[]).filter(isRaw), root: Raw = { ...parts[0], meta: parts.map((p) => p.meta).find(isRaw) ?? {}, scenes };
  // An episode that was made here has names for its scenes, and its own timing.
  let lost: string[] = []; const missed = parts.flatMap((p) => (Array.isArray(p.missed) ? (p.missed as string[]) : [])); // shots nobody could act out
  const fresh = !scenes.some((s) => typeof s.id === "string" && s.id);
  scenes.forEach((s, i) => {
    if (s.narrationText === undefined) s.narrationText = s.narration ?? s.voiceover ?? "";
    if (typeof s.narrationText !== "string") s.narrationText = "";
    if (!fresh) return;
    s.id = `scene-${i + 1}`;
    const words = s.narrationText as string, asked = parseFloat(String(s.durationInSeconds));
    s.durationInSeconds = Math.max(Number.isFinite(asked) ? Math.min(120, Math.max(1, asked)) : 5, words.trim() && s.type !== "play" ? readingTime(words) : 1);
    if (Array.isArray(s.layers)) s.layers.filter(isRaw).forEach((l, k) => (l.id = `layer-${k + 1}`));
  });
  if (fresh) {
    if (!isRaw(root.meta)) root.meta = {};
    lost = inNames(root, scenes, world);
    // The director adds notes: whatever stands on a scene needs a name before its words can place it.
    scenes.forEach((s) => Array.isArray(s.layers) && s.layers.filter(isRaw).forEach((l, k) => (l.id = `layer-${k + 1}`)));
    pictureLinks(scenes);
    scenes.filter((s) => s.type === "tabletop").forEach(setTable);
    // The rest of the film is dressed to go with the table, unless it says how.
    const meta = root.meta as Raw, table = lookIds.find((id) => id === meta.table);
    if (table && meta.theme === undefined) Object.assign(meta, { theme: goesWith[table] }, meta.fonts === undefined ? { fonts: (themes[goesWith[table]] as Theme).fonts ?? "chunky" } : {});
  }
  const cues = scenes.map((s) => (fresh ? cuesIn(s) : []));

  let mended = 0;
  for (let go = 0; go < 200; go++) {
    const res = storyboardSchema.safeParse(root);
    if (res.success) break;
    mendOne(root, res.error.issues[0] as unknown as Issue);
    mended++;
  }
  const res = parseStoryboard(root);
  if (!res.ok) return { ok: false, error: res.errors[0] };
  if (!fresh) return { ok: true, storyboard: res.storyboard, mended, lost };
  // What the director made has to be a film that opens again.
  const directed = JSON.parse(JSON.stringify(settled(staged(res.storyboard, world), cues))) as Storyboard, sound = storyboardSchema.safeParse(directed);
  return { ok: true, storyboard: sound.success ? directed : settled(res.storyboard, cues), mended, lost, missed };
}

// A close-up would push a note off the edge: the note leaves first, or the
// camera stays where it is.
function clearView(s: Scene): Scene {
  const close = s.shots.filter((c) => c.zoom > 1.05).map((c) => c.at), first = Math.min(...close);
  if (!close.length || !s.layers.some((l) => (l.end ?? Infinity) > first)) return s;
  if (s.layers.some((l) => l.start > first - 1.4)) return { ...s, shots: [] };
  return { ...s, layers: s.layers.map((l) => ({ ...l, end: Math.min(l.end ?? first, first), exit: l.exit === "none" ? "fade" : l.exit })) };
}

// A first cut: everything named lands on its word, the rest where it was asked
// for, and nothing lies on top of anything else.
function settled(sb: Storyboard, cues: Cue[][]): Storyboard {
  const maps = creditsOf(sb).filter((c) => c.startsWith("Maps:"));
  const scenes = sb.scenes.map((s, i) => {
    if (s.type === "credits") return { ...s, sources: [...new Set([...s.sources, ...maps])].slice(0, 24) };
    const said = narrationTimes(s);
    const first = landOnWords({ ...s, layers: s.layers.filter((l) => l.kind !== "image" || l.mediaUrl) }).scene; // no empty frames on the stage
    return clearView(paced((cues[i] ?? []).reduce((x, c) => {
      const hit = namedAt(c.words, said);
      return hit ? c.put(x, Math.round(Math.min(x.durationInSeconds - 0.8, Math.max(0, hit.at - EARLY)) * 100) / 100) : x;
    }, first)));
  });
  return tidyBoard({ ...sb, scenes }).board;
}
