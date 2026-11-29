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
      {f.curves.map((c: any) => { const l = line(c, f.xMax, f.yMax, w, h, m); if (!l) return null; const col = c.kind === "S" ? TEAL : RED; return (<g key={c.id}><line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={col} strokeWidth="3" strokeDasharray={c.dashed ? "7 5" : undefined} /><text x={Math.min(l.lx + 4, w - 28)} y={l.ly + (c.kind === "S" ? -4 : 12)} fontSize="13" fontWeight="700" fill={col}>{c.label}</text></g>); })}
      {f.points.map((p: any) => (<g key={p.label}><circle cx={xs(p.q)} cy={ys(p.p)} r="5" fill={INK} /><text x={xs(p.q) + 8} y={ys(p.p) - 8} fontSize="12" fontWeight="700" fill={INK}>{p.label}</text></g>))}
    </svg>
  );
}
function PC({ f }: { f: any }) {
  const w = 460, h = 320, m = 44, xs = (v: number) => m + (v / f.xMax) * (w - 2 * m), ys = (v: number) => h - m - (v / f.yMax) * (h - 2 * m);
  const d = line({ ...f.demand }, f.xMax, f.yMax, w, h, m), s = line({ ...f.supply }, f.xMax, f.yMax, w, h, m);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={f.alt} className="h-auto w-full max-w-xl">
      <Axes w={w} h={h} m={m} xMax={f.xMax} yMax={f.yMax} />
      {s && <g><line {...{ x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 }} stroke={TEAL} strokeWidth="3" /><text x={s.lx - 22} y={s.ly + 14} fontSize="13" fontWeight="700" fill={TEAL}>S</text></g>}
      {d && <g><line {...{ x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2 }} stroke={RED} strokeWidth="3" /><text x={d.lx - 22} y={d.ly - 6} fontSize="13" fontWeight="700" fill={RED}>D</text></g>}
      <line x1={m} x2={w - m} y1={ys(f.line)} y2={ys(f.line)} stroke={BLUE} strokeWidth="3" strokeDasharray="3 4" />
      <text x={w - m - 4} y={ys(f.line) - 6} textAnchor="end" fontSize="12" fontWeight="700" fill={BLUE}>{f.label} ${f.line}</text>
      <circle cx={xs(0)} cy={ys(f.line)} r="0" />
    </svg>
  );
}
function CF({ f }: { f: any }) {
  // Households (left) and Businesses (right), product market on top and resource market on the bottom. Arrow ids are placed on the lane they belong to.
  const arrows: any[] = f.arrows; const lane = (via: string, from: string) => ({ top: via.startsWith("product"), toRight: from === "Households" });
  const w = 520, h = 300; const out: React.ReactNode[] = [];
  const slots: Record<string, number> = {};
  arrows.forEach((a) => { const l = lane(a.via, a.from), key = (l.top ? "t" : "b"), y = l.top ? (l.toRight ? 70 : 110) : (l.toRight ? 190 : 230); slots[key] = (slots[key] || 0) + 1; const x1 = l.toRight ? 130 : 390, x2 = l.toRight ? 390 : 130;
    out.push(<g key={a.id}><line x1={x1} y1={y} x2={x2} y2={y} stroke={INK} strokeWidth="2.5" markerEnd="url(#cfhead)" /><circle cx={260} cy={y} r="13" fill="#fdfbf6" stroke={INK} strokeWidth="2" /><text x={260} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill={INK}>{a.id}</text></g>); });
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={f.alt} className="h-auto w-full max-w-xl">
      <defs><marker id="cfhead" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={INK} /></marker></defs>
      <rect x="10" y="100" width="120" height="100" rx="10" fill="#e6f4f1" stroke={TEAL} strokeWidth="2" /><text x="70" y="156" textAnchor="middle" fontSize="15" fontWeight="700" fill={INK}>Households</text>
      <rect x="390" y="100" width="120" height="100" rx="10" fill="#f8f2e6" stroke={BLUE} strokeWidth="2" /><text x="450" y="156" textAnchor="middle" fontSize="15" fontWeight="700" fill={INK}>Businesses</text>
      <text x="260" y="32" textAnchor="middle" fontSize="13" fontWeight="700" fill={INK}>PRODUCT MARKET</text><text x="260" y="278" textAnchor="middle" fontSize="13" fontWeight="700" fill={INK}>RESOURCE MARKET</text>
      {out}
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
function Georgia({ f }: { f: any }) {
  const cities = [["Atlanta", 62, 58], ["Gainesville", 104, 36], ["Savannah", 176, 130], ["Brunswick", 156, 192]] as const;
  return (
    <svg viewBox="0 0 220 250" role="img" aria-label={f.alt} className="h-auto w-full max-w-xs">
      <polygon points="14,10 112,10 152,26 184,96 198,132 160,184 128,208 122,236 62,236 56,206 30,204 14,150" fill="#e6f4f1" stroke={TEAL} strokeWidth="2.5" />
      <path d="M198,132 L160,184" stroke={BLUE} strokeWidth="5" opacity="0.35" /><text x="120" y="244" fontSize="9" fill={INK}>Simplified outline, not to scale</text>
      {cities.map(([n, x, y]) => (<g key={n}><circle cx={x} cy={y} r="4.5" fill={INK} /><text x={n === "Savannah" || n === "Brunswick" ? x - 8 : x + 8} y={y + 4} textAnchor={n === "Savannah" || n === "Brunswick" ? "end" : "start"} fontSize="11" fontWeight="700" fill={INK}>{n}</text></g>))}
    </svg>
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
