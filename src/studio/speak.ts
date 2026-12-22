// Turning narration into something a voice can read well: years, kings and
// money as a teacher would say them, cut into breaths, then the finished takes
// joined and levelled like a studio recording. Pure.
import { marked, type SayAs } from "./say.ts";

const small = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens = "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const two = (n: number): string => (n < 20 ? small[n] : tens[Math.floor(n / 10)] + (n % 10 ? "-" + small[n % 10] : ""));
const irregular: Record<string, string> = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };
export function ordinal(n: number): string {
  const words = two(n), cut = words.lastIndexOf("-") + 1, last = words.slice(cut);
  return words.slice(0, cut) + (irregular[last] ?? (last.endsWith("y") ? last.slice(0, -1) + "ieth" : last + "th"));
}
export function yearWords(y: number): string {
  if (y < 100) return two(y);
  const [a, b] = [Math.floor(y / 100), y % 100];
  if (y < 1000) return b ? `${small[a]} ${b < 10 ? "oh " : ""}${two(b)}` : `${small[a]} hundred`;
  if (y >= 2000 && y < 2010) return `two thousand${b ? " " + small[b] : ""}`;
  if (b === 0) return y % 1000 ? `${two(a)} hundred` : `${small[y / 1000]} thousand`;
  if (y > 1000 && y < 1010) return `one thousand ${small[b]}`;
  return `${two(a)} ${b < 10 ? "oh " : ""}${two(b)}`;
}
const decade = (y: number) => {
  const words = yearWords(y);
  return words.endsWith("y") ? words.slice(0, -1) + "ies" : words + "s"; // the eighteen sixties, the nineteen hundreds
};
const numerals: [string, number][] = [["X", 10], ["IX", 9], ["V", 5], ["IV", 4], ["I", 1]];
function roman(text: string): number | null {
  let rest = text, n = 0;
  for (const [s, v] of numerals) while (rest.startsWith(s) && n < 39) [rest, n] = [rest.slice(s.length), n + v];
  if (rest || !n) return null;
  let back = "", left = n;
  for (const [s, v] of numerals) while (left >= v) [back, left] = [back + s, left - v];
  return back === text ? n : null;
}
const months = "January|February|March|April|May|June|July|August|September|October|November|December";
const kings = "Alexander|Catherine|Charles|Christian|Constantine|Cyrus|Darius|Edward|Elizabeth|Francis|Frederick|George|Gustav|Henry|Isabella|Ivan|James|John|Joseph|Justinian|Leopold|Louis|Mary|Mehmed|Murad|Napoleon|Nicholas|Otto|Paul|Peter|Philip|Pius|Ramses|Richard|Selim|Suleiman|Umberto|Urban|Victoria|Wilhelm|William|Xerxes";

