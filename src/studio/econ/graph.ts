// A graph with curves, worked out: where the curves run, where they cross,
// what a price, a ceiling, a floor or a tax does, and the areas between. All
// of it from the curves themselves, in the graph's own units. Pure.
import { plot, read, whyNot } from "./formula.ts";
import type { Books } from "./model.ts";
import type { Curve, Mark, ObjOf, Shade } from "./schema.ts";

export type Pt = readonly [number, number];
export type Graph = ObjOf<"graph">;
export type Run = { id: string; pts: Pt[]; at?: (v: number) => number | null; of: "x" | "y"; why?: string };
const reserved = { x: ["x", "X", "Q", "q"], y: ["y", "Y", "P", "p"] };
const N = 120;
export const lerpRun = (a: Run | undefined, b: Run | undefined, p: number): Run | undefined => {
  if (!a || !b || p >= 1) return b;
  if (p <= 0) return a;
  if (a.pts.length !== b.pts.length || a.of !== b.of) return p < 0.5 ? a : b;
  return { id: b.id, of: b.of, pts: b.pts.map((q, i) => [a.pts[i][0] + (q[0] - a.pts[i][0]) * p, a.pts[i][1] + (q[1] - a.pts[i][1]) * p] as const) };
};

// The line a curve makes. It is followed well past the edge of the picture, so
// that a crossing out there can be found and said.
export function runOf(c: Curve, g: Pick<Graph, "across" | "up">, books: Books, scenario: string): Run {
  const by = books.value(c.shift, scenario), shift = by.ok ? by.n : 0, bad = (why: string): Run => ({ id: c.id, pts: [], of: c.of, why });
  if (!by.ok) return bad(by.why);
  if (c.points?.length) return { id: c.id, of: c.of, pts: [...c.points].sort((a, b) => (c.of === "y" ? a[1] - b[1] : a[0] - b[0])).map(([x, y]) => (c.of === "y" ? [x + shift, y] : [x, y + shift])) };
  if (!c.formula.trim()) return bad("This curve has no equation and no table yet.");
  const axis = c.of === "y" ? g.up : g.across, own = reserved[c.of];
  let missing = "";
  const named = (why: string) => why.replace(/There is no number called "([^"]+)"\./, (_, n: string) => `This curve uses "${n}", which is neither ${own[0]} nor ${own[2]} nor one of your numbers.`);
  try {
    const node = read(c.formula), known = new Map<string, number | null>();
    const at = (v: number): number | null => {
      const got = plot(node, (id, sc) => {
        if (own.includes(id)) return v;
        const key = `${id}@${sc ?? ""}`;
        if (!known.has(key)) { const a = books.get(id, sc ?? scenario); known.set(key, a.ok ? a.n : null); if (!a.ok) missing = a.why; }
        return known.get(key)!;
      });
      return got === null ? null : got + shift;
    };
    const span = axis.hi - axis.lo, far = axis.lo >= 0 ? axis.lo : axis.lo - span, pts: Pt[] = [];
    for (let i = 0; i <= N * 3; i++) {
      const v = axis.lo + (span * i) / N, o = at(v);
      if (o !== null) pts.push(c.of === "y" ? [o, v] : [v, o]);
    }
    if (far < axis.lo) for (let i = 1; i <= N; i++) { const v = axis.lo - (span * i) / N, o = at(v); if (o !== null) pts.unshift(c.of === "y" ? [o, v] : [v, o]); }
    return missing ? bad(named(missing)) : pts.length < 2 ? bad("This curve has no values between the ends of the axis.") : { id: c.id, of: c.of, pts, at };
  } catch (e) {
    const why = whyNot(e);
    if (why === null) throw e;
    return bad(named(why));
  }
}

