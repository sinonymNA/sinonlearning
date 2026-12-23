// People, firms and offices, and what passes between them: as a town, as a web
// of payments, or as everybody's account. Goods go by lorry on a broken line and
// money as a coin on a solid one, so that the two are never taken for each other.
import { Fragment, useMemo } from "react";
import { num, parse, type Q } from "../../econ/exact";
import { carriesMoney, ledgerOf, sumNames, sums, widest, type Flow, type Account, type Ledger } from "../../econ/ledger";
import { mixed } from "../../econ/look";
import { BASE } from "../../econ/model";
import { arriving } from "../../econ/parts";
import type { Move, PlaceKind, TownPlace } from "../../econ/schema";
import { partTimes, type State } from "../../econ/stage";
import { buildingOf, DEEP, EDGE, flat, lorry, onWalk, planOf, slantOf, TOPS, tree, treesOf, walk, type Face, type Paints, type Slant, type XY } from "../../econ/town";
import { show } from "../../econ/units";
import { smallWidth } from "../../type";
import { standOut } from "../shared";
import { fitted, lerp, lineOf, Prop, soft, span, useEcon, Words } from "./bits";

const propFor: Record<PlaceKind, string> = { home: "house", employer: "building", shop: "shop", bank: "bank", government: "office", factory: "factory", port: "container", farm: "ingredients", warehouse: "packaging", investor: "calendar", abroad: "ship" };
const n1 = (v: number) => v.toFixed(1), path = (pts: readonly XY[], close = false) => pts.map(([x, y], i) => `${i ? "L" : "M"}${n1(x)} ${n1(y)}`).join("") + (close ? "Z" : "");
const paintsOf = (look: ReturnType<typeof useEcon>["look"], ink: string): Paints => ({ red: look.series[0], blue: look.series[1] ?? look.series[0], gold: look.series[2] ?? look.good, mint: look.good, wall: look.sheet, brick: "#C98E6B", stone: mixed(look.sheet, ink, 0.2), glass: "#BFD9E6", wood: "#B9814F", ink, shut: mixed(look.sheet, ink, 0.55) });
// Solids become paths: light from the upper left, the east wall in shade.
function Solid({ faces, s, x, y, ink, w, k = 1 }: { faces: Face[]; s: Slant; x: number; y: number; ink: string; w: number; k?: number }) {
  return faces.map((f, i) => { const d = path(f.p.map(([a, b, c]) => flat(s, x + a * k, y + b * k, c * k)), !f.line); return f.line ? <path key={i} d={d} fill="none" stroke={f.fill} strokeWidth={w * 1.6} strokeLinecap="round" /> : <path key={i} d={d} fill={f.tone === "right" ? mixed(f.fill, ink, 0.24) : f.tone === "left" ? mixed(f.fill, ink, 0.05) : f.fill} stroke={ink} strokeWidth={f.ink === false ? w * 0.6 : w} strokeLinejoin="round" />; });
}
export const cash = (q: Q | number, code: string, sign = false) => show(typeof q === "number" ? { n: BigInt(Math.round(q * 100)), d: 100n } : q, { dims: { [code]: 1 }, kind: "plain" }, { code, sign });

