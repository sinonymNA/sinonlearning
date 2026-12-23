// Pure text and number helpers for the scenes (no React), tested in
// arcade-server/tests/studio.test.mjs.

function wrap(words: string[], width: number): string[] {
  const lines: string[] = [];
  for (const w of words) {
    const last = lines.length - 1;
    if (last >= 0 && lines[last].length + 1 + w.length <= width) lines[last] += " " + w;
    else lines.push(w);
  }
  return lines;
}

// Splits narration into caption lines, one sentence at a time. A long sentence
// uses the fewest lines that fit, then the narrowest width that still gives
// that many, which evens them out and leaves no stray last word.
export function captionChunks(text: string, maxChars: number): string[] {
  return text
    .trim()
    .split(/(?<=[.!?]["”’)]?)\s+/)
    .flatMap((sentence) => {
      const words = sentence.split(/\s+/).filter(Boolean);
      let lines = wrap(words, maxChars);
      for (let width = maxChars - 1; width > 0; width--) {
        const tighter = wrap(words, width);
        if (tighter.length > lines.length) break;
        lines = tighter;
      }
      return lines;
    });
}

// A sentence, then a short punchy one: "They attack the walls. Twice they are
// pushed back." Once is style, but it is what every chatbot does. Gives back the
// pair, or null. Questions are left alone: they ask for something.
export function choppy(text: string): string | null {
  const all = text.trim().split(/(?<=[a-z\d)]{2}[.!]["”’)]?)\s+(?=["“‘]?[A-Z\d])/).filter((s) => !/^\W*$/.test(s)), long = (s: string) => s.split(/\s+/).length;
  for (let i = 1; i < all.length; i++) if (long(all[i]) <= 6 && long(all[i - 1]) >= 3 && !/\?/.test(all[i] + all[i - 1]) && !/\b(Dr|Mr|Mrs|Ms|St|Gen|Col|Capt|Lt|Sgt|Jr|Sr|vs|No)\.$/.test(all[i - 1])) return `${all[i - 1]} ${all[i]}`;
  return null;
}

// The line on screen at t (0..1) through the scene; longer lines stay longer.
export function captionAt(text: string, maxChars: number, t: number): string {
  const chunks = captionChunks(text, maxChars);
  const total = chunks.reduce((n, c) => n + c.length, 0);
  let end = 0;
  for (const c of chunks) {
    end += c.length / total;
    if (end > t) return c;
  }
  return chunks[chunks.length - 1] ?? "";
}

// "$4.2 billion" → prefix "$", value 4.2, suffix " billion". The number keeps
// its own decimals and commas while counting. Text without a number is shown
// as it is. Plain years count up from 100 years earlier, not from zero.
export function metricAt(metric: string, t: number): string {
  const m = /^([^\d]*)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/.exec(metric);
  if (!m || t >= 1) return metric;
  const [, prefix, digits, suffix] = m;
  const value = Number(digits.replace(/,/g, ""));
  const decimals = digits.split(".")[1]?.length ?? 0;
  const isYear = /^(1\d{3}|20\d{2})$/.test(digits) && !prefix.trim() && !suffix.trim();
  const from = isYear ? value - 100 : 0;
  const now = from + (value - from) * t;
  return (
    prefix +
    now.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: digits.includes(","),
    }) +
    suffix
  );
}

// How far right a line has got when `t` of its length is drawn, so the shading
// under a chart keeps step with the line above it.
export function drawnTo(points: number[][], t: number): number {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let left = t * lengths.reduce((a, b) => a + b, 0);
  for (const [i, n] of lengths.entries()) {
    if (left <= n) return points[i][0] + (n ? left / n : 0) * (points[i + 1][0] - points[i][0]);
    left -= n;
  }
  return points[points.length - 1][0];
}

// "The *big* idea" → parts, with the starred words marked.
export function starred(text: string): { text: string; star: boolean }[] {
  return text.split("*").map((part, i) => ({ text: part, star: i % 2 === 1 })).filter((p) => p.text);
}
export const unstar = (text: string) => text.replace(/\*/g, "");

