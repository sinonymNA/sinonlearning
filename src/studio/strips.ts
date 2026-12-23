// What runs alongside the pictures: captions with times of their own, markers
// and the author's sounds. Each belongs to the scene it starts in, so moving a
// scene takes them along. Pure, in seconds.
import { captionWords } from "./text.ts";
import type { Scene, Storyboard } from "./schema.ts";

export type Caption = Scene["captions"][number];
export type Marker = Scene["markers"][number];
export type Clip = Scene["sounds"][number]; // a sound of the author's own
type Row = { from: number; to: number; text: string };
const hundredth = (n: number) => Math.round(n * 100) / 100;
export const freshId = (name: string, taken: Iterable<string>) => { const had = new Set(taken); let n = 1; while (had.has(`${name}${n}`)) n++; return `${name}${n}`; };

const begins = (sb: Storyboard) => { let at = 0; return sb.scenes.map((s) => { const from = at; at += s.durationInSeconds; return from; }); };
export const lengthOf = (sb: Storyboard) => sb.scenes.reduce((n, s) => n + s.durationInSeconds, 0);
type Kind = "captions" | "markers" | "sounds";
export function laid<K extends Kind>(sb: Storyboard, kind: K): { scene: string; from: number; it: Scene[K][number] }[] {
  const start = begins(sb);
  return sb.scenes.flatMap((s, i) => (s[kind] as Scene[K][number][]).map((it) => ({ scene: s.id, from: start[i] + it.at, it })));
}
// The scene a moment falls in; past the end, the last one.
const home = (sb: Storyboard, t: number) => { const start = begins(sb); let i = 0; while (i < start.length - 1 && t >= start[i + 1] - 0.005) i++; return { i, at: hundredth(Math.max(0, t - start[i])) }; };
export function putAt<K extends Kind>(sb: Storyboard, kind: K, rows: { from: number; it: Scene[K][number] }[], keep = false): Storyboard {
  const lists = sb.scenes.map((s) => (keep ? [...s[kind]] : []) as { id: string; at: number }[]);
  for (const { from, it } of [...rows].sort((a, b) => a.from - b.from)) {
    const { i, at } = home(sb, from), by = at - it.at;
    lists[i].push({ ...it, at, ...("to" in it ? { to: hundredth(it.to + by) } : {}), id: lists[i].some((x) => x.id === it.id) ? freshId(it.id.replace(/\d+$/, "") || "c", lists[i].map((x) => x.id)) : it.id });
  }
  return { ...sb, scenes: sb.scenes.map((s, i) => ({ ...s, [kind]: lists[i] })) as Scene[] };
}
export function move<K extends Kind>(sb: Storyboard, kind: K, scene: string, id: string, from: number): [Storyboard, string, string] {
  const one = laid(sb, kind).find((x) => x.scene === scene && x.it.id === id);
  if (!one) return [sb, scene, id];
  const bare = without(sb, kind, scene, id), h = home(sb, Math.max(0, from)), next = putAt(bare, kind, [{ from: Math.max(0, from), it: one.it }], true), at = next.scenes[h.i];
  return [next, at.id, at[kind][at[kind].length - 1].id];
}
export const without = (sb: Storyboard, kind: Kind, scene: string, id: string): Storyboard => ({ ...sb, scenes: sb.scenes.map((s) => (s.id === scene ? ({ ...s, [kind]: (s[kind] as { id: string }[]).filter((x) => x.id !== id) } as Scene) : s)) });
export const change = <K extends Kind>(sb: Storyboard, kind: K, scene: string, id: string, p: Partial<Scene[K][number]>): Storyboard => ({ ...sb, scenes: sb.scenes.map((s) => (s.id === scene ? ({ ...s, [kind]: (s[kind] as { id: string }[]).map((x) => (x.id === id ? { ...x, ...p } : x)) } as Scene) : s)) });

// A scene cut in two shares them out: whatever starts after the cut goes along.
export function shared(s: Scene, cut: number): [Pick<Scene, Kind>, Pick<Scene, Kind>] {
  const half = <T extends { at: number }>(list: T[]): [T[], T[]] => [list.filter((x) => x.at < cut), list.filter((x) => x.at >= cut).map((x) => ({ ...x, at: hundredth(x.at - cut), ...("to" in x ? { to: hundredth((x as unknown as Caption).to - cut) } : {}) }))];
  const [a, b] = half(s.captions), [c, d] = half(s.markers), [e, f] = half(s.sounds);
  return [{ captions: a, markers: c, sounds: e }, { captions: b, markers: d, sounds: f }];
}

// Moves the cut after a scene and leaves everything later where it is: the
// scene after it gives or takes the time. Null when neither can.
export function roll(sb: Storyboard, scene: string, seconds: number): Storyboard | null {
  const i = sb.scenes.findIndex((s) => s.id === scene), a = sb.scenes[i], b = sb.scenes[i + 1];
  if (!a || !b) return null;
  const both = a.durationInSeconds + b.durationInSeconds, to = hundredth(Math.min(both - 1, Math.max(1, seconds)));
  if (both < 2 || both - to > 120 || to > 120) return null;
  const next: Storyboard = { ...sb, scenes: sb.scenes.map((s) => (s === a ? { ...s, durationInSeconds: to } : s === b ? { ...s, durationInSeconds: hundredth(both - to) } : s)) };
  // Captions, markers and sounds stay at their moment, whichever scene that is in now.
  return (["captions", "markers", "sounds"] as const).reduce((x, k) => putAt(x, k, laid(sb, k) as never), next);
}