export function FlowObject({ st, W, H }: { st: State; W: number; H: number; enter: number }) {
  const eco = useEcon(), { scene, previous, t, u, theme, books } = eco, o = st.to.o as Flow, was = (st.from.o.kind === "flow" ? st.from.o : o) as Flow, prior = previous?.objects.find((x) => x.id === o.id), kept = prior?.kind === "flow" ? prior : null;
  const parts = arriving(o, kept), times = partTimes(scene, previous, o, parts), when = new Map(parts.map((x, i) => [x.id, times[i]]));
  const seen = (id: string, over = 0.5) => (when.has(id) ? soft(span(t, when.get(id)!, over)) : 1), gone = (m: Move) => (when.has(m.id) ? span(t, when.get(m.id)!, m.takes) : 1);
  const lit = (id: string) => { const on = (x: Flow) => (!x.focus.length || x.focus.includes(id) ? 1 : 0.2); return lerp(on(was), on(o), st.p); };
  const ledger = useMemo(() => ledgerOf(o, books, st.to.scenario), [o, books, st.to.scenario]);
  const box = { st, o, was, W, H, seen, gone, lit, ledger, top: o.title ? 78 * u : 0, since: (m: Move) => (when.has(m.id) ? t - when.get(m.id)! - m.takes : Infinity) }, views = o.view === was.view ? [[o.view, 1]] as const : [[was.view, 1 - st.p], [o.view, st.p]] as const;
  return (
    <>
      {views.map(([v, on]) => on > 0 && <div key={v} style={{ position: "absolute", inset: 0, opacity: on }}>{v === "town" ? <Town {...box} /> : v === "web" ? <Web {...box} /> : <Accounts {...box} />}</div>)}
      {o.title && <Words x={0} y={34 * u} size={46 * u} weight={800} room={W}>{books.text(o.title, st.to.scenario)}</Words>}
      {"why" in ledger && <Words x={W / 2} y={H / 2} size={40 * u} align="center" room={W * 0.8} lines={3} color={theme.ink}>{ledger.why}</Words>}
    </>
  );
}
type Box = { st: State; o: Flow; was: Flow; W: number; H: number; top: number; seen: (id: string, over?: number) => number; gone: (m: Move) => number; since: (m: Move) => number; lit: (id: string) => number; ledger: Ledger | { why: string } };

// What a move says about itself, next to the coin or the lorry.
function useSaid(st: State) {
  const { books } = useEcon();
  return (m: Move, one = true) => { const l = one ? books.value(m.amount, st.to.scenario) : null, name = books.text(m.name, st.to.scenario); return [name, l?.ok && l.n !== 0 ? (carriesMoney(m.what) ? cash(l.v, books.econ.code) : `${books.say(m.amount, st.to.scenario)} ${m.units}`.trim()) : ""].filter(Boolean).join(" "); };
}
const colorFor = (m: Move, look: ReturnType<typeof useEcon>["look"]) => m.color ?? (m.what === "goods" ? look.series[1] : m.what === "work" ? look.series[6] ?? look.series[1] : m.what === "tax" ? look.series[4] ?? look.series[0] : m.what === "loan" || m.what === "repay" || m.what === "interest" ? look.series[0] : look.series[2]) ?? look.series[0];

