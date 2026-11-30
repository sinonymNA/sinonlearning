/* eslint-disable @typescript-eslint/no-explicit-any */
// Draws the figure specs from lib/finalreview/figures.mjs. Every figure has a text alternative (role="img" + aria-label, or a real table), and nothing depends on colour alone.
import React from "react";

const INK = "#0d1b2e", GRID = "#c9bfa5", TEAL = "#0f766e", RED = "#b4381f", BLUE = "#1c3a5e";

function Cap({ f }: { f: any }) { return <figcaption className="mb-2 text-sm font-semibold text-navy-900">{f.title}</figcaption>; }
function Note({ f }: { f: any }) { return f.note ? <p className="mt-2 text-sm text-navy-700">{f.note}</p> : null; }

function Axes({ w, h, m, xMax, yMax }: { w: number; h: number; m: number; xMax: number; yMax: number }) {
  const xs = (v: number) => m + (v / xMax) * (w - 2 * m), ys = (v: number) => h - m - (v / yMax) * (h - 2 * m);
  const ticksY = Array.from({ length: 5 }, (_, i) => Math.round((yMax / 4) * i)), ticksX = Array.from({ length: 5 }, (_, i) => Math.round((xMax / 4) * i));
  return (
    <g fontSize="11" fill={INK}>
      {ticksY.map((t) => (<g key={"y" + t}><line x1={m} x2={w - m} y1={ys(t)} y2={ys(t)} stroke={GRID} strokeWidth="0.6" /><text x={m - 6} y={ys(t) + 4} textAnchor="end">${t}</text></g>))}
      {ticksX.map((t) => (<g key={"x" + t}><line x1={xs(t)} x2={xs(t)} y1={m} y2={h - m} stroke={GRID} strokeWidth="0.6" /><text x={xs(t)} y={h - m + 15} textAnchor="middle">{t}</text></g>))}
      <line x1={m} x2={m} y1={m} y2={h - m} stroke={INK} strokeWidth="1.5" /><line x1={m} x2={w - m} y1={h - m} y2={h - m} stroke={INK} strokeWidth="1.5" />
      <text x={w / 2} y={h - 4} textAnchor="middle" fontWeight="600">Quantity</text><text x={12} y={m - 12} fontWeight="600">Price</text>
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
function SD({ f }: { f: any }) {
  const w = 460, h = 320, m = 44, xs = (v: number) => m + (v / f.xMax) * (w - 2 * m), ys = (v: number) => h - m - (v / f.yMax) * (h - 2 * m);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={f.alt} className="h-auto w-full max-w-xl">
      <Axes w={w} h={h} m={m} xMax={f.xMax} yMax={f.yMax} />
      {f.curves.map((c: any) => { const l = line(c, f.xMax, f.yMax, w, h, m); if (!l) return null; const col = c.kind === "S" ? TEAL : RED; const above = c.kind === "S"; return (<g key={c.id}><line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={col} strokeWidth="3" strokeDasharray={c.dashed ? "7 5" : undefined} /><text x={l.lx + 6} y={l.ly + (above ? -6 : 16)} fontSize="13" fontWeight="700" fill={col} paintOrder="stroke" stroke="#fdfbf6" strokeWidth="4" strokeLinejoin="round">{c.label}</text></g>); })}
      {f.points.map((p: any) => (<g key={p.label}><circle cx={xs(p.q)} cy={ys(p.p)} r="5.5" fill={INK} stroke="#fdfbf6" strokeWidth="2" /><text x={xs(p.q) - 9} y={ys(p.p) - 10} textAnchor="end" fontSize="13" fontWeight="800" fill={INK} paintOrder="stroke" stroke="#fdfbf6" strokeWidth="4" strokeLinejoin="round">{p.label}</text></g>))}
    </svg>
  );
}
function PC({ f }: { f: any }) {
  const w = 460, h = 320, m = 44, xs = (v: number) => m + (v / f.xMax) * (w - 2 * m), ys = (v: number) => h - m - (v / f.yMax) * (h - 2 * m);
  const d = line({ ...f.demand }, f.xMax, f.yMax, w, h, m), s = line({ ...f.supply }, f.xMax, f.yMax, w, h, m);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={f.alt} className="h-auto w-full max-w-xl">
      <Axes w={w} h={h} m={m} xMax={f.xMax} yMax={f.yMax} />
      {s && <g><line {...{ x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 }} stroke={TEAL} strokeWidth="3" /><text x={s.lx + 6} y={s.ly - 4} fontSize="13" fontWeight="700" fill={TEAL} paintOrder="stroke" stroke="#fdfbf6" strokeWidth="4" strokeLinejoin="round">S</text></g>}
      {d && <g><line {...{ x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2 }} stroke={RED} strokeWidth="3" /><text x={d.lx + 6} y={d.ly + 16} fontSize="13" fontWeight="700" fill={RED} paintOrder="stroke" stroke="#fdfbf6" strokeWidth="4" strokeLinejoin="round">D</text></g>}
      <line x1={m} x2={w - m} y1={ys(f.line)} y2={ys(f.line)} stroke={BLUE} strokeWidth="3" strokeDasharray="3 4" />
      <text x={w - m - 4} y={ys(f.line) - 8} textAnchor="end" fontSize="12" fontWeight="700" fill={BLUE} paintOrder="stroke" stroke="#fdfbf6" strokeWidth="4" strokeLinejoin="round">{f.label} ${f.line}</text>
      <circle cx={xs(0)} cy={ys(f.line)} r="0" />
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
