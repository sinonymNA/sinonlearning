// Draws the study guides' maps in black and white, so that they come out of any printer or copier as they look on the screen: areas differ by stripes, dots and hatching, ways by solid, dashed and dotted lines, and every area has its name on it.
// Pure: land, shapes, places and sea routes come in through `tools` (scripts/apworld-guide-art.mjs).
import { geoMercator, geoNaturalEarth1, geoPath, geoContains } from "d3-geo";

const W = 600, INK = "#141414", SEA = "#e4e4e4", LAND = "#ffffff", EDGE = "#7a7a7a", WATER = "#4d4d4d";
// Each way of filling an area is a set of real lines cut to its shape, never an SVG pattern, which some printers blur: [angle, space between lines, thickness, dashes].
export const FILLS = [[[45, 7, 1.7]], [[0, 6, 2.5, "0 6"]], [[45, 8, 1.1], [-45, 8, 1.1]], [[0, 5, 1.5]], [[-45, 10, 4.6]], [[90, 7, 1.3, "5 4"]]], LINES = [[2.8, ""], [2.8, "9 5"], [4.4, "0 7.5"], [2.8, "14 4.5 1.5 4.5"]];
const hatch = ([x0, y0, x1, y1], [turn, gap, thick, dash], fill = INK) => {
  let d = ""; const n = (v) => +v.toFixed(1), snap = (v) => Math.floor(v / gap) * gap; x0 = Math.max(-9, x0 - 2); y0 = Math.max(-9, y0 - 2); x1 = Math.min(W + 9, x1 + 2); y1 += 2; const tall = y1 - y0, from = snap(x0);
  if (turn === 0) for (let y = snap(y0), i = 0; y <= y1; y += gap, i++) d += `M${n(from + (dash && (Math.round(y / gap) & 1) ? gap / 2 : 0))},${n(y)}L${n(x1)},${n(y)}`;
  else if (turn === 90) for (let x = from; x <= x1; x += gap) d += `M${n(x)},${n(snap(y0) + (Math.round(x / gap) & 1 ? 4.5 : 0))}L${n(x)},${n(y1)}`;
  else { const step = gap * Math.SQRT2; for (let c = Math.floor((turn > 0 ? x0 + y0 : x0 - y1) / step) * step; c <= (turn > 0 ? x1 + y1 : x1 - y0); c += step) { const a = turn > 0 ? c - y1 : c + y0, b = turn > 0 ? c - y0 : c + y1, l = Math.max(a, x0), r = Math.min(b, x1); if (r > l) d += `M${n(l)},${n(turn > 0 ? c - l : l - c)}L${n(r)},${n(turn > 0 ? c - r : r - c)}`; } }
  return tall > 0 ? `<path d="${d}" fill="none" stroke="${fill}" stroke-width="${thick}"${dash ? ` stroke-dasharray="${dash}"${dash.startsWith("0") ? ' stroke-linecap="round"' : ""}` : ""}/>` : "";
};
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
// How wide each letter of the map font is, in hundredths of its size (read from the font file).
const LETTERS = new Map(Object.entries({"18": "'", "23": "ijí", "24": "!(),.:;", "25": "I{}", "26": " |’", "27": "[]l", "30": "`", "33": "-", "34": "f", "35": "\"t", "40": "*", "41": "r", "42": "/–", "43": "_", "45": "\\", "47": "sz", "50": "L", "52": "?cgç", "53": "vxy", "54": "aekáãèéê", "55": "Jhnuñúü", "56": "$+0123456789<=>FP~", "57": "Soóôö", "58": "E^bdpq", "59": "TZ", "60": "BR", "61": "Y", "64": "K", "65": "AX", "66": "UV", "68": "DHN", "69": "&", "70": "#", "71": "C", "73": "G", "74": "%", "75": "Ow", "78": "Q", "83": "m", "84": "M", "87": "@", "96": "W"}).flatMap(([w, cs]) => [...cs].map((c) => [c, w / 100])));
const wide = (s, size, bold) => [...String(s)].reduce((a, c) => a + (LETTERS.get(c) ?? 0.56), 0) * size * (bold ? 1.015 : 1);
const text = (x, y, s, o = {}) => `<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" font-size="${o.size ?? 15}" font-weight="${o.weight ?? 500}"${o.italic ? ' font-style="italic"' : ""} text-anchor="${o.anchor ?? "middle"}" fill="${o.fill ?? INK}"${o.halo === false ? "" : ` stroke="${o.halo ?? "#fff"}" stroke-width="${o.thick ?? 3.6}" stroke-linejoin="round" paint-order="stroke"`}${o.track ? ` letter-spacing="${o.track}"` : ""}>${esc(s)}</text>`;
const curve = (pts) => { let d = `M${pts[0].map((v) => v.toFixed(1))}`; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2, k = 1 / 6; d += `C${(p1[0] + (p2[0] - p0[0]) * k).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) * k).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) * k).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) * k).toFixed(1)} ${p2.map((v) => v.toFixed(1))}`; } return d; };

