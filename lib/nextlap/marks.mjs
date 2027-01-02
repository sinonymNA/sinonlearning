// Marks: reading what a person types, writing it the way a track kid writes it, and placing it against a school's three steps.
// Times are seconds and field marks are metres everywhere in the data. Pure: no clock, no page.
export const EVENTS = [
  ["100", "100 m", "t"], ["200", "200 m", "t"], ["400", "400 m", "t"], ["800", "800 m", "t"], ["1500", "1500 m", "t"], ["1600", "1600 m", "t"], ["3000", "3000 m", "t"], ["3200", "3200 m", "t"], ["5000", "5000 m", "t"], ["XC", "Cross country 5K", "t"],
  ["HH", "High hurdles", "t"], ["300H", "300 m hurdles", "t"], ["400H", "400 m hurdles", "t"], ["55", "55 m", "t"], ["60", "60 m", "t"],
  ["HJ", "High jump", "f"], ["PV", "Pole vault", "f"], ["LJ", "Long jump", "f"], ["TJ", "Triple jump", "f"], ["SP", "Shot put", "f"], ["DT", "Discus", "f"], ["HT", "Hammer", "f"], ["JT", "Javelin", "f"], ["MU", "Decathlon or heptathlon", "p"],
];
export const HIGH_SCHOOL = ["100", "200", "400", "800", "1600", "3200", "XC", "HH", "300H", "HJ", "PV", "LJ", "TJ", "SP", "DT"];
const KIND = Object.fromEntries(EVENTS.map(([k, , t]) => [k, t])), NAME = Object.fromEntries(EVENTS.map(([k, n]) => [k, n]));
export const nameOf = (ev, sex) => (ev === "HH" ? (sex === "w" ? "100 m hurdles" : "110 m hurdles") : ev === "MU" ? (sex === "w" ? "Heptathlon" : "Decathlon") : NAME[ev] ?? ev);
export const isTime = (ev) => KIND[ev] === "t";
export const better = (ev, a, b) => (isTime(ev) ? a < b : a > b);
/** A person's marks with their main event first. (A plain object would always put the 100 ahead of the discus.) */
export const inOrder = (me) => Object.entries(me.marks ?? {}).sort((a, b) => (b[0] === me.lead) - (a[0] === me.lead) || EVENTS.findIndex((e) => e[0] === a[0]) - EVENTS.findIndex((e) => e[0] === b[0]));
const FT = 0.3048, IN = 0.0254;
// What a believable high school or college mark is, so that a slip of the thumb is caught and not sent to a coach.
const SANE = { 100: [9.5, 25], 200: [19, 50], 400: [42, 110], 800: [100, 300], 1500: [205, 600], 1600: [220, 660], 3000: [440, 1300], 3200: [475, 1400], 5000: [760, 2400], XC: [820, 2700], HH: [12, 30], "300H": [34, 80], "400H": [46, 110], 55: [6, 12], 60: [6.3, 13], HJ: [1, 2.5], PV: [1.5, 6.3], LJ: [2.5, 9], TJ: [6, 18.5], SP: [4, 24], DT: [8, 76], HT: [8, 88], JT: [8, 100], MU: [1000, 9200] };

