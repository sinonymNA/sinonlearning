// AP World History: Modern, Abyss prompt bank (units 1-9). The lists live in apwhA/B/C.mjs (most famous first, "~" = why-it-matters note).
// This module turns them into the same flat-list rows the other themed banks use, and keeps unit metadata for the scenes and UI.
import { APWH_A } from "./apwhA.mjs";
import { APWH_B } from "./apwhB.mjs";
import { APWH_C } from "./apwhC.mjs";

import { APWH_UNITS } from "./themeMeta.mjs";
import { APWH_WHY } from "./apwhWhy.mjs";
const RULES = { isms: { endsWith: "ism" } };

// same normalisation as abyss.mjs `norm` (kept local: abyss.mjs imports this file)
const nk = (x) => String(x ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['\u2019`]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\b(the|a|an)\b/g, " ").replace(/\s+/g, " ").trim();

/** "Name=alias=alias~note" segments -> { list: ["Name=alias=alias"], notes: [["Name", "note"]] }.
 *  An alias that normalises to something already used in the prompt (accent-only spellings, the same word under two entries) is dropped. */
export function parse(raw) {
  const list = [], notes = [], used = new Set();
  for (const seg of raw.split("|").map((x) => x.trim()).filter(Boolean)) {
    const [entry, ...note] = seg.split("~");
    const forms = entry.split("=").map((x) => x.trim()).filter(Boolean);
    if (!forms.length || used.has(nk(forms[0]))) continue;
    const keep = [forms[0]]; used.add(nk(forms[0]));
    for (const f of forms.slice(1)) { const k = nk(f); if (k && !used.has(k)) { used.add(k); keep.push(f); } }
    list.push(keep.join("="));
    if (note.length) notes.push([forms[0], note.join("~").trim()]);
  }
  return { list, notes };
}

export const APWH_PROMPT_DATA = [...APWH_A, ...APWH_B, ...APWH_C].flatMap(([n, rows]) => {
  const u = APWH_UNITS[n - 1];
  return rows.map(([id, prompt, raw]) => {
    const { list, notes } = parse(raw);
    return { id: `t-apwh${n}-${id}`, theme: `apwh${n}`, cat: `Unit ${n} · ${u.title}`, prompt, list, notes, unit: n, why: APWH_WHY[`${n}:${id}`] ?? null, rule: RULES[id] ?? null };
  });
});