// The written form: "view=lon,lat,degrees wide[,height/width]; fill=Mongol Empire@1279+France+-Corse, France:Label[@lon,lat]; dot=Baghdad; sea=Lisbon>Goa:Label; road=A>B:Label; arrow=A>B:Label; note=Indian Ocean@70,-5"
export function readMap(line) {
  const s = { view: null, fills: [], dots: [], ways: [], notes: [] };
  for (const part of line.split(";").map((x) => x.trim()).filter(Boolean)) {
    const i = part.indexOf("="), k = part.slice(0, i).trim(), v = part.slice(i + 1).trim(), spot = (t) => { const m = /^(.*?)@(-?[\d.]+),(-?[\d.]+)$/.exec(t.trim()); return m ? [m[1].trim(), [+m[2], +m[3]]] : [t.trim(), null]; };
    if (k === "view") s.view = v === "world" ? "world" : v.split(",").map(Number);
    else if (k === "fill") { const [what, name = ""] = v.split(":"), [label, at] = spot(name); s.fills.push({ what: what.split("+").map((x) => x.trim()), label, at }); }
    else if (k === "dot") { const m = /^(.*?)(?:\s*\[(l|r|t|d|tl|tr)\])?$/.exec(v), [name, at] = spot(m[1]), [real, label = real] = name.split("|").map((x) => x.trim()); s.dots.push({ name: real, label, at, side: m[2] }); }
    else if (["sea", "road", "arrow"].includes(k)) { const [what, name = ""] = v.split(":"), [label, at] = spot(name), dash = /^~/.test(what.trim()); s.ways.push({ kind: k, stops: what.trim().replace(/^~/, "").split(">").map((x) => spot(x)), label, at, dash }); }
    else if (k === "note") s.notes.push(spot(v)); else throw new Error(`a map with "${k}"`);
  }
  return s;
}
export function mapArt(spec, tools, title, key) {
  const lost = [], find = (name, at) => { const p = at ?? tools.place(name); if (!p) lost.push(name); return p; };
  let p, H; if (spec.view === "world") { H = 282; p = geoNaturalEarth1().rotate([-10, 0]).scale(W / 5.16).translate([W / 2, H * 0.575]); }
  else { const [lon, lat, deg, ratio = 0.62] = spec.view; H = Math.round(W * ratio); p = geoMercator().rotate([-lon, 0]).scale(W / ((deg * Math.PI) / 180)); const c = p([lon, lat]), t = p.translate(); p.translate([t[0] + W / 2 - c[0], t[1] + H / 2 - c[1]]); }
  p.clipExtent([[-3, -3], [W + 3, H + 3]]); const path = geoPath(p).digits(1), xy = (q) => p(q), far = spec.view === "world" || spec.view[2] > 95;
  const inside = ([x, y]) => x > 0 && x < W && y > 0 && y < H;
  let out = `<defs><clipPath id="${key}c"><rect width="${W}" height="${H}" rx="7"/></clipPath><marker id="${key}a" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4.6" markerHeight="4.6" orient="auto"><path d="M0,.4L8,4L0,7.6z" fill="${INK}"/></marker></defs><g clip-path="url(#${key}c)"><rect width="${W}" height="${H}" fill="${SEA}"/><path d="${path(far ? tools.far : tools.near) ?? ""}" fill="${LAND}" stroke="${EDGE}" stroke-width="${far ? 0.6 : 0.9}"/>`;
  const taken = [], items = [], seen = []; let names = "";
  const say = (what, b) => { for (const [w, t] of seen) if (b[0] < t[2] - 1 && b[2] > t[0] + 1 && b[1] < t[3] - 2 && b[3] > t[1] + 2) lost.push(`"${what}" lies on "${w}"`); seen.push([what, b]); };
  const shapes = spec.fills.map((f, i) => { const { shape, missing } = tools.shape(f.what); lost.push(...missing); return { ...f, shape, paint: FILLS[i % FILLS.length] }; });
  shapes.forEach((f, i) => { const d = f.shape && path(f.shape); if (!d) return; const [[x0, y0], [x1, y1]] = path.bounds(f.shape); out += `<clipPath id="${key}f${i}"><path d="${d}"/></clipPath><path d="${d}" fill="#fff"/><g clip-path="url(#${key}f${i})">${f.paint.map((h) => hatch([x0, y0, x1, y1], h)).join("")}</g><path d="${d}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`; });
  // A name that stands on stripes gets a white plate; on bare land or sea a white edge is enough.
  const over = (b) => { for (let i = 0; i <= 4; i++) for (const y of [b[1] + 2, b[3] - 2]) { const q = p.invert([b[0] + ((b[2] - b[0]) * i) / 4, y]); if (q && shapes.some((f) => f.shape && geoContains(f.shape, q))) return true; } return false; };
  const plate = (b) => `<rect x="${(b[0] - 3).toFixed(1)}" y="${(b[1] + 0.5).toFixed(1)}" width="${(b[2] - b[0] + 6).toFixed(1)}" height="${(b[3] - b[1]).toFixed(1)}" rx="3.5" fill="#fff"/>`; let plates = "";
  for (const [t, at] of spec.notes) { const [x, y] = xy(at), rows = t.split("|"); rows.forEach((r, i) => { names += text(x, y + i * 15, r, { size: 13.5, italic: true, fill: WATER, halo: SEA, track: 0.4 }); }); const w = Math.max(...rows.map((r) => wide(r, 13.5))); taken.push([x - w / 2, y - 12, x + w / 2, y + 4 + (rows.length - 1) * 15]); }
  const ink = []; let ways = "";
  for (const w of spec.ways) {
    const stops = w.stops.map(([n, at]) => find(n, at)).filter(Boolean); if (stops.length < 2) continue;
    const pts = w.kind === "sea" ? tools.sea(stops, w.stops.map(([n]) => n), lost) : stops; let line = pts.map(xy); if (w.kind === "arrow" && line.length === 2) { const [a, b] = line, dx = b[0] - a[0], dy = b[1] - a[1]; line = [a, [(a[0] + b[0]) / 2 + dy * 0.14, (a[1] + b[1]) / 2 - dx * 0.14], b]; }
    const d = curve(line), named = spec.ways.filter((x) => x.kind !== "arrow" && x.label), i = Math.max(0, spec.ways.slice(0, spec.ways.indexOf(w) + 1).filter((x) => named.includes(x)).length - 1), [thick, dashes] = w.kind === "arrow" ? [3, ""] : LINES[(i + (named[0]?.dash ? 1 : 0)) % LINES.length], tone = INK, dash = dashes ? ` stroke-dasharray="${dashes}"` : "";
    ways += `<path d="${d}" fill="none" stroke="#fff" stroke-width="${thick + 4.5}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${INK}" stroke-width="${thick}"${dash} stroke-linecap="${dashes && !dashes.startsWith("0") ? "butt" : "round"}"${w.kind === "arrow" ? ` marker-end="url(#${key}a)"` : ""}/>`;
    line.slice(1).forEach((b, j) => { const a = line[j], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9) || 1; for (let k = 0; k < n; k++) ink.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
    if (w.label) { if (w.at) { const [x, y] = xy(w.at); names += text(x, y, w.label, { size: 13.5, weight: 650, fill: tone }); const half = wide(w.label, 13.5, true) / 2; taken.push([x - half, y - 12, x + half, y + 4]); if (x - half < 0 || x + half > W || y < 12 || y > H - 3) lost.push(`${w.label} (its name leaves the map)`); } else items.push({ label: w.label, thick, dash }); }
  }
  const hits = (b) => taken.filter((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]).length * 3 + Math.min(2, ink.filter(([x, y]) => x > b[0] && x < b[2] && y > b[1] && y < b[3]).length * 0.4) + (b[0] < 4 || b[2] > W - 4 || b[1] < 4 || b[3] > H - 4 ? 9 : 0);
  const dots = spec.dots.map((d) => ({ ...d, q: find(d.name, d.at) })).filter((d) => d.q).map((d) => ({ ...d, xy: xy(d.q) })); for (const d of dots) { if (!inside(d.xy)) lost.push(`${d.name} (off the map)`); taken.push([d.xy[0] - 5, d.xy[1] - 5, d.xy[0] + 5, d.xy[1] + 5]); }
  let marks = "";
  for (const d of dots) {
    const [x, y] = d.xy, size = 14, w = wide(d.label, size), s = { r: [x + 8, y - 9, x + 9 + w, y + 6, "start", x + 8, y + 5], l: [x - 9 - w, y - 9, x - 8, y + 6, "end", x - 8, y + 5], t: [x - w / 2, y - 23, x + w / 2, y - 7, "middle", x, y - 10], d: [x - w / 2, y + 7, x + w / 2, y + 22, "middle", x, y + 20], tl: [x + 6 - w, y - 23, x + 6, y - 7, "end", x + 6, y - 10], tr: [x - 6, y - 23, x - 6 + w, y - 7, "start", x - 6, y - 10] };
    const order = [d.side ?? "r", "r", "l", "t", "d", "tl", "tr"].map((k) => s[k]), best = d.side ? s[d.side] : order.reduce((m, o) => (hits(o) < hits(m) ? o : m), order[0]); taken.push(best.slice(0, 4)); say(d.label, best.slice(0, 4)); if (inside([x, y]) && (best[0] < 0 || best[2] > W || best[1] < -3 || best[3] > H)) lost.push(`${d.label} (its name leaves the map)`);
    if (over(best)) plates += plate(best); marks += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="${INK}" stroke="#fff" stroke-width="1.6"/>`; names += text(best[5], best[6], d.label, { size, anchor: best[4] });
  }
  // The name of an area goes to the roomiest place inside it.
  for (const f of shapes) {
    if (!f.label || !f.shape) continue; const size = 15.5, parts = f.label.split(" "), rows = f.label.includes("|") ? f.label.split("|") : [f.label], two = !f.label.includes("|") && parts.length > 1 ? [parts.slice(0, Math.ceil(parts.length / 2)).join(" "), parts.slice(Math.ceil(parts.length / 2)).join(" ")] : null;
    const set = (r, [x, y]) => { const w = Math.max(...r.map((t) => wide(t, size, true))), h = r.length * 16; return [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; }; let best = null;
    if (f.at) best = { r: rows, c: xy(f.at), free: false };
    else { const grid = []; const step = 13; for (let y = 14; y < H - 8; y += step) for (let x = 14; x < W - 8; x += step) { const q = p.invert([x, y]); if (q && geoContains(f.shape, q)) grid.push([x, y]); } const has = new Set(grid.map(([x, y]) => `${Math.round((x - 14) / step)},${Math.round((y - 14) / step)}`)), on = (x, y) => has.has(`${Math.round((x - 14) / step)},${Math.round((y - 14) / step)}`);
      const mid = grid.reduce((a, g) => [a[0] + g[0] / grid.length, a[1] + g[1] / grid.length], [0, 0]);
      for (const r of [rows, two].filter(Boolean)) for (const c of grid) { const b = set(r, c); let ok = 0, n = 0; for (let x = b[0]; x <= b[2] + 1; x += step) for (const y of [b[1] + 3, (b[1] + b[3]) / 2, b[3] - 3]) { n++; if (on(x, y)) ok++; } const cost = hits(b) * 2 + (1 - ok / n) * 7 + Math.hypot(c[0] - mid[0], c[1] - mid[1]) / 160 + (r === two ? 0.35 : 0); if (!best || cost < best.cost) best = { r, c, cost, free: ok / n > 0.9 }; } }
    if (!best) { lost.push(`${f.label} (no land on this map)`); continue; }
    const b = set(best.r, best.c); taken.push(b); say(f.label, b); if (b[0] < 2 || b[2] > W - 2 || b[1] < 0 || b[3] > H) lost.push(`${f.label} (its name leaves the map)`); best.r.forEach((t, i) => { names += text(best.c[0], b[1] + 12.5 + i * 16, t, { size, weight: 700, fill: INK, halo: false }); }); plates += plate(b);
  }
  out += `${ways}${plates}${marks}${names}</g><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="7" fill="none" stroke="#8a8a8a"/>`;
  let x = 2, y = H + 22; for (const it of items) { const w = 38 + wide(it.label, 14) + 22; if (x > 2 && x + w > W + 16) { x = 2; y += 21; } out += `<path d="M${x},${y - 5}h28" stroke="${INK}" stroke-width="${it.thick}"${it.dash}${it.dash.includes('"0 ') ? ' stroke-linecap="round"' : ""}/>` + text(x + 36, y, it.label, { size: 14, anchor: "start", halo: false }); x += w; }
  const h = items.length ? y + 7 : H, said = [shapes.map((f) => f.label).filter(Boolean).join(", "), dots.map((d) => d.label).join(", "), spec.ways.map((w) => w.label).filter(Boolean).join(", ")].filter(Boolean).join(". ");
  return { svg: out, w: W, h, alt: `Map: ${title}. ${said}.`.replace(/\|/g, " "), lost };
}
// Bars that lie down, with the amount written at the end of each: the one to look at is solid, the others are striped.
const bars = (i, x, y, w, h, hot) => hot ? `<rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="${h}" fill="#2b2b2b"/>` : `<clipPath id="b${i}"><rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="${h}"/></clipPath><g clip-path="url(#b${i})">${hatch([x, y, x + w, y + h], [45, 6, 1.5])}</g><rect x="${x}" y="${y}" width="${w.toFixed(1)}" height="${h}" fill="none" stroke="${INK}" stroke-width="1.3"/>`;
export function barArt(rows, unit, max) {
  const size = 15.5, left = Math.min(260, Math.max(...rows.map(([l]) => wide(l, size))) + 14), right = W - 74, x = (v) => left + ((right - left) * v) / max, row = Math.min(46, Math.max(31, Math.round(236 / rows.length))), bar = Math.round(row * 0.62), H = rows.length * row + 34; let out = "";
  rows.forEach(([label, v, hot], i) => { const y = i * row + 2, mid = y + 2 + bar / 2 + 5; out += text(left - 10, mid, label, { size, anchor: "end", halo: false }) + bars(i, left, y + 2, Math.max(2, x(v) - left), bar, hot) + text(x(v) + 8, mid, v.toLocaleString("en-US"), { size, weight: 700, anchor: "start", halo: false }); });
  out += `<path d="M${left},2V${rows.length * row + 2}" stroke="${INK}" stroke-width="1.2"/>` + text(left, H - 6, unit, { size: 13.5, anchor: "start", fill: "#4d4d4d", halo: false });
  return { svg: out, w: W, h: H, alt: `Chart. ${unit}. ${rows.map(([l, v]) => `${l}: ${v.toLocaleString("en-US")}`).join("; ")}.` };
}