// ---- Crossings ----------------------------------------------------------------
export type Crossing = { kind: "one"; at: Pt } | { kind: "many"; all: Pt[] } | { kind: "none" } | { kind: "same" } | { kind: "off"; at: Pt };
const near = (a: number, b: number, k = 1e-9) => Math.abs(a - b) <= k * Math.max(1, Math.abs(a), Math.abs(b));
const stretches = (l: readonly Pt[], n = 16) => Array.from({ length: Math.ceil((l.length - 1) / n) }, (_, k) => {
  const from = k * n + 1, to = Math.min(l.length - 1, from + n - 1), pts = l.slice(from - 1, to + 1), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { from, to, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
});
type Hit = { p: Pt; i: number; j: number };
function hits(a: readonly Pt[], b: readonly Pt[]): { list: Hit[]; along: number } {
  const list: Hit[] = [];
  let along = 0;
  // Most of two lines are nowhere near each other, so whole stretches are passed over at once.
  const boxes = stretches(b);
  for (let i = 1; i < a.length; i++) {
    const [ax, ay] = a[i - 1], [bx, by] = a[i], lox = Math.min(ax, bx), hix = Math.max(ax, bx), loy = Math.min(ay, by), hiy = Math.max(ay, by);
    for (const s of boxes) if (s.x1 >= lox - 1e-9 && s.x0 <= hix + 1e-9 && s.y1 >= loy - 1e-9 && s.y0 <= hiy + 1e-9) for (let j = s.from; j <= s.to; j++) {
      const [cx, cy] = b[j - 1], [dx, dy] = b[j];
      if (Math.max(cx, dx) < lox - 1e-9 || Math.min(cx, dx) > hix + 1e-9 || Math.max(cy, dy) < loy - 1e-9 || Math.min(cy, dy) > hiy + 1e-9) continue;
      const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx, size = Math.hypot(rx, ry) * Math.hypot(sx, sy);
      if (Math.abs(den) <= size * 1e-10) {
        // Side by side: on top of each other, or never meeting here.
        if (Math.abs((cx - ax) * ry - (cy - ay) * rx) <= Math.hypot(rx, ry) * 1e-7 * Math.max(1, Math.abs(ax), Math.abs(ay)) && size) along++;
        continue;
      }
      const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den;
      if (t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) list.push({ p: [ax + t * rx, ay + t * ry], i, j });
    }
  }
  return { list, along };
}
// The few steps of a bent curve around a crossing, drawn finer and finer.
const finer = (r: Run, i: number): Pt[] => {
  const from = r.pts[Math.max(0, i - 2)], to = r.pts[Math.min(r.pts.length - 1, i + 1)], k = r.of === "y" ? 1 : 0;
  if (!r.at) return r.pts.slice(Math.max(0, i - 2), i + 2);
  return Array.from({ length: 31 }, (_, n) => { const v = from[k] + ((to[k] - from[k]) * n) / 30, o = r.at!(v); return o === null ? null : ((r.of === "y" ? [o, v] : [v, o]) as Pt); }).filter((p): p is Pt => !!p);
};
const tidy = (p: Pt): Pt => p.map((v) => { const r = Math.round(v * 1e7) / 1e7; return near(v, r, 1e-7) ? r : v; }) as unknown as Pt;
export function crossing(a: Run | undefined, b: Run | undefined, g: Pick<Graph, "across" | "up">): Crossing {
  if (!a?.pts.length || !b?.pts.length) return { kind: "none" };
  const { list, along } = hits(a.pts, b.pts);
  if (along > 2) return { kind: "same" };
  const found: Pt[] = [];
  for (const h of list) {
    let p = h.p, ra = a, rb = b, { i, j } = h;
    for (let n = 0; n < 3 && (ra.at || rb.at); n++) {
      const fa = { ...ra, pts: finer(ra, i) }, fb = { ...rb, pts: finer(rb, j) }, next = hits(fa.pts, fb.pts).list[0];
      if (!next) break;
      p = next.p; i = next.i; j = next.j; ra = fa; rb = fb;
    }
    p = tidy(p);
    if (!found.some((q) => near(q[0], p[0], 1e-5) && near(q[1], p[1], 1e-5))) found.push(p);
  }
  // Nobody trades a quantity below nothing.
  const inside = (p: Pt) => p[0] >= g.across.lo - 1e-9 && p[0] <= g.across.hi + 1e-9 && p[1] >= g.up.lo - 1e-9 && p[1] <= g.up.hi + 1e-9, seen = found.filter(inside);
  if (seen.length === 1) return { kind: "one", at: seen[0] };
  if (seen.length) return { kind: "many", all: seen.sort((p, q) => p[0] - q[0]) };
  return found.length ? { kind: "off", at: found[0] } : { kind: "none" };
}
export const crossingWords = (c: Crossing, say: (p: Pt) => string): string =>
  c.kind === "one" ? `They cross at ${say(c.at)}.` : c.kind === "many" ? `They cross ${c.all.length} times: ${c.all.map(say).join("; ")}.` : c.kind === "same" ? "They are the same line, so there is no single crossing." : c.kind === "off" ? `They cross outside the picture, at ${say(c.at)}. Make the axes longer to show it.` : "They do not cross.";

// Reading along a line.
const read1 = (r: Run | undefined, v: number, k: 0 | 1): number | null => {
  if (!r?.pts.length) return null;
  if (r.at && (r.of === "x" ? 0 : 1) === k) return r.at(v);
  for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], lo = Math.min(a[k], b[k]), hi = Math.max(a[k], b[k]);
    if (v >= lo - 1e-9 && v <= hi + 1e-9) return near(lo, hi, 1e-12) ? null : a[1 - k] + ((v - a[k]) / (b[k] - a[k])) * (b[1 - k] - a[1 - k]);
  }
  return null;
};
export const heightAt = (r: Run | undefined, x: number) => read1(r, x, 0);
export const reachAt = (r: Run | undefined, y: number) => read1(r, y, 1);
// How strongly a curve answers to the price at a point: the percentage change
// in quantity for each percent of price.
export function stretchAt(r: Run | undefined, p: Pt): number | null {
  const d = Math.max(1e-6, Math.abs(p[1]) * 1e-4), a = reachAt(r, p[1] - d), b = reachAt(r, p[1] + d);
  return a === null || b === null || !p[0] ? null : ((b - a) / (2 * d)) * (p[1] / p[0]);
}
export const stretchWords = (e: number) => { const v = Math.abs(e); return near(v, 1, 0.005) ? "unit elastic" : v > 1 ? "elastic" : "inelastic"; };

