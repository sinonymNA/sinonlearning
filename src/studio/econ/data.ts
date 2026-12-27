// Files of numbers: read as text, checked cell by cell, and kept beside the
// original with a list of everything that was done to them. Nothing in a file
// is ever run, and a reading that cannot be read stays missing. Pure.
import type { Dataset } from "./schema.ts";
import type { UnitId } from "./units.ts";

export type Cell = string | number | null;
export type Grid = { rows: Cell[][]; heads: string[] | null }; // heads: only when the file names its columns itself
export const commas = [",", ";", "\t", "|"] as const;
export type Comma = (typeof commas)[number];
export type DateOrder = "ymd" | "dmy" | "mdy";
export type ColumnPlan = { from: number; name: string; id?: string; kind: "number" | "text" | "date"; unit: UnitId; times: number; use: boolean };
export type Plan = { format: "csv" | "json"; comma: Comma; header: boolean; decimal: "." | ","; dates: DateOrder; missing: string[]; twice: "all" | "first" | "last"; columns: ColumnPlan[] };
export type Problem = { row: number; column: string; says: string };
export type Read = { dataset: Dataset; problems: Problem[]; missing: number; twice: number };
export class BadFile extends Error {}
export const MOST_ROWS = 5000, MOST_TEXT = 400_000;

// ---- Text into cells ---------------------------------------------------------
export function gridOf(text: string, comma: Comma): Cell[][] {
  const src = text.replace(/^\uFEFF/, ""), rows: Cell[][] = [];
  let row: Cell[] = [], cell = "", quoted = false, was = false;
  const end = () => { row.push(was ? cell : cell.trim()); cell = ""; was = false; }, line = () => { end(); if (row.some((c) => c !== "")) rows.push(row); row = []; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && !cell.trim()) { quoted = was = true; cell = ""; }
    else if (c === comma) end();
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; line(); }
    else if (!was || c.trim()) cell += c;
  }
  if (quoted) throw new BadFile("A quotation mark is opened and never closed, so the rows after it cannot be told apart.");
  if (cell || row.length) line();
  return rows;
}
const plain = (v: unknown): Cell => (v === null || v === undefined ? null : typeof v === "number" ? (Number.isFinite(v) ? v : null) : typeof v === "string" ? v : typeof v === "boolean" ? String(v) : JSON.stringify(v).slice(0, 300));
export function gridOfJson(text: string): Grid {
  let v: unknown;
  try { v = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { throw new BadFile("This is not a JSON file that can be read."); }
  // A list on its own, or the first list of rows inside.
  const list = Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v).find((x): x is unknown[] => Array.isArray(x) && x.length > 0 && x.every((r) => r && typeof r === "object")) : undefined;
  if (!list?.length) throw new BadFile("There is no list of rows in this file.");
  if (list.every(Array.isArray)) return { rows: (list as unknown[][]).map((r) => r.map(plain)), heads: null };
  if (!list.every((r) => r && typeof r === "object" && !Array.isArray(r))) throw new BadFile("Its rows are not all of one kind.");
  const heads = [...new Set((list as object[]).slice(0, MOST_ROWS + 1).flatMap((r) => Object.keys(r)))].slice(0, 40);
  return { heads, rows: (list as Record<string, unknown>[]).map((r) => heads.map((h) => plain(Object.hasOwn(r, h) ? r[h] : null))) };
}

