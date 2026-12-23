// Reads what a chatbot sent back. It is nearly right far more often than it is
// right, so one bad value costs that value and not the episode, and the
// author's words are never what is lost. The Code tool stays strict: it uses
// readStoryboard. Pure; checked by arcade-server/tests/studioProcess.test.mjs.
import { creditsOf } from "./credits.ts";
import { linkIn } from "./links.ts";
import { EARLY, landOnWords, namedAt, narrationTimes } from "./moments.ts";
import { parseStoryboard, storyboardSchema, type Scene, type Storyboard } from "./schema.ts";
import { readingTime } from "./script.ts";
import { tidyBoard } from "./tidy.ts";

type Raw = Record<string, unknown>;
export type Answer = { ok: true; storyboard: Storyboard; mended: number } | { ok: false; error: string };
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

export function readAnswer(text: string): Answer {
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
  if (wrong) return { ok: false, error: `The chatbot's file has a mistake in it that the studio cannot repair. Tell the chatbot: “Your JSON is not valid (${wrong}). Send the whole file again.”` };
  if (!parts.length) return { ok: false, error: "There is no storyboard in that. Copy the chatbot's whole last answer." };
  const scenes = parts.flatMap((p) => p.scenes as unknown[]).filter(isRaw), root: Raw = { ...parts[0], meta: parts.map((p) => p.meta).find(isRaw) ?? {}, scenes };
  // An episode that was made here has names for its scenes, and its own timing.
  const fresh = !scenes.some((s) => typeof s.id === "string" && s.id);
  scenes.forEach((s, i) => {
    if (s.narrationText === undefined) s.narrationText = s.narration ?? s.voiceover ?? "";
    if (typeof s.narrationText !== "string") s.narrationText = "";
    if (!fresh) return;
    s.id = `scene-${i + 1}`;
    const words = s.narrationText as string, asked = parseFloat(String(s.durationInSeconds));
    s.durationInSeconds = Math.max(Number.isFinite(asked) ? Math.min(120, Math.max(1, asked)) : 5, words.trim() ? readingTime(words) : 1);
    if (Array.isArray(s.layers)) s.layers.filter(isRaw).forEach((l, k) => (l.id = `layer-${k + 1}`));
  });
  if (fresh) pictureLinks(scenes);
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
  return { ok: true, storyboard: fresh ? settled(res.storyboard, cues) : res.storyboard, mended };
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
    return clearView((cues[i] ?? []).reduce((x, c) => {
      const hit = namedAt(c.words, said);
      return hit ? c.put(x, Math.round(Math.min(x.durationInSeconds - 0.8, Math.max(0, hit.at - EARLY)) * 100) / 100) : x;
    }, first));
  });
  return tidyBoard({ ...sb, scenes }).board;
}
