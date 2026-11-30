// The bracket engine: pure and seeded (no Date.now, no Math.random), so a bracket can be replayed and tested. State is plain JSON.
export const ROUND_NAMES = { 32: "ROUND OF 32", 16: "ROUND OF 16", 8: "QUARTERFINALS", 4: "SEMIFINALS", 2: "THE FINAL" };
export const roundName = (size) => ROUND_NAMES[size] ?? `ROUND OF ${size}`;

export function rng(seed) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shuffled(arr, seed) { const r = rng(seed), a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Contenders are shuffled into seeds 1..N, then paired in order. Needs a power of two (32). */
export function start(names, seed) {
  if (names.length < 2 || (names.length & (names.length - 1)) !== 0) throw new Error("A bracket needs 2, 4, 8, 16 or 32 contenders.");
  const field = shuffled(names, seed).map((name, i) => ({ name, seed: i + 1 }));
  return { total: field.length, size: field.length, current: field, next: [], idx: 0, log: [], champion: null };
}
/** The two contenders on screen now, or null once there is a champion. */
export const matchup = (st) => (st.champion ? null : [st.current[st.idx * 2], st.current[st.idx * 2 + 1]]);
export const matchesInRound = (st) => st.size / 2;
export const matchNumber = (st) => st.idx + 1;
export const picksMade = (st) => st.log.length;
export const totalPicks = (st) => st.total - 1;

/** side: 0 (left) or 1 (right). Returns a new state; the old one is untouched. */
export function pick(st, side) {
  if (st.champion) return st;
  const [left, right] = matchup(st), winner = side === 1 ? right : left, loser = side === 1 ? left : right;
  const log = [...st.log, { size: st.size, idx: st.idx, left, right, winner, loser, field: st.current }];
  const next = [...st.next, winner];
  if (st.idx + 1 < st.size / 2) return { ...st, next, idx: st.idx + 1, log };
  if (next.length === 1) return { ...st, next: [], current: next, size: 1, idx: 0, log, champion: next[0] };
  return { ...st, current: next, next: [], size: next.length, idx: 0, log };
}
/** Take back the last pick (also works from the champion screen). */
export function undo(st) {
  if (!st.log.length) return st;
  const last = st.log[st.log.length - 1], rows = st.log.filter((l) => l.size === last.size);
  return { ...st, champion: null, size: last.size, current: last.field, next: rows.slice(0, -1).map((l) => l.winner), idx: last.idx, log: st.log.slice(0, -1) };
}
/** Everyone the champion beat, in order. */
export const championPath = (st) => (st.champion ? st.log.filter((l) => l.winner.seed === st.champion.seed).map((l) => ({ size: l.size, beat: l.loser })) : []);
/** The semifinalists and finalists, for the recap. */
export const finalFour = (st) => st.log.filter((l) => l.size <= 4).flatMap((l) => [l.left, l.right]).filter((c, i, a) => a.findIndex((x) => x.seed === c.seed) === i);
