// Dates as one number, so that maps can sort and run through them: 1941 is a
// year, and a fraction of it names the month and perhaps the day. Below zero
// is BCE. Pure.
export const months = ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"];
const LONG = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const tidy = (v: number) => Math.round(v * 1e5) / 1e5;
export const dateOf = (year: number, month?: number, day = 0) => (month === undefined ? year : tidy(year + (month + (day + 0.5) / 33) / 12));

export type DateParts = { year: number; month?: number; day?: number };
export function partsOf(v: number): DateParts {
  const year = Math.floor(v + 1e-6), rest = v - year;
  if (rest < 1e-3) return { year };
  const month = Math.min(11, Math.floor(rest * 12 + 1e-6)), day = Math.floor((rest * 12 - month) * 33 + 1e-3);
  return day < 1 ? { year, month } : { year, month, day: Math.min(LONG[month], day) };
}
export const precision = (v: number) => { const p = partsOf(v); return p.day ? 2 : p.month !== undefined ? 1 : 0; };
// The same moment, told no more exactly than this: 0 the year, 1 the month, 2 the day.
export function roughly(v: number, fine: number): number {
  const p = partsOf(v);
  if (fine < 1) return p.year;
  return dateOf(p.year, p.month ?? 0, fine > 1 ? Math.max(1, p.day ?? 1) : 0);
}

const spelled = (y: number) => (y <= 0 ? `${Math.max(1, -y)} BCE` : y < 500 ? `${y} CE` : String(y));
export function yearName(v: number): string {
  const { year, month, day } = partsOf(v);
  return [day, month === undefined ? null : months[month], spelled(year)].filter(Boolean).join(" ");
}

// "1206", "44 BC", "-44", "476 AD", "Dec 1941", "7 December 1941", "June 6, 1944",
// "15 Mar 44 BCE". Empty clears it; anything else is not a date yet.
export function readYear(text: string): number | undefined | null {
  const t = text.trim();
  if (!t) return undefined;
  const word = /[a-z]{3,}/gi, month = [...t.matchAll(word)].map((m) => ({ at: months.findIndex((x) => m[0].toLowerCase().startsWith(x.slice(0, 3).toLowerCase())), m })).find((x) => x.at >= 0);
  const rest = month ? (t.slice(0, month.m.index) + " " + t.slice(month.m.index + month.m[0].length)).trim() : t;
  const m = month ? /^(?:(\d{1,2})(?:st|nd|rd|th)?[\s.,]+)?(?:of\s+)?(\d{1,4})\s*(bce?|ad|ce)?\.?$/i.exec(rest) : /^(?:ad|ce)?\s*(-?\d{1,4})\s*(bce?|ad|ce)?\.?$/i.exec(t);
  if (!m) return null;
  const [day, num, era] = month ? [m[1], m[2], m[3]] : [undefined, m[1], m[2]];
  const y = Number(num) * (/^b/i.test(era ?? "") ? -1 : 1);
  if (y < -5000 || y > 2100) return null;
  if (!month) return y;
  const d = Number(day ?? 0);
  return d > LONG[month.at] ? null : dateOf(y, month.at, d);
}
