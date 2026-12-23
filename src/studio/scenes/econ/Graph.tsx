// A graph being drawn: axes, then curves, then what they mean. Every line,
// crossing and shaded area comes from graph.ts, also while it is moving.
import { Fragment } from "react";
import { of } from "../../econ/exact";
import { areaNames, areaOf, between, pointOf, solve, stretchAt, stretchWords, ticksFor, type Graph, type Pt, type Run, type Solved } from "../../econ/graph";
import type { Axis } from "../../econ/schema";
import { mixed, seriesColor } from "../../econ/look";
import { arriving, PRICE } from "../../econ/parts";
import { partTimes, type State } from "../../econ/stage";
import { show } from "../../econ/units";
import type { FontPair } from "../../themes";
import { smallWidth } from "../../type";
import { standOut } from "../shared";
import { Flip, lerp, lineOf, Patterns, soft, span, useEcon, Words } from "./bits";

export const axisSay = (v: number, a: Axis, code: string) => show(of(Math.round(v * 1e6) / 1e6), a.unit === "money" ? { dims: { [code]: 1 }, kind: "plain" } : { dims: {}, kind: a.unit === "percent" ? "percent" : "plain" }, { code, exact: false });
const line = (pts: readonly Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
type Chip = { key: string; at: number; a: string; b: string; seen: number; color?: string; name?: string };

// The room the graph itself has: the editor puts its handles by the same sums.
export function graphRoom(g: Graph, W: number, H: number, u: number, tall: boolean, f: FontPair) {
  const longest = Math.max(0, ...g.curves.filter((c) => !c.hidden).map((c) => smallWidth(c.name, f, 40 * u) * 1.04)), head = (g.title ? 78 : 0) * u, right = Math.min(W * (tall ? 0.24 : 0.26), Math.max(40 * u, longest + 26 * u)), top = head + 74 * u;
  return { head, x0: 142 * u, x1: W - right, y0: top, y1: H - 128 * u };
}

export function GraphObject({ st, W, H }: { st: State; W: number; H: number; enter: number }) {
  const { books, look, theme, f, u, t, scene, previous, tall } = useEcon(), g = st.to.o as Graph, was = (st.from.o.kind === "graph" ? st.from.o : g) as Graph, p = st.p, sw = lineOf(u), code = books.econ.code;
  const prior = previous?.objects.find((x) => x.id === g.id), kept = prior?.kind === "graph" ? prior : null;
  // ---- The numbers, now
  const a = solve(was, books, st.from.scenario), b = solve(g, books, st.to.scenario), taxOf = (x: Graph, s: string) => (x.tax === undefined ? 0 : books.n(x.tax, s)), taxes: [number, number] = [taxOf(was, st.from.scenario), taxOf(g, st.to.scenario)];
  const ruled = g.rule !== "none" ? g.rule : was.rule, now: Solved = p >= 1 ? b : between(a, b, g, p, taxes, ruled), m = now.market;
  const X: Axis = { ...g.across, lo: lerp(was.across.lo, g.across.lo, p), hi: lerp(was.across.hi, g.across.hi, p) }, Y: Axis = { ...g.up, lo: lerp(was.up.lo, g.up.lo, p), hi: lerp(was.up.hi, g.up.hi, p) };
  const sayX = (v: number) => axisSay(v, g.across, code), sayY = (v: number) => axisSay(v, g.up, code);
  // ---- Room
  const small = 36 * u, { head, x0, x1, y0, y1 } = graphRoom(g, W, H, u, tall, f);
  const px = (v: number) => x0 + ((v - X.lo) / (X.hi - X.lo)) * (x1 - x0), py = (v: number) => y1 - ((v - Y.lo) / (Y.hi - Y.lo)) * (y1 - y0), at = (q: Pt): Pt => [px(q[0]), py(q[1])];
  const inX = (v: number) => v >= X.lo - 1e-9 && v <= X.hi + 1e-9, inY = (v: number) => v >= Y.lo - 1e-9 && v <= Y.hi + 1e-9;
  // ---- When each part comes
  const hadPrice = !!kept && kept.rule !== "none", parts = arriving(g, kept);
  const times = partTimes(scene, previous, g, parts), when = new Map(parts.map((x, i) => [x.id, times[i]])), seen = (id: string, over = 0.6) => (when.has(id) ? soft(span(t, when.get(id)!, over)) : 1);
  const frame = kept ? 1 : soft(span(st.raw, 0, 1));
  const colorOf = (id: string) => { const i = g.curves.findIndex((c) => c.id === id); return seriesColor(look, id === g.demand ? 1 : id === g.supply ? 0 : i + 2, g.curves[i]?.color); };
  const visible = (r: Run | undefined) => (r ? r.pts.filter(([x, y]) => inX(x) && inY(y)) : []);

  // ---- The state before, kept as a faint line
  const ghost = g.ghost !== undefined ? solve(g, books, g.ghost) : null, faded = ghost ? (kept && kept.ghost === g.ghost ? 1 : p) : 0;
  const moved = (id: string) => { const q = ghost?.runs.get(id), r = b.runs.get(id); return !!q && !!r && q.pts.some((v, i) => Math.abs(v[0] - (r.pts[i]?.[0] ?? 0)) > (X.hi - X.lo) * 0.004 || Math.abs(v[1] - (r.pts[i]?.[1] ?? 0)) > (Y.hi - Y.lo) * 0.004); };
  const shifts = ghost ? g.curves.filter((c) => !c.hidden && moved(c.id)) : [];

  // ---- What stands on the axes
  const chipsX: Chip[] = [], chipsY: Chip[] = [], dots: { p: Pt; seen: number; hollow?: boolean; color?: string }[] = [], drops: { p: Pt; seen: number; x: boolean; y: boolean }[] = [], tags: { key: string; p: Pt; text: string; seen: number }[] = [];
  const chip = (list: Chip[], c: Chip) => { if (!list.some((k) => Math.abs(k.at - c.at) < 4 * u)) list.push(c); };
  const setPrice = ruled !== "none" && now.price !== null ? (g.rule === "none" ? 1 - p : was.rule === "none" && p < 1 ? Math.min(1, p * 3) : hadPrice ? 1 : kept ? Math.min(1, p * 3) : seen(PRICE)) : 0;
  if (setPrice > 0 && now.price !== null && inY(now.price)) chip(chipsY, { key: "price", at: py(now.price), a: sayY((a.price ?? a.market?.free?.[1] ?? b.price) ?? 0), b: sayY((b.price ?? b.market?.free?.[1] ?? a.price) ?? 0), seen: setPrice });
  const gap = m && m.binding && setPrice > 0 && m.demanded !== null && m.supplied !== null ? { d: m.demanded, s: m.supplied, y: m.price!, far: Math.abs(px(m.demanded) - px(m.supplied)) } : null, target = b.market?.binding ? b.market : a.market?.binding ? a.market : null;
  const opened = gap && target?.gap ? Math.min(1, Math.abs(m!.gap / target.gap)) * setPrice : 0;
  if (gap && opened > 0.02) for (const [key, q, end, name] of [["qs", gap.s, target!.supplied, "offered"], ["qd", gap.d, target!.demanded, "wanted"]] as const) {
    dots.push({ p: at([q, gap.y]), seen: Math.min(1, opened * 3) });
    drops.push({ p: at([q, gap.y]), seen: opened, x: true, y: false });
    if (inX(q) && opened > 0.7) chip(chipsX, { key, at: px(q), a: sayX(end ?? q), b: sayX(end ?? q), name, seen: span(opened, 0.7, 0.3) });
  }
  const tax = m?.tax && m.pays !== null && m.gets !== null && m.traded !== null ? { q: m.traded, hi: Math.max(m.pays, m.gets), lo: Math.min(m.pays, m.gets) } : null, taxed = tax ? Math.min(1, Math.abs(m!.tax / (taxes[1] || taxes[0] || 1))) : 0;
  if (tax) {
    const end = (b.market?.tax ? b.market : a.market)!;
    for (const [key, v, e] of [["pays", m!.pays!, end.pays], ["gets", m!.gets!, end.gets]] as const) { dots.push({ p: at([tax.q, v]), seen: taxed }); drops.push({ p: at([tax.q, v]), seen: taxed, x: key === "gets", y: true }); chip(chipsY, { key, at: py(v), a: sayY(e ?? v), b: sayY(e ?? v), seen: taxed }); }
    chip(chipsX, { key: "traded", at: px(tax.q), a: sayX(end.traded ?? 0), b: sayX(end.traded ?? 0), seen: taxed });
  }
  for (const k of g.marks) {
    const q = pointOf(k, g, now, books, st.to.scenario), on = seen(k.id);
    if (!("p" in q) || on <= 0 || !inX(q.p[0]) || !inY(q.p[1])) continue;
    // Where a set price has moved the market off its crossing, that point is history.
    const quiet = k.kind === "cross" && (opened > 0.1 || taxed > 0.1) ? 0.35 : 1, A = pointOf(k, g, a, books, st.from.scenario), B = pointOf(k, g, b, books, st.to.scenario), va = "p" in A ? A.p : q.p, vb = "p" in B ? B.p : q.p;
    dots.push({ p: at(q.p), seen: on * quiet });
    if (k.drop) drops.push({ p: at(q.p), seen: on * quiet, x: true, y: true });
    if (k.values && quiet === 1) { chip(chipsX, { key: k.id, at: px(q.p[0]), a: sayX(va[0]), b: sayX(vb[0]), seen: on }); chip(chipsY, { key: k.id, at: py(q.p[1]), a: sayY(va[1]), b: sayY(vb[1]), seen: on }); }
    const e = k.stretch ? stretchAt(now.runs.get(k.a), q.p) : null, name = [k.name, e === null ? "" : `${stretchWords(e)} (${Math.abs(e).toFixed(1)})`].filter(Boolean).join(": ");
    if (name && quiet === 1) tags.push({ key: k.id, p: at(q.p), text: books.text(name, st.to.scenario), seen: on });
  }
  if (ghost?.market?.free && faded > 0 && (shifts.length || opened > 0)) { const q = ghost.market.free; if (inX(q[0]) && inY(q[1])) dots.push({ p: at(q), seen: faded * 0.8, hollow: true }); }

  // ---- Names keep off the lines. Every curve as dots close together, and how
  // many of them a name would cover where it is thought of.
  const inked = g.curves.filter((c) => !c.hidden).flatMap((c) => dotted(visibleRun(b.runs.get(c.id), X, Y).map(at), 9 * u) /* where they end up, so that no name jumps on the way */);
  const covers = (l: number, y: number, w: number, h = 46 * u) => inked.reduce((n, v) => n + (v[0] > l - 5 * u && v[0] < l + w + 5 * u && Math.abs(v[1] - y) < h / 2 ? 1 : 0), 0);
  const spots = g.marks.flatMap((k) => { const q = pointOf(k, g, b, books, st.to.scenario); return "p" in q ? [at(q.p)] : []; });
  const beside = (q: Pt, text: string): { x: number; y: number; align: "left" | "right" | "center"; plate: boolean } => {
    const w = smallWidth(text, f, 38 * u) * 1.05, h = 44 * u, pick = ([[1, -36], [-1, -36], [1, 36], [-1, 36], [1, 0], [-1, 0], [0, -48], [0, 50]] as const).map(([side, dy], i) => {
      const x = q[0] + side * 24 * u, l = side > 0 ? x : side ? x - w : x - w / 2, y = q[1] + dy * u, box = (v: Pt, n: number) => v[0] > l - 4 * u && v[0] < l + w + 4 * u && Math.abs(v[1] - y) < h / 2 + 2 * u ? n : 0;
      const crossed = covers(l, y, w); return { x, y, side, crossed, bad: i * 0.4 + crossed + (side ? 0 : 2) + spots.reduce((n, v) => n + (v[0] === q[0] && v[1] === q[1] ? 0 : box(v, 6)), 0) + (l < x0 + 6 * u || l + w > W ? 50 : 0) + (y > y1 - 20 * u || y < y0 ? 50 : 0) };
    }).sort((m, n) => m.bad - n.bad)[0];
    return { x: pick.x, y: pick.y, align: pick.side > 0 ? "left" : pick.side ? "right" : "center", plate: pick.crossed > 0 };
  };
  // A name for an area too small to write in: near it, in the clear, with a line to it.
  const outside = (pts: Pt[], text: string, taken: Pt[]) => {
    const w = smallWidth(text, f, 36 * u) * 1.05, xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), L = Math.min(...xs), R = Math.max(...xs), T = Math.min(...ys), B = Math.max(...ys), cx = (L + R) / 2, tries: Pt[] = [];
    for (const dy of [60, 100, 150, 210, 280]) for (const dx of [-0.5, -0.15, -0.85]) tries.push([cx + w * dx, T - dy * u], [cx + w * dx, B + dy * u]);
    for (const dy of [-60, 0, 60, -110, 110]) tries.push([R + 40 * u, (T + B) / 2 + dy * u], [L - w - 40 * u, (T + B) / 2 + dy * u]);
    const best = tries.map(([l, y]) => ({ l, y, far: Math.hypot(l + w / 2 - cx, y - (T + B) / 2), bad: covers(l, y, w) * 3 + (l < x0 + 8 * u || l + w > W || y < y0 || y > y1 - 24 * u ? 200 : 0) + taken.reduce((n, q) => n + (q[0] > l - 160 * u && q[0] < l + w && Math.abs(q[1] - y) < 50 * u ? 60 : 0), 0) })).sort((m, n) => m.bad + m.far / (22 * u) - n.bad - n.far / (22 * u))[0];
    return { ...best, w, plate: covers(best.l, best.y, w) > 0, to: [cx, (T + B) / 2] as Pt };
  };
  const taxAt: Pt | null = tax ? [Math.max(px(tax.q), px(m?.free?.[0] ?? tax.q)) + 64 * u, (py(tax.lo) + py(tax.hi)) / 2] : null;

  // ---- Names at the ends of the curves, kept apart
  const ends = g.curves.filter((c) => !c.hidden && c.name).flatMap((c) => { const r = visible(now.runs.get(c.id)); if (r.length < 2) return []; const e = r.reduce((q, v) => (v[0] > q[0] + 1e-9 || (Math.abs(v[0] - q[0]) < 1e-9 && v[1] > q[1]) ? v : q)); const [x, y] = at(e), upright = Math.abs(px(r[0][0]) - px(r[r.length - 1][0])) < 8 * u; return [{ c, x: upright ? x + 12 * u : x + 14 * u, y: upright ? y0 + 18 * u : y }]; }).sort((q, r) => q.y - r.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 50 * u && Math.abs(ends[i].x - ends[i - 1].x) < 260 * u) ends[i].y = ends[i - 1].y + 50 * u;
  const last = ends[ends.length - 1], over = last ? last.y - (y1 - (smallWidth(last.c.name, f, 40 * u) * 1.03 > W - last.x ? 58 : 34) * u) : 0;
  if (over > 0) ends.forEach((e) => { e.y -= over; });

  const ticksX = g.across.ticks ? ticksFor(X.lo, X.hi, W > 900 * u ? 5 : 4, g.across.step) : [], ticksY = g.up.ticks ? ticksFor(Y.lo, Y.hi, H > 640 * u ? 5 : 4, g.up.step) : [];
  const shades = g.shades.map((s) => ({ s, on: seen(s.id), area: areaOf(s, { ...g, rule: ruled }, now.runs, m, books, st.to.scenario) })), id = `g-${g.id}`;
  const soften = (c: string) => mixed(theme.bg, c, 0.36), dash = `${9 * u} ${10 * u}`, arrow = (from: Pt, to: Pt, key: string, o = 1) => { const L = Math.hypot(to[0] - from[0], to[1] - from[1]); if (L < 26 * u) return null; const dx = (to[0] - from[0]) / L, dy = (to[1] - from[1]) / L, h = 20 * u, e: Pt = [to[0] - dx * 8 * u, to[1] - dy * 8 * u]; return <path key={key} d={`${line([[from[0] + dx * 10 * u, from[1] + dy * 10 * u], e])}M${e[0] - dx * h - dy * h * 0.6} ${e[1] - dy * h + dx * h * 0.6}L${e[0]} ${e[1]}L${e[0] - dx * h + dy * h * 0.6} ${e[1] - dy * h - dx * h * 0.6}`} fill="none" stroke={theme.ink} strokeWidth={sw * 1.5} strokeLinecap="round" strokeLinejoin="round" opacity={o} />; };
  // Along a curve, from where the market was to where the set price puts it.
  const along = (r: Run | undefined, from: number, to: number, key: string) => {
    if (!r || Math.abs(px(to) - px(from)) < 60 * u) return null;
    const pts = r.pts.filter(([x]) => x > Math.min(from, to) && x < Math.max(from, to)).map(at), list = to > from ? pts : [...pts].reverse(), sorted = (list[0]?.[0] ?? 0) < (list[list.length - 1]?.[0] ?? 0) === to > from ? list : [...list].reverse();
    // Beside the line, so that both can be seen.
    const mid = sorted.slice(Math.floor(sorted.length * 0.22), Math.ceil(sorted.length * 0.8)); if (mid.length < 2) return null;
    const A = mid[0], B = mid[mid.length - 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = (-(B[1] - A[1]) / L) * 22 * u, ny = ((B[0] - A[0]) / L) * 22 * u, side = ny > 0 ? -1 : 1;
    return arrow([A[0] + nx * side, A[1] + ny * side], [B[0] + nx * side, B[1] + ny * side], key, opened);
  };
  const gapText = target?.gap ? `${target.gap > 0 ? "Shortage" : "Surplus"} ${sayX(Math.abs(target.gap))}` : "", below = (target?.gap ?? 0) > 0;
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <Patterns id={id}><clipPath id={`c-${id}`}><rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} /></clipPath></Patterns>
        <g opacity={frame}>
          {ticksX.map((v) => <path key={v} d={`M${px(v)} ${y1}V${y1 + 12 * u}`} stroke={theme.ink} strokeWidth={sw * 0.8} />)}
          {ticksY.map((v) => <path key={v} d={`M${x0} ${py(v)}H${x0 - 12 * u}`} stroke={theme.ink} strokeWidth={sw * 0.8} />)}
        </g>
        <g clipPath={`url(#c-${id})`}>
          {shades.map(({ s, on, area }, i) => area.ok && on > 0 && <path key={s.id} d={line(area.pts.map(at)) + "Z"} fill={s.kind === "loss" ? `url(#bad-${id})` : s.kind === "tax" || s.kind === "receipts" ? `url(#good-${id})` : s.color ?? (s.kind === "consumer" ? soften(colorOf(g.demand)) : s.kind === "producer" ? soften(colorOf(g.supply)) : soften(seriesColor(look, i + 2)))} opacity={on} />)}
          {ghost && shifts.map((c) => <path key={`old-${c.id}`} d={line(ghost.runs.get(c.id)!.pts.map(at))} fill="none" stroke={colorOf(c.id)} strokeWidth={5 * u} strokeDasharray={dash} opacity={faded * 0.6} />)}
          {g.curves.filter((c) => !c.hidden).map((c) => { const q = visibleRun(now.runs.get(c.id), X, Y).map(at), r = q.length > 1 && q[0][0] > q[q.length - 1][0] ? [...q].reverse() : q, on = seen(c.id, 0.9); if (r.length < 2 || on <= 0) return null; const L = lengthOf(r); return <path key={c.id} d={line(r)} fill="none" stroke={colorOf(c.id)} strokeWidth={8 * u} strokeLinejoin="round" strokeLinecap="butt" strokeDasharray={on < 1 ? `${L * on} ${L * 1.1}` : c.dash ? `${20 * u} ${14 * u}` : undefined} />; })}
        </g>
        {drops.map((d, i) => d.seen > 0.02 && <path key={i} d={(d.y ? `M${d.p[0]} ${d.p[1]}H${lerp(d.p[0], x0, d.seen)}` : "") + (d.x ? `M${d.p[0]} ${d.p[1]}V${lerp(d.p[1], y1, d.seen)}` : "")} fill="none" stroke={theme.ink} strokeWidth={sw * 0.85} strokeDasharray={dash} opacity={0.35 + d.seen * 0.5} />)}
        {setPrice > 0 && now.price !== null && inY(now.price) && <path d={`M${x0} ${py(now.price)}H${lerp(x0, x1, setPrice)}`} stroke={theme.ink} strokeWidth={6 * u} strokeDasharray={ruled === "price" ? undefined : `${26 * u} ${12 * u}`} />}
        <path d={`M${x0} ${lerp(y1, y0 - 24 * u, frame)}V${y1}H${lerp(x0, x1 + 20 * u, frame)}`} fill="none" stroke={theme.ink} strokeWidth={sw * 1.4} strokeLinecap="round" strokeLinejoin="round" />
        {tax && taxed > 0 && <path d={`M${px(tax.q)} ${py(tax.lo)}V${py(tax.hi)}`} stroke={look.bad} strokeWidth={14 * u} opacity={taxed} />}
        {gap && opened > 0 && (() => { const y = py(gap.y) + (below ? 34 : -34) * u, q0 = px(gap.s), q1 = px(gap.d), k = (below ? -14 : 14) * u; return <path d={`M${q0} ${y + k}V${y}H${q1}V${y + k}`} fill="none" stroke={look.bad} strokeWidth={6 * u} strokeLinecap="round" strokeLinejoin="round" opacity={opened} />; })()}
        {g.arrows && gap && ghost === null && m?.free && opened > 0.4 && <>{along(now.runs.get(g.demand), m.free[0], gap.d, "along-d")}{along(now.runs.get(g.supply), m.free[0], gap.s, "along-s")}</>}
        {g.arrows && gap && ghost && m?.free && !shifts.length && opened > 0.4 && <>{along(now.runs.get(g.demand), m.free[0], gap.d, "along-d")}{along(now.runs.get(g.supply), m.free[0], gap.s, "along-s")}</>}
        {g.arrows && ghost && shifts.map((c) => { const old = ghost.runs.get(c.id)!, cur = now.runs.get(c.id)!, both = old.pts.map((q, i) => [q, cur.pts[i]] as const).filter(([q, r]) => r && [q, r].every((v) => inX(v[0]) && inY(v[1]))); if (!both.length) return null; const pick = both[Math.floor(both.length * (c.id === g.supply ? 0.8 : 0.8))]; return arrow(at(pick[0]), at(pick[1]), `shift-${c.id}`, faded); })}
        {dots.map((d, i) => d.seen > 0 && <circle key={i} cx={d.p[0]} cy={d.p[1]} r={13 * u * Math.min(1, 0.4 + d.seen * 0.6)} fill={d.hollow ? theme.bg : theme.ink} stroke={theme.ink} strokeWidth={sw} opacity={d.seen} />)}
      </svg>
      {g.title && <Words x={0} y={head * 0.42} size={46 * u} weight={800} room={W} opacity={frame}>{books.text(g.title, st.to.scenario)}</Words>}
      <Words x={0} y={y0 - 52 * u} size={small} weight={700} opacity={frame} room={x1}>{g.up.name}</Words>
      <Words x={x1 + 16 * u} y={y1 + 98 * u} size={small} weight={700} align="right" opacity={frame} room={x1}>{g.across.name}</Words>
      {ticksX.filter((v) => !chipsX.some((c) => Math.abs(c.at - px(v)) < 74 * u && c.seen > 0.3)).map((v) => <Words key={v} x={px(v)} y={y1 + 40 * u} size={small} weight={500} align="center" opacity={frame * 0.85}>{sayX(v)}</Words>)}
      {ticksY.filter((v) => !chipsY.some((c) => Math.abs(c.at - py(v)) < 44 * u && c.seen > 0.3)).map((v) => <Words key={v} x={x0 - 22 * u} y={py(v)} size={small} weight={500} align="right" room={142 * u - 24 * u} opacity={frame * 0.85}>{sayY(v)}</Words>)}
      {apart(chipsX, 92 * u).map((c) => <Flip key={`x-${c.key}`} a={c.a} b={c.b} p={p} x={c.at} y={y1 + 42 * u} size={46 * u} display align="center" opacity={c.seen} />)}
      {chipsX.filter((c) => c.name).map((c, _, l) => { const o = l.find((x) => x !== c), near = o && Math.abs(o.at - c.at) < 140 * u, left = near && c.at < o.at; return <Words key={`n-${c.key}`} x={c.at + (near ? (left ? 34 : -34) * u : 0)} y={y1 + 90 * u} size={36 * u} weight={700} align={near ? (left ? "right" : "left") : "center"} opacity={c.seen}>{c.name ?? ""}</Words>; })}
      {apart(chipsY, 50 * u).map((c) => <Flip key={`y-${c.key}`} a={c.a} b={c.b} p={p} x={x0 - 20 * u} y={c.at} size={46 * u} display align="right" room={142 * u - 20 * u} opacity={c.seen} />)}
      {ends.map((e) => <Words key={e.c.id} x={e.x} y={e.y} size={40 * u} weight={800} color={standOut(theme.bg, colorOf(e.c.id), theme.ink)} room={Math.max(120 * u, W - e.x)} lines={2} plate={covers(e.x, e.y, Math.min(W - e.x, smallWidth(e.c.name, f, 40 * u))) > 0} opacity={seen(e.c.id, 0.9) > 0.85 ? 1 : 0}>{books.text(e.c.name, st.to.scenario)}</Words>)}
      {setPrice > 0.6 && now.price !== null && g.priceName && inY(now.price) && <Words x={x1} y={py(now.price) - 30 * u} size={38 * u} weight={700} align="right" opacity={setPrice}>{books.text(g.priceName, st.to.scenario)}</Words>}
      {gap && gapText && opened > 0.6 && <Words x={(px(gap.s) + px(gap.d)) / 2} y={py(gap.y) + (below ? 74 : -74) * u} size={46 * u} weight={800} align="center" plate={(() => { const w = smallWidth(gapText, f, 46 * u) * 1.05; return covers((px(gap.s) + px(gap.d) - w) / 2, py(gap.y) + (below ? 74 : -74) * u, w) > 0; })()} color={standOut(theme.bg, look.bad, theme.ink)} opacity={span(opened, 0.6, 0.4)}>{gapText}</Words>}
      {tax && taxAt && taxed > 0.6 && <Words x={taxAt[0]} y={taxAt[1]} plate={covers(taxAt[0], taxAt[1], 200 * u) > 0} size={40 * u} weight={800} color={standOut(theme.bg, look.bad, theme.ink)} opacity={span(taxed, 0.6, 0.4)}>{`${(taxes[1] || taxes[0]) > 0 ? "Tax" : "Subsidy"} ${sayY(Math.abs(taxes[1] || taxes[0]))}`}</Words>}
      {tags.map((k) => { const b = beside(k.p, k.text); return <Words key={k.key} x={b.x} y={b.y} size={38 * u} weight={700} align={b.align} plate={b.plate} opacity={k.seen}>{k.text}</Words>; })}
      {shades.map(({ s, on, area }) => { if (!area.ok || on <= 0.3) return null; const [x, y] = at(area.middle), text = books.text(s.name || areaNames[s.kind], st.to.scenario), wide = smallWidth(text, f, 34 * u), xs = area.pts.map((q) => px(q[0])), room = Math.max(...xs) - Math.min(...xs); return (
        <Fragment key={`n-${s.id}`}>
          {wide * 0.55 > room ? (() => { const end = areaOf(s, g, b.runs, b.market, books, st.to.scenario), o0 = outside((end.ok ? end : area).pts.map(at), text, taxAt ? [taxAt] : []), here = area.pts.map(at), mid = (n: 0 | 1) => (Math.min(...here.map((q) => q[n])) + Math.max(...here.map((q) => q[n]))) / 2, o = { ...o0, l: o0.l + mid(0) - o0.to[0], y: o0.y + mid(1) - o0.to[1], to: [mid(0), mid(1)] as Pt }, up = o.y < o.to[1], beside_ = o.l > o.to[0] || o.l + o.w < o.to[0]; return <>{!beside_ && <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}><path d={`M${o.to[0]} ${o.y + (up ? 26 : -26) * u}V${o.to[1]}`} stroke={theme.ink} strokeWidth={sw * 0.8} opacity={on} /></svg>}<Words x={o.l} y={o.y} size={36 * u} weight={700} plate={o.plate} opacity={on}>{text}</Words></>; })() : <Words x={x} y={y} size={34 * u} weight={700} align="center" room={room * 0.6} lines={2} opacity={on}>{text}</Words>}
        </Fragment>
      ); })}
    </>
  );
}
const dotted = (r: Pt[], step: number): Pt[] => r.flatMap((q, i) => { const a = r[i - 1]; if (!a) return [q]; const n = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / step)); return Array.from({ length: n }, (_, k): Pt => [a[0] + ((q[0] - a[0]) * (k + 1)) / n, a[1] + ((q[1] - a[1]) * (k + 1)) / n]); });
const lengthOf = (r: Pt[]) => r.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - r[i - 1][0], q[1] - r[i - 1][1]) : 0), 0);
// The stretch of a line inside the axes, with its ends cut exactly at the edge.
export function visibleRun(r: Run | undefined, X: Axis, Y: Axis): Pt[] {
  if (!r) return [];
  const inside = ([x, y]: Pt) => x >= X.lo && x <= X.hi && y >= Y.lo && y <= Y.hi, out: Pt[] = [];
  r.pts.forEach((q, i) => {
    const a = r.pts[i - 1];
    if (a && inside(a) !== inside(q)) {
      let [lo, hi] = [0, 1];
      const from = inside(a);
      for (let n = 0; n < 24; n++) { const k = (lo + hi) / 2, v: Pt = [a[0] + (q[0] - a[0]) * k, a[1] + (q[1] - a[1]) * k]; if (inside(v) === from) lo = k; else hi = k; }
      out.push([a[0] + (q[0] - a[0]) * lo, a[1] + (q[1] - a[1]) * lo]);
    }
    if (inside(q)) out.push(q);
  });
  return out;
}
const apart = (list: Chip[], by: number) => { const s = [...list].sort((a, b) => a.at - b.at); for (let i = 1; i < s.length; i++) if (s[i].at - s[i - 1].at < by) { const push = (by - (s[i].at - s[i - 1].at)) / 2; s[i - 1] = { ...s[i - 1], at: s[i - 1].at - push }; s[i] = { ...s[i], at: s[i].at + push }; } return s; };