// ---- One cell ------------------------------------------------------------------
// Thousands have to be grouped in threes, so "1,5" is never taken for fifteen.
export function numberIn(cell: Cell, decimal: "." | ","): number | null {
  if (typeof cell === "number") return cell;
  let s = (cell ?? "").trim().replace(/[\u2212\u2013]/g, "-").replace(/[\u00A0\u202F' ]/g, " ");
  const below = /^\(.*\)$/.test(s);
  if (below) s = s.slice(1, -1);
  s = s.replace(/^([-+]?)\s*(?:[A-Z]{3}|[$€£¥₹])\s*/, "$1").replace(/\s*(?:%|[$€£¥₹]|[A-Z]{3})$/, "");
  const group = decimal === "." ? "[, ]" : "[. ]", point = decimal === "." ? "\\." : ",", ok = new RegExp(`^[-+]?(?:\\d{1,3}(?:${group}\\d{3})+|\\d+)?(?:${point}\\d+)?(?:[eE][-+]?\\d{1,3})?$`);
  if (!/\d/.test(s) || !ok.test(s)) return null;
  const n = Number(s.replace(new RegExp(group, "g"), "").replace(decimal, "."));
  return Number.isFinite(n) ? (below ? -n : n) : null;
}
const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], two = (n: number) => String(n).padStart(2, "0");
const real = (y: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
// "1932", "1932-07" or "1932-07-04", and nothing finer than what was written.
export function dateIn(cell: Cell, order: DateOrder): string | null {
  const s = String(cell ?? "").trim();
  if (/^\d{4}$/.test(s)) return s;
  let m = /^(\d{4})[-/. ]?[Qq]([1-4])$/.exec(s) ?? null;
  if (m) return `${m[1]}-${two((Number(m[2]) - 1) * 3 + 1)}`;
  m = /^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?(?:T.*)?$/.exec(s);
  if (m) return real(+m[1], +m[2], +(m[3] ?? 1)) ? [m[1], two(+m[2]), ...(m[3] ? [two(+m[3])] : [])].join("-") : null;
  m = /^(?:(\d{1,2})[-/. ])?([A-Za-z]{3,9})\.?[-/ ,]+(?:(\d{1,2}),?\s+)?(\d{4})$/.exec(s);
  if (m) { const k = months.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, d = m[1] ?? m[3]; return k && real(+m[4], k, +(d ?? 1)) ? [m[4], two(k), ...(d ? [two(+d)] : [])].join("-") : null; }
  m = /^(\d{1,2})[-/.](\d{4})$/.exec(s);
  if (m) return real(+m[2], +m[1], 1) ? `${m[2]}-${two(+m[1])}` : null;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  if (m && order !== "ymd") { const [d, k] = order === "dmy" ? [+m[1], +m[2]] : [+m[2], +m[1]]; return real(+m[3], k, d) ? `${m[3]}-${two(k)}-${two(d)}` : null; }
  return null;
}

// ---- A first guess, for the author to correct ------------------------------------
export const usualMissing = ["", "NA", "N/A", "n/a", "NaN", "null", "-", "–", "—", "..", ".", "(NA)", "(X)"];
export function readFile(text: string, name = ""): { format: "csv" | "json"; comma: Comma; grid: Grid } {
  if (!text.trim()) throw new BadFile("This file is empty.");
  if (/[\u0000-\u0008\u000E-\u001F]/.test(text.slice(0, 4000))) throw new BadFile("This is not a text file. Save the sheet as CSV first.");
  if (text.length > MOST_TEXT) throw new BadFile(`This file is too long to keep in an episode: ${Math.round(text.length / 1000)} thousand characters, and ${MOST_TEXT / 1000} thousand fit. Keep only the rows you will show.`);
  if (/\.json$/i.test(name) || /^\s*[[{]/.test(text)) { const grid = gridOfJson(text); return { format: "json", comma: ",", grid }; }
  // The mark that cuts the first lines into the same number of cells, and the most of them.
  const score = (c: Comma) => { try { const g = gridOf(text.split(/\r?\n/).slice(0, 30).join("\n"), c), n = g.map((r) => r.length), top = Math.max(...n); return top < 2 ? 0 : (n.filter((x) => x === top).length / n.length) * Math.min(top, 12); } catch { return 0; } };
  const comma = commas.reduce((a, b) => (score(b) > score(a) ? b : a));
  return { format: "csv", comma, grid: { rows: gridOf(text, comma), heads: null } };
}
export function guess(text: string, name = "", was?: Dataset): { plan: Plan; grid: Grid } {
  const { format, comma, grid } = readFile(text, name);
  return { grid, plan: planFor(grid, { format, comma }, was) };
}
export function planFor(grid: Grid, how: Pick<Plan, "format" | "comma"> & Partial<Plan>, was?: Dataset): Plan {
  const wide = Math.min(40, Math.max(0, ...grid.rows.map((r) => r.length)), ), first = grid.rows[0] ?? [], isMissing = (c: Cell) => c === null || usualMissing.includes(String(c).trim());
  const wordy = (c: Cell) => !isMissing(c) && numberIn(c, ".") === null && numberIn(c, ",") === null && dateIn(c, "dmy") === null && dateIn(c, "mdy") === null;
  const header = how.header ?? (!grid.heads && first.some(wordy) && !(grid.rows.length > 1 && first.every((c, i) => wordy(c) === wordy(grid.rows[1][i]))) ) , body = header ? grid.rows.slice(1) : grid.rows, look = body.slice(0, 400), cells = look.flat().filter((c): c is string => typeof c === "string" && !isMissing(c));
  // 1.234,5 and 12,5 can only be decimal commas; 1,234.5 only a decimal point.
  const decimal = how.decimal ?? (cells.some((c) => /^-?\d+,\d{1,2}$|^-?\d+,\d{4,}$|\d\.\d{3},\d+$/.test(c.trim())) && !cells.some((c) => /^-?[\d,]*\d\.\d{1,2}$/.test(c.trim())) ? "," : ".");
  const parts = cells.map((c) => /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{4}$/.exec(c.trim())).filter((m) => m !== null), dates = how.dates ?? (parts.some((m) => +m[1] > 12) ? "dmy" : parts.length ? "mdy" : "ymd");
  const columns = Array.from({ length: wide }, (_, i): ColumnPlan => {
    const list = look.map((r) => r[i] ?? null).filter((c) => !isMissing(c)), most = (f: (c: Cell) => boolean) => list.length > 0 && list.filter(f).length >= list.length * 0.8, head = String(grid.heads?.[i] ?? (header ? (first[i] ?? "") : "")).trim(), old = was?.columns.find((c) => c.name.toLowerCase() === head.toLowerCase()) ?? (was && !head ? was.columns[i] : undefined);
    // Plain whole numbers are only years when they could be, and where years are kept.
    const bare = most((c) => /^-?\d+$/.test(String(c).trim())), year = most((c) => { const n = Number(c); return Number.isInteger(n) && n > 1000 && n < 2200; }), kind = old?.kind ?? (most((c) => dateIn(c, dates) !== null) && (!bare || (year && i === 0) || year && /year|date|period|month|time/i.test(head)) ? "date" : most((c) => numberIn(c, decimal) !== null) ? "number" : "text");
    const unit: UnitId = old?.unit ?? (kind !== "number" ? "number" : /%|percent|rate/i.test(head) || most((c) => typeof c === "string" && c.trim().endsWith("%")) ? "percent" : /\$|usd|dollar|price|income|wage/i.test(head) || most((c) => typeof c === "string" && /^[-(]?\s*[$€£¥]/.test(c)) ? "money" : /index|cpi/i.test(head) ? "index" : "number");
    return { from: i, name: head.slice(0, 80) || `Column ${i + 1}`, id: old?.id, kind, unit, times: 1, use: list.length > 0 };
  });
  return { missing: usualMissing, twice: "all", ...how, header, decimal, dates, columns };
}

// ---- Cells into a dataset -----------------------------------------------------------
const slug = (name: string, taken: Set<string>) => { const stem = name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+|_+$/g, "").slice(0, 24) || "column"; let id = stem; for (let i = 2; taken.has(id); i++) id = `${stem}${i}`; taken.add(id); return id; };
const orderWords: Record<DateOrder, string> = { ymd: "year first", dmy: "day before month", mdy: "month before day" };
export function build(text: string, grid: Grid, plan: Plan, about: { id: string; name: string } & Partial<Pick<Dataset, "evidence" | "source">>): Read {
  const cols = plan.columns.filter((c) => c.use), problems: Problem[] = [], taken = new Set<string>(cols.flatMap((c) => c.id ?? []));
  if (!cols.length) throw new BadFile("Choose at least one column to keep.");
  const columns = cols.map((c) => ({ id: c.id ?? slug(c.name, taken), name: c.name.trim() || "Column", kind: c.kind, unit: c.kind === "number" ? c.unit : ("number" as UnitId) }));
  const body = plan.header ? grid.rows.slice(1) : grid.rows, gone = new Set(plan.missing.map((m) => m.trim()));
  if (!body.length) throw new BadFile("There are no rows under the names of the columns.");
  if (body.length > MOST_ROWS) throw new BadFile(`There are ${body.length} rows, and an episode keeps up to ${MOST_ROWS}. Keep only the rows you will show.`);
  let missing = 0;
  let rows = body.map((r, i) => cols.map((c): Cell => {
    const raw = r[c.from] ?? null;
    if (raw === null || gone.has(String(raw).trim())) { missing++; return null; }
    if (c.kind === "text") return String(raw).slice(0, 300);
    const got = c.kind === "date" ? dateIn(raw, plan.dates) : numberIn(raw, plan.decimal);
    if (got === null) { problems.push({ row: i + 1 + (plan.header ? 1 : 0), column: c.name, says: `“${String(raw).slice(0, 40)}” is not a ${c.kind}` }); return null; }
    return typeof got === "number" ? Number((got * c.times).toPrecision(15)) : got;
  }));
  // The same first column twice: two readings for one moment.
  const key = columns.findIndex((c) => c.kind === "date"), at = key < 0 ? 0 : key, seen = new Map<string, number>();
  let twice = 0;
  rows.forEach((r) => { const k = String(r[at]); if (r[at] !== null) seen.set(k, (seen.get(k) ?? 0) + 1); });
  for (const n of seen.values()) twice += n - 1;
  if (twice && plan.twice !== "all") { const list = plan.twice === "last" ? [...rows].reverse() : rows, had = new Set<string>(), kept = list.filter((r) => { const k = String(r[at]); if (r[at] === null) return true; if (had.has(k)) return false; had.add(k); return true; }); rows = plan.twice === "last" ? kept.reverse() : kept; }
  const steps = [
    `Read as ${plan.format === "json" ? "JSON" : `text cut at each ${plan.comma === "\t" ? "tab" : plan.comma === "," ? "comma" : plan.comma === ";" ? "semicolon" : "bar"}`}${plan.header ? ", with names in the first row" : ""}.`,
    ...(plan.format === "csv" && columns.some((c) => c.kind === "number") ? [`Decimals are written with a ${plan.decimal === "." ? "point" : "comma"}.`] : []), ...(columns.some((c) => c.kind === "date") ? [`Dates are read ${orderWords[plan.dates]}. A quarter stands at its first month.`] : []),
    ...cols.flatMap((c) => (c.times !== 1 && c.kind === "number" ? [`${c.name} multiplied by ${c.times}.`] : [])), ...(plan.columns.some((c) => !c.use) ? [`Left out: ${plan.columns.filter((c) => !c.use).map((c) => c.name).join(", ")}.`.slice(0, 300)] : []),
    ...(missing ? [`${missing} empty reading${missing === 1 ? "" : "s"} kept as missing.`] : []), ...(problems.length ? [`${problems.length} reading${problems.length === 1 ? "" : "s"} could not be read and ${problems.length === 1 ? "is" : "are"} missing.`] : []), ...(twice && plan.twice !== "all" ? [`${twice} repeated row${twice === 1 ? "" : "s"} dropped, keeping the ${plan.twice}.`] : []),
  ];
  return { problems, missing, twice, dataset: { id: about.id, name: about.name.slice(0, 80) || "Data", columns, rows, evidence: about.evidence ?? "unknown", source: about.source, original: text, steps } };
}

// ---- A newer file in place of an older one ---------------------------------------------
export type Change = { key: string; column: string; was: Cell; now: Cell };
export type Diff = { added: string[]; gone: string[]; changed: Change[]; columnsGone: string[]; columnsNew: string[] };
export function compare(was: Dataset, now: Dataset): Diff {
  const at = (d: Dataset) => Math.max(0, d.columns.findIndex((c) => c.kind === "date")), index = (d: Dataset) => new Map(d.rows.map((r) => [String(r[at(d)]), r])), a = index(was), b = index(now), changed: Change[] = [];
  const both = was.columns.flatMap((c, i) => { const j = now.columns.findIndex((x) => x.id === c.id); return j < 0 || i === at(was) ? [] : [[c.name, i, j] as const]; });
  for (const [k, r] of a) { const n = b.get(k); if (n) for (const [column, i, j] of both) if ((r[i] ?? null) !== (n[j] ?? null)) changed.push({ key: k, column, was: r[i] ?? null, now: n[j] ?? null }); }
  return { added: [...b.keys()].filter((k) => !a.has(k)), gone: [...a.keys()].filter((k) => !b.has(k)), changed, columnsGone: was.columns.filter((c) => !now.columns.some((x) => x.id === c.id)).map((c) => c.name), columnsNew: now.columns.filter((c) => !was.columns.some((x) => x.id === c.id)).map((c) => c.name) };
}

// ---- Asking it for one reading -----------------------------------------------------------
export const rowAt = (d: Dataset, at: string): Cell[] | undefined => { const i = Math.max(0, d.columns.findIndex((c) => c.kind === "date")); return d.rows.find((r) => String(r[i]) === at); };