function Town({ st, o, was, W, H, top, seen, gone, since, lit }: Box) {
  const { theme, look, u, t, tall, books, f } = useEcon(), ink = theme.econ ? theme.ink : theme.landSide, w = lineOf(u) * 0.8, c = useMemo(() => paintsOf(look, ink), [look, ink]), said = useSaid(st), room = 74 * u;
  const { plan, s } = useMemo(() => { const plan = planOf(o.places, tall); return { plan, s: slantOf(plan, new Map(o.places.map((p) => [p.id, TOPS[p.is]])), W, H - top - room, tall) }; }, [o.places, tall, W, H, top, room]);
  const lots = new Map(plan.lots.map((l) => [l.id, l])), down = top + room;
  // Coming closer to one place: the rest of the town stays where it is around it.
  const eye = (x: Flow) => { const l = lots.get(x.near); if (!l) return { k: 1, x: W / 2, y: H / 2 }; const [ex, ey] = flat(s, l.x, l.y, 0.62); return { k: 2.25, x: ex, y: ey + down }; }, a = eye(was), b = eye(o), k = Math.exp(lerp(Math.log(a.k), Math.log(b.k), st.p)), q = k === 1 ? 0 : (1 - 1 / k) / (1 - 1 / Math.max(a.k, b.k)), hold = b.k > a.k ? b : a, ex = lerp(W / 2, hold.x, a.k > 1 && b.k > 1 ? 1 : q), ey = lerp(H / 2, hold.y, a.k > 1 && b.k > 1 ? 1 : q), two = a.k > 1 && b.k > 1, cx = two ? lerp(a.x, b.x, st.p) : ex, cy = two ? lerp(a.y, b.y, st.p) : ey;
  const on = ([x, y]: XY): XY => [W / 2 + (x - cx) * k, H / 2 + (y - cy) * k], at = (x: number, y: number, z = 0) => { const [p, r] = flat(s, x, y, z); return on([p, r + down]); };
  const shut = (p: TownPlace) => p.shutAt !== undefined && t >= p.shutAt, tail = (m: Move) => { const x = since(m); return o.focus.includes(m.id) ? 1 : x === Infinity ? 0.45 : 1 - 0.55 * span(x, 0.3, 0.6); };
  const roads = useMemo(() => { const R = 0.3, out: string[] = [], g = (x0: number, y0: number, x1: number, y1: number) => path([flat(s, x0, y0), flat(s, x1, y0), flat(s, x1, y1), flat(s, x0, y1)], true); for (let y = plan.y0; y <= plan.y1; y += 2) out.push(g(plan.x0 - R, y - R, plan.x1 + R, y + R)); for (let x = plan.x0; x <= plan.x1; x += 2) out.push(g(x - R, plan.y0 - R, x + R, plan.y1 + R)); const marks: string[] = []; for (let y = plan.y0; y <= plan.y1; y += 2) marks.push(path([flat(s, plan.x0 + 0.4, y), flat(s, plan.x1 - 0.4, y)])); for (let x = plan.x0; x <= plan.x1; x += 2) marks.push(path([flat(s, x, plan.y0 + 0.4), flat(s, x, plan.y1 - 0.4)])); const e = EDGE; return { land: g(plan.x0 - e, plan.y0 - e, plan.x1 + e, plan.y1 + e), side: path([flat(s, plan.x0 - e, plan.y1 + e), flat(s, plan.x1 + e, plan.y1 + e), flat(s, plan.x1 + e, plan.y0 - e), flat(s, plan.x1 + e, plan.y0 - e, -DEEP), flat(s, plan.x1 + e, plan.y1 + e, -DEEP), flat(s, plan.x0 - e, plan.y1 + e, -DEEP)], true), road: out.join(""), marks: marks.join("") }; }, [plan, s]);
  const moves = o.moves.flatMap((m, i) => { const A = lots.get(m.from), B = lots.get(m.to); return A && B ? [{ m, i, pts: walk(A, B, ((i % 3) - 1) * (carriesMoney(m.what) ? 1 : -1)), g: gone(m) }] : []; }).filter((x) => x.g > 0);
  type Piece = { deep: number; key: string; node: React.ReactNode };
  const pieces: Piece[] = [
    ...o.places.flatMap((p): Piece[] => { const l = lots.get(p.id), up = seen(p.id); return l && up > 0 ? [{ deep: l.x + l.y, key: p.id, node: <g opacity={Math.min(1, up * 2) * lerp(0.35, 1, (lit(p.id) - 0.2) / 0.8)}><Solid faces={buildingOf(p.is, c, shut(p)).map((x) => (up < 1 ? { ...x, p: x.p.map(([a, b, z]) => [a, b, z * (0.3 + 0.7 * up)] as [number, number, number]) } : x))} s={s} x={l.x} y={l.y} ink={ink} w={w} /></g> }] : []; }),
    ...treesOf(plan).map(([x, y], i): Piece => ({ deep: x + y, key: `tree${i}`, node: <Solid faces={tree(c)} s={s} x={x} y={y} ink={ink} w={w * 0.7} /> })),
    ...moves.flatMap(({ m, pts, g }): Piece[] => { if (g >= 1) return []; const e = g < 0.5 ? 2 * g * g : 1 - (2 - 2 * g) ** 2 / 2, z = onWalk(pts, e), color = colorFor(m, look), [px, py] = flat(s, z.x, z.y, 0.16); return [{ deep: z.x + z.y + 0.1, key: m.id, node: m.what === "goods" ? <Solid faces={lorry(z.dx, z.dy, c.wall, color, c)} s={s} x={z.x} y={z.y} ink={ink} w={w * 0.8} /> : m.what === "work" ? <g><circle cx={px} cy={py - s.h * 0.2} r={s.h * 0.1} fill="#8D5A3C" stroke={ink} strokeWidth={w * 0.8} /><path d={`M${n1(px - s.h * 0.13)} ${n1(py + s.h * 0.16)}V${n1(py)}Q${n1(px)} ${n1(py - s.h * 0.16)} ${n1(px + s.h * 0.13)} ${n1(py)}V${n1(py + s.h * 0.16)}Z`} fill={color} stroke={ink} strokeWidth={w * 0.8} strokeLinejoin="round" /></g> : <g><ellipse cx={px} cy={py + s.h * 0.17} rx={s.h * 0.16} ry={s.h * 0.06} fill={ink} opacity={0.25} /><circle cx={px} cy={py - s.h * 0.04} r={s.h * 0.19} fill={color} stroke={ink} strokeWidth={w} /><circle cx={px} cy={py - s.h * 0.04} r={s.h * 0.12} fill="none" stroke={ink} strokeWidth={w * 0.6} /></g> }]; }),
  ].sort((x, y) => x.deep - y.deep);
  const part = (pts: XY[], g: number) => { if (g >= 1) return pts; const z = onWalk(pts, g < 0.5 ? 2 * g * g : 1 - (2 - 2 * g) ** 2 / 2); return [...pts.slice(0, z.i), [z.x, z.y] as XY]; };
  const plate = (text: string, size: number) => smallWidth(text, f, size) * 1.05 + 30 * u, near = k > 1.05;
  // The name of each place, over its roof; what moves keeps clear of them.
  const signs = o.places.flatMap((p) => { const l = lots.get(p.id); if (!l) return []; const [x, y] = at(l.x - (p.is === "port" || p.is === "abroad" ? 0.1 : 0), l.y, TOPS[p.is]), text = books.text(p.name, st.to.scenario), wide = plate(text, 38 * u), g = p.gauge ? 330 * u : 0; return [{ p, l, text, wide, X: Math.min(W - Math.max(wide, g) / 2, Math.max(Math.max(wide, g) / 2, x)), Y: Math.max((g ? 150 : 30) * u, y - 22 * u) }]; });
  return (
    <div style={{ position: "absolute", inset: 0, overflow: near ? "hidden" : "visible" }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: near ? "hidden" : "visible" }}>
        <g transform={`translate(${n1(W / 2 - cx * k)} ${n1(H / 2 - cy * k)}) scale(${k.toFixed(4)}) translate(0 ${n1(down)})`} opacity={Math.min(1, st.raw * 2)}>
          <path d={roads.side} fill={mixed(look.good, ink, 0.45)} stroke={ink} strokeWidth={w} strokeLinejoin="round" /><path d={roads.land} fill={mixed(look.good, theme.bg, 0.45)} stroke={ink} strokeWidth={w} strokeLinejoin="round" /><path d={roads.road} fill={mixed(look.sheet, look.onSheet, 0.32)} /><path d={roads.marks} fill="none" stroke={look.sheet} strokeWidth={w} strokeDasharray={`${n1(s.a * 0.12)} ${n1(s.a * 0.12)}`} opacity={0.8} />
          {moves.map(({ m, pts, g }) => { const color = colorFor(m, look), d = part(pts, g).map((q) => flat(s, q[0], q[1], 0.02)), n = d.length, [e, z] = [d[n - 1], d[n - 2] ?? d[n - 1]], L = Math.hypot(e[0] - z[0], e[1] - z[1]) || 1, dx = (e[0] - z[0]) / L, dy = (e[1] - z[1]) / L, h = 15 * u; return n > 1 && <g key={m.id} opacity={tail(m) * lit(m.id)}><path d={path(d)} fill="none" stroke={ink} strokeWidth={13 * u} strokeLinejoin="round" strokeLinecap="round" opacity={m.what === "goods" ? 0 : 1} /><path d={path(d)} fill="none" stroke={m.what === "goods" ? standOut(mixed(theme.bg, ink, 0.24), color, ink) : color} strokeWidth={8 * u} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={m.what === "goods" ? `${16 * u} ${14 * u}` : undefined} />{g >= 1 && <path d={path([[e[0] - dx * h - dy * h * 0.75, e[1] - dy * h + dx * h * 0.75], e, [e[0] - dx * h + dy * h * 0.75, e[1] - dy * h - dx * h * 0.75]], true)} fill={color} stroke={ink} strokeWidth={w} strokeLinejoin="round" />}</g>; })}
          {pieces.map((p) => <Fragment key={p.key}>{p.node}</Fragment>)}
        </g>
      </svg>
      {signs.map(({ p, text, wide, X, Y }) => {
        const up = seen(p.id); if (up < 0.6) return null;
        const me = o.near === p.id, away = near && !me ? 1 - Math.min(1, (k - 1) * 1.4) : 1, size = 38 * u, closed = shut(p), g = p.gauge, val = g && books.value(g.value, st.to.scenario), max = g && books.value(g.max, st.to.scenario), gw = 330 * u, on1 = away * lerp(0.4, 1, (lit(p.id) - 0.2) / 0.8) * Math.min(1, (up - 0.6) * 4), gy = Y - 128 * u;
        return away > 0 && (
          <div key={p.id} style={{ opacity: on1 }}>
            {o.names && text && <><div style={{ position: "absolute", left: X - wide / 2, top: Y - 26 * u, width: wide, height: 52 * u, backgroundColor: look.sheet, border: `${w}px solid ${ink}` }} /><Words x={X} y={Y} size={size} weight={800} align="center" color={look.onSheet}>{text}</Words></>}
            {closed && <><div style={{ position: "absolute", left: X - plate(p.shutWords, 34 * u) / 2, top: Y + 30 * u, width: plate(p.shutWords, 34 * u), height: 46 * u, backgroundColor: ink }} /><Words x={X} y={Y + 53 * u} size={34 * u} weight={800} align="center" color={look.sheet}>{p.shutWords}</Words></>}
            {g && val?.ok && max?.ok && <>
              <div style={{ position: "absolute", left: X - gw / 2, top: gy - 6 * u, width: gw, height: 98 * u, backgroundColor: look.sheet, border: `${w}px solid ${ink}` }} />
              <Words x={X - gw / 2 + 14 * u} y={gy + 20 * u} size={32 * u} weight={700} color={look.onSheet} room={gw - 28 * u - smallWidth(books.say(g.value, st.to.scenario), f, 34 * u) * 1.1}>{books.text(g.name, st.to.scenario)}</Words><Words x={X + gw / 2 - 14 * u} y={gy + 20 * u} size={34 * u} weight={800} align="right" color={look.onSheet}>{books.say(g.value, st.to.scenario)}</Words>
              <div style={{ position: "absolute", left: X - gw / 2 + 14 * u, top: gy + 42 * u, width: gw - 28 * u, height: 16 * u, backgroundColor: mixed(look.sheet, ink, 0.18) }} /><div style={{ position: "absolute", left: X - gw / 2 + 14 * u, top: gy + 42 * u, width: (gw - 28 * u) * Math.min(1, Math.max(0, max.n ? val.n / max.n : 0)), height: 16 * u, backgroundColor: look.series[1] }} />
              <Words x={X - gw / 2 + 14 * u} y={gy + 74 * u} size={27 * u} weight={600} color={look.onSheet} room={gw - 28 * u}>{g.says || (g.how === "measured" ? "Measured" : "A link supposed here")}</Words>
            </>}
          </div>
        );
      })}
      {moves.map(({ m, pts, g }) => { const x = since(m), out = o.focus.includes(m.id) && x !== Infinity ? 1 : 1 - span(x, 0.5, 0.4), text = said(m), on1 = Math.min(1, g * 6) * (g < 1 ? 1 : out) * lit(m.id); if (!text || on1 <= 0) return null; const z = onWalk(pts, g < 0.5 ? 2 * g * g : 1 - (2 - 2 * g) ** 2 / 2), [px, py] = at(z.x, z.y, 0.5), size = 40 * u, wide = plate(text, size), over = (x: number, y: number) => signs.reduce((n, q) => n + Math.max(0, (wide + q.wide) / 2 + 8 * u - Math.abs(x - q.X)) * Math.max(0, 58 * u - Math.abs(y - q.Y)), 0), spots = [[0, 78 * u], [0, -86 * u], [wide / 2 + 50 * u, 0], [-wide / 2 - 50 * u, 0], [0, 130 * u]].map(([dx, dy]) => [Math.min(W - wide / 2, Math.max(wide / 2, px + dx)), Math.min(H - 30 * u, Math.max(30 * u, py + dy * (k > 1 ? 1.5 : 1)))]), [X, Y] = spots.reduce((a, b) => (over(b[0], b[1]) < over(a[0], a[1]) - 1 ? b : a)), color = colorFor(m, look); return <div key={m.id} style={{ opacity: on1 }}><div style={{ position: "absolute", left: X - wide / 2, top: Y - 28 * u, width: wide, height: 56 * u, backgroundColor: color, border: `${w}px solid ${ink}` }} /><Words x={X} y={Y} size={size} weight={800} align="center" color={standOutText(color, ink, look.sheet)}>{text}</Words></div>; })}
    </div>
  );
}
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const standOutText = (on: string, a: string, b: string) => { const c = (x: string) => (Math.max(lum(x), lum(on)) + 0.05) / (Math.min(lum(x), lum(on)) + 0.05); return c(a) >= c(b) ? a : b; };

