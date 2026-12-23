// One amount and what it is made of, laid out as a receipt, as ribbons to the
// people who are paid, as a waterfall, a stack, ranked bars, a basket or a
// house. Every view gives the same marks, by the same ids, so one view can
// turn into another without losing sight of any part. Areas are always in
// proportion to the numbers. Pure.
import { sub, sum, zero, type Q } from "./exact.ts";
import { num } from "./exact.ts";
import { BASE, type Answer, type Books } from "./model.ts";
import type { BreakdownView, Line, ObjOf } from "./schema.ts";

export type Breakdown = ObjOf<"breakdown">;
export type Part = { id: string; name: string; v: number; q: Q; why?: string; line?: Line };
export type Parts = { total: number; totalQ: Q; lines: Part[]; rest: number; restQ: Q; why?: string };
const amount = (a: Answer): Q => (a.ok ? a.v : zero);

export function partsOf(o: Breakdown, books: Books, scenario = BASE): Parts {
  const total = books.value(o.total, scenario);
  const lines = o.lines.map((l): Part => {
    // Two at three dollars: worked out here, unless a value was given.
    const each = l.each !== undefined && l.each !== "" ? books.value(`(${l.qty ?? 1}) * (${l.each})`, scenario) : books.value(l.value, scenario);
    return { id: l.id, name: l.name, v: each.ok ? each.n : 0, q: amount(each), why: each.ok ? undefined : each.why, line: l };
  });
  const used = sum(lines.map((l) => l.q)), all = o.view === "basket" && (o.total === 0 || o.total === "") ? used : amount(total), rest = sub(all, used);
  return { total: num(all), totalQ: all, lines, rest: num(rest), restQ: rest, why: total.ok || o.view === "basket" ? lines.find((l) => l.why)?.why : total.why };
}

export type Mark = { x: number; y: number; w: number; h: number; o: number }; // o: how solid
export type Label = { x: number; y: number; align: "left" | "center" | "right"; room: number; two: boolean }; // two: name and amount one above the other
export type Laid = {
  marks: Map<string, Mark>; labels: Map<string, Label>;
  ribbons: { id: string; x0: number; y0: number; x1: number; y1: number; h: number }[];
  icons: Map<string, { x: number; y: number; s: number }>;
  bar?: Mark; // the total itself
  short?: Mark; // the part of the costs that the total does not cover
  zero?: { x0: number; y0: number; x1: number; y1: number };
  k: number; // pixels for one unit of money
  sideways?: boolean;
};
const cost = (v: number) => Math.max(0, v);
const spent = (p: Parts) => p.lines.reduce((s, l) => s + cost(l.v), 0);
export const REST = "rest";
const shown = (o: Breakdown, p: Parts) => [...p.lines.filter((l) => !o.hidden.includes(l.id)), ...(o.rest && p.rest > 1e-9 ? [{ id: REST, name: o.restName, v: p.rest, q: p.restQ } as Part] : [])];

