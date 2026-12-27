// The shape of a voice: how loud and how high, moment by moment. It draws two people one over the other and gives no mark, because no free tool can judge an accent.
const HOP = 0.01;
/** @param {Float32Array|number[]} x @param {number} rate */
export function shape(x, rate) {
  const hop = Math.round(rate * HOP), size = Math.round(rate * 0.04), n = Math.max(0, Math.floor((x.length - size) / hop)); if (n < 8) return null;
  const loud = new Array(n); let top = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < size; k++) { const v = x[i * hop + k]; s += v * v; } loud[i] = Math.sqrt(s / size); top = Math.max(top, loud[i]); }
  const quiet = [...loud].sort((a, b) => a - b)[Math.floor(n * 0.1)], gate = Math.max(top * 0.09, Math.min(quiet * 2.5, top * 0.3)); if (top < 0.004) return null; // nobody spoke
  let a = loud.findIndex((v) => v > gate), b = n - 1; while (b > a && loud[b] <= gate) b--; if (b - a < 8) return null;
  const step = Math.max(1, Math.floor(rate / 8000)), lo = Math.floor(rate / step / 400), hi = Math.ceil(rate / step / 70), pitch = [];
  for (let i = a; i <= b; i++) pitch.push(loud[i] > gate * 1.6 ? hum(x, i * hop, size, step, lo, hi, rate / step) : null);
  const sung = pitch.filter((p) => p).sort((p, q) => p - q), mid = sung[Math.floor(sung.length / 2)] ?? null;
  const smooth = loud.slice(a, b + 1).map((_, i, all) => { let s = 0, c = 0; for (let k = -3; k <= 3; k++) if (all[i + k] !== undefined) { s += loud[a + i + k]; c++; } return s / c / top; });
  return { seconds: (b - a + 1) * HOP, loud: smooth, pitch: pitch.map((p) => (p && mid ? Math.max(-9, Math.min(9, 12 * Math.log2(p / mid))) : null)) };
}
function hum(x, at, size, step, lo, hi, rate) {
  const n = Math.floor(size / step), long = n + hi, y = new Array(long); for (let i = 0; i < long; i++) y[i] = x[at + i * step] ?? 0;
  let best = 0, lag = 0; const score = [];
  for (let L = lo; L <= hi; L++) { let s = 0, e = 0, f = 0; for (let i = 0; i < n; i++) { s += y[i] * y[i + L]; e += y[i] * y[i]; f += y[i + L] * y[i + L]; } const r = s / (Math.sqrt(e * f) || 1); score.push(r); if (r > best) { best = r; lag = L; } }
  if (best < 0.6) return null;
  for (let L = lo; L < lag; L++) if (score[L - lo] > best * 0.93 && score[L - lo] >= (score[L - lo - 1] ?? 0) && score[L - lo] >= score[L - lo + 1]) { lag = L; break; } // the first strong echo is the note, later ones are octaves below it
  return rate / lag;
}
/** Something a person can do about it, in plain words. Only what the two curves really show. */
export function notice(mine, theirs) {
  const r = mine.seconds / theirs.seconds;
  if (r > 1.45) return `Yours took ${r.toFixed(1)} times as long. Try to say it in one breath.`;
  if (r < 0.65) return "Yours went by quicker than theirs. Hold the long vowels.";
  let gap = 0, run = 0; for (const v of mine.loud) { run = v < 0.06 ? run + 1 : 0; gap = Math.max(gap, run); } let rest = 0; run = 0; for (const v of theirs.loud) { run = v < 0.06 ? run + 1 : 0; rest = Math.max(rest, run); }
  if (gap * HOP > Math.max(0.3, rest * HOP * 2)) return "There is a gap in yours. Run the words together, the way they do.";
  const peak = (s) => s.loud.indexOf(Math.max(...s.loud)) / s.loud.length, d = peak(mine) - peak(theirs);
  if (Math.abs(d) > 0.28) return d > 0 ? "They lean on it earlier than you do." : "They lean on it later than you do.";
  return "The length is close. Now listen to both and trust your ear.";
}
/** A line through the values, in a box of this width and height. Gaps in the voice are left open. */
export function trace(values, wide, high, lo, hi) {
  let d = "", up = true; values.forEach((v, i) => { if (v === null) { up = true; return; } const x = (i / Math.max(1, values.length - 1)) * wide, y = high - ((v - lo) / (hi - lo)) * high; d += `${up ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`; up = false; }); return d;
}
