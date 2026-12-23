// Draws the pages of econ/diagram.ts, and carries every mark from one page to
// the next: a day from its square in the calendar to its bar in the graph.
import { useMemo } from "react";
import { cuesOf, layoutOf, type Diagram, type Fill, type Label, type Mark } from "../../econ/diagram";
import { arriving } from "../../econ/parts";
import { partTimes, type State } from "../../econ/stage";
import { smallWidth } from "../../type";
import { mixed } from "../../econ/look";
import { Flip, lerp, lineOf, Patterns, Prop, soft, span, useEcon, Words } from "./bits";

const cut = (v: number) => Math.min(1, Math.max(0, v));
export function DiagramObject({ st, W, H }: { st: State; W: number; H: number; enter: number }) {
  const { books, look, theme, f, u, t, scene, previous, tall } = useEcon(), o = st.to.o as Diagram, was = st.from.o as Diagram, p = st.p, sw = lineOf(u);
  const now = st.to.o === st.from.o && st.to.scenario === st.from.scenario;
  const box = useMemo(() => ({ W, H, u, tall, wide: (s: string, px: number) => smallWidth(s, f, px) }), [W, H, u, tall, f]);
  const B = useMemo(() => layoutOf(o, books, st.to.scenario, box), [o, books, st.to.scenario, box]), A = useMemo(() => (now ? B : layoutOf(was, books, st.from.scenario, box)), [now, B, was, books, st.from.scenario, box]);
  const kept = previous?.objects.find((x) => x.id === o.id && x.kind === o.kind) as Diagram | undefined, parts = arriving(o, kept), times = partTimes(scene, previous, o, parts), when = new Map(parts.map((x, i) => [x.id, { at: times[i], takes: x.takes ?? 0 }])), all = useMemo(() => new Set(cuesOf(o).map((c) => c.id)), [o]);
  const frame = kept ? 1 : soft(span(st.raw, 0, 1)), sweep = "view" in o && "view" in was && o.view !== was.view ? 0.55 : 0;
  // How far a piece has come in; how far it is on its way from the old page.
  const seen = (part?: string, n = 0) => { const w = part === undefined ? undefined : when.get(part); return w ? soft(span(t, w.at + w.takes * n, 0.45)) : part !== undefined && !all.has(part) ? 1 : part === undefined ? frame : 1; };
  const way = (n = 0) => cut(p * (1 + sweep) - sweep * n);
  const olds = new Map(A.marks.map((m) => [m.id, m])), paint = (x: Fill) => (x === "sheet" ? look.sheet : x === "good" || x === "bad" ? `url(#${x}-${o.id})` : x === "mint" ? look.good : x === "gold" ? (look.series[2] ?? look.good) : x === "blue" ? (look.series[1] ?? look.series[0]) : x === "red" ? mixed(look.series[0], "#FFFFFF", 0.32) : x === "ghost" ? "none" : x === "quiet" ? mixed(theme.bg, theme.ink, 0.12) : x);
  const rect = (m: Mark, a: Mark | undefined) => {
    const k = a ? way(m.n) : 1, on = seen(m.part, m.n), q = a && k < 1 ? { x: lerp(a.x, m.x, k), y: lerp(a.y, m.y, k), w: lerp(a.w, m.w, k), h: lerp(a.h, m.h, k) } : m, lift = a && k < 1 ? lerp(a.lift ?? 0, m.lift ?? 0, k) : (m.lift ?? 0), grow = m.up && on < 1 ? on : 1, opacity = (a ? 1 : p < 1 ? cut((p - 0.55) * 2.6) : 1) * (m.up ? cut(on * 4) : on);
    if (opacity <= 0 || q.w < 0.05 || q.h * grow < 0.05) return null;
    const at = { x: q.x, y: q.y + q.h * (1 - grow), width: q.w, height: q.h * grow }, ghost = m.fill === "ghost", edge = m.bare && (!a || a.bare || k > 0.5) ? {} : { stroke: theme.ink, strokeWidth: Math.min(sw, Math.max(1, Math.min(q.w, q.h) * 0.2)), strokeDasharray: ghost ? `${9 * u} ${7 * u}` : undefined };
    if (m.lift !== undefined) { const d = `M${at.x} ${at.y + lift + at.height / 2}L${at.x + at.width} ${at.y + at.height / 2}`, line = { d, strokeWidth: at.height, strokeLinecap: k < 1 ? ("butt" as const) : ("round" as const) }; return <g key={m.id} opacity={opacity}>{a && a.fill !== m.fill && k < 1 && <path {...line} stroke={paint(a.fill)} />}<path {...line} stroke={paint(m.fill)} strokeOpacity={a && a.fill !== m.fill ? k : 1} /></g>; }
    return <g key={m.id} opacity={opacity}>{a && a.fill !== m.fill && k < 1 && <rect {...at} fill={paint(a.fill)} />}<rect {...at} fill={paint(m.fill)} fillOpacity={a && a.fill !== m.fill ? k : 1} {...edge} /></g>;
  };
  const left = now ? [] : A.marks.filter((m) => !B.marks.some((x) => x.id === m.id)), words = new Map(A.labels.map((l) => [l.id, l])), gone = now ? [] : A.labels.filter((l) => !B.labels.some((x) => x.id === l.id)), rules = new Map(A.rules.map((r) => [r.id, r])), pics = new Map(A.pics.map((x) => [x.id, x]));
  const say = (l: Label, a: Label | undefined, opacity: number) => {
    const k = a ? way(l.n) : 1, common = { x: a && k < 1 ? lerp(a.x, l.x, k) : l.x, y: a && k < 1 ? lerp(a.y, l.y, k) : l.y, size: a && k < 1 ? lerp(a.size, l.size, k) : l.size, align: l.align, weight: l.weight, display: l.display, room: l.room, lines: l.lines, opacity: opacity * (l.quiet ? 0.86 : 1) };
    return a && a.align === l.align ? <Flip key={l.id} a={a.text} b={l.text} p={k} {...common} /> : <Words key={l.id} {...common}>{l.text}</Words>;
  };
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <Patterns id={o.id} />
        {B.rules.filter((r) => r.thin).map((r) => <path key={r.id} d={`M${r.d[0]} ${r.d[1]}H${lerp(r.d[0], r.d[2], frame)}`} stroke={mixed(theme.bg, theme.ink, 0.16)} strokeWidth={2.5 * u} opacity={rules.has(r.id) ? 1 : cut((p - 0.4) * 2)} />)}
        {left.map((m) => { const q = 1 - cut(p * 2.2); return q > 0 && <rect key={`x${m.id}`} transform={m.lift ? `translate(0 ${m.lift / 2})` : undefined} x={m.x} y={m.y} width={m.w} height={m.h} fill={paint(m.fill)} opacity={m.lift === undefined ? q : q * 0.6} />; })}
        {B.marks.map((m) => rect(m, olds.get(m.id)))}
        {B.rules.filter((r) => !r.thin).map((r) => { const a = rules.get(r.id), on = seen(r.part, r.part ? 1 : 0) * (a ? 1 : cut((p - 0.6) * 2.5)), d = a && p < 1 ? r.d.map((v, i) => lerp(a.d[i], v, p)) : r.d; return on > 0 && <path key={r.id} d={`M${d[0]} ${d[1]}L${lerp(d[0], d[2], on)} ${lerp(d[1], d[3], on)}`} stroke={theme.ink} strokeWidth={sw * (r.heavy ? 1.7 : 1)} strokeLinecap="round" strokeDasharray={r.dash ? `${14 * u} ${12 * u}` : undefined} opacity={r.dash ? 0.55 : 1} />; })}
      </svg>
      {B.pics.map((x) => { const a = pics.get(x.id), k = a && p < 1 ? p : 1, on = seen(x.part) * (a ? 1 : p < 1 ? cut((p - 0.5) * 2) : 1); return on > 0 && <Prop key={x.id} art={x.art} x={a ? lerp(a.x, x.x, k) : x.x} y={a ? lerp(a.y, x.y, k) : x.y} w={a ? lerp(a.w, x.w, k) : x.w} h={a ? lerp(a.h, x.h, k) : x.h} shadow={false} opacity={on} />; })}
      {!now && A.pics.filter((x) => !B.pics.some((y) => y.id === x.id)).map((x) => <Prop key={`x${x.id}`} art={x.art} x={x.x} y={x.y} w={x.w} h={x.h} shadow={false} opacity={1 - cut(p * 2)} />)}
      {gone.map((l) => { const q = 1 - cut(p * 3); return q > 0 && <Words key={`x${l.id}`} x={l.x} y={l.y} size={l.size} align={l.align} weight={l.weight} display={l.display} room={l.room} lines={l.lines} opacity={q}>{l.text}</Words>; })}
      {B.labels.map((l) => { const a = now ? l : words.get(l.id), on = seen(l.part, l.n) * (a ? 1 : p < 1 ? cut((p - 0.7) * 3.4) : 1); return on > 0 && l.text !== "" ? say(l, now ? undefined : a, on) : null; })}
      {B.why.length > 0 && !B.marks.length && <Words x={W / 2} y={H / 2} size={44 * u} align="center" room={W * 0.8} lines={4} weight={700}>{B.why[0]}</Words>}
    </>
  );
}
