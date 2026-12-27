// How an amount is shared among people: the middle, the average, what the top
// holds, and the Lorenz curve. Each person can stand for a number of others
// (a survey weight). Missing and negative amounts are counted and said, never
// quietly dropped or turned into zero. Pure.
export type Person = { v: number | null; w?: number };
export type Spread = {
  n: number; people: number; total: number; mean: number | null; median: number | null; missing: number; below: number; // below: how many are under zero
  curve: [number, number][]; gini: number | null; why?: string;
};
export function spread(list: readonly Person[]): Spread {
  const real = list.filter((p): p is { v: number; w?: number } => p.v !== null && Number.isFinite(p.v) && (p.w ?? 1) > 0).sort((a, b) => a.v - b.v), missing = list.length - real.length;
  const people = real.reduce((s, p) => s + (p.w ?? 1), 0), total = real.reduce((s, p) => s + p.v * (p.w ?? 1), 0), below = real.filter((p) => p.v < 0).length;
  const out: Spread = { n: real.length, people, total, mean: people ? total / people : null, median: people ? cut(real, people, 0.5) : null, missing, below, curve: [[0, 0]], gini: null };
  if (!people) return { ...out, why: "There is nobody to measure." };
  if (total <= 0) return { ...out, why: "The amounts add up to nothing or less, so shares of them mean nothing." };
  let p = 0, s = 0, under = 0;
  for (const x of real) {
    const w = x.w ?? 1, p1 = p + w / people, s1 = s + (x.v * w) / total;
    under += ((s + s1) / 2) * (p1 - p);
    out.curve.push([(p = p1), (s = s1)]);
  }
  out.curve[out.curve.length - 1] = [1, 1];
  return { ...out, gini: 1 - 2 * under, ...(below ? { why: `${below === 1 ? "One amount is" : `${below} amounts are`} below zero, so the curve dips under the axis.` } : {}) };
}
// The amount that this share of people are at or below. With an even count the
// middle is half way between the two in the middle.
function cut(sorted: { v: number; w?: number }[], people: number, at: number): number {
  const goal = people * at;
  let sum = 0;
  for (let i = 0; i < sorted.length; i++) {
    sum += sorted[i].w ?? 1;
    if (Math.abs(sum - goal) < people * 1e-12 && sorted[i + 1]) return (sorted[i].v + sorted[i + 1].v) / 2;
    if (sum > goal) return sorted[i].v;
  }
  return sorted[sorted.length - 1].v;
}
export const percentile = (list: readonly Person[], at: number): number | null => {
  const real = list.filter((p): p is { v: number; w?: number } => p.v !== null && (p.w ?? 1) > 0).sort((a, b) => a.v - b.v), people = real.reduce((s, p) => s + (p.w ?? 1), 0);
  return people ? cut(real, people, at) : null;
};
// The share of the total held by everybody up to this share of the people.
export function heldBy(s: Spread, people: number): number {
  for (let i = 1; i < s.curve.length; i++) {
    const [a, b] = [s.curve[i - 1], s.curve[i]];
    if (people <= b[0] + 1e-12) return a[1] + ((people - a[0]) / Math.max(1e-12, b[0] - a[0])) * (b[1] - a[1]);
  }
  return 1;
}
export const topShare = (s: Spread, top: number) => 1 - heldBy(s, 1 - top);
