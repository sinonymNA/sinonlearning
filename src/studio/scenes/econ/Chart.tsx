// A chart of data: lines, areas, bars, a path through two measures, slopes or
// small charts side by side. Gaps are left open and projections are dashed.
import { Fragment, useMemo } from "react";
import { grainOf, sayDate } from "../../econ/dates";
import { linesOf, rangeOf, readingAt, yearOf, type Chart, type Point } from "../../econ/chart";
import { ticksFor, type Pt } from "../../econ/graph";
import type { Axis } from "../../econ/schema";
import { mixed, seriesColor } from "../../econ/look";
import { arriving } from "../../econ/parts";
import { partTimes, type State } from "../../econ/stage";
import { smallWidth } from "../../type";
import { standOut } from "../shared";
import { lerp, lineOf, soft, span, useEcon, Words } from "./bits";
import { axisSay } from "./Graph";

const path = (pts: readonly Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
export function ChartObject({ st, W, H }: { st: State; W: number; H: number; enter: number }) {
  const { books, look, theme, f, u, t, scene, previous, tall, now } = useEcon(), c = st.to.o as Chart, was = (st.from.o.kind === "chart" ? st.from.o : c) as Chart, p = st.p, sw = lineOf(u), code = books.econ.code;
  const { lines, names, range } = useMemo(() => { const { lines, names } = linesOf(c, books.econ); return { lines, names, range: rangeOf(c, lines, names) }; }, [c, books]);
  const back = useMemo(() => { const { lines, names } = linesOf(was, books.econ); return rangeOf(was, lines, names); }, [was, books]);
  const prior = previous?.objects.find((x) => x.id === c.id), kept = prior?.kind === "chart" ? prior : null;
  const R = p < 1 ? { x: [lerp(back.x[0], range.x[0], p), lerp(back.x[1], range.x[1], p)], y: [lerp(back.y[0], range.y[0], p), lerp(back.y[1], range.y[1], p)] } : range;
  const parts = arriving(c, kept), times = partTimes(scene, previous, c, parts), when = new Map(parts.map((x, i) => [x.id, times[i]])), seen = (id: string, over = 0.9) => (when.has(id) ? soft(span(t, when.get(id)!, over)) : 1), frame = kept ? 1 : soft(span(st.raw, 0, 1));
  const up: Axis = { ...c.up, lo: R.y[0], hi: R.y[1] }, across: Axis = { ...c.across, lo: R.x[0], hi: R.x[1] }, sayY = (v: number) => axisSay(v, up, code), years = !names && c.across.unit === "number" && (/year|date/i.test(c.across.name) || (!c.across.name && R.x[0] > 999 && R.x[1] < 2200)), sayX = (v: number) => (names ? (names[Math.round(v)] ?? "") : years ? String(Math.floor(v + 1e-6)) : axisSay(v, across, code));
  const small = 34 * u, slope = c.form === "slope", mini = c.form === "small", bars = c.form === "bars" || c.form === "stacked", named = lines.map((l) => books.text(l.s.name, st.to.scenario)), longest = Math.max(0, ...named.map((n) => smallWidth(n, f, 40 * u) * 1.04));
  const ticksY = c.up.ticks && !slope ? ticksFor(R.y[0], R.y[1], H > 560 * u ? 5 : 3, c.up.step) : [], wideY = Math.max(0, ...ticksY.map((v) => smallWidth(sayY(v), f, small)));
  const head = (c.title ? 78 : 0) * u, key = bars && lines.length > 1 ? 60 * u : 0, x0 = slope ? 190 * u + longest * 0.55 : wideY + 34 * u, x1 = W - (mini || bars || !c.ends ? 10 * u : slope ? 190 * u + longest * 0.55 : Math.min(W * 0.3, longest + 30 * u)), y0 = head + key + (c.up.name ? 66 : 24) * u, y1 = H - (c.across.name && !names ? 126 : 72) * u;
  const px = (v: number) => x0 + ((v - R.x[0]) / (R.x[1] - R.x[0])) * (x1 - x0), py = (v: number) => y1 - ((v - R.y[0]) / (R.y[1] - R.y[0])) * (y1 - y0), zero = Math.min(y1, Math.max(y0, py(0)));
  const cur = c.cursor === undefined ? null : books.value(c.cursor, st.to.scenario), old = was.cursor === undefined ? cur : books.value(was.cursor, st.from.scenario), at = c.follow && now ? now.v : cur?.ok ? lerp(old?.ok ? old.n : cur.n, cur.n, p) : null, limit = c.upTo && at !== null ? at : Infinity, then = c.since ? yearOf(c.since) : null;
  const dim = (id: string) => { const on = (x: Chart) => (!x.focus.length || x.focus.includes(id) ? 1 : 0.22); return lerp(on(was), on(c), p); }, colorOf = (i: number) => seriesColor(look, i, c.series[i]?.color);
  // A line in the pieces it really has: a missing reading breaks it.
  const pieces = (pts: Point[]) => pts.reduce<Point[][]>((l, q) => { if (q.y === null) l.push([]); else (l[l.length - 1] ?? l[l.push([]) - 1]).push(q); return l; }, [[]]).filter((x) => x.length);
  const cutAt = (pts: Point[], far: number): Pt[] => { const out: Pt[] = []; pts.forEach((q, i) => { const a = pts[i - 1]; if (q.x <= far) { if (c.form === "step" && a) out.push([px(q.x), py(a.y!)]); out.push([px(q.x), py(q.y!)]); } else if (a && a.x <= far) { const k = (far - a.x) / (q.x - a.x); out.push([px(far), py(c.form === "step" ? a.y! : a.y! + (q.y! - a.y!) * k)]); } }); return out; };
  const stroke = (pts: Point[], i: number, far: number, dash?: boolean, k = 1) => { const d = cutAt(pts, far); return d.length > 1 ? <path d={path(d)} fill="none" stroke={colorOf(i)} strokeWidth={8 * u * k} strokeLinejoin="round" strokeLinecap={dash ? "butt" : "round"} strokeDasharray={dash ? `${18 * u} ${13 * u}` : undefined} /> : null; };
  const ends = slope || mini || bars || !c.ends ? [] : lines.flatMap((l, i) => { const last = c.form === "dots" ? [...l.pts].reverse().find((q) => q.y !== null) : readingAt(l.pts, Math.min(limit, R.x[1])); return last ? [{ i, id: l.s.id, x: c.form === "dots" ? px(last.x) + 24 * u : Math.max(px(last.x), 0) + 20 * u, y: py(last.y!) - (c.form === "dots" ? 38 * u : 0) }] : []; }).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 48 * u) ends[i].y = ends[i - 1].y + 48 * u;
  const cats = names ? names.map((_, i) => i) : [...new Set(lines.flatMap((l) => l.pts.map((q) => q.x)))].sort((a, b) => a - b), gapX = cats.length > 1 ? Math.min(...cats.slice(1).map((v, i) => v - cats[i])) : R.x[1] - R.x[0], slot = Math.min(240 * u, Math.abs(px(gapX) - px(0)) * 0.72);
  const ticksX = !c.across.ticks || slope ? [] : names ? cats : bars && cats.length <= 12 ? cats : ticksFor(R.x[0], R.x[1], tall ? 4 : 6, c.across.step).filter((v) => !years || Math.abs(v - Math.round(v)) < 1e-6);
  const axes = (left: number, right: number, base: number, high: number) => <path d={`M${left} ${lerp(base, high, frame)}V${base}`} fill="none" stroke={theme.ink} strokeWidth={sw} strokeLinecap="round" />;
  if (mini) {
    const n = Math.max(1, lines.length), cols = tall ? Math.min(2, n) : Math.min(n, n > 4 ? 3 : n), rows = Math.ceil(n / cols), gap = 40 * u, w = (W - wideY - 34 * u - gap * (cols - 1)) / cols, top = head + 20 * u, h = (H - top - gap * (rows - 1)) / rows;
    return (
      <>
        {c.title && <Words x={0} y={head * 0.42} size={46 * u} weight={800} room={W} opacity={frame}>{books.text(c.title, st.to.scenario)}</Words>}
        {lines.map((l, i) => {
          const X0 = wideY + 34 * u + (i % cols) * (w + gap), Y0 = top + Math.floor(i / cols) * (h + gap), a = Y0 + 62 * u, b = Y0 + h - 56 * u, qx = (v: number) => X0 + ((v - R.x[0]) / (R.x[1] - R.x[0])) * w, qy = (v: number) => b - ((v - R.y[0]) / (R.y[1] - R.y[0])) * (b - a), on = seen(l.s.id);
          return (
            <Fragment key={l.s.id}>
              <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}><path d={`M${X0} ${a}V${b}H${X0 + w}`} fill="none" stroke={theme.ink} strokeWidth={sw} opacity={frame} />{ticksY.map((v) => <path key={v} d={`M${X0} ${qy(v)}H${X0 + w}`} stroke={mixed(theme.bg, theme.ink, 0.16)} strokeWidth={2 * u} opacity={frame} />)}
                {pieces(l.pts).map((g, k) => <path key={k} d={path(g.slice(0, Math.max(2, Math.ceil(g.length * on))).map((q) => [qx(q.x), qy(q.y!)] as const))} fill="none" stroke={colorOf(i)} strokeWidth={7 * u} strokeLinejoin="round" opacity={on * dim(l.s.id)} />)}</svg>
              <Words x={X0 + 8 * u} y={Y0 + 26 * u} size={40 * u} weight={800} room={w} opacity={on}>{named[i]}</Words>
              {i % cols === 0 && ticksY.map((v) => <Words key={v} x={X0 - 14 * u} y={qy(v)} size={small} weight={500} align="right" opacity={frame}>{sayY(v)}</Words>)}
              <Words x={X0} y={b + 32 * u} size={small} weight={500} opacity={frame}>{sayX(R.x[0])}</Words><Words x={X0 + w} y={b + 32 * u} size={small} weight={500} align="right" opacity={frame}>{sayX(R.x[1])}</Words>
            </Fragment>
          );
        })}
      </>
    );
  }
  const markWords = at === null ? "" : c.follow && now ? (now.still || now.grain !== "year" ? sayDate(now.v, now.grain === "day" ? "month" : now.grain, true) : sayX(at)) : sayX(at), thenWords = then === null ? "" : c.sinceName || sayDate(then, grainOf(c.since!), true), apart = (v: number, words: string, size: number) => (smallWidth(words, f, size * u) + smallWidth(sayX(v), f, small)) / 2 + 26 * u;
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {ticksY.map((v) => <path key={v} d={`M${x0} ${py(v)}H${lerp(x0, x1, frame)}`} stroke={mixed(theme.bg, theme.ink, 0.16)} strokeWidth={2.5 * u} />)}
        {c.events.map((e) => { const on = seen(e.id, 0.5), x = px(e.px); return on > 0 && x >= x0 - 1 && x <= x1 + 1 && <path key={e.id} d={`M${x} ${lerp(y1, y0, on)}V${y1}`} stroke={theme.ink} strokeWidth={sw} strokeDasharray={`${10 * u} ${9 * u}`} opacity={0.75} />; })}
        {slope ? lines.map((l, i) => { const real = l.pts.filter((q) => q.y !== null), a = real[0], b = real[real.length - 1], on = seen(l.s.id); return a && b && on > 0 && <g key={l.s.id} opacity={dim(l.s.id)}><path d={`M${x0} ${py(a.y!)}L${lerp(x0, x1, on)} ${py(lerp(a.y!, b.y!, on))}`} stroke={colorOf(i)} strokeWidth={8 * u} /><circle cx={x0} cy={py(a.y!)} r={13 * u} fill={colorOf(i)} stroke={theme.ink} strokeWidth={sw} />{on > 0.95 && <circle cx={x1} cy={py(b.y!)} r={13 * u} fill={colorOf(i)} stroke={theme.ink} strokeWidth={sw} />}</g>; })
          : bars ? cats.map((v, k) => { let hi = 0, lo = 0; return lines.map((l, i) => { const q = l.pts.find((z) => z.x === v), on = when.has(l.s.id) ? soft(span(t, when.get(l.s.id)! + k * Math.min(0.08, 1 / cats.length), 0.6)) : 1; if (!q || q.y === null || v > limit + 1e-9) return null; const y = q.y * on, from = c.form === "stacked" ? (y < 0 ? lo : hi) : 0, w = c.form === "stacked" ? slot : slot / lines.length, x = c.form === "stacked" ? px(v) - slot / 2 : px(v) - slot / 2 + w * i; if (y < 0) lo += y; else hi += y; return <rect key={`${i}-${v}`} x={x} y={Math.min(py(from), py(from + y))} width={w} height={Math.abs(py(from) - py(from + y))} fill={colorOf(i)} stroke={theme.ink} strokeWidth={Math.min(sw, w * 0.08)} opacity={dim(l.s.id)} strokeDasharray={l.s.ahead !== undefined && v >= l.s.ahead ? `${8 * u} ${7 * u}` : undefined} fillOpacity={l.s.ahead !== undefined && v >= l.s.ahead ? 0.45 : 1} />; }); })
          : lines.map((l, i) => { const on = seen(l.s.id, 1.4); if (on <= 0) return null; const far = Math.min(limit, when.has(l.s.id) ? lerp(R.x[0], R.x[1], on) : Infinity), split = l.s.ahead ?? Infinity; return (
            <g key={l.s.id} opacity={dim(l.s.id)}>
              {pieces(l.pts).map((g, k) => {
                if (c.form === "dots") { const upto = Math.max(1, Math.ceil(g.length * (when.has(l.s.id) ? on : 1))), d = g.slice(0, upto).filter((q) => q.x !== undefined); return <g key={k}><path d={path(d.map((q) => [px(q.x), py(q.y!)] as const))} fill="none" stroke={colorOf(i)} strokeWidth={6 * u} strokeLinejoin="round" />{d.map((q, n) => <circle key={n} cx={px(q.x)} cy={py(q.y!)} r={11 * u} fill={theme.bg} stroke={colorOf(i)} strokeWidth={6 * u} />)}</g>; }
                const real = g.filter((q) => q.x <= split), guess = split === Infinity ? [] : g.filter((q, n) => q.x >= split || (g[n + 1]?.x ?? -Infinity) > split && q.x <= split), area = c.form === "area" ? cutAt(g, far) : [];
                return <g key={k}>{area.length > 1 && <path d={`${path(area)}L${area[area.length - 1][0]} ${zero}L${area[0][0]} ${zero}Z`} fill={colorOf(i)} opacity={0.4} />}{l.s.dash ? stroke(g, i, far, true) : <>{stroke(real, i, far)}{guess.length > 1 && stroke(guess, i, far, true)}</>}{g.length === 1 && g[0].x <= far && <circle cx={px(g[0].x)} cy={py(g[0].y!)} r={9 * u} fill={colorOf(i)} />}</g>;
              })}
            </g>
          ); })}
        {slope ? <path d={`M${x0} ${y0 - 10 * u}V${y1}M${x1} ${y0 - 10 * u}V${y1}`} stroke={theme.ink} strokeWidth={sw} opacity={frame} /> : <>{axes(x0, x1, y1, y0)}<path d={`M${x0} ${zero}H${lerp(x0, x1, frame)}`} stroke={theme.ink} strokeWidth={sw * 1.3} strokeLinecap="round" />{ticksX.length > 0 && !bars && ticksX.map((v) => <path key={v} d={`M${px(v)} ${y1}v${10 * u}`} stroke={theme.ink} strokeWidth={sw * 0.8} opacity={frame} />)}</>}
        {range.cut && !slope && <path d={`M${x0 - 14 * u} ${y1 - 18 * u}l${28 * u} ${-10 * u}M${x0 - 14 * u} ${y1 - 32 * u}l${28 * u} ${-10 * u}`} stroke={theme.ink} strokeWidth={sw} opacity={frame} />}
        {then !== null && !bars && then >= R.x[0] - 1e-9 && <g><path d={`M${px(then)} ${y0 - 8 * u}V${y1}`} stroke={theme.ink} strokeWidth={5 * u} strokeDasharray={`${14 * u} ${11 * u}`} />{lines.map((l, i) => { const a = readingAt(l.pts, then), b = at === null ? null : readingAt(l.pts, at); return a && <g key={l.s.id} opacity={seen(l.s.id) * dim(l.s.id)}>{b && b.x !== a.x && <path d={`M${px(a.x)} ${py(a.y!)}H${px(b.x)}V${py(b.y!)}`} fill="none" stroke={theme.ink} strokeWidth={3.5 * u} />}<circle cx={px(a.x)} cy={py(a.y!)} r={14 * u} fill={theme.bg} stroke={colorOf(i)} strokeWidth={6 * u} /></g>; })}</g>}
        {at !== null && at >= R.x[0] - 1e-9 && at <= R.x[1] + 1e-9 && <g><path d={`M${px(at)} ${y0 - 8 * u}V${y1}`} stroke={theme.ink} strokeWidth={6 * u} />{!bars && lines.map((l, i) => { const q = readingAt(l.pts, at); return q && <circle key={l.s.id} cx={px(q.x)} cy={py(q.y!)} r={14 * u} fill={colorOf(i)} stroke={theme.ink} strokeWidth={sw} opacity={seen(l.s.id) * dim(l.s.id)} />; })}</g>}
      </svg>
      {c.title && <Words x={0} y={head * 0.42} size={46 * u} weight={800} room={W} opacity={frame}>{books.text(c.title, st.to.scenario)}</Words>}
      {c.up.name && <Words x={0} y={y0 - 40 * u} size={small} weight={700} room={W} opacity={frame}>{c.up.name + (range.cut && !slope ? " (does not start at zero)" : "")}</Words>}
      {c.across.name && !names && <Words x={x1} y={y1 + 94 * u} size={small} weight={700} align="right" room={x1 - x0} opacity={frame}>{c.across.name}</Words>}
      {key > 0 && lines.map((l, i) => { const x = lines.slice(0, i).reduce((s, _, k) => s + smallWidth(named[k], f, 36 * u) * 1.04 + 84 * u, 0); return <Fragment key={l.s.id}><div style={{ position: "absolute", left: x, top: head + 14 * u, width: 30 * u, height: 30 * u, backgroundColor: colorOf(i), border: `${sw}px solid ${theme.ink}`, opacity: seen(l.s.id) }} /><Words x={x + 44 * u} y={head + 30 * u} size={36 * u} weight={700} opacity={seen(l.s.id)}>{named[i]}</Words></Fragment>; })}
      {ticksY.map((v) => <Words key={v} x={x0 - 18 * u} y={py(v)} size={small} weight={500} align="right" opacity={frame * 0.9}>{sayY(v)}</Words>)}
      {ticksX.map((v) => <Words key={v} x={px(v)} y={y1 + 38 * u} size={small} weight={500} align="center" lines={2} room={names ? Math.max(90 * u, Math.abs(px(1) - px(0)) * 0.96) : undefined} opacity={frame * 0.9 * (at !== null && !names && Math.abs(px(at) - px(v)) < apart(v, markWords, 52) ? 0 : 1) * (then !== null && Math.abs(px(then) - px(v)) < apart(v, thenWords, 42) ? 0 : 1)}>{sayX(v)}</Words>)}
      {at !== null && !names && <Words x={Math.min(x1, Math.max(x0, px(at)))} y={y1 + 40 * u} size={46 * u} display align="center">{markWords}</Words>}
      {/* Against an earlier date: two readings and what lies between them. */}
      {then !== null && at !== null && !bars && lines.map((l, i) => { const a = readingAt(l.pts, then), b = readingAt(l.pts, at); if (!a || !b || a.x === b.x) return null; const gap = b.y! - a.y!, points = c.up.unit === "percent", text = points ? `${gap > 0 ? "+" : gap < 0 ? "\u2212" : ""}${(Math.abs(gap) * 100).toFixed(1).replace(/\.0$/, "")} points` : `${gap > 0 ? "+" : gap < 0 ? "\u2212" : ""}${axisSay(Math.abs(gap), { ...up, step: undefined }, code)}`, x = (px(a.x) + px(b.x)) / 2, y = Math.max(y0 + 30 * u, Math.min(py(a.y!), py(b.y!)) - 40 * u), w = smallWidth(text, f, 40 * u) * 1.06 + 24 * u; return <Fragment key={`since${l.s.id}`}><div style={{ position: "absolute", left: x - w / 2, top: y - 27 * u, width: w, height: 54 * u, backgroundColor: theme.bg, border: `${sw * 0.8}px solid ${colorOf(i)}`, opacity: seen(l.s.id) * dim(l.s.id) }} /><Words x={x} y={y} size={40 * u} weight={800} align="center" opacity={seen(l.s.id) * dim(l.s.id)}>{text}</Words></Fragment>; })}
      {then !== null && !names && then >= R.x[0] - 1e-9 && then <= R.x[1] + 1e-9 && <Words x={Math.min(x1, Math.max(x0, px(then)))} y={y1 + 40 * u} size={38 * u} weight={800} align="center">{thenWords}</Words>}
      {c.events.map((e) => { const x = px(e.px), right = x > (x0 + x1) / 2; return x >= x0 - 1 && x <= x1 + 1 && <Words key={e.id} x={x + (right ? -16 : 16) * u} y={y0 + 20 * u} size={36 * u} weight={700} align={right ? "right" : "left"} lines={2} room={340 * u} opacity={seen(e.id, 0.5)}>{books.text(e.name, st.to.scenario)}</Words>; })}
      {ends.map((e) => <Words key={e.id} x={e.x} y={e.y} size={40 * u} weight={800} color={standOut(theme.bg, colorOf(e.i), theme.ink)} room={Math.max(120 * u, W - e.x)} lines={2} opacity={(seen(e.id, 1.4) > 0.95 ? 1 : 0) * dim(e.id)}>{named[e.i]}</Words>)}
      {slope && [0, 1].map((side) => { const rows = lines.flatMap((l, i) => { const real = l.pts.filter((q) => q.y !== null), q = side ? real[real.length - 1] : real[0]; return q ? [{ i, id: l.s.id, y: py(q.y!), text: `${named[i]} ${sayY(q.y!)}`, x: q.x, when: q.name }] : []; }).sort((a, b) => a.y - b.y); for (let i = 1; i < rows.length; i++) if (rows[i].y - rows[i - 1].y < 46 * u) rows[i].y = rows[i - 1].y + 46 * u; return <Fragment key={side}>{rows.map((r) => <Words key={r.id} x={side ? x1 + 28 * u : x0 - 28 * u} y={r.y} size={38 * u} weight={700} align={side ? "left" : "right"} room={side ? W - x1 - 28 * u : x0 - 28 * u} lines={2} opacity={(side ? (seen(r.id) > 0.95 ? 1 : 0) : seen(r.id)) * dim(r.id)}>{r.text}</Words>)}{rows[0] && <Words x={side ? x1 : x0} y={y1 + 40 * u} size={42 * u} weight={800} align="center" opacity={frame}>{rows[0].when}</Words>}</Fragment>; })}
    </>
  );
}
