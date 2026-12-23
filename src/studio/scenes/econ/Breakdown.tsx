// One amount and what it is made of. Any view turns into any other, because
// they all move the same parts.
import { Fragment, useMemo } from "react";
import type { State } from "../../econ/stage";
import { partTimes, wasThere } from "../../econ/stage";
import { blend, layout, partsOf, REST, ribbon, type Breakdown as Data, type Laid, type Mark } from "../../econ/breakdown";
import { BASE } from "../../econ/model";
import { seriesColor } from "../../econ/look";
import { unitOf, show } from "../../econ/units";
import { isWhole, type Q } from "../../econ/exact";
import { fitted, Flip, lerp, lineOf, Patterns, Prop, soft, span, useEcon, Words } from "./bits";
import { smallWidth } from "../../type";
import { standOut } from "../shared";

const none: Laid = { marks: new Map(), labels: new Map(), ribbons: [], icons: new Map(), k: 0 };
const pt = (n: number) => n.toFixed(1);

export function BreakdownObject({ st, W, H, enter }: { st: State; W: number; H: number; enter: number }) {
  const { books, look, theme, f, u, t, scene, previous } = useEcon();
  const a = st.from.o as Data, b = st.to.o as Data, p = st.p;
  const make = (o: Data, scenario: string) => {
    const parts = partsOf(o, books, scenario), rivals = [BASE, ...books.econ.scenarios.map((s) => s.id)].map((s) => partsOf(o, books, s));
    return { parts, laid: layout(o, o.view, parts, rivals, W, H, u) };
  };
  // While it moves its box changes on every frame, and so does this.
  const A = useMemo(() => (p >= 1 ? null : make(a, st.from.scenario)), [a, st.from.scenario, books, W, H, u, p >= 1]); // eslint-disable-line react-hooks/exhaustive-deps
  const B = useMemo(() => make(b, st.to.scenario), [b, st.to.scenario, books, W, H, u]); // eslint-disable-line react-hooks/exhaustive-deps
  const G = useMemo(() => (b.ghost ? make(b, b.ghost) : null), [b, books, W, H, u]); // eslint-disable-line react-hooks/exhaustive-deps
  const la = A?.laid ?? none, lb = B.laid, pa = A?.parts ?? B.parts, pb = B.parts;
  const money = (q: Q, places?: number) => show(q, unitOf("money", "", books.econ.code), { places });
  const both = p < 1 && a !== b, sw = lineOf(u), id = b.id;

  const listed = [...b.lines.map((l) => ({ id: l.id, at: l.at })), { id: REST, at: undefined }];
  const times = partTimes(scene, previous, b, listed), kept = wasThere(previous, b, (x) => x.kind === "breakdown" && x.view === b.view);
  const seen = (key: string) => { if (kept) return 1; const i = listed.findIndex((l) => l.id === key); return i < 0 ? 1 : soft(span(t, times[i], 0.7)); };
  const lit = (key: string) => { const on = (o: Data) => (!o.focus.length || o.focus.includes(key) ? 1 : 0.22); return lerp(on(a), on(b), p); };
  const color = (key: string) => { if (key === REST) return look.good; const i = b.lines.findIndex((l) => l.id === key); return seriesColor(look, Math.max(0, i), b.lines[i]?.color); };
  const fill = (key: string) => (key === REST ? `url(#good-${id})` : color(key));
  const keys = [...new Set([...la.marks.keys(), ...lb.marks.keys()])];
  const bar = blend(la.bar, lb.bar, p), short = blend(la.short, lb.short, p);
  const isReceipt = b.view === "receipt", wasReceipt = a.view === "receipt", paper = isReceipt ? (both && !wasReceipt ? p : 1) : wasReceipt && p < 1 ? Math.max(0, 1 - p * 2.2) : 0;
  const open = b.view === "split" || (p < 1 && a.view === "split"), wide = b.view === "split" ? 1 : 0;
  const hex = standOut(look.sheet, look.bad, theme.ink);

  const rect = (m: Mark, f: string, key: string, o: number) => m.w > 0.4 && m.h > 0.4 && o > 0.01 && (
    <rect key={key} x={m.x} y={m.y} width={m.w} height={m.h} fill={f} stroke={theme.ink} strokeWidth={Math.min(sw, m.h / 3)} opacity={o} />
  );
  // A part of a waterfall has a sign of its own.
  const lossRest = pb.rest < -1e-9 && (b.view === "waterfall");
  // "Bread, 2 × $3": how many, and the price of each.
  const each = (key: string, sc: string) => { const l = b.lines.find((x) => x.id === key), name = nameOf(key); return l?.each === undefined ? name : `${name}, ${books.say(l.qty ?? 1, sc)} × ${books.say(l.each, sc)}`; };
  const nameOf = (key: string) => (key === REST ? (pb.rest < -1e-9 ? b.lossName : b.restName) : key === "total" ? b.totalName : (pb.lines.find((l) => l.id === key)?.name ?? pa.lines.find((l) => l.id === key)?.name ?? ""));
  // Cents everywhere, or, where nobody has any, nowhere.
  const cents = [pa, pb].some((x) => [x.totalQ, x.restQ, ...x.lines.map((l) => l.q)].some((q) => !isWhole(q))) ? 2 : 0;
  const amountOf = (parts: typeof pb, key: string): string => {
    if (key === "total") return money(parts.totalQ, cents);
    if (key === REST) return money(parts.restQ, cents);
    const l = parts.lines.find((x) => x.id === key);
    return !l ? "" : l.why ? "—" : money(l.q, cents) + (b.share && parts.total > 0 ? ` · ${Math.round((l.v / parts.total) * 100)}%` : "");
  };

  // Every name in one size: the largest at which the longest still fits.
  const nameSize = useMemo(() => {
    const base = 42 * u, wide = (text: string, px: number) => smallWidth(text, f, px);
    return Math.min(base, ...[...lb.labels].map(([key, d]) => {
      const room = lb.sideways || d.two ? d.room : d.room - 7 * 42 * u * 0.56 - 21 * u;
      return fitted(key === REST ? (pb.rest < 0 ? b.lossName : b.restName) : key === "total" ? b.totalName : (b.lines.find((l) => l.id === key)?.name ?? ""), base, Math.max(60 * u, room), d.two && d.align === "left" ? 1 : 2, wide).s;
    }));
  }, [lb, b, pb, u, f]);
  return (
    <>
      {paper > 0 && <Receipt W={W} H={H} o={paper} data={isReceipt ? b : a} total={[amountOf(pa, "total"), amountOf(pb, "total")]} p={p} lines={[pa, pb]} grow={isReceipt && !both ? enter : 1} />}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <Patterns id={id}>
          {(b.view === "house" || a.view === "house") && bar && <clipPath id={`house-${id}`}><path d={housePath(lb.bar ?? bar, H)} /></clipPath>}
        </Patterns>
        {lb.zero && <path d={`M${pt(lb.zero.x0)} ${pt(lb.zero.y0)}L${pt(lb.zero.x1)} ${pt(lb.zero.y1)}`} stroke={theme.ink} strokeWidth={sw} opacity={p} />}
        {open && keys.map((key) => {
          const ra = la.ribbons.find((r) => r.id === key), rb = lb.ribbons.find((r) => r.id === key), r = rb ?? ra;
          if (!r) return null;
          const from = ra ?? { ...r, h: 0 }, to = rb ?? { ...r, h: 0 }, q = ra || rb ? p : 1, s = a.view === b.view || p >= 1 ? seen(key) : wide ? Math.min(seen(key), p) : 1 - p;
          const x0 = lerp(from.x0, to.x0, q), y0 = lerp(from.y0, to.y0, q), x1 = lerp(from.x1, to.x1, q), y1 = lerp(from.y1, to.y1, q), h = lerp(from.h, to.h, q);
          if (h < 0.3 || s <= 0) return null;
          // It runs out along its own path, so the band never changes thickness.
          return (
            <g key={key} opacity={lit(key)}>
              <clipPath id={`run-${id}-${key}`}><rect x={x0 - 5} y={-H} width={Math.max(0, (x1 - x0) * s) + 5} height={H * 3} /></clipPath>
              <g clipPath={`url(#run-${id}-${key})`}>
                <path d={ribbon(x0, y0, x1, y1, h)} fill={fill(key)} opacity={0.5} />
                <path d={ribbon(x0, y0, x1, y1, h)} fill="none" stroke={color(key)} strokeWidth={sw * 0.7} opacity={0.8} />
              </g>
              {s >= 0.98 && <rect x={x1} y={y1} width={16 * u} height={h} fill={fill(key)} stroke={theme.ink} strokeWidth={Math.min(sw, h / 3)} />}
            </g>
          );
        })}
        <g clipPath={b.view === "house" && p >= 1 ? `url(#house-${id})` : undefined}>
          {keys.map((key) => {
            const m = blend(la.marks.get(key), lb.marks.get(key), p);
            if (!m) return null;
            const grown = both || kept || b.view === "split" ? 1 : seen(key);
            const n = b.view === "waterfall" || b.view === "ranked" ? (lb.sideways ? { ...m, w: m.w * grown } : { ...m, h: m.h * grown }) : m;
            return rect(n, key === "total" ? look.sheet : key === REST && lossRest ? `url(#bad-${id})` : fill(key), key, m.o * lit(key) * (b.view === "stack" || b.view === "house" ? grown : 1));
          })}
          {short && rect(short, `url(#bad-${id})`, "short", short.o)}
        </g>
        {b.view === "house" && lb.bar && <path d={housePath(lb.bar, H)} fill="none" stroke={theme.ink} strokeWidth={sw * 1.6} strokeLinejoin="round" opacity={p} />}
        {G && (b.view === "split" || b.view === "stack") && (
          <g fill="none" stroke={theme.ink} strokeWidth={sw * 0.8} strokeDasharray={`${9 * u} ${8 * u}`} opacity={0.62 * (p < 1 && a.ghost !== b.ghost ? p : 1)}>
            {G.laid.ribbons.map((r) => <path key={r.id} d={`M${pt(r.x0)} ${pt(r.y0 + r.h)}C${pt((r.x0 + r.x1) / 2)} ${pt(r.y0 + r.h)} ${pt((r.x0 + r.x1) / 2)} ${pt(r.y1 + r.h)} ${pt(r.x1)} ${pt(r.y1 + r.h)}`} />)}
            {[...G.laid.marks.values()].map((m, i) => <rect key={i} x={m.x - 11 * u} y={m.y} width={m.w + 11 * u} height={m.h} />)}
          </g>
        )}
      </svg>
      {b.view === "basket" && pb.lines.map((l) => {
        const spot = lb.icons.get(l.id), n = Math.max(0, Math.min(12, Math.round(books.n(l.line?.qty ?? 1, st.to.scenario)))), s = seen(l.id);
        if (!spot) return null;
        const step = Math.min(spot.s * 0.62, (W / Math.max(1, Math.ceil(b.lines.length / 2)) - spot.s) / Math.max(1, n)), from = spot.x - (step * (n - 1)) / 2;
        return Array.from({ length: n }, (_, i) => <Prop key={l.id + i} art={l.line?.prop ?? "coin"} x={from + i * step} y={spot.y + (1 - s) * -40 * u} w={spot.s} h={spot.s} opacity={s} />);
      })}
      {open && keys.map((key) => {
        const ia = la.icons.get(key), ib = lb.icons.get(key), at = ib ?? ia, art = key === REST ? b.restProp : b.lines.find((l) => l.id === key)?.prop, s = seen(key) * (ib && !ia && p < 1 ? p : !ib ? 1 - p : 1);
        if (!at || !art || s <= 0) return null;
        const y = ia && ib ? lerp(ia.y, ib.y, p) : at.y, k = 0.6 + 0.4 * s;
        return <Prop key={key} art={art} x={at.x} y={y} w={at.s * k} h={at.s * k} shadow={false} opacity={s * lit(key)} />;
      })}
      {b.numbers && keys.map((key) => {
        const da = la.labels.get(key), db = lb.labels.get(key), d = db ?? da;
        if (!d) return null;
        const o = seen(key) * lit(key) * (da && db ? 1 : db ? (p < 1 ? Math.max(0, p * 2 - 1) : 1) : Math.max(0, 1 - p * 2));
        if (o <= 0.01) return null;
        const x = da && db ? lerp(da.x, db.x, p) : d.x, y = da && db ? lerp(da.y, db.y, p) : d.y, size = 42 * u, value = [A ? amountOf(pa, key) : amountOf(pb, key), amountOf(pb, key)] as const;
        const tone = key === REST && pb.rest < -1e-9 ? hex : theme.ink;
        if (d.two && d.align === "left") return (
          <Fragment key={key}>
            <Flip a={value[0]} b={value[1]} p={p} x={x} y={y - 20 * u} size={size} room={d.room} weight={800} opacity={o} color={tone} />
            <Words x={x} y={y + 24 * u} size={nameSize} room={d.room} lines={2} weight={600} opacity={o} color={tone}>{nameOf(key)}</Words>
          </Fragment>
        );
        if (d.two) return (
          <Fragment key={key}>
            {b.view === "basket" ? <Flip a={each(key, st.from.scenario)} b={each(key, st.to.scenario)} p={p} x={x} y={y} size={42 * u} align={d.align} room={d.room} weight={600} opacity={o} /> : <Words x={x} y={y} size={nameSize} align={d.align} room={d.room} weight={600} opacity={o} lines={2} color={tone}>{nameOf(key)}</Words>}
            <Flip a={value[0]} b={value[1]} p={p} x={x} y={y + (b.view === "basket" ? 58 : 70) * u} size={b.view === "basket" ? 54 * u : 42 * u} align={d.align} room={d.room} weight={800} opacity={o} color={tone} />
          </Fragment>
        );
        const sideways = lb.sideways && db, m = lb.marks.get(key);
        // Name and amount on one line, or, beside a bar, the amount at its end.
        return sideways && m ? (
          <Fragment key={key}>
            <Words x={x} y={y} size={nameSize} align={d.align} room={d.room} weight={600} opacity={o} lines={2} color={tone}>{nameOf(key)}</Words>
            <Flip a={value[0]} b={value[1]} p={p} x={m.x + m.w * (kept || both ? 1 : seen(key)) + 16 * u} y={y} size={size} weight={800} opacity={o} color={tone} />
          </Fragment>
        ) : <Pair key={key} small={nameSize} x={x} y={y} room={d.room} size={size} name={nameOf(key)} a={value[0]} b={value[1]} p={p} o={o} color={tone} />;
      })}
      {b.view === "basket" && b.numbers && (() => {
        const on = kept || both ? 1 : Math.min(1, ...pb.lines.map((l) => seen(l.id))), text = b.totalName, size = 72 * u, w = Math.max(...[pa, pb].map((q) => q ? amountOf(q, "total").length : 0)) * size * 0.62, wide = Math.min(W * 0.55, smallWidth(text, f, 44 * u) * 1.04), x0 = (W - wide - 28 * u - w) / 2;
        return (
          <>
            <svg width={W} height={8} style={{ position: "absolute", left: 0, top: H - 112 * u, overflow: "visible" }}><path d={`M${W * 0.12} 0H${lerp(W * 0.12, W * 0.88, on)}`} stroke={theme.ink} strokeWidth={lineOf(u) * 1.2} strokeLinecap="round" /></svg>
            <Words x={x0} y={H - 48 * u} size={44 * u} weight={700} room={W * 0.55} opacity={on}>{text}</Words>
            <Flip a={amountOf(pa, "total")} b={amountOf(pb, "total")} p={p} x={x0 + wide + 28 * u} y={H - 50 * u} size={size} display opacity={on} />
          </>
        );
      })()}
      {bar && b.view === "house" && b.numbers && (() => { const at = lb.bar ?? bar, roof = Math.min(at.y, H * 0.36), x = at.x + at.w / 2, o = both ? p : 1; return <><Flip a={amountOf(pa, "total")} b={amountOf(pb, "total")} p={p} x={x} y={roof - 88 * u} size={56 * u} display align="center" room={at.w * 0.42} opacity={o} /><Words x={x} y={roof - 34 * u} size={36 * u} weight={600} align="center" room={at.w * 0.66} opacity={o}>{b.totalName}</Words></>; })()}
      {bar && (open || b.view === "stack") && b.numbers && (
        <TotalLine bar={bar} from={wasReceipt && both} p={p} name={b.totalName} a={amountOf(pa, "total")} b={amountOf(pb, "total")} W={W} beside={b.view !== "split"} />
      )}
      {short && short.h > 0.5 && b.view !== "waterfall" && (
        <Words x={short.x} y={short.y + short.h + 42 * u} size={40 * u} weight={800} color={hex} opacity={short.o} room={W * 0.5}>{`${b.lossName} ${money({ n: pb.restQ.n < 0n ? -pb.restQ.n : pb.restQ.n, d: pb.restQ.d }, 2)}`}</Words>
      )}
    </>
  );
}
const housePath = (b: Mark, H: number) => { const top = Math.min(b.y, H * 0.36), eave = b.w * 0.08; return `M${pt(b.x + b.w / 2)} ${pt(top - b.w * 0.42)}L${pt(b.x + b.w + eave)} ${pt(top)}H${pt(b.x + b.w)}V${pt(b.y + b.h)}H${pt(b.x)}V${pt(top)}H${pt(b.x - eave)}Z`; };