// ---------- captions
export const ownCaptions = (sb: Storyboard) => sb.scenes.some((s) => s.captions.length > 0);
export function captionRows(sb: Storyboard): Row[] {
  if (ownCaptions(sb)) return laid(sb, "captions").map(({ from, it }) => ({ from, to: from + it.to - it.at, text: it.text })).sort((a, b) => a.from - b.from);
  const start = begins(sb);
  return sb.scenes.flatMap((s, i) => {
    if (!s.narrationText.trim()) return [];
    const long = s.voiceUrl ? (s.voiceSeconds ?? s.durationInSeconds) : s.durationInSeconds * 0.96;
    return captionWords(s.narrationText, 60, long, s.voiceUrl ? s.speech : undefined).map((g) => ({ from: start[i] + g[0].from * long, to: start[i] + g[g.length - 1].to * long, text: g.map((w) => w.text).join(" ") }));
  });
}
const asCaptions = (rows: Row[]) => rows.map((r, i) => ({ from: r.from, it: { id: `c${i + 1}`, at: r.from, to: r.to, text: r.text } }));
export const placeCaptions = (sb: Storyboard, rows: Row[]): Storyboard => putAt(sb, "captions", asCaptions(rows));

const stamp = (s: number, sep: string) => { const ms = Math.round(Math.max(0, s) * 1000), p = (n: number, w = 2) => String(n).padStart(w, "0"); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`; };
export function writeCaptions(sb: Storyboard, as: "srt" | "vtt"): string {
  const rows = captionRows(sb), sep = as === "srt" ? "," : ".";
  return (as === "vtt" ? "WEBVTT\n\n" : "") + rows.map((r, i) => `${as === "srt" ? `${i + 1}\n` : ""}${stamp(r.from, sep)} --> ${stamp(r.to, sep)}\n${as === "vtt" ? r.text.replace(/&/g, "&amp;").replace(/</g, "&lt;") : r.text}\n`).join("\n");
}
const TIME = /(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/, LINE = new RegExp(`^\\s*${TIME.source}\\s*-->\\s*${TIME.source}`);
const seconds = (m: RegExpExecArray, k: number) => Number(m[k] ?? 0) * 3600 + Number(m[k + 1]) * 60 + Number(m[k + 2]) + Number(m[k + 3].padEnd(3, "0")) / 1000;
// Reads SRT and WebVTT. Nothing is dropped without being mentioned.
export function readCaptions(text: string): { ok: true; rows: Row[]; notes: string[] } | { ok: false; why: string } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/), rows: Row[] = [], notes: string[] = [];
  let empty = 0, back = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = LINE.exec(lines[i]);
    if (!m) continue;
    const from = seconds(m, 1), to = seconds(m, 5), words: string[] = [];
    while (i + 1 < lines.length && lines[i + 1].trim() && !LINE.test(lines[i + 1])) words.push(lines[++i]);
    if (i + 1 < lines.length && LINE.test(lines[i + 1]) && /^\d+$/.test(words.at(-1)?.trim() ?? "")) words.pop(); // the next one's number, with no blank line before it
    const said = words.join(" ").replace(/<[^>]*>|\{\\[^}]*\}/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
    if (!said) empty++;
    else if (to <= from) back++;
    else rows.push({ from, to, text: said.slice(0, 400) });
  }
  if (!rows.length) return { ok: false, why: lines.some((l) => l.includes("-->")) ? "There are times in this file, but no caption that can be read." : "This is not a captions file. It needs lines such as 00:00:01,000 --> 00:00:03,500." };
  rows.sort((a, b) => a.from - b.from);
  let over = 0;
  rows.forEach((r, i) => { const n = rows[i + 1]; if (n && r.to > n.from + 0.001 && n.from > r.from) { r.to = n.from; over++; } });
  if (rows.length > 1500) { notes.push(`Only the first 1,500 of ${rows.length} were kept.`); rows.length = 1500; }
  const say = (n: number, one: string, many: string) => n && notes.push(n === 1 ? one : `${n} ${many}`);
  say(empty, "One had no words and was left out.", "had no words and were left out.");
  say(back, "One ended before it began and was left out.", "ended before they began and were left out.");
  say(over, "One ran into the next and now stops where that one starts.", "ran into the next and now stop where that one starts.");
  return { ok: true, rows, notes };
}

// ---------- sound
// How loud a sound is `t` seconds after it starts.
export const loudness = (c: Clip, t: number) => c.volume * Math.min(1, c.fadeIn ? t / c.fadeIn : 1, c.fadeOut ? Math.max(0, c.seconds - t) / c.fadeOut : 1);
// The loudest moment in each of `n` stretches, 0..1, for drawing a recording.
export function peaks(samples: Float32Array, n: number): number[] {
  const step = samples.length / n;
  return Array.from({ length: n }, (_, i) => { let hi = 0; for (let k = Math.floor(i * step), end = Math.min(samples.length, Math.ceil((i + 1) * step)), by = Math.max(1, Math.floor((end - k) / 400)); k < end; k += by) hi = Math.max(hi, Math.abs(samples[k])); return Math.round(Math.min(1, hi) * 100) / 100; });
}
