// What a visitor has done, kept on their own device. Pure except for the two lines that touch localStorage.
export const KEY = "courses:v1";
/** @typedef {{ part: number, at: number, seen: number[], votes: Record<string, number>, read: boolean, game: number | null, letter: string, check: number | null }} Mine */
/** @returns {Mine} */
export const blank = () => ({ part: 1, at: 0, seen: [], votes: {}, read: false, game: null, letter: "", check: null });
/** @param {any} v anything that was stored @returns {Mine} */
export function tidy(v) { const o = v && typeof v === "object" ? v : {}, b = blank(); return { part: [1, 2, 3].includes(o.part) ? o.part : b.part, at: Number.isFinite(o.at) && o.at > 0 ? o.at : 0, seen: Array.isArray(o.seen) ? [...new Set(o.seen.filter((n) => [1, 2, 3].includes(n)))] : [], votes: o.votes && typeof o.votes === "object" && !Array.isArray(o.votes) ? Object.fromEntries(Object.entries(o.votes).filter(([, n]) => Number.isInteger(n) && n >= 0 && n < 3)) : {}, read: o.read === true, game: Number.isFinite(o.game) ? o.game : null, letter: typeof o.letter === "string" ? o.letter.slice(0, 8000) : "", check: Number.isInteger(o.check) && o.check >= 0 && o.check <= 5 ? o.check : null }; }
export const done = (m) => ({ watch: m.seen.length === 3, read: m.read, do: m.game !== null && m.letter.trim().split(/\s+/).length >= 40, check: m.check !== null });
export const next = (m) => Object.entries(done(m)).find(([, ok]) => !ok)?.[0] ?? null;
export function load() { try { return tidy(JSON.parse(localStorage.getItem(KEY) ?? "{}").bubbles); } catch { return blank(); } }
export function save(m) { try { localStorage.setItem(KEY, JSON.stringify({ bubbles: m })); } catch { /* a full or closed store: the page still works */ } }