// "Ingredients  $4.50": the amount keeps its size, the name gives way.
function Pair({ small, x, y, room, size, name, a, b, p, o, color }: { small: number; x: number; y: number; room: number; size: number; name: string; a: string; b: string; p: number; o: number; color: string }) {
  const amount = Math.max(a.length, b.length) * size * 0.56 + size * 0.5;
  return (
    <>
      <Flip a={a} b={b} p={p} x={x} y={y} size={size} weight={800} opacity={o} color={color} />
      <Words x={x + amount} y={y} size={small} weight={600} room={Math.max(size * 3, room - amount)} lines={2} opacity={o} color={color}>{name}</Words>
    </>
  );
}
function TotalLine({ bar, from, p, name, a, b, W, beside }: { bar: Mark; from: boolean; p: number; name: string; a: string; b: string; W: number; beside: boolean }) {
  const { u } = useEcon(), size = 54 * u, y = bar.y - 38 * u, show = from ? Math.max(0, p * 2 - 1) : 1;
  return (
    <>
      <Flip a={a} b={b} p={p} x={bar.x} y={y} size={size} display opacity={show} />
      <Words x={bar.x + Math.max(a.length, b.length) * size * 0.6 + 16 * u} y={y + 5 * u} size={38 * u} weight={600} room={(beside ? W : W * 0.5) - bar.x} opacity={show}>{name}</Words>
    </>
  );
}

