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