// Ribbons as wide as what passes through them, on one scale for every version.
function Web({ st, o, W, H, top, seen, gone, lit, ledger }: Box) {
  const { theme, look, u, tall, books, f } = useEcon(), said = useSaid(st), sw = lineOf(u), most = useMemo(() => widest(o, books, [BASE, ...books.econ.scenarios.map((s) => s.id)]), [o, books]);
  if ("why" in ledger) return null;
  const cw = Math.min(W * (tall ? 0.36 : 0.22), 330 * u), ch = 168 * u, spot = new Map(o.places.map((p) => { const [x, y] = tall ? (p.tallAt ?? [p.py, p.px]) : [p.px, p.py]; return [p.id, { p, x: cw / 2 + x * (W - cw), y: top + ch / 2 + 10 * u + y * (H - top - ch - 20 * u) }]; }));
  const old = st.from.scenario !== st.to.scenario ? ledgerOf(o, books, st.from.scenario) : ledger, tot = (l: Ledger, m: Move) => num(l.total.get(m.id) ?? { n: 0n, d: 1n });
  // Set against each other: one ribbon for each two places, the way the difference goes.
  const parts = new Map<string, Move[]>(), moves = !o.net ? o.moves : o.moves.flatMap((m) => {
    if (!carriesMoney(m.what)) return [m];
    const same = o.moves.filter((x) => carriesMoney(x.what) && ((x.from === m.from && x.to === m.to) || (x.from === m.to && x.to === m.from)));
    if (same.length < 2) return [m];
    if (same[0] !== m) return [];
    const sum = same.reduce((n, x) => n + tot(ledger, x) * (x.from === m.from ? 1 : -1), 0);
    parts.set(m.id, same);
    return [{ ...m, name: "Net", ...(sum < 0 ? { from: m.to, to: m.from } : {}) }];
  }), all = (m: Move) => parts.get(m.id) ?? [m], net = (l: Ledger, m: Move) => Math.abs(all(m).reduce((n, x) => n + tot(l, x) * (x.from === m.from ? 1 : -1), 0)), came = (m: Move) => Math.min(...all(m).map(gone)), shine = (m: Move) => Math.max(...all(m).map((x) => lit(x.id)));
  const value = (m: Move) => { const b = net(ledger, m), a = "why" in old ? b : net(old, m); return lerp(a, b, st.p); };
  const wide = (m: Move) => (carriesMoney(m.what) ? Math.max(5 * u, (value(m) / (most || 1)) * 96 * u) : 9 * u);
  // Everything that runs between the same two places lies side by side.
  const pairs = new Map<string, Move[]>();
  for (const m of moves) if (spot.has(m.from) && spot.has(m.to)) { const k = [m.from, m.to].sort().join(" "); pairs.set(k, [...(pairs.get(k) ?? []), m]); }
  const bands = [...pairs.values()].flatMap((list) => { const [first] = list, A = spot.get(first.from < first.to ? first.from : first.to)!, B = spot.get(first.from < first.to ? first.to : first.from)!, dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, gap = 30 * u, all = list.reduce((s, m) => s + wide(m), 0) + gap * (list.length - 1); let q = -all / 2; return list.map((m, k) => { const w = wide(m), mid = q + w / 2; q += w + gap; const from = spot.get(m.from)!, to = spot.get(m.to)!, cut = (c: { x: number; y: number }, x: number, y: number) => { const ex = x - c.x, ey = y - c.y, r = Math.min((cw / 2 + 12 * u) / Math.max(1e-6, Math.abs(ex)), (ch / 2 + 12 * u) / Math.max(1e-6, Math.abs(ey))); return [c.x + ex * Math.min(1, r), c.y + ey * Math.min(1, r)] as XY; }, a = cut(from, to.x, to.y), b = cut(to, from.x, from.y), off = ([x, y]: XY): XY => [x + nx * mid, y + ny * mid]; return { m, w, a: off(a), b: off(b), at: ((p) => (m.from === A.p.id ? p : 1 - p))(0.5 + (k - (list.length - 1) / 2) * Math.min(0.8 / list.length, Math.max(0.12, (66 * u) / L))) }; }); });
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {bands.map(({ m, w, a, b }) => { const g = soft(came(m)); if (g <= 0) return null; const color = colorFor(m, look), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, head = Math.min(L * 0.4, Math.max(26 * u, w * 0.55)), hw = Math.max(20 * u, w / 2 + 12 * u), far = L * g, body = Math.max(0, far - head), P = (d: number, s: number): XY => [a[0] + dx * d - dy * s, a[1] + dy * d + dx * s], money = carriesMoney(m.what); return <g key={m.id} opacity={shine(m)}>{money ? <path d={path([P(0, -w / 2), P(body, -w / 2), P(body, -hw), P(far, 0), P(body, hw), P(body, w / 2), P(0, w / 2)], true)} fill={color} stroke={theme.ink} strokeWidth={sw * 0.8} strokeLinejoin="round" /> : <><path d={path([P(0, 0), P(body, 0)])} fill="none" stroke={standOut(theme.bg, color, theme.ink)} strokeWidth={w} strokeDasharray={`${20 * u} ${16 * u}`} /><path d={path([P(body, -hw), P(far, 0), P(body, hw)], true)} fill={color} stroke={theme.ink} strokeWidth={sw * 0.8} strokeLinejoin="round" /></>}</g>; })}
      </svg>
      {[...spot.values()].map(({ p, x, y }) => { const on = seen(p.id); return on > 0 && <div key={p.id} style={{ opacity: on * lerp(0.35, 1, (lit(p.id) - 0.2) / 0.8) }}><div style={{ position: "absolute", left: x - cw / 2, top: y - ch / 2, width: cw, height: ch, backgroundColor: look.sheet, border: `${sw}px solid ${theme.ink}` }} /><Prop art={propFor[p.is]} x={x} y={y - 26 * u} w={cw * 0.6} h={100 * u} shadow={false} /><Words x={x} y={y + ch / 2 - 30 * u} size={40 * u} weight={800} align="center" color={look.onSheet} room={cw - 24 * u}>{books.text(p.name, st.to.scenario)}</Words></div>; })}
      {bands.map(({ m, a, b, at }) => { const g = came(m), text = [parts.has(m.id) ? "Net" : said(m, false), carriesMoney(m.what) && ledger.total.has(m.id) ? cash(parts.has(m.id) ? parse(net(ledger, m).toFixed(6))! : ledger.total.get(m.id)!, books.econ.code) : ""].filter(Boolean).join(" "); if (!text || g < 0.5) return null; const x = lerp(a[0], b[0], at), y = lerp(a[1], b[1], at), { set, s } = fitted(text, 38 * u, 300 * u, 2, (q, z) => smallWidth(q, f, z) * 1.04), wd = Math.max(...set.map((l) => smallWidth(l, f, s) * 1.04)) + 24 * u, hh = set.length * s * 1.14 + 12 * u; return <div key={m.id} style={{ opacity: Math.min(1, (g - 0.5) * 4) * shine(m) }}><div style={{ position: "absolute", left: x - wd / 2, top: y - hh / 2, width: wd, height: hh, backgroundColor: theme.bg }} /><Words x={x} y={y} size={s} weight={800} align="center">{set.join("\n")}</Words></div>; })}
    </>
  );
}