// ---- A market -----------------------------------------------------------------
export type Market = {
  star: Crossing; free: Pt | null; // where it would settle by itself
  price: number | null; binding: boolean; demanded: number | null; supplied: number | null; traded: number | null; gap: number; // gap: demanded less supplied
  tax: number; pays: number | null; gets: number | null; notes: string[];
};
export function marketOf(D: Run | undefined, S: Run | undefined, g: Graph, o: { price: number | null; tax: number }): Market {
  const star = crossing(D, S, g), free = star.kind === "one" || star.kind === "off" ? star.at : star.kind === "many" ? star.all[0] : null, notes: string[] = [];
  const m: Market = { star, free, price: free?.[1] ?? null, binding: false, demanded: free?.[0] ?? null, supplied: free?.[0] ?? null, traded: free?.[0] ?? null, gap: 0, tax: 0, pays: free?.[1] ?? null, gets: free?.[1] ?? null, notes };
  if (star.kind === "many") notes.push("The curves cross more than once. The first crossing is used.");
  if (o.price !== null && g.rule !== "none") {
    const bites = g.rule === "price" ? !free || !near(o.price, free[1]) : !free || (g.rule === "ceiling" ? o.price < free[1] - 1e-9 : o.price > free[1] + 1e-9);
    m.binding = bites;
    if (bites) {
      const none = (v: number | null) => (v === null ? null : Math.max(0, tidy([v, 0])[0]));
      m.price = m.pays = m.gets = o.price; m.demanded = none(reachAt(D, o.price)); m.supplied = none(reachAt(S, o.price));
      if (m.demanded === null || m.supplied === null) { m.traded = null; m.gap = 0; notes.push("One of the curves has no quantity at this price."); }
      else { m.traded = Math.min(m.demanded, m.supplied); m.gap = m.demanded - m.supplied; }
    } else if (g.rule !== "price") notes.push(g.rule === "ceiling" ? "This ceiling is above the price the market would reach by itself, so it changes nothing." : "This floor is below the price the market would reach by itself, so it changes nothing.");
  }
  if (o.tax) {
    if (m.binding) notes.push("A tax and a set price at the same time are not worked out here. The tax is left out.");
    else if (free) {
      // Where the two curves are exactly the tax apart.
      const apart = (q: number) => { const d = heightAt(D, q), s = heightAt(S, q); return d === null || s === null ? null : d - s; };
      const gone = (g.across.hi - g.across.lo) * 3;
      let lo = o.tax > 0 ? 0 : free[0], hi = o.tax > 0 ? free[0] : gone, found = false;
      while (o.tax < 0 && hi > lo + 1e-6 && apart(hi) === null) hi = lo + (hi - lo) * 0.8;
      while (o.tax > 0 && lo < hi - 1e-6 && apart(lo) === null) lo += (hi - lo) * 0.02;
      const first = apart(lo), last = apart(hi);
      if (first !== null && last !== null && (first - o.tax) * (last - o.tax) <= 0) {
        for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2, v = apart(mid); if (v === null) break; if (v > o.tax) lo = mid; else hi = mid; }
        found = true;
      }
      if (found) { const [q] = tidy([(lo + hi) / 2, 0]); m.tax = o.tax; m.traded = m.demanded = m.supplied = q; m.pays = tidy([0, heightAt(D, q) ?? 0])[1]; m.gets = tidy([0, heightAt(S, q) ?? 0])[1]; }
      else if (o.tax > 0 && first !== null && first < o.tax) { m.tax = o.tax; m.traded = m.demanded = m.supplied = 0; m.pays = m.gets = null; notes.push("With a tax this large nothing is traded."); }
      else notes.push("The curves never stand that far apart, so this tax cannot be worked out.");
    }
  }
  return m;
}

