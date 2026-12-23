// People and what they have, or would pay. The same people stand in a queue,
// become the steps of a demand schedule, line up by income, share one whole,
// or climb the Lorenz curve; each keeps their own colour throughout.
import { useMemo } from "react";
import type { PeopleView } from "../../econ/schema";
import { mixed } from "../../econ/look";
import { BASE } from "../../econ/model";
import { arriving, MEAN, MEDIAN } from "../../econ/parts";
import { partTimes, type State } from "../../econ/stage";
import { spread, topShare } from "../../econ/spread";
import { of } from "../../econ/exact";
import { show, type Unit } from "../../econ/units";
import { Flip, lerp, lineOf, Patterns, soft, span, useEcon, Words } from "./bits";

type Who = { id: string; name: string; v: number; ok: boolean; say: string; color: string; i: number };
type Spot = { x: number; y: number; w: number; h: number; bar: number; px: number; py: number; ph: number; lx: number; ly: number }; // bar, then person, then number
const SKIN = ["#8D5A3C", "#E0A980", "#5F3B28", "#C98B62", "#F0C6A2"], HAIR = ["#2B1D17", "#5A3A22", "#1B1B22", "#8A5A2B", "#3A2A3A"];

// Somebody seen from the front, drawn from the feet up.
export function Person({ x, y, h, shirt, look, ink, sw, dim = 1 }: { x: number; y: number; h: number; shirt: string; look: number; ink: string; sw: number; dim?: number }) {
  const k = h / 200, skin = SKIN[look % SKIN.length], hair = HAIR[(look * 3 + 1) % HAIR.length], line = { stroke: ink, strokeWidth: sw / k, strokeLinejoin: "round" as const, strokeLinecap: "round" as const }, style = look % 4;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} opacity={dim}>
      <ellipse cx={0} cy={0} rx={42} ry={6} fill={ink} opacity={0.16} />
      <path d="M-22 -84L-24 -4H-6L0 -70L6 -4H24L22 -84Z" fill={mixed(ink, "#5A6B8C", 0.35)} {...line} />
      <path d="M-22 -146Q-38 -142 -40 -118L-44 -76Q-36 -70 -30 -76L-26 -108V-78H26V-108L30 -76Q36 -70 44 -76L40 -118Q38 -142 22 -146Z" fill={shirt} {...line} />
      <path d="M-9 -158V-144Q0 -136 9 -144V-158Z" fill={skin} {...line} />
      {style === 1 && <path d="M-27 -178Q-30 -140 -20 -136H20Q30 -140 27 -178Z" fill={hair} {...line} />}
      <ellipse cx={0} cy={-174} rx={21} ry={24} fill={skin} {...line} />
      <path d={style === 1 ? "M-23 -168Q-26 -204 0 -204Q26 -204 23 -168Q12 -186 0 -186Q-12 -186 -23 -168Z" : style === 2 ? "M-24 -176Q-28 -202 -8 -204Q14 -210 24 -190Q26 -182 22 -178Q4 -190 -24 -176Z" : style === 3 ? "M-22 -182Q-22 -206 0 -206Q22 -206 22 -182ZM-8 -206a8 8 0 1 1 16 0Z" : "M-22 -176Q-24 -202 0 -202Q24 -202 22 -176Q14 -190 0 -190Q-14 -190 -22 -176Z"} fill={hair} {...line} />
      <circle cx={-7} cy={-172} r={2.6} fill={ink} /><circle cx={7} cy={-172} r={2.6} fill={ink} />
      <path d="M-6 -162Q0 -157 6 -162" fill="none" {...line} strokeWidth={(sw / k) * 0.7} />
    </g>
  );
}

