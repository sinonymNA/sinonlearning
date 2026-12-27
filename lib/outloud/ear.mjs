// What to do with a recording before and after the listening: where to cut it, and what a mishearing looks like. Pure; samples are plain numbers at 16,000 a second.
export const RATE = 16000, LONGEST = 26; // the listener takes 30 seconds at a time and quietly drops the rest
const STEP = 0.02;

/** How loud each fiftieth of a second is. */
export function levels(x, rate = RATE) {
  const n = Math.round(rate * STEP), out = new Float32Array(Math.floor(x.length / n));
  for (let i = 0; i < out.length; i++) { let s = 0; for (let k = i * n; k < (i + 1) * n; k++) s += x[k] * x[k]; out[i] = Math.sqrt(s / n); }
  return out;
}
/** Stretches of talking as [start, end] in seconds. Breaths and gaps under 0.35 s stay inside. */
export function spans(x, rate = RATE) {
  const l = levels(x, rate); if (l.length < 5) return [];
  const s = [...l].sort((a, b) => a - b), low = s[Math.floor(s.length * 0.08)], high = s[Math.floor(s.length * 0.95)]; if (high < 0.004 || high < low * 2) return [];
  const gate = Math.max(low * 1.7, low + (high - low) * 0.08), out = [];
  l.forEach((v, i) => { if (v < gate) return; const t = i * STEP, last = out.at(-1); if (last && t - last[1] < 0.35) last[1] = t + STEP; else out.push([t, t + STEP]); });
  return out.filter(([a, b]) => b - a >= 0.12);
}
/** Pieces to listen to, cut only where the person paused. `gap` is the silence before the piece: a long one starts a new paragraph. */
export function pieces(x, rate = RATE) {
  const all = spans(x, rate), out = []; if (!all.length) return out;
  const total = x.length / rate, hard = all.flatMap(([a, b]) => { const n = Math.ceil((b - a) / LONGEST); return Array.from({ length: n }, (_, i) => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]); }); // somebody who never pauses is still heard
  for (const [a, b] of hard) { const last = out.at(-1), gap = last ? a - last.b : 0; if (last && gap < 2.2 && b - last.a <= LONGEST && (b - last.a < 20 || gap < 0.5)) last.b = b; else out.push({ a, b, gap }); }
  return out.map((p) => ({ from: Math.max(0, p.a - 0.2), to: Math.min(total, p.b + 0.3), gap: p.gap }));
}
/** The listener makes things up over silence and noise: sounds in brackets, thanks for watching, one word again and again. */
export function real(text) {
  let t = String(text ?? "").replace(/[[(*♪][^\])*♪]*[\])*♪]/g, " ").replace(/\s+/g, " ").trim();
  if (/^(thank you( so much)?( for watching)?|thanks for watching.*|you|bye|\.+|subtitles? by.*)[.!]*$/i.test(t)) return "";
  t = `${t} `.replace(/\b((?:[\w']+[ ,.]+){1,6}?)(?:\1){3,}/gi, "$1").trim();
  return /[\p{L}\p{N}]/u.test(t) ? t : "";
}

/** Hands free: hears when somebody starts talking and when they have finished. Feed it a loudness and a time in seconds, many times a second. */
export function listener(known = 0) { // `known`: the noise learnt by the last one
  let floor = known || 1, start = null, said = 0, last = null, before = null, run = 0;
  return {
    feed(level, t) {
      const dt = before === null ? 0 : Math.min(0.5, t - before); before = t; start ??= t;
      if (floor === 1) floor = Math.min(level, 0.05); if (!known && t - start < 0.5) floor = Math.min(floor * 1.05, Math.max(level, 0.0015), 0.05); // half a second to learn the place
      const talking = level > Math.max(0.007, floor * 2.6);
      // The world's own noise: falls to a quiet moment at once, and rises slowly, so that wind is learnt and talking is not.
      floor = level < floor ? floor + (level - floor) * Math.min(1, dt * 5) : floor * (1 + dt * (talking ? 0.05 : 0.5)); floor = Math.min(0.08, Math.max(0.0015, floor));
      run = talking ? run + dt : 0; if (talking) { said += dt; if (run > 0.12) last = t; }
      const spoke = said > 0.35 && last !== null; return { talking, spoke, floor, quiet: t - (spoke ? last : start) };
    },
  };
}
