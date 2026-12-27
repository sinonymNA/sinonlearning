// Exact arithmetic for money. A number is kept as a fraction of whole numbers,
// so $4.50 + $4.00 is never $8.499999, and rounding only happens where
// somebody asked for it. Pure.
export type Q = { n: bigint; d: bigint }; // d > 0, in lowest terms

const LIMIT = 200_000; // bits: past this a sum is a mistake, not a budget
export class TooLarge extends Error {}

const size = (n: bigint) => (n < 0n ? -n : n).toString(16).length * 4;
function gcd(a: bigint, b: bigint): bigint {
  if (a < 0n) a = -a;
  while (b) [a, b] = [b, a % b];
  return a;
}
export function make(n: bigint, d: bigint): Q {
  if (d === 0n) throw new RangeError("divided by zero");
  if (d < 0n) [n, d] = [-n, -d];
  if (size(n) > LIMIT || size(d) > LIMIT) throw new TooLarge("too large to work out");
  const g = gcd(n, d) || 1n;
  return { n: n / g, d: d / g };
}
export const zero: Q = { n: 0n, d: 1n };
export const one: Q = { n: 1n, d: 1n };

// "12.50", "-3", "1e6". What a person typed is what is meant: 0.1 is one tenth.
export function parse(text: string): Q | null {
  const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d{1,3}))?$/i.exec(text.trim());
  if (!m || (!m[2] && !m[3])) return null;
  const frac = m[3] ?? "", e = Number(m[4] ?? 0) - frac.length;
  const n = BigInt((m[1] === "-" ? "-" : "") + (m[2] + frac || "0"));
  return e >= 0 ? make(n * 10n ** BigInt(e), 1n) : make(n, 10n ** BigInt(-e));
}
export const of = (v: number): Q => {
  const q = Number.isFinite(v) ? parse(String(v)) : null;
  if (!q) throw new RangeError("not a number");
  return q;
};

export const add = (a: Q, b: Q) => (a.d === b.d ? make(a.n + b.n, a.d) : make(a.n * b.d + b.n * a.d, a.d * b.d));
export const neg = (a: Q): Q => ({ n: -a.n, d: a.d });
export const sub = (a: Q, b: Q) => add(a, neg(b));
export const mul = (a: Q, b: Q) => make(a.n * b.n, a.d * b.d);
export const div = (a: Q, b: Q) => make(a.n * b.d, a.d * b.n);
export const cmp = (a: Q, b: Q) => { const v = a.n * b.d - b.n * a.d; return v < 0n ? -1 : v > 0n ? 1 : 0; };
export const sum = (list: Q[]) => list.reduce(add, zero);

export function pow(a: Q, e: Q): Q {
  if (e.d === 1n) {
    const k = e.n < 0n ? -e.n : e.n;
    if (k > 2400n || k * BigInt(Math.max(size(a.n), size(a.d))) > BigInt(LIMIT)) throw new TooLarge("too large to work out");
    const up = make(a.n ** k, a.d ** k);
    return e.n < 0n ? div(one, up) : up;
  }
  // Half a year of growth has no exact fraction: twelve good digits instead.
  if (a.n < 0n) throw new RangeError("a negative number has no such power");
  const v = num(a) ** num(e);
  if (!Number.isFinite(v)) throw new TooLarge("too large to work out");
  return of(Number(v.toPrecision(12)));
}

// Half a cent goes up, away from nothing.
export function round(a: Q, places = 0): Q {
  const k = 10n ** BigInt(Math.abs(places)), up = places >= 0 ? make(a.n * k, a.d) : make(a.n, a.d * k);
  const minus = up.n < 0n, n = minus ? -up.n : up.n;
  const whole = (2n * n + up.d) / (2n * up.d), r = minus ? -whole : whole;
  return places >= 0 ? make(r, k) : make(r * k, 1n);
}
export const isWhole = (a: Q, places = 0) => cmp(round(a, places), a) === 0;

export function num(a: Q): number {
  if (size(a.n) < 1000 && size(a.d) < 1000) return Number(a.n) / Number(a.d);
  // Too many digits for a plain division: keep the leading ones.
  const drop = BigInt(Math.max(0, Math.min(size(a.n), size(a.d)) - 200));
  return Number(a.n >> drop) / Number(a.d >> drop);
}

// "1,234.50": the digits exactly, never by way of a rounded number.
export function digits(a: Q, places: number): string {
  const r = round(a, places), k = 10n ** BigInt(places), n = (r.n < 0n ? -r.n : r.n) * (k / r.d);
  const whole = (n / k).toString().replace(/\B(?=(\d{3})+$)/g, ",");
  return (r.n < 0n ? "\u2212" : "") + whole + (places ? "." + (n % k).toString().padStart(places, "0") : "");
}