export type Area = { ok: true; pts: Pt[]; size: number; middle: Pt } | { ok: false; why: string };
const strip = (top: (q: number) => number | null, low: (q: number) => number | null, from: number, to: number, edge: [number, number]): Area => {
  if (!(to > from + 1e-9)) return { ok: false, why: "There is nothing to shade here." };
  const up: Pt[] = [], down: Pt[] = [], n = 60;
  let size = 0, best: { h: number; at: Pt } = { h: 0, at: [from, edge[0]] };
  for (let i = 0; i <= n; i++) {
    const q = from + ((to - from) * i) / n, a = top(q), b = low(q);
    if (a === null || b === null) { if (i === 0 || i === n) continue; return { ok: false, why: "A curve stops before the end of this area." }; }
    const hi = Math.min(Math.max(a, edge[0]), edge[1] * 4), lo = Math.max(Math.min(b, edge[1] * 4), Math.min(edge[0], 0));
    up.push([q, hi]); down.push([q, lo]);
    if (up.length > 1) size += ((up[up.length - 1][1] - down[down.length - 1][1] + up[up.length - 2][1] - down[down.length - 2][1]) / 2) * (q - up[up.length - 2][0]);
  }
  // The centre of gravity: where a name sits best.
  let mx = 0, my = 0, w = 0;
  up.forEach((p, i) => { const h = p[1] - down[i][1]; mx += p[0] * h; my += ((p[1] + down[i][1]) / 2) * h; w += h; });
  if (w > 0) best = { h: 1, at: [mx / w, my / w] };
  return { ok: true, pts: [...up, ...down.reverse()], size: tidy([size, 0])[0], middle: best.at };
};
// The areas a textbook shades. An area that depends on who gets the goods is
// only drawn once the author has said who that is.
export function areaOf(s: Shade, g: Graph, runs: Map<string, Run>, m: Market | null, books: Books, scenario: string): Area {
  const D = runs.get(g.demand), S = runs.get(g.supply), edge: [number, number] = [g.up.lo, g.up.hi], high = (q: number) => heightAt(D, q), floor = (q: number) => { const v = heightAt(S, q); return v === null ? g.up.lo : Math.max(v, g.up.lo); };
  if (s.kind === "between" || s.kind === "under") {
    const a = runs.get(s.a), b = runs.get(s.b), from = s.start === undefined ? g.across.lo : books.n(s.start, scenario), to = s.stop === undefined ? g.across.hi : books.n(s.stop, scenario);
    if (!a?.pts.length) return { ok: false, why: "Choose the curve this area lies under." };
    if (s.kind === "between" && !b?.pts.length) return { ok: false, why: "Choose the second curve." };
    const top = (q: number) => heightAt(a, q), low = s.kind === "under" ? () => g.up.lo : (q: number) => heightAt(b, q);
    // As far as both of them go.
    let end = to;
    for (let i = 0; i < 200 && (top(end) === null || low(end) === null || top(end)! < g.up.lo) && end > from; i++) end -= (to - from) / 200;
    return strip((q) => Math.max(top(q) ?? NaN, low(q) ?? NaN) || top(q), (q) => Math.min(top(q) ?? NaN, low(q) ?? NaN) || 0, from, end, edge);
  }
  if (!D?.pts.length || !S?.pts.length) return { ok: false, why: "Say which curve is demand and which is supply first." };
  if (!m || m.traded === null || m.pays === null || m.gets === null) return { ok: false, why: "The market has no single result here, so there is no area to shade." };
  if (heightAt(D, m.traded / 2) === null) return { ok: false, why: "Demand is a straight upright line, so there is no highest price to measure from." };
  const q = m.traded, pays = m.pays, gets = m.gets;
  if (s.kind === "consumer") return m.binding && m.gap > 0 && !g.best ? { ok: false, why: "With a shortage, who gets the goods decides this area. Tick “Whoever values it most is first” to draw it under that assumption." } : strip(high, () => pays, 0, q, edge);
  if (s.kind === "producer") return m.binding && m.gap < 0 && !g.best ? { ok: false, why: "With a surplus, which sellers manage to sell decides this area. Tick “Whoever makes it for least is first” to draw it under that assumption." } : strip(() => gets, floor, 0, q, edge);
  if (s.kind === "receipts") return strip(() => pays, () => g.up.lo, 0, q, edge);
  if (s.kind === "tax") return m.tax ? strip(() => Math.max(pays, gets), () => Math.min(pays, gets), 0, q, edge) : { ok: false, why: "There is no tax or subsidy to shade." };
  if (!m.free) return { ok: false, why: "The curves do not cross, so nothing is lost." };
  if (near(q, m.free[0], 1e-6)) return { ok: false, why: "Nothing is lost here: the market trades as much as it would by itself." };
  if (m.binding && !g.best) return { ok: false, why: "This loss assumes that the goods go to those who value them most, made by those who make them for least. Tick that assumption to draw it." };
  return q < m.free[0] ? strip(high, floor, q, m.free[0], edge) : strip(floor, high, m.free[0], q, edge);
}
export const areaNames: Record<Shade["kind"], string> = { consumer: "Consumer surplus", producer: "Producer surplus", loss: "Deadweight loss", tax: "Tax collected", receipts: "Money spent", between: "Area between", under: "Area under" };

