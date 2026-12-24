// Puts packets together: which questions, in which order, with which letters. Pure: the seed is passed in.
export function dice(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6d2b79f5; let t = Math.imul(h ^ (h >>> 15), 1 | h); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const shuffled = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const LETTERS = ["A", "B", "C", "D"];

// Letters for a run of questions: each letter about as often as the others, and never more than three in a row.
export function letters(n, r) {
  const out = [];
  while (out.length < n) out.push(...shuffled([0, 1, 2, 3], r));
  for (let i = 3; i < n; i++) if (out[i] === out[i - 1] && out[i] === out[i - 2] && out[i] === out[i - 3]) { const j = out.findIndex((x, k) => k > i && x !== out[i]); if (j > 0) [out[i], out[j]] = [out[j], out[i]]; }
  return out.slice(0, n);
}
const place = (q, at, r) => { const w = shuffled(q.wrong, r); w.splice(at, 0, { ...q.right, right: true }); return w; };

// Sets for a number of questions, spread over the chosen topics. A set is kept whole whenever it can be.
export function chooseSets(sets, topics, count, seed, skip = new Set()) {
  const r = dice(`${seed}:sets`), pool = shuffled(sets.filter((s) => !skip.has(s.id) && s.questions.some((q) => topics.includes(q.topic))), r), used = Object.fromEntries(topics.map((t) => [t, 0])), out = [];
  let left = count;
  while (left > 0 && pool.length) {
    // The next set is the one that helps the topic with the fewest questions so far.
    let best = -1, score = Infinity;
    pool.forEach((s, i) => { const qs = s.questions.filter((q) => topics.includes(q.topic)), v = qs.reduce((a, q) => a + used[q.topic], 0) / qs.length + (qs.length > left ? 2 : 0) + (qs.length < s.questions.length ? 0.6 : 0); if (v < score) { score = v; best = i; } });
    const s = pool.splice(best, 1)[0], qs = s.questions.filter((q) => topics.includes(q.topic)).slice(0, left);
    qs.forEach((q) => used[q.topic]++); left -= qs.length; out.push({ ...s, questions: qs });
  }
  return out;
}
// One printed version: numbered questions with letters. Version B has the same questions in another order.
export function version(sets, seed, name = "A") {
  const r = dice(`${seed}:${name}`), order = name === "A" ? sets : shuffled(sets, r), total = order.reduce((a, s) => a + s.questions.length, 0), at = letters(total, r);
  let n = 0;
  return order.map((s) => ({ ...s, first: n + 1, questions: s.questions.map((q) => { const i = n++; return { ...q, n: n, answers: place(q, at[i], r), key: LETTERS[at[i]] }; }) }));
}
export const keyOf = (v) => v.flatMap((s) => s.questions.map((q) => ({ n: q.n, key: q.key, topic: q.topic, skill: q.skill })));