/** What was typed, as a number in seconds, metres or points. null when it can't be read, so the page can ask again. */
export function parse(ev, text) {
  const s = String(text ?? "").trim().toLowerCase().replace(/[’‘′]/g, "'").replace(/[”“″]|''/g, '"').replace(/,/g, "."); if (!s) return null;
  let v = null;
  if (KIND[ev] === "t") { const m = s.replace(/\s*(h|fat|sec(onds)?|s)$/, "").match(/^(?:(\d{1,2}):)?(\d{1,3}(?:\.\d{1,3})?)$/); if (m) v = (m[1] ? +m[1] * 60 : 0) + +m[2]; if (m?.[1] && +m[2] >= 60) v = null; }
  else if (KIND[ev] === "p") { if (/^\d{3,4}$/.test(s)) v = +s; }
  else {
    const met = s.match(/^(\d{1,3}(?:\.\d{1,3})?)\s*m(et(er|re)s?)?$/), ft = s.match(/^(\d{1,3})\s*(?:'|-|ft\.?|feet|foot|\s)\s*(?:(\d{1,2}(?:\.\d{1,3})?)\s*(?:"|in\.?|inches)?)?$/);
    if (met) v = +met[1]; else if (ft && (+(ft[2] ?? 0)) < 12) v = +ft[1] * FT + +(ft[2] ?? 0) * IN; else if (/^\d{1,3}$/.test(s)) v = +s * FT;
  }
  if (v === null || !isFinite(v)) return null; v = Math.round(v * 1000) / 1000; const r = SANE[ev]; return r && (v < r[0] || v > r[1]) ? null : v;
}
export function show(ev, v) {
  if (v === null || v === undefined) return "";
  if (KIND[ev] === "p") return String(Math.round(v));
  if (KIND[ev] === "t") { if (v < 60) return v.toFixed(2); const c = Math.round(v * 100), m = Math.floor(c / 6000), s = (c - m * 6000) / 100; return `${m}:${(s % 1 ? s.toFixed(2) : s.toFixed(0)).padStart(s % 1 ? 5 : 2, "0")}`; }
  let q = Math.round((v / IN) * 4) / 4; if (Math.abs(q - Math.round(q)) < 0.3 && Math.abs(v / IN - Math.round(v / IN)) < 0.21) q = Math.round(q); const f = Math.floor(q / 12), i = Math.round((q - f * 12) * 100) / 100; return `${f}′ ${i}″`;
}
export const example = (ev) => ({ 800: "2:04.5", 1500: "4:20", 1600: "4:35.2", 3000: "9:10", 3200: "10:05", 5000: "16:40", XC: "17:30", 400: "51.2", "400H": "57.9", HJ: "5-10", PV: "12-6", LJ: "20-4.5", TJ: "42-3", SP: "46-7", DT: "142-3", HT: "150-0", JT: "160-4", MU: "5100" })[ev] ?? ({ 100: "11.24", 200: "22.8", HH: "15.10", "300H": "40.2", 55: "6.6", 60: "7.1" }[ev] ?? "");

/** How far a mark is from a step, as a person would say it: "0.24 seconds away" or "3′ 2″ away". */
export function gap(ev, have, want) { const d = Math.abs(have - want); if (KIND[ev] === "p") return `${Math.round(d)} points`; if (KIND[ev] === "t") return d >= 60 ? show(ev, d) : `${d.toFixed(2)} seconds`; const i = Math.max(0.25, Math.round((d / IN) * 4) / 4); return i < 12 ? `${i} inches` : show(ev, d); }

// 1 full, 2 partial, 3 walk-on. A school may have only some of them.
/** The steps a school shows for one sex: its own sheet, or the middle of the sheets at its level. Never a mixture of the two. */
export function sheetOf(school, est, sex) {
  if (school.mk) { const own = school.mk[sex]; if (own && Object.keys(own).length) return { own: true, ev: own, labels: school.mk.l, year: school.mk.y, url: school.mk.u, note: school.mk.n }; }
  const lv = { JUCO: "NAIA", OTH: "NAIA" }[school.l] ?? school.l, e = est[lv]; return { own: false, ev: e?.[sex] ?? {}, labels: { 1: "Full scholarship", 2: "Partial scholarship", 3: "Walk-on" }, n: e?.n ?? 0, from: lv, borrowed: lv !== school.l };
}
/** The best step a mark reaches (1 is the highest), or null with the next step and how far it is. */
export function place(ev, mark, steps) {
  if (!steps) return null; const ks = Object.keys(steps).map(Number).sort((a, b) => a - b), hit = (k) => !better(ev, steps[k], mark);
  const got = ks.find(hit) ?? null, next = [...ks].reverse().find((k) => !hit(k) && (got === null || k < got)) ?? null;
  return { got, next, want: next ? steps[next] : null, away: next ? Math.abs(mark - steps[next]) / steps[next] : 0 };
}
const EVEN = { 1600: ["1500", 0.9259], 1500: ["1600", 1.08], 3200: ["3000", 0.9311], 3000: ["3200", 1.074] };
/** A 1600 can be read against a 1500 step (and the other way), and the page says so. */
export function stepFor(ev, sheet) { if (sheet.ev[ev]) return { ev, steps: sheet.ev[ev] }; const e = EVEN[ev]; if (e && sheet.ev[e[0]]) return { ev, steps: Object.fromEntries(Object.entries(sheet.ev[e[0]]).map(([k, v]) => [k, Math.round((v / e[1]) * 100) / 100])), via: e[0] }; return null; }
/** The whole person against one school: the best event leads. */
export function fit(me, school, est) {
  const sheet = sheetOf(school, est, me.sex), rows = [];
  for (const [ev, mark] of inOrder(me)) { const s = stepFor(ev, sheet); if (!s) continue; const p = place(ev, mark, s.steps); if (p) rows.push({ ev, mark, via: s.via, steps: s.steps, ...p }); }
  rows.sort((a, b) => (a.got ?? 9) - (b.got ?? 9) || a.away - b.away); const top = rows[0] ?? null;
  return { sheet, rows, top, level: top?.got ?? null, near: top && top.got === null && top.away < (isTime(top.ev) ? 0.035 : 0.09) };
}