// Everything about a graph at one moment of its numbers. Kept, since it is
// asked for at every frame.
export type Solved = { runs: Map<string, Run>; market: Market | null; price: number | null };
const kept = new WeakMap<Graph, WeakMap<Books, Map<string, Solved>>>();
export function solve(g: Graph, books: Books, scenario: string): Solved {
  let by = kept.get(g);
  if (!by) kept.set(g, (by = new WeakMap()));
  let all = by.get(books);
  if (!all) by.set(books, (all = new Map()));
  let out = all.get(scenario);
  if (!out) {
    const runs = new Map(g.curves.map((c) => [c.id, runOf(c, g, books, scenario)]));
    out = solved(g, runs, valueOf(g.price, books, scenario), g.tax === undefined ? 0 : books.n(g.tax, scenario));
    all.set(scenario, out);
  }
  return out;
}
const valueOf = (b: Graph["price"], books: Books, scenario: string) => { if (b === undefined) return null; const a = books.value(b, scenario); return a.ok ? a.n : null; };
export const solved = (g: Graph, runs: Map<string, Run>, price: number | null, tax: number): Solved => {
  const D = runs.get(g.demand), S = runs.get(g.supply);
  return { runs, price, market: D?.pts.length && S?.pts.length ? marketOf(D, S, g, { price, tax }) : null };
};
// Part of the way from one set of numbers to another: the lines are somewhere
// in between, and everything else is found from them again.
export function between(a: Solved, b: Solved, g: Graph, p: number, tax: [number, number], rule: Graph["rule"] = g.rule): Solved {
  if (p <= 0 && a.price !== null) return a;
  if (p >= 1) return b;
  const runs = new Map(g.curves.flatMap((c) => { const r = lerpRun(a.runs.get(c.id), b.runs.get(c.id), p); return r ? [[c.id, r] as const] : []; }));
  // A price that was not set before starts from where the market stood.
  const from = a.price ?? a.market?.free?.[1] ?? b.price, to = b.price ?? b.market?.free?.[1] ?? a.price;
  return solved({ ...g, rule }, runs, from === null || to === null ? b.price : from + (to - from) * p, tax[0] + (tax[1] - tax[0]) * p);
}
export function pointOf(m: Mark, g: Graph, s: Solved, books: Books, scenario: string): { p: Pt } | { why: string } {
  const a = s.runs.get(m.a), b = s.runs.get(m.b), v = (x: Mark["px"]) => (x === undefined ? null : books.value(x, scenario)), px = v(m.px), py = v(m.py);
  if (m.kind === "cross") {
    const c = crossing(a, b, g);
    return c.kind === "one" ? { p: c.at } : c.kind === "many" ? { p: c.all[0] } : { why: !a || !b ? "Choose the two curves." : crossingWords(c, (p) => p.map((n) => Math.round(n * 100) / 100).join(", ")) };
  }
  if (m.kind === "on") {
    if (!a?.pts.length) return { why: "Choose the curve it sits on." };
    if (py?.ok) { const x = reachAt(a, py.n); return x === null ? { why: "The curve has no quantity there." } : { p: tidy([x, py.n]) }; }
    if (px?.ok) { const y = heightAt(a, px.n); return y === null ? { why: "The curve has no height there." } : { p: tidy([px.n, y]) }; }
    return { why: "Give it a height or a distance along." };
  }
  return px?.ok && py?.ok ? { p: [px.n, py.n] } : { why: px && !px.ok ? px.why : py && !py.ok ? py.why : "Give it a place." };
}

// Round numbers for an axis: 1, 2 or 5 times a power of ten.
export function ticksFor(lo: number, hi: number, about = 5, step?: number): number[] {
  const span = hi - lo;
  if (!(span > 0)) return [lo];
  const raw = span / about, ten = 10 ** Math.floor(Math.log10(raw)), by = step && span / step <= 20 ? step : ([1, 2, 5, 10].map((k) => k * ten).find((k) => k >= raw * 0.999) ?? raw), out: number[] = [];
  for (let v = Math.ceil(lo / by - 1e-9) * by; v <= hi + by * 1e-6; v += by) out.push(Math.round(v / by) * by === 0 ? 0 : Number((Math.round(v / by) * by).toPrecision(12)));
  return out;
}
