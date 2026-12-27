// Setting display type: how wide words really are, the largest size that fits
// a box, and lines of even length. Pure, so a tall video, a thumbnail and the
// export all break their lines in the same places.
import { measured, metrics } from "./metrics.ts";
import type { FontPair } from "./themes.ts";

const place = new Map([...measured].map((c, i) => [c, i]));
const family = (f: FontPair) => /"([^"]+)"/.exec(f.display)?.[1] ?? "";
const bare = (text: string) => text.replace(/\*/g, "");

// In pixels, at a design size (each face has its own scale on top).
export function widthOf(text: string, f: FontPair, size: number): number {
  const w = metrics[family(f)];
  return w ? along(f.upper ? text.toUpperCase() : text, w) * size * f.scale : text.length * size * f.scale * f.em;
}
// The same for small words, which have a face of their own: labels and notes.
export function smallWidth(text: string, f: FontPair, size: number): number {
  const w = metrics[/"([^"]+)"/.exec(f.text)?.[1] ?? ""];
  return (w ? along(text, w) : text.length * 0.6) * size * 1.01;
}
function along(text: string, w: number[]): number {
  let sum = 0;
  for (const raw of text) {
    // An accented letter this face lacks is as wide as the letter under the accent.
    const at = place.get(raw) ?? place.get(raw.normalize("NFD")[0]);
    sum += (at === undefined ? 0 : w[at]) || 1000;
  }
  return sum / 1000;
}

// Words into lines no wider than `w`. One that is too long has a line to itself.
function flow(widths: number[], space: number, w: number): number[][] {
  const lines: number[][] = [];
  let used = 0;
  widths.forEach((x, i) => {
    if (!lines.length || used + space + x > w) {
      lines.push([i]);
      used = x;
    } else {
      lines[lines.length - 1].push(i);
      used += space + x;
    }
  });
  return lines;
}
const LEAD = 1.16, SAFE = 1.015; // a hair of room for kerning and rounding
const wordsOf = (text: string) => bare(text).split(/\s+/).filter(Boolean);

// `pad` is padding on both sides together, in type sizes, for text on a strip.
export function fitSize(text: string, f: FontPair, w: number, h: number, max: number, pad = 0): number {
  const words = wordsOf(text);
  if (!words.length) return max;
  const unit = words.map((x) => widthOf(x, f, SAFE)), space = widthOf(" ", f, SAFE), long = Math.max(...unit);
  // The longest word always fits, whatever that takes.
  const cap = Math.min(max, w / (long + pad));
  let size = cap;
  while (size > 24 && flow(unit, space, w / size - pad).length * size * f.scale * LEAD > h) size *= 0.97;
  return size;
}

// On one line, whatever its length: a figure, a date.
export const fitLine = (text: string, f: FontPair, w: number, max: number) => Math.min(max, w / Math.max(0.01, widthOf(text, f, SAFE)));

// The words of each line, evened out so that no line is left with one stray word.
export function linesOf(text: string, f: FontPair, w: number, size: number): number[][] {
  const words = wordsOf(text);
  const unit = words.map((x) => widthOf(x, f, size) * SAFE), space = widthOf(" ", f, size) * SAFE;
  const greedy = flow(unit, space, w);
  if (greedy.length < 2) return greedy;
  let lo = Math.max(...unit), hi = w;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (flow(unit, space, mid).length > greedy.length) lo = mid;
    else hi = mid;
  }
  return flow(unit, space, hi);
}

// "7,300 tons" is a number and what it counts: the one is set huge, the other under it.
export function metricParts(metric: string): [string, string | undefined] {
  const m = /^(\S*\d\S*)\s+(.+)$/.exec(metric.trim());
  return m ? [m[1], m[2]] : [metric.trim(), undefined];
}

// "$4.2 billion" is 4,200,000,000 of "$".
const TIMES: Record<string, number> = { hundred: 100, thousand: 1e3, k: 1e3, million: 1e6, m: 1e6, billion: 1e9, bn: 1e9, trillion: 1e12 };
function amount(text: string): { n: number; of: string } | null {
  const m = /-?\d[\d,]*(?:\.\d+)?/.exec(text);
  if (!m) return null;
  let n = Number(m[0].replace(/,/g, ""));
  const of = (text.slice(0, m.index) + " " + text.slice(m.index + m[0].length)).toLowerCase().replace(/[a-z]+/g, (w) => (TIMES[w] ? ((n *= TIMES[w]), "") : w.replace(/s$/, ""))).replace(/[\s.~+]+/g, "");
  return { n, of };
}
// Two figures that may be drawn against each other: the same thing counted, neither below zero.
export function comparable(a: string | undefined, b: string | undefined): [number, number] | null {
  const x = amount(a ?? ""), y = amount(b ?? "");
  return x && y && x.of === y.of && x.n >= 0 && y.n >= 0 && x.n + y.n > 0 ? [x.n, y.n] : null;
}

// Notes to self, such as a chatbot's "Suggested picture: a silver coin", are for
// whoever is editing. They are never drawn in the video.
const NOTE = /^\s*(suggested|suggestion|find|look for|todo|to do|placeholder|insert|add)\b[^:]{0,24}:/i, CHECK = /\b(verify|double-check|check) (this|the|that|exact|figure|number|date|source|with)\b|\bverify\b.*\bsource\b/i;
export const isNote = (text: string | undefined) => !!text && (NOTE.test(text) || /^\s*suggested\b/i.test(text));
// A label may end in one: "Weight of the tower; verify exact figure" keeps its first half.
export function spoken(text: string | undefined): string {
  if (!text || isNote(text)) return "";
  return text.split(/(?<=[;.])\s+|\s+(?=\()/).filter((part) => !CHECK.test(part)).join(" ").replace(/[;,\s]+$/, "");
}
// What a text asks its author to do, if it is or holds a note to self.
export const todoIn = (text: string | undefined) => (text && (isNote(text) || CHECK.test(text)) ? text.trim() : null);
export const wanted = (text: string) => text.replace(/^[^:]{0,40}:\s*/, "").trim(); // what the note asks for