// A till receipt. `grow` is how much of it has come out of the printer.
function Receipt({ W, H, o, data, total, p, lines, grow }: { W: number; H: number; o: number; data: Data; total: [string, string]; p: number; lines: [ReturnType<typeof partsOf>, ReturnType<typeof partsOf>]; grow: number }) {
  const { look, u, books } = useEcon(), ink = look.onSheet, pad = 40 * u, teeth = Math.max(6, Math.round(W / (26 * u))), step = W / teeth, zig = 14 * u;
  const edge = Array.from({ length: teeth }, (_, i) => `L${pt(W - (i + 0.5) * step)} ${pt(H - (i % 1 ? 0 : zig))}L${pt(W - (i + 1) * step)} ${pt(H)}`).join("");
  const paper = `M0 0H${pt(W)}V${pt(H)}${edge}Z`, rule = H - 36 * u - 74 * u - 62 * u;
  const rows = data.item ? [{ id: "item", name: data.item, v: total }] : data.lines.map((l, i) => ({ id: l.id, name: l.name, v: lines.map((x) => (x.lines[i]?.why ? "—" : show(x.lines[i]?.q ?? { n: 0n, d: 1n }, unitOf("money", "", books.econ.code), { places: 2 }))) as [string, string] }));
  const top = 128 * u, gap = Math.min(66 * u, (rule - top - 20 * u) / Math.max(1, rows.length)), size = Math.min(40 * u, gap * 0.68);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: o, clipPath: grow < 1 ? `inset(0px -40px 0px -40px)` : undefined, overflow: grow < 1 ? "hidden" : undefined }}>
      <div style={{ position: "absolute", left: 0, top: (1 - grow) * H, width: W, height: H }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <path d={paper} fill={ink} opacity={0.16} transform={`translate(${9 * u} ${11 * u})`} />
          <path d={paper} fill={look.sheet} stroke={ink} strokeWidth={lineOf(u)} strokeLinejoin="round" />
          <path d={`M${pad} ${pt(rule)}H${pt(W - pad)}`} stroke={ink} strokeWidth={3 * u} strokeDasharray={`${10 * u} ${9 * u}`} />
        </svg>
        <Words x={W / 2} y={66 * u} size={38 * u} align="center" weight={800} color={ink} room={W - pad * 2}>{data.title || "Receipt"}</Words>
        {rows.map((r, i) => (
          <div key={r.id}>
            <Words x={pad} y={top + gap * (i + 0.5)} size={size} weight={600} color={ink} room={W - pad * 2 - size * 4.2}>{r.name}</Words>
            <Flip a={r.v[0]} b={r.v[1]} p={p} x={W - pad} y={top + gap * (i + 0.5)} size={size} align="right" weight={700} color={ink} />
          </div>
        ))}
        <Words x={pad} y={rule + 62 * u} size={46 * u} weight={800} color={ink} room={W * 0.42}>{data.totalName}</Words>
        <Flip a={total[0]} b={total[1]} p={p} x={W - pad} y={rule + 62 * u} size={58 * u} align="right" display color={ink} room={W * 0.5} />
      </div>
    </div>
  );
}