// Everybody's account, filled in as the payments arrive.
function Accounts({ st, o, W, H, top, seen, gone, lit }: Box) {
  const { theme, look, u, books, f } = useEcon(), sw = lineOf(u), done = useMemo(() => o.moves.map((m) => m.id), [o.moves]).filter((id) => gone(o.moves.find((m) => m.id === id)!) >= 1).join(" ");
  const full = ledgerOf(o, books, st.to.scenario), now = useMemo(() => { const ids = done.split(" "); return ledgerOf({ ...o, moves: o.moves.filter((m) => ids.includes(m.id)) }, books, st.to.scenario); }, [o, books, st.to.scenario, done]);
  if ("why" in full || "why" in now) return null;
  const people = o.places.filter((p) => [...full.entries].some((e) => e.from === p.id || e.to === p.id) || p.cash !== 0).slice(0, 6), rows: { id: string; name: string; get: (a: Account) => Q; total?: boolean; out?: boolean }[] = [
    { id: "start", name: "Had at the start", get: (a) => a.start }, ...sums.filter((k) => people.some((p) => full.accounts.get(p.id)![k].n !== 0n)).map((k) => ({ id: k, name: sumNames[k], get: (a: Account) => a[k], out: sums.indexOf(k) >= sums.indexOf("spent") })),
    { id: "end", name: "Has now", get: (a) => a.end, total: true }, ...(people.some((p) => full.accounts.get(p.id)!.borrowed.n !== 0n || full.accounts.get(p.id)!.owes.n !== 0n) ? [{ id: "owes", name: "Still owes", get: (a: Account) => a.owes, total: true }] : []),
  ];
  const first = Math.min(W * 0.36, 460 * u), cw = (W - first) / Math.max(1, people.length), head = 84 * u, rh = Math.min(92 * u, (H - top - head) / Math.max(1, rows.length)), size = Math.min(42 * u, rh * 0.52);
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}><rect y={top} width={W} height={head + rh * rows.length} fill={look.sheet} stroke={theme.ink} strokeWidth={sw} />{rows.map((r, i) => <path key={r.id} d={`M0 ${top + head + rh * i}H${W}`} stroke={theme.ink} strokeWidth={r.total && !rows[i - 1]?.total ? sw : u * 2} opacity={r.total && !rows[i - 1]?.total ? 1 : 0.25} />)}{people.map((p, i) => <path key={p.id} d={`M${first + cw * i} ${top}V${top + head + rh * rows.length}`} stroke={theme.ink} strokeWidth={u * 2} opacity={0.25} />)}</svg>
      {rows.map((r, i) => <Words key={r.id} x={18 * u} y={top + head + rh * (i + 0.5)} size={size} weight={r.total ? 800 : 600} room={first - 30 * u} color={look.onSheet}>{r.name}</Words>)}
      {people.map((p, k) => { const a = now.accounts.get(p.id), x = first + cw * (k + 1) - 18 * u, on = seen(p.id) * lerp(0.35, 1, (lit(p.id) - 0.2) / 0.8); return a && <div key={p.id} style={{ opacity: on }}><Words x={x} y={top + head / 2} size={42 * u} weight={800} align="right" room={cw - 28 * u} color={look.onSheet}>{books.text(p.name, st.to.scenario)}</Words>{rows.map((r, i) => { const v = r.get(a); return <Words key={r.id} x={x} y={top + head + rh * (i + 0.5)} size={size} weight={r.total ? 800 : 600} align="right" room={cw - 28 * u} color={r.total && v.n < 0n ? standOut(look.sheet, look.bad, look.onSheet) : look.onSheet} opacity={v.n === 0n && !r.total ? 0.35 : 1}>{(r.out && v.n !== 0n ? "\u2212" : "") + (smallWidth("$88,888.88", f, size) > cw - 28 * u ? cash(num(v), books.econ.code).replace(/\.00$/, "") : cash(v, books.econ.code).replace(/\.00$/, ""))}</Words>; })}</div>; })}
    </>
  );
}