// A word and when it is said: seconds in wordTimes, 0..1 through the scene in captionWords.
export type Word = { text: string; from: number; to: number };
const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean);
// How long a word is once it is said, in letters. "1066" is "ten sixty-six",
// and BCE is spelled out.
function saidLength(w: string): number {
  const bare = w.replace(/[’']s\b/g, "").replace(/[^\p{L}\p{N},.$€£%]/gu, "").replace(/[.,]+$/, "");
  if (/\d/.test(bare)) {
    const digits = bare.replace(/\D/g, "").length, whole = /,\d{3}/.test(bare) ? bare.replace(/[^1-9]/g, "").length * 6 + 9 : digits * 3.5;
    return Math.max(w.length, whole + (/[$€£%]/.test(bare) ? 7 : 0));
  }
  return /^(\p{Lu}\.?){2,5}$/u.test(bare) ? bare.replace(/\./g, "").length * 5 : w.length;
}
const PAUSE = /[.!?]["”’)]?$/, BREATH = /[,;:]["”’)]?$|[—–-]$/;

// When each word is said, in seconds. Longer words take longer. With the
// stretches of speech found in the recording, the pauses between them are laid
// against the likeliest gaps between words (a full stop before a comma, a
// comma before anywhere else), and words are only ever placed on speech.
export function wordTimes(text: string, seconds: number, speech?: [number, number][]): Word[] {
  const words = wordsOf(text);
  if (!words.length) return [];
  const spans = speech?.filter(([a, b]) => b > a) ?? [];
  if (!spans.length) {
    const cost = words.map((w) => saidLength(w) + 2 + (PAUSE.test(w) ? 6 : BREATH.test(w) ? 3 : 0));
    const total = cost.reduce((a, b) => a + b, 0);
    let at = 0;
    return words.map((w, i) => ({ text: w, from: (at / total) * seconds, to: ((at += cost[i]) / total) * seconds }));
  }
  const weight = words.map((w) => saidLength(w) + 2), sum = [0];
  for (const w of weight) sum.push(sum[sum.length - 1] + w);
  const n = words.length, talk = spans.reduce((t, [a, b]) => t + b - a, 0), said = sum.map((s) => (s / sum[n]) * talk);
  // best[i]: the least cost of putting the pauses so far at or before word i.
  let best = Array.from({ length: n + 1 }, (_, i) => (i ? Infinity : 0)), clock = 0;
  const from: number[][] = [];
  for (let j = 0; j < spans.length - 1; j++) {
    clock += spans[j][1] - spans[j][0];
    const gap = spans[j + 1][0] - spans[j][1], next = Array<number>(n + 1).fill(Infinity), back = Array<number>(n + 1).fill(0);
    let low = Infinity, at = 0;
    for (let i = 0; i <= n; i++) {
      // A stretch with no words in it is a cough or an "um": allowed, at a price.
      const same = best[i] + 0.8, before = low;
      const here = Math.min(same, before);
      const off = (said[i] - clock) / 0.7, last = words[i - 1] ?? "";
      const place = i === 0 || i === n ? 1.5 : PAUSE.test(last) ? 0 : BREATH.test(last) ? 0.12 : 0.25 + Math.min(1.2, gap * 1.4);
      next[i] = here + off * off + place;
      back[i] = same <= before ? i : at;
      if (best[i] < low) [low, at] = [best[i], i];
    }
    best = next;
    from.push(back);
  }
  const cuts = [n];
  // The last stretch may be empty too, so the end is wherever it is cheapest.
  let i = best.reduce((m, c, k) => (c + (k === n ? 0.8 : 0) < best[m] + (m === n ? 0.8 : 0) ? k : m), 0);
  for (let j = spans.length - 2; j >= 0; j--) {
    cuts.unshift(i);
    i = from[j][i];
  }
  const out: Word[] = [];
  spans.forEach(([a, b], j) => {
    const first = j ? cuts[j - 1] : 0, last = cuts[j], all = sum[last] - sum[first];
    for (let k = first; k < last; k++) out.push({ text: words[k], from: a + ((sum[k] - sum[first]) / all) * (b - a), to: a + ((sum[k + 1] - sum[first]) / all) * (b - a) });
  });
  return out;
}

// Splits narration into groups of a few words, each word with its own moment,
// for captions that follow the voice.
export function captionWords(text: string, maxChars: number, seconds: number = 1, speech?: [number, number][]): Word[][] {
  const times = wordTimes(text, seconds, speech);
  let at = 0;
  return captionChunks(text, maxChars).map((line) => line.split(" ").map(() => { const w = times[at++]; return { text: w.text, from: w.from / seconds, to: w.to / seconds }; }));
}

const stamp = (s: number, sep: string) => {
  const ms = Math.round(s * 1000);
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`;
};
// Subtitles for YouTube, from { start, length, text } per scene in seconds.
export function srt(scenes: { start: number; length: number; text: string; speech?: [number, number][] }[]): string {
  const out: string[] = [];
  for (const s of scenes)
    for (const g of captionWords(s.text, 60, s.length, s.speech))
      out.push(`${out.length + 1}\n${stamp(s.start + g[0].from * s.length, ",")} --> ${stamp(s.start + g[g.length - 1].to * s.length, ",")}\n${g.map((w) => w.text).join(" ")}\n`);
  return out.join("\n");
}