// As it is said, not as it is written.
export function aloud(text: string): string {
  return text
    .replace(/\*+/g, "").replace(/[‘’]/g, "'").replace(/[\u00a0\t]+/g, " ")
    .replace(/\b(World War|Part|Chapter|Act|Volume|Book|Phase|Article|Title|Section|Super Bowl)\s+([IVX]+)\b/g, (m, w, r) => (roman(r) ? `${w} ${two(roman(r)!)}` : m))
    .replace(new RegExp(`\\b(${kings})\\s+I\\b(?!'(?!s\\b))`, "g"), "$1 the first")
    .replace(/\b([A-Z][\p{L}]{2,})\s+([IVX]{2,}|[VX])\b(?!'(?!s\b))/gu, (m, w, r) => (roman(r) && !(r.length === 1 && !new RegExp(`^(${kings})$`).test(w)) ? `${w} the ${ordinal(roman(r)!)}` : m))
    .replace(/\b(c|ca)\.\s*(?=\d)/g, "around ").replace(/\bvs\.?(?=\s)/g, "versus").replace(/\bNo\.\s*(?=\d)/g, "number ")
    .replace(/(^|[^\d,.])(\d{1,4})\s*[-–]\s*(\d{1,4})\s*(BCE|BC|CE|AD)\b/g, (_, b, x, y, e) => `${b}${yearWords(+x)} to ${yearWords(+y)} ${letters(e)}`)
    .replace(/(^|[^\d,.$£€])(\d{1,4})\s*(BCE|BC|CE|AD)\b/g, (_, b, y, e) => `${b}${yearWords(+y)} ${letters(e)}`)
    .replace(/\bAD\s+(\d{1,4})\b/g, (_, y) => `A D ${yearWords(+y)}`)
    .replace(/(^|[^\d,.$£€¥])(1\d{3}|20\d\d)\s*[-–]\s*(1\d{3}|20\d\d|\d\d)\b(?![,.]\d)/g, (_, b, x, y) => `${b}${yearWords(+x)} to ${y.length === 2 ? two(+y) : yearWords(+y)}`)
    .replace(/(^|[^\d,.$£€¥])([12]\d\d0)'?s\b/g, (_, b, y) => b + decade(+y))
    .replace(new RegExp(`\\b(${months})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*[:,]?\\d)`, "g"), (m, w, d) => (+d >= 1 && +d <= 31 ? `${w} ${ordinal(+d)}` : m))
    .replace(new RegExp(`(\\bthe\\s+)?\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${months})\\b`, "gi"), (m, the, d, w) => (+d >= 1 && +d <= 31 ? `${the ?? "the "}${ordinal(+d)} of ${w}` : m))
    .replace(/(^|[^\d,.$£€¥])(1\d{3}|20\d\d)\b(?![,.]\d|\s*(?:percent|%))/g, (_, b, y) => b + yearWords(+y))
    .replace(/([€¥])\s?(\d[\d,.]*\d|\d)((?:\s(?:hundred|thousand|million|billion|trillion))?)/g, (_, c, n, m) => `${n}${m} ${c === "€" ? "euros" : "yen"}`)
    .replace(/(\d)\s?km\b/g, "$1 kilometers").replace(/(\d)\s?kg\b/g, "$1 kilograms").replace(/(\d)\s?mph\b/g, "$1 miles an hour").replace(/(\d)\s?ft\b\.?/g, "$1 feet")
    .replace(/(\S)\s*[–—]\s*(\S)/g, "$1 — $2").replace(/ {2,}/g, " ").trim();
}
const letters = (s: string) => s.split("").join(" ");

export type Breath = { text: string; sounds: string[]; pause: number };
const SHORT = /(?:^|\s|["“(])(?:Mr|Mrs|Ms|Dr|St|Gen|Col|Capt|Lt|Sgt|Gov|Sen|Rep|Prof|Rev|Jr|Sr|Mt|Ft|etc|e\.g|i\.e|[A-Z]|(?:[A-Z]\.)+[A-Z])\.$/;
// The narration in breaths: a sentence each, long ones at a comma. The voice
// can hold about 500 sounds at a time and quietly drops the rest.
export function breathsOf(narration: string, own: SayAs[] = [], rest = 1): Breath[] {
  const out: Breath[] = [];
  for (const para of narration.split(/\n+/)) {
    const said = aloud(para), parts: string[] = [];
    let from = 0;
    for (const m of said.matchAll(/[.!?…]+["”')\]]*(?=\s|$)/g)) {
      const end = m.index + m[0].length, part = said.slice(from, end);
      if (m[0] === "." && SHORT.test(part) && end < said.length) continue;
      if (/^\s+[a-z]/.test(said.slice(end)) && !/[!?]/.test(m[0])) continue;
      parts.push(part);
      from = end;
    }
    parts.push(said.slice(from));
    for (const p of parts.flatMap(shorter)) {
      const text = p.trim();
      if (!/[\p{L}\p{N}]/u.test(text)) continue;
      const wait = /(…|\.{3})["”']?$/.test(text) ? 0.6 : /\?["”']?$/.test(text) ? 0.42 : /[.!]["”']?$/.test(text) ? 0.32 : 0.14;
      out.push({ ...marked(/[\p{L}\p{N}]$/u.test(text) ? text + (wait === 0.14 ? "." : "") : text, own), pause: wait * rest });
    }
    const last = out[out.length - 1];
    if (last) last.pause = Math.max(last.pause, 0.65 * rest);
  }
  if (out.length) out[out.length - 1].pause = 0;
  return out;
}
const MOST = 240;
function shorter(s: string): string[] {
  if (s.length <= MOST) return [s];
  const spots = [...s.matchAll(/[;:,—]\s|\s(?=(?:and|but|because|which|while|so)\s)/g)].map((m) => m.index + (/[;:,—]/.test(m[0]) ? 1 : 0)), any = spots.length ? spots : [...s.matchAll(/\s/g)].map((m) => m.index);
  const at = any.reduce((a, b) => (Math.abs(b - s.length / 2) < Math.abs(a - s.length / 2) ? b : a), any[0] ?? Math.floor(s.length / 2));
  return at <= 0 || at >= s.length - 1 ? [s.slice(0, MOST), ...shorter(s.slice(MOST))] : [...shorter(s.slice(0, at)), ...shorter(s.slice(at))];
}

// ---- Sound ------------------------------------------------------------------
// Only the talking: the voice leaves a silence at both ends of every breath.
export function talkOf(x: Float32Array, rate: number): Float32Array {
  const step = Math.round(rate * 0.01), n = Math.floor(x.length / step), loud = Array.from({ length: n }, (_, i) => {
    let m = 0;
    for (let k = i * step; k < (i + 1) * step; k++) m = Math.max(m, Math.abs(x[k]));
    return m;
  });
  const gate = Math.max(...loud, 0) * 0.012; // low on purpose: an s or an f begins very quietly
  const a = loud.findIndex((v) => v > gate), b = loud.findLastIndex((v) => v > gate);
  if (a < 0 || gate <= 0) return new Float32Array(0);
  const out = x.slice(Math.max(0, (a - 4) * step), Math.min(x.length, (b + 8) * step)), fade = Math.min(out.length >> 1, Math.round(rate * 0.012));
  for (let i = 0; i < fade; i++) {
    out[i] *= i / fade;
    out[out.length - 1 - i] *= i / fade;
  }
  return out;
}
export function joined(parts: { samples: Float32Array; pause: number }[], rate: number): Float32Array {
  const lead = Math.round(rate * 0.06), gaps = parts.map((p) => Math.round(rate * p.pause)), out = new Float32Array(lead * 2 + parts.reduce((n, p, i) => n + p.samples.length + gaps[i], 0));
  let at = lead;
  parts.forEach((p, i) => {
    out.set(p.samples, at);
    at += p.samples.length + gaps[i];
  });
  return out;
}
type Biquad = [number, number, number, number, number];
function filter(x: Float32Array, [b0, b1, b2, a1, a2]: Biquad) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x[i], y1, y];
    x[i] = y;
  }
}
const highpass = (f: number, rate: number): Biquad => {
  const w = (2 * Math.PI * f) / rate, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al;
  return [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - al) / a0];
};
const bell = (f: number, db: number, q: number, rate: number): Biquad => {
  const w = (2 * Math.PI * f) / rate, c = Math.cos(w), A = 10 ** (db / 40), al = Math.sin(w) / (2 * q), a0 = 1 + al / A;
  return [(1 + al * A) / a0, (-2 * c) / a0, (1 - al * A) / a0, (-2 * c) / a0, (1 - al / A) / a0];
};
// How loud the talking is, leaving out the pauses. In decibels.
export function loudness(x: Float32Array, rate: number): number {
  const step = Math.round(rate * 0.05), all: number[] = [];
  for (let i = 0; i + step <= x.length; i += step) {
    let sum = 0;
    for (let k = i; k < i + step; k++) sum += x[k] * x[k];
    all.push(sum / step);
  }
  const top = Math.max(...all, 0), on = all.filter((v) => v > top * 0.003);
  return on.length ? 10 * Math.log10(on.reduce((a, b) => a + b, 0) / on.length) : -Infinity;
}
export const LEVEL = -18, CEILING = 0.89;
// What a sound engineer would do: no rumble, a little body and air, quiet words
// brought up, and the same loudness in every scene.
export function mastered(raw: Float32Array, rate: number): Float32Array {
  const x = raw.slice(), before = loudness(x, rate);
  if (!Number.isFinite(before)) return x;
  filter(x, highpass(75, rate));
  filter(x, bell(180, 1.2, 0.9, rate));
  filter(x, bell(Math.min(4200, rate * 0.4), 1.8, 0.8, rate));
  const up = 10 ** ((-20 - before) / 20), attack = Math.exp(-1 / (rate * 0.004)), release = Math.exp(-1 / (rate * 0.12));
  let env = 0;
  for (let i = 0; i < x.length; i++) {
    x[i] *= up;
    const v = Math.abs(x[i]);
    env = v > env ? attack * (env - v) + v : release * (env - v) + v;
    const db = 20 * Math.log10(env + 1e-6);
    if (db > -20) x[i] *= 10 ** ((-20 - db) * 0.45 / 20);
  }
  const gain = 10 ** ((LEVEL - loudness(x, rate)) / 20), knee = CEILING * 0.75;
  for (let i = 0; i < x.length; i++) {
    const v = x[i] * gain, a = Math.abs(v);
    x[i] = a <= knee ? v : Math.sign(v) * (knee + (CEILING - knee) * Math.tanh((a - knee) / (CEILING - knee)));
  }
  return x;
}
export function wavOf(x: Float32Array, rate: number): Blob {
  const v = new DataView(new ArrayBuffer(44 + x.length * 2)), word = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); word(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, "data"); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  return new Blob([v.buffer as ArrayBuffer], { type: "audio/wav" });
}
