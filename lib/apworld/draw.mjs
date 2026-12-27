// Draws the bank's charts and maps as plain SVG for paper: black ink, grays and patterns, no colour needed.
// Pure: the land comes in as GeoJSON features, and text is measured roughly (it is set in the page's own font).
import { geoMercator, geoPath } from "d3-geo";

const INK = "#1b1b1b", SOFT = "#6b6b6b", W = 640;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const wide = (s, size) => [...String(s)].reduce((a, c) => a + (/[ilj.,'’()|! ]/.test(c) ? 0.3 : /[A-ZMWmw]/.test(c) ? 0.7 : 0.54), 0) * size;
const text = (x, y, s, o = {}) => `<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" font-size="${o.size ?? 14}"${o.bold ? ' font-weight="700"' : ""}${o.italic ? ' font-style="italic"' : ""}${o.anchor ? ` text-anchor="${o.anchor}"` : ""} fill="${o.fill ?? INK}"${o.halo ? ' stroke="#fff" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke"' : ""}${o.track ? ` letter-spacing="${o.track}"` : ""}>${esc(s)}</text>`;
const svg = (h, inner, name, alt) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Math.round(h)}" role="img" aria-label="${esc(alt || name)}" font-family="inherit">${inner}</svg>`;
const num = (v) => String(v).replace(/^(\d+)(\d{3})$/, "$1,$2");

// Bars that lie down, longest name on the left. Two series get a dark and a light bar with a legend.
export function chartSvg(spec, name = "", key = "c") {
  const bars = spec.bars, series = spec.series ?? null, left = Math.min(230, Math.max(...bars.map(([l]) => wide(l, 15))) + 16), right = W - 64, max = spec.max, x = (v) => left + ((right - left) * v) / max;
  const thick = series ? 13 : 20, row = series ? 42 : 34, top = series ? 34 : 8;
  let out = `<defs><pattern id="${key}-l" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fff"/><rect width="2" height="6" fill="${INK}"/></pattern></defs>`;
  if (series) { let at = left; series.forEach((s, i) => { out += `<rect x="${at}" y="8" width="14" height="14" fill="${i ? `url(#${key}-l)` : INK}" stroke="${INK}"/>` + text(at + 20, 20, s, { size: 14 }); at += 20 + wide(s, 14) + 26; }); }
  const h = top + bars.length * row, step = [0.5, 1, 2, 5, 10, 20, 25, 50, 100].find((s) => max / s <= 6) ?? max / 5;
  for (let v = 0; v <= max + 1e-9; v += step) out += `<line x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="${top - 2}" y2="${h}" stroke="${v ? "#d9d9d9" : INK}" stroke-width="1"/>` + text(x(v), h + 18, num(+v.toFixed(2)), { size: 12.5, anchor: "middle", fill: SOFT });
  let line = ""; if (spec.line) line = `<line x1="${x(spec.line)}" x2="${x(spec.line)}" y1="${top - 4}" y2="${h}" stroke="${INK}" stroke-width="1.6" stroke-dasharray="5 4"/>`;
  let nums = "";
  bars.forEach(([label, ...vals], i) => {
    const y = top + i * row + (row - thick * vals.length - (vals.length - 1) * 3) / 2 - 1, mid = top + i * row + row / 2;
    out += text(left - 10, mid + 4, label, { size: 15, anchor: "end" });
    vals.forEach((v, k) => { const yy = y + k * (thick + 3); if (v > 0) out += `<rect x="${left}" y="${yy.toFixed(1)}" width="${Math.max(1, x(v) - left).toFixed(1)}" height="${thick}" fill="${k ? `url(#${key}-l)` : "#4a4a4a"}" stroke="${INK}" stroke-width=".8"/>`; nums += text(x(v) + 6, yy + thick / 2 + 4.5, num(v), { size: series ? 12.5 : 14, bold: true, halo: true }); });
  });
  out += line + nums;
  out += text((left + right) / 2, h + 40, spec.unit, { size: 13.5, anchor: "middle", fill: SOFT });
  const said = bars.map(([l, ...v]) => `${l}: ${v.map((n, i) => (series ? `${series[i]} ${num(n)}` : num(n))).join(", ")}`).join("; ");
  return svg(h + 48, out, name, `${name}. ${spec.unit}. ${said}.`);
}

// Eight fills that stay apart on a black-and-white printer.
const FILLS = [
  () => `<rect width="10" height="10" fill="#555"/>`,
  () => `<rect width="10" height="10" fill="#fff"/><path d="M-2,7L7,-2M3,12L12,3" stroke="${INK}" stroke-width="1.6"/>`,
  () => `<rect width="10" height="10" fill="#bdbdbd"/>`,
  () => `<rect width="10" height="10" fill="#fff"/><circle cx="2.5" cy="2.5" r="1.5" fill="${INK}"/><circle cx="7.5" cy="7.5" r="1.5" fill="${INK}"/>`,
  () => `<rect width="10" height="10" fill="#fff"/><path d="M0,2.5H10M0,7.5H10" stroke="${INK}" stroke-width="1.3"/>`,
  () => `<rect width="10" height="10" fill="#fff"/><path d="M0,0L10,10M10,0L0,10" stroke="${INK}" stroke-width="1.1"/>`,
  () => `<rect width="10" height="10" fill="#111"/><circle cx="5" cy="5" r="1.6" fill="#fff"/>`,
  () => `<rect width="10" height="10" fill="#fff"/><path d="M2.5,0V10M7.5,0V10" stroke="${INK}" stroke-width="1.3"/>`,
];
const curve = (pts) => { // a soft line through every point
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2, k = 1 / 6; d += `C${(p1[0] + (p2[0] - p0[0]) * k).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) * k).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) * k).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) * k).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`; }
  return d;
};
// `land` is one feature with the coastlines and `countries` a list of features with properties.name.
export function mapSvg(spec, { land, countries }, name = "", key = "m") {
  const [w, s, e, n] = spec.box, box = { type: "MultiPoint", coordinates: [[w, s], [e, s], [e, n], [w, n]] };
  const p = geoMercator().rotate([-(w + e) / 2, 0]).fitWidth(W, box); let [[, y0], [, y1]] = geoPath(p).bounds(box);
  if (y1 - y0 > 600) { p.fitExtent([[0, 0], [W, 600]], box); [[, y0], [, y1]] = geoPath(p).bounds(box); } // a tall map shows more sea at the sides
  p.translate([p.translate()[0], p.translate()[1] - y0]);
  const h = y1 - y0; p.clipExtent([[-2, -2], [W + 2, h + 2]]); const path = geoPath(p).digits(1), at = (lon, lat) => p([lon, lat]);
  const missing = [];
  let out = `<defs><clipPath id="${key}-in"><rect width="${W}" height="${h.toFixed(1)}"/></clipPath><marker id="${key}-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,.5L8,4L0,7.5z" fill="${INK}"/></marker>${(spec.fills ?? []).map((_, i) => `<pattern id="${key}-${i}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="scale(.8)">${FILLS[i]()}</pattern>`).join("")}</defs><g clip-path="url(#${key}-in)">`;
  if (spec.fills) {
    const by = new Map(countries.map((c) => [c.properties.name, c])), used = new Set(spec.fills.flatMap(([, list]) => list));
    out += `<path d="${path({ type: "FeatureCollection", features: countries.filter((c) => !used.has(c.properties.name)) }) ?? ""}" fill="#f1f1f1" stroke="#9a9a9a" stroke-width=".7"/>`;
    spec.fills.forEach(([, list], i) => { const f = list.map((c) => { const x = by.get(c); if (!x) missing.push(c); return x; }).filter(Boolean); out += `<path d="${path({ type: "FeatureCollection", features: f }) ?? ""}" fill="url(#${key}-${i})" stroke="${INK}" stroke-width=".9"/>`; });
  } else out += `<path d="${path(land) ?? ""}" fill="#ececec" stroke="#7a7a7a" stroke-width=".8"/>`;
  // A second named route is drawn wide and gray, so that two routes can be told apart on paper.
  const named = (spec.lines ?? []).filter((l) => l.name), style = (l) => (named.indexOf(l) > 0 ? 'stroke="#8c8c8c" stroke-width="5"' : `stroke="${INK}" stroke-width="2.2"`);
  for (const l of [...(spec.lines ?? [])].reverse()) out += `<path d="${curve(l.path.map(([a, b]) => at(a, b)))}" fill="none" ${style(l)}/>`;
  for (const l of spec.dashes ?? []) out += `<path d="${curve(l.path.map(([a, b]) => at(a, b)))}" fill="none" stroke="${INK}" stroke-width="2.2" stroke-dasharray="6 5"/>`;
  if (spec.winds) for (const [from, to, label, up] of [[[57, 4], [70, 13], "Summer winds", 1], [[90, 17], [81, 9], "Winter winds", 0]]) { const a = at(...from), b = at(...to); out += `<path d="M${a.map((v) => v.toFixed(1))}L${b.map((v) => v.toFixed(1))}" stroke="${SOFT}" stroke-width="5" opacity=".55" marker-end="url(#${key}-a)"/>` + text(up ? a[0] + 4 : Math.max(a[0], b[0]) - 8, up ? a[1] + 20 : a[1] - 10, label, { size: 12.5, italic: true, halo: true }); }
  // Names of places keep off one another: each tries right, left, above and below and takes the first free spot.
  const taken = (spec.dots ?? []).map(([, a, b]) => { const [x, y] = at(a, b); return [x - 5, y - 5, x + 5, y + 5]; }), inked = [...(spec.lines ?? []), ...(spec.dashes ?? [])].flatMap((l) => l.path.slice(1).flatMap((q, i) => { const a = at(...l.path[i]), b = at(...q), k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9); return Array.from({ length: k }, (_, j) => [a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]); }));
  const hits = (b) => taken.filter((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]).length * 2 + Math.min(1.5, inked.filter(([x, y]) => x > b[0] && x < b[2] && y > b[1] && y < b[3]).length * 0.4) + (b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > h - 2 ? 8 : 0);
  let names = "";
  for (const [label, a, b, side] of spec.labels ?? []) {
    const [x, y] = at(a, b), parts = String(label).split(" "), size = 12, rows = side === "l" || parts.length < 2 ? [label] : [parts.slice(0, Math.ceil(parts.length / 2)).join(" "), parts.slice(Math.ceil(parts.length / 2)).join(" ")], wd = Math.max(...rows.map((r) => wide(r, size) + r.length)), bx = side === "l" ? [x - wd, y - 10, x, y + 4] : [x - wd / 2, y - 10, x + wd / 2, y + 4 + (rows.length - 1) * 13];
    const dx = Math.max(0, 4 - bx[0]) - Math.max(0, bx[2] - W + 4); taken.push([bx[0] + dx, bx[1], bx[2] + dx, bx[3]]);
    rows.forEach((r, i) => { names += text(x + dx, y + i * 13, r, { size, bold: true, track: 0.6, anchor: side === "l" ? "end" : "middle", halo: true }); });
  }
  for (const [label, a, b, side] of spec.dots ?? []) {
    const [x, y] = at(a, b), size = 13, wd = wide(label, size), spots = { r: [x + 8, y - 9, x + 8 + wd, y + 6, "start", x + 8, y + 4.5], l: [x - 8 - wd, y - 9, x - 8, y + 6, "end", x - 8, y + 4.5], t: [x - wd / 2, y - 22, x + wd / 2, y - 7, "middle", x, y - 9], d: [x - wd / 2, y + 7, x + wd / 2, y + 21, "middle", x, y + 19], tl: [x + 6 - wd, y - 22, x + 6, y - 7, "end", x + 6, y - 9], tr: [x - 6, y - 22, x - 6 + wd, y - 7, "start", x - 6, y - 9] };
    const order = [side ?? "r", "r", "l", "t", "d", "tl", "tr"].map((k) => spots[k]), best = order.reduce((m, o) => (hits(o) < hits(m) ? o : m), order[0]);
    taken.push(best.slice(0, 4)); out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${INK}" stroke="#fff" stroke-width="1.4"/>`; names += text(best[5], best[6], label, { size, anchor: best[4], halo: true });
  }
  out += names + `</g><rect x=".5" y=".5" width="${W - 1}" height="${(h - 1).toFixed(1)}" fill="none" stroke="${INK}"/>`;
  // The legend goes under the map, in rows.
  const items = [...(spec.fills ?? []).map(([label], i) => ({ label, mark: (x, y) => `<rect x="${x}" y="${y - 12}" width="22" height="15" fill="url(#${key}-${i})" stroke="${INK}"/>` })), ...(spec.lines ?? []).filter((l) => l.name).map((l) => ({ label: l.name, mark: (x, y) => `<path d="M${x},${y - 4}h26" ${style(l)}/>` })), ...(spec.dashes ?? []).filter((l) => l.name).map((l) => ({ label: l.name, mark: (x, y) => `<path d="M${x},${y - 4}h26" stroke="${INK}" stroke-width="2.2" stroke-dasharray="6 5"/>` }))];
  let x = 2, y = h + 24;
  for (const it of items) { const wd = 34 + wide(it.label, 13.5) + 24; if (x > 2 && x + wd > W + 20) { x = 2; y += 24; } out += it.mark(x, y) + text(x + 32, y, it.label, { size: 13.5 }); x += wd; }
  return { svg: svg(items.length ? y + 8 : h, out, name, `Map: ${name}.`), missing };
}