// `rivals` are the same object in the other scenarios: one scale for all of
// them, so that a taller band always means more money.
export function layout(o: Breakdown, view: BreakdownView, p: Parts, rivals: Parts[], W: number, H: number, u: number): Laid {
  const out: Laid = { marks: new Map(), labels: new Map(), ribbons: [], icons: new Map(), k: 0 };
  const every = [p, ...rivals], domain = Math.max(1e-9, ...every.map((x) => Math.max(x.total, spent(x))));
  const list = shown(o, p), narrow = view === "split" ? W * 0.4 - 144 * u < 330 * u : W * 0.58 < 380 * u, row = (narrow ? 92 : 62) * u, all = { x: 0, y: 0, w: W, h: H };

  if (view === "receipt") {
    // Everything is folded into the total line; the views that follow open it.
    const pad = 36 * u, h = 74 * u, y = H - pad - h - 40 * u;
    out.bar = { x: pad, y, w: W - pad * 2, h, o: 0 };
    out.k = h / domain;
    let at = y;
    for (const l of list) { const mh = (h * cost(l.v)) / Math.max(1e-9, Math.max(p.total, spent(p))); out.marks.set(l.id, { x: pad, y: at, w: W - pad * 2, h: mh, o: 0 }); at += mh; }
    return out;
  }
  if (view === "split" || view === "stack" || view === "house") {
    const open = view === "split", gap = open ? 14 * u : 0, head = view === "house" ? H * 0.36 : 76 * u, foot = every.some((x) => x.rest < -1e-9) ? 84 * u : 0, deep = H - foot;
    // The largest scale at which every row, small ones too, still has room for its words.
    const need = (x: Parts, k: number) => { const rows = shown(o, x); return rows.reduce((s, l) => s + Math.max(k * cost(l.v), row), 0) + gap * Math.max(0, rows.length - 1); };
    const scale = (x: Parts) => { let lo = 0, hi = (deep - head) / domain; if (!open || need(x, hi) <= deep - head) return hi; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (need(x, m) > deep - head) hi = m; else lo = m; } return lo; };
    const k = (out.k = Math.min(...every.map(scale)));
    const barW = open ? Math.min(W * 0.17, 200 * u) : view === "house" ? W * (W < 1100 * u ? 0.5 : 0.62) : Math.min(W * 0.42, 300 * u), tall = k * cost(p.total), top = open ? head : deep - k * Math.max(p.total, spent(p));
    out.bar = { x: 0, y: top, w: barW, h: tall, o: open ? 1 : 0 };
    const over = spent(p) - p.total;
    if (over > 1e-9) out.short = { x: 0, y: top + tall, w: barW, h: k * over, o: 1 };
    let from = top, to = top;
    const x1 = open ? W * (narrow ? 0.46 : 0.58) : barW, slots = list.map((l) => Math.max(k * cost(l.v), open ? row : 0)), icon = 88 * u;
    // Small bands beside a stack push their words apart; a line leads back to the band.
    const centres: number[] = [];
    list.forEach((l, i) => {
      const h = k * cost(l.v), mid = open ? to + slots[i] / 2 : from + h / 2;
      if (open) out.ribbons.push({ id: l.id, x0: barW, y0: from, x1, y1: mid - h / 2, h });
      out.marks.set(l.id, { x: 0, y: from, w: barW, h, o: 1 });
      centres.push(mid);
      if (open) out.icons.set(l.id, { x: x1 + 22 * u + 16 * u + icon / 2, y: mid, s: Math.min(icon, Math.max(slots[i], row) * 1.06) });
      from += h;
      to += slots[i] + gap;
    });
    const spread = open ? centres : apart(centres, narrow ? 90 * u : 58 * u, head * 0.4, deep - 26 * u);
    list.forEach((l, i) => { const x = open ? x1 + (22 + 16 + 88 + 18) * u : barW + 34 * u; out.labels.set(l.id, { x, y: spread[i], align: "left", room: W - x, two: narrow || (!open && W - x < 520 * u) }); });
    return out;
  }
  if (view === "waterfall") {
    const steps = [{ id: "total", v: p.total }, ...list.map((l) => ({ id: l.id, v: l.v }))], low = Math.min(0, ...every.map((x) => x.rest)), high = domain, sideways = W / H < 1.15 || steps.length > 8;
    const names = sideways ? Math.min(W * 0.36, 330 * u) : 152 * u, span = sideways ? W - names - 150 * u : H - names - 56 * u, n = steps.length + (p.rest < -1e-9 && o.rest ? 1 : 0), size = (sideways ? H : W) / Math.max(1, n), thick = size * 0.72;
    const k = (out.k = span / (high - low)), pos = (v: number) => (sideways ? names + (v - low) * k : 56 * u + (high - v) * k);
    let left = p.total;
    const put = (id: string, i: number, a: number, b: number) => {
      const lo = Math.min(a, b), hi = Math.max(a, b), off = i * size + (size - thick) / 2;
      out.marks.set(id, sideways ? { x: pos(lo), y: off, w: (hi - lo) * k, h: thick, o: 1 } : { x: off, y: pos(hi), w: thick, h: (hi - lo) * k, o: 1 });
      out.labels.set(id, sideways ? { x: names - 18 * u, y: off + thick / 2, align: "right", room: names - 18 * u, two: false } : { x: off + thick / 2, y: H - names + 54 * u, align: "center", room: size * 0.96, two: true });
    };
    steps.forEach((s, i) => {
      if (s.id === "total") return put("total", i, 0, p.total);
      if (s.id === REST) return put(REST, i, 0, p.rest);
      put(s.id, i, left, left - s.v);
      left -= s.v;
    });
    if (p.rest < -1e-9 && o.rest) put(REST, steps.length, 0, p.rest);
    out.zero = sideways ? { x0: pos(0), y0: 0, x1: pos(0), y1: H } : { x0: 0, y0: pos(0), x1: W, y1: pos(0) };
    out.sideways = sideways;
    return out;
  }
  if (view === "ranked") {
    const sorted = [...list].sort((a, b) => b.v - a.v), size = H / Math.max(1, sorted.length), thick = Math.min(size * 0.7, 90 * u), names = Math.min(W * 0.4, 360 * u);
    const top = Math.max(1e-9, ...every.flatMap((x) => shown(o, x).map((l) => l.v))), k = (out.k = (W - names - 150 * u) / top);
    sorted.forEach((l, i) => {
      const y = i * size + (size - thick) / 2;
      out.marks.set(l.id, { x: names, y, w: k * cost(l.v), h: thick, o: 1 });
      out.labels.set(l.id, { x: names - 18 * u, y: y + thick / 2, align: "right", room: names - 18 * u, two: false });
    });
    out.sideways = true;
    return out;
  }
  // A basket: each thing bought in its own place, as many times as it was bought.
  const n = Math.max(1, p.lines.length), cols = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * W) / H)))), rows = Math.ceil(n / cols), cw = W / cols, ch = (all.h - 120 * u) / rows; // the total stands underneath
  p.lines.forEach((l, i) => {
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
    out.marks.set(l.id, { x: x + cw * 0.04, y: y + ch * 0.04, w: cw * 0.92, h: ch * 0.92, o: 0 });
    out.labels.set(l.id, { x: x + cw / 2, y: y + ch - 100 * u, align: "center", room: cw * 0.94, two: true });
    out.icons.set(l.id, { x: x + cw / 2, y: y + (ch - 150 * u) / 2, s: Math.max(40 * u, Math.min(cw * 0.6, ch - 170 * u)) });
  });
  return out;
}
// Moves labels off each other, each as little as possible, and keeps them inside.
export function apart(at: number[], gap: number, lo: number, hi: number): number[] {
  const order = at.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]), y = order.map(([v]) => Math.max(lo, v)), room = y.length > 1 ? Math.min(gap, (hi - lo) / (y.length - 1)) : gap;
  for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i], y[i - 1] + room);
  if (y.length && y[y.length - 1] > hi) { y[y.length - 1] = hi; for (let i = y.length - 2; i >= 0; i--) y[i] = Math.min(y[i], y[i + 1] - room); }
  const out = new Array<number>(at.length);
  order.forEach(([, i], k) => { out[i] = y[k]; });
  return out;
}
export const blend = (a: Mark | undefined, b: Mark | undefined, p: number): Mark | null => {
  if (!a && !b) return null;
  // Something with no counterpart grows out of, or shrinks into, its own middle line.
  const flat = (m: Mark): Mark => ({ ...m, y: m.y + m.h, h: 0, o: 0 });
  const x = a ?? flat(b!), y = b ?? flat(a!), m = (u: number, v: number) => u + (v - u) * p;
  return { x: m(x.x, y.x), y: m(x.y, y.y), w: m(x.w, y.w), h: m(x.h, y.h), o: m(x.o, y.o) };
};
// A band of even thickness from one height to another.
export const ribbon = (x0: number, y0: number, x1: number, y1: number, h: number) => {
  const c = (x0 + x1) / 2, f = (n: number) => n.toFixed(1);
  return `M${f(x0)} ${f(y0)}C${f(c)} ${f(y0)} ${f(c)} ${f(y1)} ${f(x1)} ${f(y1)}V${f(y1 + h)}C${f(c)} ${f(y1 + h)} ${f(c)} ${f(y0 + h)} ${f(x0)} ${f(y0 + h)}Z`;
};
// Does it add up? The author should know before the audience does.
export const problemsIn = (o: Breakdown, p: Parts): string[] => [
  ...p.lines.filter((l) => l.why).map((l) => `${l.name}: ${l.why}`),
  ...p.lines.filter((l) => !l.why && l.v < 0).map((l) => `${l.name} is less than nothing, so it is written but not drawn.`),
  ...(!o.rest && Math.abs(p.rest) > 1e-9 && o.view !== "basket" ? ["The parts do not add up to the total."] : []),
];
