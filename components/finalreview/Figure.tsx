/* eslint-disable @typescript-eslint/no-explicit-any */
// Draws the figure specs from lib/finalreview/figures.mjs. Every figure has a text alternative (role="img" + aria-label, or a real table), and nothing depends on colour alone.
import React from "react";

const INK = "#0d1b2e", GRID = "#c9bfa5", TEAL = "#0f766e", RED = "#b4381f", BLUE = "#1c3a5e";

function Cap({ f }: { f: any }) { return <figcaption className="mb-2 text-sm font-semibold text-navy-900">{f.title}</figcaption>; }
function Note({ f }: { f: any }) { return f.note ? <p className="mt-2 text-sm text-navy-700">{f.note}</p> : null; }

const HALO = { paintOrder: "stroke" as const, stroke: "#fdfbf6", strokeWidth: 4, strokeLinejoin: "round" as const };
const money = (v: number, mul = 1) => `$${(Math.round(v * mul * 100) / 100).toLocaleString("en-US")}`;
const num = (v: number) => (Math.round(v * 100) / 100).toLocaleString("en-US");

/** Round tick marks (0, 20, 40 ... or 0, 25, 50 ...) up to the axis maximum. */
function niceTicks(max: number) { const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw)); const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((v) => v >= raw * 0.999) ?? raw; const out: number[] = []; for (let t = 0; t <= max + 1e-9; t += step) out.push(Math.round(t * 100) / 100); return out; }
/** Axes with gridlines. Tick labels near a highlighted value are skipped so the highlighted label can sit there instead. */
function Axes({ w, h, m, xMax, yMax, f, skipY = [], skipX = [] }: { w: number; h: number; m: number; xMax: number; yMax: number; f: any; skipY?: number[]; skipX?: number[] }) {
  const xs = (v: number) => m + (v / xMax) * (w - 2 * m), ys = (v: number) => h - m - (v / yMax) * (h - 2 * m), mul = f.yMul || 1;
  const ticksY = niceTicks(yMax), ticksX = niceTicks(xMax);
  const near = (t: number, list: number[], span: number) => list.some((v) => Math.abs(v - t) < span * 0.07);
  return (
    <g fontSize="11" fill={INK}>
      {ticksY.map((t) => (<g key={"y" + t}><line x1={m} x2={w - m} y1={ys(t)} y2={ys(t)} stroke={GRID} strokeWidth="0.6" />{near(t, skipY, yMax) ? null : <text x={m - 6} y={ys(t) + 4} textAnchor="end">{money(t, mul)}</text>}</g>))}
      {ticksX.map((t) => (<g key={"x" + t}><line x1={xs(t)} x2={xs(t)} y1={m} y2={h - m} stroke={GRID} strokeWidth="0.6" />{near(t, skipX, xMax) ? null : <text x={xs(t)} y={h - m + 15} textAnchor="middle">{t}</text>}</g>))}
      <line x1={m} x2={m} y1={m} y2={h - m} stroke={INK} strokeWidth="1.5" /><line x1={m} x2={w - m} y1={h - m} y2={h - m} stroke={INK} strokeWidth="1.5" />
      <text x={w / 2} y={h - 4} textAnchor="middle" fontWeight="600">{f.xLabel || "Quantity"}</text><text x={6} y={m - 14} fontWeight="600">{f.yLabel || "Price"}</text>
    </g>
  );
}
function line(c: any, xMax: number, yMax: number, w: number, h: number, m: number) {
  const xs = (v: number) => m + (v / xMax) * (w - 2 * m), ys = (v: number) => h - m - (v / yMax) * (h - 2 * m);
  // clip the straight line price = a + b*q to the plotted box
  const pts: [number, number][] = []; for (const q of [0, xMax]) pts.push([q, c.a + c.b * q]);
  if (c.b !== 0) for (const p of [0, yMax]) pts.push([(p - c.a) / c.b, p]);
  const inside = pts.filter(([q, p]) => q >= -1e-9 && q <= xMax + 1e-9 && p >= -1e-9 && p <= yMax + 1e-9).sort((a, b) => a[0] - b[0]);
  if (inside.length < 2) return null; const [a, b] = [inside[0], inside[inside.length - 1]];
  return { x1: xs(a[0]), y1: ys(a[1]), x2: xs(b[0]), y2: ys(b[1]), lx: xs(b[0]), ly: ys(b[1]) };
}
/** Dashed guides from a point to both axes, with its price and quantity written on the axes. */
function Guides({ q, p, xs, ys, m, h, mul, color = INK }: { q: number; p: number; xs: (v: number) => number; ys: (v: number) => number; m: number; h: number; mul: number; color?: string }) {
  return (
    <g>
      <line x1={m} x2={xs(q)} y1={ys(p)} y2={ys(p)} stroke={color} strokeWidth="1.5" strokeDasharray="4 4" opacity=".7" />
      <line x1={xs(q)} x2={xs(q)} y1={ys(p)} y2={h - m} stroke={color} strokeWidth="1.5" strokeDasharray="4 4" opacity=".7" />
      <text x={m - 6} y={ys(p) + 4} textAnchor="end" fontSize="12" fontWeight="800" fill={color}>{money(p, mul)}</text>
      <text x={xs(q)} y={h - m + 15} textAnchor="middle" fontSize="12" fontWeight="800" fill={color}>{num(q)}</text>
    </g>
  );
}
function Arrow({ x1, y1, x2, y2, text, color = BLUE }: { x1: number; y1: number; x2: number; y2: number; text: string; color?: string }) {
  const dir = Math.sign(x2 - x1) || 1;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2 - dir * 9} y2={y2} stroke={color} strokeWidth="3.5" />
      <polygon points={`${x2},${y2} ${x2 - dir * 12},${y2 - 7} ${x2 - dir * 12},${y2 + 7}`} fill={color} />
      <text x={(x1 + x2) / 2} y={y1 - 9} textAnchor="middle" fontSize="13" fontWeight="800" fill={color} {...HALO}>{text}</text>
    </g>
  );
}
function SD({ f }: { f: any }) {
  const w = 460, h = 320, m = (f.yMul || 1) > 1 ? 54 : 44, xs = (v: number) => m + (v / f.xMax) * (w - 2 * m), ys = (v: number) => h - m - (v / f.yMax) * (h - 2 * m), mul = f.yMul || 1;
  const by = Object.fromEntries(f.curves.map((c: any) => [c.id, c]));
  let arrow: any = null;
  if (f.annotate && f.shift && by[f.shift.from] && by[f.shift.to]) {
    // a horizontal arrow from the old curve to the new one, at a price where both are on the graph and away from the crossing points
    const a = by[f.shift.from], b = by[f.shift.to], qAt = (c: any, p: number) => (p - c.a) / c.b;
    for (const k of [0.82, 0.72, 0.4, 0.35, 0.3, 0.22, 0.62, 0.5]) { const p = f.yMax * k, q1 = qAt(a, p), q2 = qAt(b, p); if ([q1, q2].every((q) => q > f.xMax * 0.06 && q < f.xMax * 0.94) && f.points.every((pt: any) => Math.abs(pt.p - p) > f.yMax * 0.08)) { arrow = { x1: xs(q1), x2: xs(q2), y: ys(p) }; break; } }
  }
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={f.alt} className="h-auto w-full max-w-xl">
      <Axes w={w} h={h} m={m} xMax={f.xMax} yMax={f.yMax} f={f} skipY={f.annotate ? f.points.map((p: any) => p.p) : []} skipX={f.annotate ? f.points.map((p: any) => p.q) : []} />
      {f.annotate && f.points.map((p: any, i: number) => <Guides key={"g" + p.label} q={p.q} p={p.p} xs={xs} ys={ys} m={m} h={h} mul={mul} color={i === 0 ? "#6b7280" : INK} />)}
      {f.curves.map((c: any) => { const l = line(c, f.xMax, f.yMax, w, h, m); if (!l) return null; const col = c.kind === "S" ? TEAL : RED; const above = c.kind === "S"; return (<g key={c.id}><line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={col} strokeWidth="3" strokeDasharray={c.dashed ? "7 5" : undefined} /><text x={l.lx + 6} y={l.ly + (above ? -6 : 16)} fontSize="13" fontWeight="700" fill={col} {...HALO}>{c.label}</text></g>); })}
      {arrow ? <Arrow x1={arrow.x1} y1={arrow.y} x2={arrow.x2} y2={arrow.y} text={f.shift.text} /> : null}
      {f.points.map((p: any) => (<g key={p.label}><circle cx={xs(p.q)} cy={ys(p.p)} r="5.5" fill={INK} stroke="#fdfbf6" strokeWidth="2" /><text x={xs(p.q) + (f.annotate ? 9 : -9)} y={ys(p.p) + (f.annotate ? 18 : -10)} textAnchor={f.annotate ? "start" : "end"} fontSize="13" fontWeight="800" fill={INK} {...HALO}>{p.label}</text></g>))}
    </svg>
  );
}
function PC({ f }: { f: any }) {
  const w = 460, h = 320, m = (f.yMul || 1) > 1 ? 54 : 44, xs = (v: number) => m + (v / f.xMax) * (w - 2 * m), ys = (v: number) => h - m - (v / f.yMax) * (h - 2 * m), mul = f.yMul || 1;
  const d = line({ ...f.demand }, f.xMax, f.yMax, w, h, m), s = line({ ...f.supply }, f.xMax, f.yMax, w, h, m);
  const eqq = (f.supply.a - f.demand.a) / (f.demand.b - f.supply.b), eqp = f.demand.a + f.demand.b * eqq;
  const qd = (f.line - f.demand.a) / f.demand.b, qs = (f.line - f.supply.a) / f.supply.b, gap = Math.abs(qd - qs), short = qd > qs;
  const yb = short ? ys(f.line) + 22 : ys(f.line) - 22, lo = Math.min(qd, qs), hi = Math.max(qd, qs);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={f.alt} className="h-auto w-full max-w-xl">
      <Axes w={w} h={h} m={m} xMax={f.xMax} yMax={f.yMax} f={f} skipY={f.annotate ? [eqp, f.line] : []} skipX={f.annotate ? [qd, qs] : []} />
      {f.annotate ? (
        <g>
          <line x1={m} x2={xs(eqq)} y1={ys(eqp)} y2={ys(eqp)} stroke="#6b7280" strokeWidth="1.5" strokeDasharray="4 4" />
          <text x={m - 6} y={ys(eqp) + 4} textAnchor="end" fontSize="12" fontWeight="800" fill="#6b7280">{money(eqp, mul)}</text>
          <circle cx={xs(eqq)} cy={ys(eqp)} r="5" fill="#6b7280" /><text x={xs(eqq) + 8} y={ys(eqp) - 8} fontSize="12" fontWeight="700" fill="#6b7280" {...HALO}>market price</text>
          {[qd, qs].map((q, i) => <g key={i}><line x1={xs(q)} x2={xs(q)} y1={ys(f.line)} y2={h - m} stroke={INK} strokeWidth="1.5" strokeDasharray="4 4" /><circle cx={xs(q)} cy={ys(f.line)} r="5" fill={i === 0 ? RED : TEAL} /><text x={xs(q)} y={h - m + 15} textAnchor="middle" fontSize="12" fontWeight="800" fill={INK}>{num(q)}</text></g>)}
          <line x1={xs(lo)} x2={xs(hi)} y1={yb} y2={yb} stroke={INK} strokeWidth="2.5" />
          <line x1={xs(lo)} x2={xs(lo)} y1={yb - 6} y2={yb + 6} stroke={INK} strokeWidth="2.5" /><line x1={xs(hi)} x2={xs(hi)} y1={yb - 6} y2={yb + 6} stroke={INK} strokeWidth="2.5" />
          <text x={xs((qd + qs) / 2)} y={short ? yb + 17 : yb - 8} textAnchor="middle" fontSize="13" fontWeight="800" fill={INK} {...HALO}>{short ? "Shortage" : "Surplus"} of {num(gap)}</text>
        </g>
      ) : null}
      {s && <g><line {...{ x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 }} stroke={TEAL} strokeWidth="3" /><text x={s.lx + 6} y={s.ly - 4} fontSize="13" fontWeight="700" fill={TEAL} {...HALO}>S</text></g>}
      {d && <g><line {...{ x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2 }} stroke={RED} strokeWidth="3" /><text x={d.lx + 6} y={d.ly + 16} fontSize="13" fontWeight="700" fill={RED} {...HALO}>D</text></g>}
      <line x1={m} x2={w - m} y1={ys(f.line)} y2={ys(f.line)} stroke={BLUE} strokeWidth="3" strokeDasharray="3 4" />
      <text x={w - m - 4} y={ys(f.line) - 8} textAnchor="end" fontSize="12" fontWeight="700" fill={BLUE} {...HALO}>{f.label} {money(f.line, mul)}</text>
    </svg>
  );
}
function CF({ f }: { f: any }) {
  // Households on the left, Businesses on the right. Two markets sit between them: the product market on top, the resource market below.
  // Each market has two arrows, one each way. Arrow tips touch the boxes, and each letter sits on its own arrow.
  const arrows: any[] = f.arrows, w = 520, h = 330, L = 142, R = 378;
  const lanes: Record<string, number> = { "product-right": 84, "product-left": 132, "resource-right": 220, "resource-left": 268 };
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={f.alt} className="h-auto w-full max-w-xl">
      <rect x="10" y="40" width="132" height="250" rx="12" fill="#e6f4f1" stroke={TEAL} strokeWidth="2.5" /><text x="76" y="170" textAnchor="middle" fontSize="16" fontWeight="800" fill={INK}>Households</text>
      <rect x="378" y="40" width="132" height="250" rx="12" fill="#f8f2e6" stroke={BLUE} strokeWidth="2.5" /><text x="444" y="170" textAnchor="middle" fontSize="16" fontWeight="800" fill={INK}>Businesses</text>
      <rect x="150" y="50" width="220" height="112" rx="8" fill="#fff" stroke={GRID} strokeDasharray="4 4" /><text x="260" y="34" textAnchor="middle" fontSize="13" fontWeight="800" fill={INK}>PRODUCT MARKET</text>
      <rect x="150" y="186" width="220" height="112" rx="8" fill="#fff" stroke={GRID} strokeDasharray="4 4" /><text x="260" y="320" textAnchor="middle" fontSize="13" fontWeight="800" fill={INK}>RESOURCE MARKET</text>
      {arrows.map((a) => {
        const top = String(a.via).startsWith("product"), right = a.from === "Households", y = lanes[`${top ? "product" : "resource"}-${right ? "right" : "left"}`];
        const x1 = right ? L + 8 : R - 8, x2 = right ? R - 2 : L + 2, dir = right ? 1 : -1;
        return (<g key={a.id}><line x1={x1} y1={y} x2={x2 - dir * 12} y2={y} stroke={INK} strokeWidth="3" /><polygon points={`${x2},${y} ${x2 - dir * 14},${y - 8} ${x2 - dir * 14},${y + 8}`} fill={INK} /><circle cx="260" cy={y} r="14" fill="#fdfbf6" stroke={INK} strokeWidth="2.5" /><text x="260" y={y + 5.5} textAnchor="middle" fontSize="15" fontWeight="800" fill={INK}>{a.id}</text></g>);
      })}
    </svg>
  );
}
function Bars({ f }: { f: any }) {
  const max = Math.max(...f.items.map((i: any[]) => Math.abs(i[1])), 1), w = 460, row = 34, h = f.items.length * row + 12;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={f.alt} className="h-auto w-full max-w-xl">
      {f.items.map((it: any[], i: number) => { const bw = (Math.abs(it[1]) / max) * 230; return (<g key={i}><text x="0" y={i * row + 22} fontSize="13" fill={INK}>{it[0]}</text><rect x="170" y={i * row + 6} width={bw} height="22" rx="3" fill={it[1] < 0 ? RED : TEAL} /><text x={176 + bw} y={i * row + 22} fontSize="13" fontWeight="700" fill={INK}>{it[1]}{f.unit ? " " + f.unit : ""}</text></g>); })}
    </svg>
  );
}
function Paystub({ f }: { f: any }) {
  return (
    <div className="max-w-md rounded-md border border-navy-900/20 bg-white p-4 text-sm" role="group" aria-label={f.alt}>
      <div className="flex justify-between font-semibold"><span>{f.employee}</span><span>{f.period}</span></div>
      <div className="mt-2 flex justify-between border-b border-navy-900/20 pb-1"><span>Gross pay</span><span className="tabular-nums">{f.gross}</span></div>
      <table className="mt-2 w-full"><caption className="sr-only">Deductions</caption><tbody>{f.lines.map((l: any, i: number) => (<tr key={i}><td className="py-0.5 pr-2">{l.label}{l.type === "elective" ? <span className="ml-1 text-xs text-navy-700">(your choice)</span> : null}</td><td className="py-0.5 text-right tabular-nums">−{l.amt}</td></tr>))}</tbody></table>
      <div className="mt-2 border-t border-navy-900/20 pt-1 text-xs text-navy-700">Net pay is gross pay minus every deduction above.</div>
    </div>
  );
}
const GA: [number, number][] = [[-85.605, 34.985], [-83.108, 35.0], [-83.36, 34.72], [-83.0, 34.47], [-82.6, 34.0], [-82.24, 33.7], [-81.97, 33.47], [-81.6, 33.0], [-81.3, 32.6], [-81.1, 32.2], [-80.85, 32.03], [-81.15, 31.7], [-81.3, 31.4], [-81.42, 31.1], [-81.45, 30.71], [-82.04, 30.36], [-82.2, 30.57], [-84.86, 30.71], [-85.0, 31.0], [-85.1, 31.6], [-85.05, 32.0], [-85.0, 32.4], [-85.18, 32.87]];
function Georgia({ f }: { f: any }) {
  // real latitude/longitude of the border, drawn small: a simplified outline of Georgia, not exact
  const X = (lon: number) => 14 + (lon + 85.7) * 33.6, Y = (lat: number) => 28 + (35.1 - lat) * 40;
  const pts = GA.map(([lo, la]) => `${X(lo).toFixed(1)},${Y(la).toFixed(1)}`).join(" ");
  const cities: [string, number, number, "start" | "end"][] = [["Atlanta", -84.39, 33.75, "start"], ["Gainesville", -83.82, 34.3, "start"], ["Savannah", -81.1, 32.08, "end"], ["Brunswick", -81.49, 31.15, "end"]];
  const tiny = { fontSize: 10, fill: "#6b7280" } as const;
  return (
    <div>
      <svg viewBox="0 0 270 240" role="img" aria-label={f.alt} className="h-auto w-full max-w-sm">
        <polygon points={pts} fill="#e6f4f1" stroke={TEAL} strokeWidth="2.5" strokeLinejoin="round" />
        <text x={X(-85.6)} y={Y(30.4)} {...tiny}>FLORIDA</text><text x={X(-86.9)} y={Y(33)} {...tiny} transform={`rotate(-90 ${X(-85.9)} ${Y(33)})`} textAnchor="middle">ALABAMA</text>
        <text x={X(-81.9)} y={Y(34.6)} {...tiny}>SOUTH CAROLINA</text><text x={X(-85.3)} y={Y(35.28)} {...tiny}>TENNESSEE</text><text x={X(-80.9)} y={Y(31.2)} fontSize="11" fill="#1c3a5e" fontStyle="italic">Atlantic Ocean</text>
        {cities.map(([n, lo, la, a]) => (<g key={n}><circle cx={X(lo)} cy={Y(la)} r="5" fill={INK} stroke="#fdfbf6" strokeWidth="1.5" /><text x={X(lo) + (a === "start" ? 9 : -9)} y={Y(la) + 4} textAnchor={a} fontSize="12" fontWeight="700" fill={INK} paintOrder="stroke" stroke="#e6f4f1" strokeWidth="4" strokeLinejoin="round">{n}</text></g>))}
      </svg>
      <p className="text-xs text-navy-700">Simplified outline, not to scale.</p>
    </div>
  );
}
function Doc({ f }: { f: any }) { return (<div className="max-w-md rounded-md border border-navy-900/20 bg-white p-4 text-sm" role="group" aria-label={f.alt}>{f.lines.map((l: string, i: number) => (<p key={i} className={i === 0 ? "font-semibold" : "mt-1"}>{l}</p>))}</div>); }
function Tbl({ f }: { f: any }) {
  return (
    <div className="overflow-x-auto"><table className="min-w-[16rem] border-collapse text-sm"><caption className="sr-only">{f.title}</caption>
      <thead><tr>{f.headers.map((h: string, i: number) => (<th key={i} scope="col" className="border border-navy-900/20 bg-cream-200 px-3 py-1.5 text-left font-semibold">{h}</th>))}</tr></thead>
      <tbody>{f.rows.map((r: string[], i: number) => (<tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row" className="border border-navy-900/20 bg-cream-100 px-3 py-1.5 text-left font-medium">{c}</th> : <td key={j} className="border border-navy-900/20 bg-white px-3 py-1.5 tabular-nums">{c}</td>))}</tr>))}</tbody></table></div>
  );
}

export default function Figure({ fig }: { fig: any }) {
  if (!fig) return null;
  const body = fig.type === "table" ? <Tbl f={fig} /> : fig.type === "sd" ? <SD f={fig} /> : fig.type === "pc" ? <PC f={fig} /> : fig.type === "cf" ? <CF f={fig} /> : fig.type === "bars" ? <Bars f={fig} /> : fig.type === "paystub" ? <Paystub f={fig} /> : fig.type === "ga" ? <Georgia f={fig} /> : fig.type === "doc" ? <Doc f={fig} /> : null;
  if (!body) return null;
  return (<figure className="my-3 rounded-lg border border-navy-900/10 bg-cream-50 p-3"><Cap f={fig} />{body}<Note f={fig} />{fig.type === "ga" || fig.type === "sd" || fig.type === "pc" || fig.type === "cf" ? <details className="mt-2 text-sm text-navy-700"><summary className="cursor-pointer">Text description of this figure</summary><p className="mt-1">{fig.alt}</p></details> : null}</figure>);
}