function spotsFor(view: PeopleView, who: Who[], W: number, H: number, u: number, hi: number, numbers: boolean, title: boolean, gutter = 0): { spots: Map<string, Spot>; base: number; k: number; x0: number; x1: number; top: number } {
  const n = Math.max(1, who.length), spots = new Map<string, Spot>(), head = (title ? 84 : 0) * u, total = who.reduce((s, p) => s + Math.max(0, p.v), 0) || 1;
  if (view === "queue") {
    const step = Math.min(W / n, 260 * u), h = Math.min(H * 0.6, step * 1.75), base = H - 12 * u, from = (W - step * n) / 2;
    who.forEach((p, i) => { const x = from + step * (i + 0.5); spots.set(p.id, { x, y: base - h - 34 * u, w: step * 0.7, h: 0, bar: 0, px: x, py: base, ph: h, lx: x, ly: base - h * 1.08 - 42 * u }); });
    return { spots, base, k: 0, x0: from, x1: from + step * n, top: head };
  }
  const list = [...who].sort((a, b) => (view === "schedule" ? b.v - a.v : a.v - b.v) || a.i - b.i);
  if (view === "share") {
    const y = H * 0.56, tall = Math.min(170 * u, H * 0.3);
    let x = 0;
    for (const p of list) { const w = (Math.max(0, p.v) / total) * W; spots.set(p.id, { x: x + w / 2, y: y - tall / 2, w, h: tall, bar: 1, px: x + w / 2, py: y - tall / 2 - 12 * u, ph: Math.min(150 * u, Math.max(70 * u, w * 1.4), H * 0.3), lx: x + w / 2, ly: y + tall / 2 + 40 * u }); x += w; }
    return { spots, base: y + tall / 2, k: 0, x0: 0, x1: W, top: head };
  }
  const axis = view === "schedule" || view === "lorenz" ? 112 * u : view === "ranked" ? gutter : 0, foot = (view === "schedule" ? 150 : view === "lorenz" ? 140 : 40) * u, step = Math.min((W - axis) / n, view === "ranked" ? 330 * u : 1e9), ph = view === "ranked" ? Math.min(150 * u, step * 0.95) : view === "schedule" ? Math.min(92 * u, step * 0.9) : 0;
  const x0 = axis + (view === "ranked" ? (W - axis - step * n) / 2 : 0), base = H - foot - ph, room = base - head - (numbers ? 74 : 20) * u, k = room / (view === "lorenz" ? total : hi);
  let sum = 0;
  list.forEach((p, i) => {
    const x = x0 + step * (i + 0.5), h = Math.max(0, p.v) * k, up = view === "lorenz" ? sum * k : 0;
    spots.set(p.id, { x, y: base - up - h, w: step * (view === "ranked" ? 0.66 : 1), h, bar: 1, px: x, py: base + ph + (view === "schedule" ? 14 : 14) * u, ph: ph || 1, lx: x, ly: view === "lorenz" ? base - up - h - 34 * u : base - h - 36 * u });
    sum += Math.max(0, p.v);
  });
  return { spots, base, k, x0, x1: x0 + step * n, top: base - room };
}

