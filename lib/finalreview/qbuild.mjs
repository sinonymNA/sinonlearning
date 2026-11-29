// Builders for question-bank items. Authoring stays compact: write the correct answer and the wrong answers with the reason each is wrong,
// and the builder shuffles the choices deterministically from the item id (so keys are not all in the same place and ids stay stable).
import { SKILL_BY_ID } from "./taxonomy.mjs";

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rngFor = (seed) => { let a = hash(seed) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function shuffled(arr, seed) { const a = arr.slice(), r = rngFor(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const LET = "abcdefgh";
export const ROLES = ["diag", "follow", "indep", "guided", "mixed"];
const TAGROLE = { d: "diag", f: "follow", i: "indep", g: "guided", m: "mixed" };
export const ITEM_VERSION = 1;

function base(skillId, tag, dok, extra) {
  const sk = SKILL_BY_ID.get(skillId); if (!sk) throw new Error("unknown skill " + skillId);
  const role = TAGROLE[tag[0]]; if (!role) throw new Error("bad tag " + tag);
  return { id: `${skillId}:${tag}`, v: ITEM_VERSION, skill: skillId, std: sk.std, domain: sk.domain, lesson: sk.lesson, group: sk.group, role, dok, ...extra };
}
/** Single answer. bad: [[text, why this is wrong], ...] (2 to 4 of them). */
export function mc(skill, tag, dok, stem, ok, bad, why, o = {}) {
  const id = `${skill}:${tag}`, all = shuffled([[ok, null], ...bad], id).map(([text, fb], i) => ({ id: LET[i], text, fb, right: fb === null }));
  const key = all.find((c) => c.right).id;
  return { ...base(skill, tag, dok, {}), kind: "mc", pts: o.pts ?? 2, stem, fig: o.fig || null, choices: all.map((c) => ({ id: c.id, text: c.text })), key, feedback: Object.fromEntries(all.filter((c) => !c.right).map((c) => [c.id, c.fb])), explain: why, hints: o.hints || [], ...(o.order ? { order: o.order } : {}) };
}
/** Select all that apply (partial credit). ok: [text, ...]; bad: [[text, why wrong], ...]. */
export function ms(skill, tag, dok, stem, ok, bad, why, o = {}) {
  const id = `${skill}:${tag}`, all = shuffled([...ok.map((t) => [t, null]), ...bad], id).map(([text, fb], i) => ({ id: LET[i], text, fb, right: fb === null }));
  return { ...base(skill, tag, dok, {}), kind: "ms", pts: o.pts ?? 3, stem, fig: o.fig || null, choices: all.map((c) => ({ id: c.id, text: c.text })), key: all.filter((c) => c.right).map((c) => c.id), feedback: Object.fromEntries(all.filter((c) => !c.right).map((c) => [c.id, c.fb])), explain: why, hints: o.hints || [] };
}
/** Match each row to a category. rows: [[prompt, categoryIndex, why], ...] (partial credit per row). */
export function match(skill, tag, dok, stem, cats, rows, why, o = {}) {
  return { ...base(skill, tag, dok, {}), kind: "match", pts: o.pts ?? rows.length, stem, fig: o.fig || null, cats, rows: rows.map(([prompt]) => ({ prompt })), key: rows.map(([, c]) => c), rowFeedback: rows.map(([, , w]) => w), explain: why, hints: o.hints || [] };
}
/** A number. bad: [[value, why this wrong value happens], ...]. unit: "$" prefix, "%" suffix, or a word like "units". */
export function num(skill, tag, dok, stem, ans, bad, why, o = {}) {
  return { ...base(skill, tag, dok, {}), kind: "num", pts: o.pts ?? 2, stem, fig: o.fig || null, key: ans, tol: o.tol ?? 0.005, unit: o.unit || "", decimals: o.decimals ?? (Number.isInteger(ans) ? 0 : 2), wrongFeedback: bad.map(([v, fb]) => ({ v, fb })), explain: why, hints: o.hints || [] };
}
/** Guided-practice items are the same builders with tag "g1", "g2" and hints. */
export function validateItem(q, skills = SKILL_BY_ID) {
  const err = (m) => { throw new Error(`${q.id}: ${m}`); };
  if (!skills.has(q.skill)) err("unknown skill"); if (![1, 2, 3].includes(q.dok)) err("bad DOK"); if (!(q.pts > 0)) err("points"); if (!q.stem || q.stem.length < 12) err("stem"); if (!q.explain || q.explain.length < 15) err("explanation");
  if (q.kind === "mc") { if (q.choices.length < 3 || q.choices.length > 5) err("choice count"); if (!q.choices.some((c) => c.id === q.key)) err("key not in choices"); for (const c of q.choices) { if (!c.text) err("empty choice"); if (c.id !== q.key && !q.feedback[c.id]) err("missing distractor feedback " + c.id); } if (new Set(q.choices.map((c) => c.text)).size !== q.choices.length) err("duplicate choices"); }
  else if (q.kind === "ms") { if (q.key.length < 2) err("ms needs 2+ correct"); if (q.choices.length < q.key.length + 1) err("ms needs a wrong choice"); for (const c of q.choices) if (!q.key.includes(c.id) && !q.feedback[c.id]) err("missing distractor feedback " + c.id); }
  else if (q.kind === "match") { if (q.rows.length < 2 || q.cats.length < 2) err("match shape"); q.key.forEach((k) => { if (!(k >= 0 && k < q.cats.length)) err("match key"); }); if (q.rowFeedback.some((f) => !f)) err("row feedback"); }
  else if (q.kind === "num") { if (!Number.isFinite(q.key)) err("numeric key"); }
  else err("kind");
  return q;
}
export const bankIds = (arr) => { const seen = new Set(); for (const q of arr) { if (seen.has(q.id)) throw new Error("duplicate id " + q.id); seen.add(q.id); } return arr; };