export function PeopleObject({ st, W, H }: { st: State; W: number; H: number; enter: number }) {
  const { books, look, theme, u, t, scene, previous } = useEcon(), o = st.to.o, was = st.from.o.kind === "people" ? st.from.o : o, p = st.p, sw = lineOf(u);
  if (o.kind !== "people" || was.kind !== "people") return null;
  const code = books.econ.code, prior = previous?.objects.find((x) => x.id === o.id), kept = prior?.kind === "people" ? prior : null;
  /* eslint-disable-next-line react-hooks/rules-of-hooks */
  const { A, B, la, lb, unit, facts } = useMemo(() => {
    const read = (x: typeof o, s: string): Who[] => x.list.map((q, i) => { const a = books.value(q.value, s); return { id: q.id, name: books.text(q.name, s), v: a.ok ? a.n : 0, ok: a.ok, say: a.ok ? show(a.v, a.u, { code }) : "—", color: q.color ?? look.series[i % look.series.length], i }; });
    const A = read(was, st.from.scenario), B = read(o, st.to.scenario), got = o.list.map((q) => books.value(q.value, st.to.scenario)).find((a) => a.ok), unit: Unit = got?.ok ? got.u : { dims: {}, kind: "plain" };
    const all = [BASE, ...books.econ.scenarios.map((s) => s.id)], hi = Math.max(1e-9, ...o.list.flatMap((q) => all.map((s) => books.n(q.value, s)))) * (o.view === "schedule" ? 1.12 : 1);
    return { A, B, unit, la: spotsFor(was.view, A, W, H, u, hi, was.numbers, !!was.title, was.mean || was.median ? 270 * u : 0), lb: spotsFor(o.view, B, W, H, u, hi, o.numbers, !!o.title, o.mean || o.median ? 270 * u : 0), facts: spread(B.map((x) => ({ v: x.ok ? x.v : null }))) };
  }, [books, was, o, st.from.scenario, st.to.scenario, W, H, u, code, look]);
  const fresh = arriving(o, kept), times = partTimes(scene, previous, o, fresh), when = new Map(fresh.map((x, i) => [x.id, times[i]]));
  const price = o.price === undefined ? null : books.value(o.price, st.to.scenario), old = was.price === undefined ? price : books.value(was.price, st.from.scenario), at = price?.ok ? lerp(old?.ok ? old.n : price.n, price.n, p) : null;
  const upright = o.view !== "queue" && o.view !== "share", after = (kept ? 0.9 : times.length ? Math.max(...times) + 0.5 : 0.9) + (st.p < 1 && kept ? (o.at ?? 0.1) : 0), extra = kept?.view === o.view && kept.mean === o.mean && kept.median === o.median ? 1 : soft(span(t, after + (kept ? (o.over ?? 1.1) * 0.8 : 0), 0.7));
  const say = (v: number) => show(of(Math.round(v * 1e6) / 1e6), unit, { code }), yOf = (v: number) => lb.base - v * lb.k, buyers = at === null ? 0 : B.filter((x) => x.v >= at - 1e-9).length;
  const lorenz = o.view === "lorenz" ? facts.curve.map(([x, y]) => [lb.x0 + x * (lb.x1 - lb.x0), lb.base - y * facts.total * lb.k] as const) : [], axisIn = o.view === "schedule" || o.view === "lorenz" ? (was.view === o.view ? 1 : p) : 0;
  const lines = o.view === "ranked" ? [...(o.mean && facts.mean !== null ? [{ k: "mean", v: facts.mean, text: `Mean ${say(facts.mean)}` }] : []), ...(o.median && facts.median !== null ? [{ k: "median", v: facts.median, text: `Median ${say(facts.median)}` }] : [])] : [];
  const lineIn = (k: string) => { const id = k === "mean" ? MEAN : MEDIAN; return when.has(id) ? soft(span(t, when.get(id)!, 0.7)) : 1; }, lined = lines.length ? Math.max(...lines.map((l) => lineIn(l.k))) : extra;
  const topN = o.top > 0 && facts.gini !== null ? topShare(facts, o.top) : null;
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <Patterns id={o.id} />
        {o.list.map((q, i) => {
          const a = la.spots.get(q.id), b = lb.spots.get(q.id), on = when.has(q.id) ? soft(span(t, when.get(q.id)!, 0.6)) : 1;
          if (!b || on <= 0) return null;
          const z = a ?? b, m = (k: keyof Spot) => lerp(z[k], b[k], p), h = m("h") * (kept ? 1 : on), bar = m("bar"), me = B[i], out = at !== null && me.v < at - 1e-9, dim = (o.focus.length && !o.focus.includes(q.id)) || out ? 0.3 : 1;
          const top = m("y") + (m("h") - h);
          return (
            <g key={q.id} opacity={on}>
              {bar > 0.02 && h > 0.5 && <rect x={m("x") - m("w") / 2} y={top} width={Math.max(0, m("w"))} height={h} fill={me.color} stroke={theme.ink} strokeWidth={sw} opacity={Math.min(1, bar) * dim} />}
              {m("ph") > 12 * u && <Person x={m("px")} y={m("py")} h={m("ph") * (0.85 + 0.15 * on)} shirt={me.color} look={i} ink={theme.ink} sw={Math.max(1.4, sw * Math.min(1, m("ph") / (190 * u)))} dim={dim * Math.min(1, (m("ph") - 12 * u) / (30 * u))} />}
            </g>
          );
        })}
        {upright && o.view === "ranked" && <path d={`M${lb.x0} ${lb.base}H${lb.x1}`} stroke={theme.ink} strokeWidth={sw * 1.3} opacity={was.view === "ranked" ? 1 : p} />}
        {axisIn > 0 && <path d={`M${lb.x0} ${lerp(lb.base, lb.top - 10 * u, axisIn)}V${lb.base}H${lerp(lb.x0, lb.x1 + 14 * u, axisIn)}`} fill="none" stroke={theme.ink} strokeWidth={sw * 1.4} strokeLinecap="round" strokeLinejoin="round" />}
        {at !== null && upright && <path d={`M${lb.x0} ${yOf(at)}H${lb.x1}`} stroke={theme.ink} strokeWidth={6 * u} opacity={was.price === undefined ? extra : 1} />}
        {lines.map((l) => <path key={l.k} d={`M${lb.x0 - 10 * u} ${yOf(l.v)}H${lerp(lb.x0, lb.x1 + 10 * u, lineIn(l.k))}`} stroke={theme.ink} strokeWidth={5 * u} strokeDasharray={l.k === "median" ? `${16 * u} ${12 * u}` : undefined} opacity={lineIn(l.k)} />)}
        {lorenz.length > 1 && facts.gini !== null && (
          <g opacity={extra}>
            <path d={`M${lb.x0} ${lb.base}L${lb.x1} ${lb.top}`} stroke={theme.ink} strokeWidth={sw} strokeDasharray={`${12 * u} ${10 * u}`} />
            <path d={lorenz.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("")} fill="none" stroke={theme.ink} strokeWidth={9 * u} strokeLinejoin="round" strokeDasharray={extra < 1 ? `${extra * 3000 * u} ${6000 * u}` : undefined} />
            {lorenz.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={11 * u} fill={theme.bg} stroke={theme.ink} strokeWidth={sw} />)}
          </g>
        )}
      </svg>
      {o.title && <Words x={0} y={36 * u} size={44 * u} weight={800} room={W}>{books.text(o.title, st.to.scenario)}</Words>}
      {o.numbers && (lines.length > 0 || (at !== null && upright)) && B.map((q) => { const b = lb.spots.get(q.id)!, w = q.say.length * 32 * u; return (lines.some((l) => Math.abs(yOf(l.v) - b.ly) < 30 * u) || (at !== null && Math.abs(yOf(at) - b.ly) < 30 * u)) && <div key={q.id} style={{ position: "absolute", left: b.lx - w / 2, top: b.ly - 26 * u, width: w, height: 52 * u, backgroundColor: theme.bg, opacity: lined }} />; })}
      {o.numbers && o.view !== "lorenz" && B.map((q) => { const a = la.spots.get(q.id), b = lb.spots.get(q.id)!, z = a ?? b, on = when.has(q.id) ? span(t, when.get(q.id)! + 0.3, 0.4) : 1, wide = o.view === "queue" ? (lb.x1 - lb.x0) / Math.max(1, B.length) : b.w, was1 = A.find((x) => x.id === q.id)?.say ?? q.say, share = `${Math.round((q.v / (facts.total || 1)) * 100)}%`, a1 = was.view === "share" ? `${Math.round(((A.find((x) => x.id === q.id)?.v ?? 0) / (A.reduce((s, x) => s + x.v, 0) || 1)) * 100)}%` : was1; return <Flip key={q.id} a={a1} b={o.view === "share" ? share : q.say} p={p} x={lerp(z.lx, b.lx, p)} y={lerp(z.ly, b.ly, p)} size={Math.min(50 * u, Math.max(36 * u, wide * 0.34))} room={o.view === "share" ? undefined : wide * 1.02} display align="center" opacity={on * (at !== null && q.v < at - 1e-9 ? 0.45 : 1)} />; })}
      {at !== null && upright && <Words x={lb.x1} y={yOf(at) - 34 * u} size={44 * u} display align="right" opacity={was.price === undefined ? extra : 1}>{price?.ok ? show(price.v, price.u, { code }) : ""}</Words>}
      {o.view === "schedule" && <Words x={(lb.x0 + lb.x1) / 2} y={H - 34 * u} size={42 * u} weight={700} align="center" room={lb.x1 - lb.x0} opacity={axisIn}>{at !== null ? `${buyers} of ${B.length} buy` : "People, from the most they would pay to the least"}</Words>}
      {lines.map((l, i) => { const other = lines[1 - i], close = other && Math.abs(yOf(l.v) - yOf(other.v)) < 60 * u, up = !close || l.v > other.v; return <Words key={l.k} x={lb.x0 - 26 * u} y={yOf(l.v) + (close ? (up ? -22 : 26) * u : 0)} size={42 * u} weight={800} align="right" lines={close ? 1 : 2} room={lb.x0 - 26 * u} opacity={lineIn(l.k)}>{l.text}</Words>; })}
      {o.view === "lorenz" && facts.gini !== null && (
        <>
          {[0.2, 0.4, 0.6, 0.8, 1].map((v) => <Words key={v} x={lb.x0 + v * (lb.x1 - lb.x0)} y={lb.base + 36 * u} size={34 * u} weight={500} align="center" opacity={axisIn}>{`${v * 100}%`}</Words>)}
          {[0.5, 1].map((v) => <Words key={v} x={lb.x0 - 18 * u} y={lb.base - v * facts.total * lb.k} size={34 * u} weight={500} align="right" opacity={axisIn}>{`${v * 100}%`}</Words>)}
          <Words x={(lb.x0 + lb.x1) / 2} y={lb.base + 92 * u} size={36 * u} weight={700} align="center" room={lb.x1 - lb.x0} opacity={axisIn}>People, from the lowest income up</Words>
          <Words x={lb.x0 + 20 * u} y={lb.top - 6 * u} size={36 * u} weight={700} opacity={axisIn}>Share of all income</Words>
          <Words x={lb.x0 + 0.3 * (lb.x1 - lb.x0)} y={lb.base - 0.47 * facts.total * lb.k} size={34 * u} weight={600} align="right" opacity={extra}>If all were equal</Words>
        </>
      )}
      {o.view === "share" && topN !== null && <Words x={W} y={lb.base + 110 * u} size={44 * u} weight={800} align="right" room={W} opacity={extra}>{`The top ${Math.round(o.top * 100)}% hold ${Math.round(topN * 100)}%`}</Words>}
    </>
  );
}
