// Makes the world maps and the region posters of /materials: node --no-warnings scripts/materials-maps.mjs <outDir> [world|blank|<region id>,...] [letter|a4]
// The land is lib/materials/states.mjs, the words lib/materials/mapwords.mjs, the shapes Movy's provinces (Natural Earth, public domain). Writes one PDF for each and says what it had to leave out.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
import { geoArea, geoAzimuthalEqualArea, geoNaturalEarth1, geoPath, geoContains } from "d3-geo";
import { readLands, landIds, unknown } from "../src/studio/lands.ts";
import { STATES, COLONIES, LAST, OWN } from "../lib/materials/states.mjs"; import { WORLD, REGIONS, SIDES } from "../lib/materials/mapwords.mjs";
const ROOT = path.resolve(import.meta.dirname, ".."), { chromium } = createRequire(import.meta.url)("playwright");
const lands = readLands(JSON.parse(fs.readFileSync(path.join(ROOT, "public/studio/map/lands.json"), "utf8")));
// soft enough to write on, and each with a darker edge that a black and white printer still shows
const PAINT = { rose: "#f3b6bd", sky: "#a9cdf2", gold: "#f6d57c", leaf: "#a9d8a4", teal: "#8fd3cb", plum: "#cfb9ec", peach: "#f7bf96", red: "#ee938b", gray: "#c4c8ce", ice: "#d3e3f5", lime: "#d3e08f", tan: "#dcc3a4" }, FREE = ["lime", "tan", "peach", "plum", "teal", "rose", "leaf", "sky", "gold"];
const LAND = "#efede6", SEA = "#eaf3fa", INK = "#141414", EDGE = "#4a4a4a";

// `a|b` inside braces means "or": it is hidden from the split above
const parts = (s) => s.replace(/\{[^}]*\}/g, (m) => m.replace(/\|+/g, "\u0001")).split("|").map((p) => p.replaceAll("\u0001", "||")), landOf = (s) => parts(s).flatMap(one);
const kept = new Map();
function one(part) {
  if (kept.has(part)) return kept.get(part);
  const m = /^([^:{]+)(?::([^{]+))?(?:\{(.+)\})?$/.exec(part.trim()); if (!m) throw new Error(`cannot read "${part}"`);
  const [, c, provinces, rule] = m; let ids = lands.whole.get(c.trim()); if (!ids) throw new Error(`no country called ${c}`);
  if (provinces) ids = provinces.split(",").flatMap((p) => { const n = `${p.trim()}, ${c.trim()}`; if (unknown(lands, [n]).length) { lost.add(n); return []; } return landIds(lands, [n]); });
  if (rule) { const f = new Function("x", "y", `return ${rule}`); ids = ids.filter((i) => f(...lands.all[i].center)); if (!ids.length) lost.add(`nothing fits ${part}`); }
  kept.set(part, ids); return ids;
}
const lost = new Set();

/** Everything that held land in a year: [{ name, family, ids, at, whose }]. */
export function worldIn(year) {
  const now = (snaps) => snaps.filter(([a, b]) => year >= a && year < b), who = new Map(), list = [];
  const put = (o, land) => { list.push(o); for (const i of landOf(land)) who.set(i, o); };
  for (const [c, from] of Object.entries(OWN)) if (year >= from) put({ name: { "Dem. Rep. Congo": year < 1997 && year > 1971 ? "Zaire" : "Congo (Kinshasa)", Congo: "Congo (Brazzaville)", "Central African Rep.": "Central African Republic", "Dominican Rep.": "Dominican Republic", "Eq. Guinea": "Equatorial Guinea", "Côte d'Ivoire": "Ivory Coast", "N. Cyprus": "", Benin: year < 1975 ? "Dahomey" : "Benin", "Burkina Faso": year < 1984 ? "Upper Volta" : "Burkina Faso", Tanzania: year < 1964 ? "Tanganyika" : "Tanzania", Malaysia: year < 1963 ? "Malaya" : "Malaysia" }[c] ?? c, family: "" }, c);
  const lay = (last) => { for (const [name, family, snaps] of STATES) if (LAST.includes(name) === last) for (const [, , land, lon, lat] of now(snaps)) put({ name, family, at: lon === undefined ? null : [lon, lat] }, land); }; lay(false);
  for (const [whose, family, snaps] of COLONIES) { const mine = now(snaps); if (mine.length) { const o = { name: whose, family, whose: true }; list.push(o); for (const [, , land] of mine) for (const i of landOf(land)) who.set(i, o); } }
  lay(true);
  const ids = new Map(); for (const [i, o] of who) ids.set(o, [...(ids.get(o) ?? []), i]);
  return list.filter((o) => ids.has(o)).map((o) => ({ ...o, ids: ids.get(o).sort((a, b) => a - b) }));
}
// Two lands that touch, in any year drawn, never share a colour, and a land keeps its colour through the whole set.
const colour = new Map();
function dress(years) {
  const near = new Map(), fixed = new Map(), add = (a, b) => near.set(a, (near.get(a) ?? new Set()).add(b));
  for (const y of years) {
    const w = worldIn(y), of = new Map(w.flatMap((o) => o.ids.map((i) => [i, o]))); w.forEach((o) => { if (o.family) fixed.set(o.name, o.family); });
    const boxes = w.map((o) => o.ids.map((i) => lands.all[i].box));
    w.forEach((a, m) => w.forEach((b, n) => { if (m < n && boxes[m].some((p) => boxes[n].some((q) => p[0] < q[2] + 1.5 && p[2] > q[0] - 1.5 && p[1] < q[3] + 1.5 && p[3] > q[1] - 1.5))) { add(a.name, b.name); add(b.name, a.name); } })); void of;
  }
  for (const y of years) for (const o of worldIn(y)) if (!colour.has(o.name)) { const used = [...(near.get(o.name) ?? [])].map((n) => fixed.get(n) ?? colour.get(n)); colour.set(o.name, o.family || (FREE.map((f) => [f, used.filter((u) => u === f).length]).sort((a, b) => a[1] - b[1])[0][0])); }
}
// a ring that runs the wrong way round would paint the whole globe except itself
const right = (c) => (geoArea({ type: "Polygon", coordinates: c }) > 2 * Math.PI ? c.map((r) => [...r].reverse()) : c);
const geo = (ids) => { const s = lands.shapeOf([...ids].sort((a, b) => a - b)); return s.fill.length ? { type: "MultiPolygon", coordinates: s.fill.map((p) => right(p.map((r) => r.pts))) } : null; };
const ALL = [geo(lands.all.filter((l) => l.country !== "Antarctica").map((l) => l.i))];
const thin = (d, gap) => !d ? "" : d.replace(/M([\d.,-]+)((?:L[\d.,-]+)*)(Z?)/g, (m, a, rest, z) => { let last = a.split(",").map(Number), out = `M${a}`, n = 1; const pts = rest.split("L").slice(1); pts.forEach((q, i) => { const c = q.split(",").map(Number); if (i === pts.length - 1 || Math.hypot(c[0] - last[0], c[1] - last[1]) >= gap) { out += `L${q}`; last = c; n++; } }); return n < 3 && z ? "" : out + z; });
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const wide = (s, size) => [...s].reduce((n, c) => n + (/[MWmw]/.test(c) ? 0.86 : /[iljtfrI .,’()–-]/.test(c) ? 0.34 : /[A-Z]/.test(c) ? 0.68 : 0.56), 0) * size;

/** One map as SVG. Units are millimetres times four, so type sizes stay easy to think about. */
function draw({ w, h, box, year, sides, blank, key }) {
  const W = w * 4, H = h * 4; let p;
  if (box) { const [a, b, c, d] = box, mid = [(a + b) / 2, (c + d) / 2]; p = geoAzimuthalEqualArea().rotate([-mid[0], -mid[1]]); const pts = []; for (let i = 0; i <= 12; i++) { const x = a + ((b - a) * i) / 12, y = c + ((d - c) * i) / 12; pts.push([x, c], [x, d], [a, y], [b, y]); } p.fitExtent([[0, 0], [W, H]], { type: "MultiPoint", coordinates: pts }); }
  else p = geoNaturalEarth1().rotate([-11, 0]).fitExtent([[-W * 0.025, -H * 0.02], [W * 1.025, H * 1.14]], { type: "Sphere" });
  p.clipExtent([[-4, -4], [W + 4, H + 4]]).precision(0.3); const path = geoPath(p).digits(1), gap = 0.9, d = (g) => thin(g && path(g), gap);
  const world = worldIn(year), units = sides?.groups ? sides.groups.map(([name, family, land]) => ({ name, family, ids: [...new Set(parts(land).flatMap((x) => (x.startsWith("@") ? world.find((o) => o.name === x.slice(1))?.ids ?? (lost.add(`${year}: nobody called ${x}`), []) : one(x))))] })) : world;
  let out = `<rect width="${W}" height="${H}" fill="${blank ? "#fff" : SEA}"/>`, text = "";
  if (!box) out += `<path d="${d({ type: "Sphere" })}" fill="${blank ? "#fff" : SEA}"/>`;
  out += `<path d="${ALL.map(d).join("")}" fill="${blank ? "#fff" : LAND}" stroke="${blank ? "#555" : "#9a9a92"}" stroke-width=".9"/>`;
  const drawn = units.map((o) => { const g = geo(o.ids); return { ...o, g, d: d(g) }; }).filter((o) => o.d);
  for (const o of drawn) out += `<path d="${o.d}" fill="${blank ? "#fff" : PAINT[sides ? o.family : colour.get(o.name)]}" stroke="${EDGE}" stroke-width="${box ? 1.5 : 1.1}" stroke-linejoin="round"/>`;
  if (sides) for (const o of world) { const g = geo(o.ids); out += `<path d="${d(g)}" fill="none" stroke="${EDGE}" stroke-width="${box ? 1.2 : 0.6}"/>`; }
  // hatching for land that two countries claim
  if (!blank) for (const o of drawn) if ((year > 1946 && /Kashmir|West Bank/.test(o.name))) out += `<clipPath id="${key}h${o.ids[0]}"><path d="${o.d}"/></clipPath><g clip-path="url(#${key}h${o.ids[0]})"><path d="${Array.from({ length: 260 }, (_, i) => `M${i * 9 - 1100},${H}l${H},-${H}`).join("")}" stroke="#777" stroke-width="1.3"/></g>`;
  if (blank) return { svg: `<svg viewBox="0 0 ${W} ${H}" width="${w}mm" height="${h}mm">${out}</svg>`, names: [] };
  // who owns each small square of the picture, so that names keep off other people's land
  const CELL = 4, GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL), grid = new Int16Array(GW * GH); // 0 sea, 1 land without a name, 2+ the lands
  const fill = (path, v) => { const rings = path.split("M").slice(1).map((r) => r.replace("Z", "").split("L").map((q) => q.split(",").map(Number))); for (let gy = 0; gy < GH; gy++) { const y = (gy + 0.5) * CELL, xs = []; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[i], [bx, by] = r[j]; if (ay > y !== by > y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let gx = Math.max(0, Math.ceil(xs[i] / CELL - 0.5)); gx < GW && (gx + 0.5) * CELL < xs[i + 1]; gx++) grid[gy * GW + gx] = v; } };
  ALL.forEach((g) => fill(d(g), 1)); const mine = new Map(); (sides?.names || sides?.labels ? world : units).forEach((o, i) => { mine.set(o.name, i + 2); fill(d(geo(o.ids)), i + 2); });
  const under = (b, me) => { let own = 0, other = 0, n = 0; for (let gy = Math.max(0, Math.floor((b[1] + 1) / CELL)); gy < Math.min(GH, (b[3] - 1) / CELL); gy++) for (let gx = Math.max(0, Math.floor(b[0] / CELL)); gx < Math.min(GW, b[2] / CELL); gx++) { n++; const v = grid[gy * GW + gx]; if (v === me) own++; else if (v > 1) other++; } return [own / n, other / n]; };
  // names: at the place asked for or the widest spot; beside the land with a thin line when they don't fit; left out when the land is too small to see
  const taken = [], free = (b) => b[0] > 3 && b[2] < W - 3 && b[1] > 3 && b[3] < H - 3 && !taken.some((t) => b[0] < t[2] + 2 && b[2] > t[0] - 2 && b[1] < t[3] + 1 && b[3] > t[1] - 1), big = box ? 25 : 17, small = box ? 14.5 : 11.5, skipped = [];
  const items = [];
  const add = (name, at, area, o) => { if (!box || (at[0] > box[0] - 1 && at[0] < box[1] + 1 && at[1] > box[2] - 1 && at[1] < box[3] + 1)) items.push({ name, at, area, o }); };
  if (sides?.labels) for (const [t, x, y] of sides.labels) add(t, [x, y], 1e9 - items.length, null);
  else for (const o of sides?.names ? world : drawn) {
    const g = geo(o.ids); if (!g) continue;
    if (o.whose) { // each separate piece of an empire over the sea is named after its ruler
      const pieces = g.coordinates.map((c) => { const q = { type: "Polygon", coordinates: c }; return { q, area: path.area(q), at: null }; }).filter((x) => x.area > (box ? 260 : 420)).sort((a, b) => b.area - a.area); const near = [];
      for (const x of pieces) { const c = path.centroid(x.q); if (near.some((n) => Math.hypot(n[0] - c[0], n[1] - c[1]) < (box ? 130 : 105))) continue; near.push(c); const s = lands.shapeOf(o.ids), heart = s.hearts.find((h) => { const k = p(h); return k && k[0] > 30 && k[0] < W - 30 && k[1] > 12 && k[1] < H - 12 && geoContains(x.q, h); }); add(o.name, heart ?? p.invert(c), x.area, { ...o, g: x.q }); }
    } else { const area = path.area(g), hearts = lands.shapeOf(o.ids).hearts.filter((q) => { const c = p(q); return c && c[0] > 8 && c[0] < W - 8 && c[1] > 8 && c[1] < H - 8; }); if (box && !hearts.length && !o.at) continue; const at = o.at && (() => { const c = p(o.at); return c && c[0] > 8 && c[0] < W - 8 && c[1] > 8 && c[1] < H - 8; })() ? o.at : hearts[0] ?? p.invert(path.centroid(g)); add(o.name, at, area, { ...o, g }); }
  }
  let lines = ""; const crossed = (c, q) => { for (let k = 1; k < 9; k++) { const x = c[0] + ((q[0] - c[0]) * k) / 9, y = c[1] + ((q[1] - c[1]) * k) / 9; if (taken.some((t) => x > t[0] && x < t[2] && y > t[1] && y < t[3])) return true; } return false; };
  for (const it of items.sort((a, b) => b.area - a.area)) {
    if (!it.name) continue; if (it.area < (box ? 110 : 150) && !it.o?.at) { skipped.push(it.name); continue; }
    const c = p(it.at); if (!c || Number.isNaN(c[0])) continue; const rows0 = [it.name], words = it.name.split(" "); let best = null;
    const splits = [rows0]; if (words.length > 1) for (let k = 1; k < words.length; k++) splits.push([words.slice(0, k).join(" "), words.slice(k).join(" ")]); if (words.length > 5) splits.push([words.slice(0, 3).join(" "), words.slice(3, 6).join(" "), words.slice(6).join(" ")], [words.slice(0, 2).join(" "), words.slice(2, 5).join(" "), words.slice(5).join(" ")]);
    splits.sort((a, b) => a.length - b.length || Math.max(...a.map((x) => x.length)) - Math.max(...b.map((x) => x.length)));
    const top = Math.min(big, Math.max(small, Math.sqrt(it.area) * (box ? 0.13 : 0.16))), me = it.o ? mine.get(it.name) : 0, inside = (b) => { if (!it.o) return true; const [own, other] = under(b, me); return own > (box ? 0.8 : 0.72) && other < 0.1; };
    const boxAt = (rows, size, x, y) => { const ww = Math.max(...rows.map((r) => wide(r, size))) / 2, hh = (rows.length * size * 1.08) / 2; return [x - ww, y - hh, x + ww, y + hh]; };
    for (const size of [top, top * 0.86, small]) { for (const rows of splits) { for (const [dx, dy] of [[0, 0], [0, -10], [0, 10], [-14, 0], [14, 0], [0, -22], [0, 22], [-26, 0], [26, 0]]) { const b = boxAt(rows, size, c[0] + dx, c[1] + dy); if (free(b) && inside(b)) { best = { rows, size, b }; break; } } if (best) break; } if (best) break; }
    if (!best && (!it.o || (it.at === it.o.at && it.area > 1100))) for (const rows of splits) { const b = boxAt(rows, small, ...c); if (free(b)) { best = { rows, size: small, b }; break; } }
    if (!best && (box || it.area > 150)) { let least = box || /^(Haiti|Liberia|Aztec|Ottoman)/.test(it.name) ? 0.55 : 0.19; for (const far of box ? [20, 32, 46, 62, 82, 105, 130] : [15, 24, 36, 50, 68, 90]) for (const rows of splits.slice(0, 3)) for (let k = 0; k < 24; k++) { const t = (k * Math.PI) / 12, half = boxAt(rows, small, 0, 0), x = c[0] + Math.cos(t) * (far + half[2] * Math.abs(Math.cos(t))), y = c[1] + Math.sin(t) * (far + half[3] * Math.abs(Math.sin(t)) * 0.6), b = boxAt(rows, small, x, y); if (!free(b) || crossed(c, [x, y])) continue; const cost = under(b, me)[1] + far / (box ? 330 : 260) + (rows.length - 1) * 0.03; if (cost < least) { least = cost; best = { rows, size: small, b, from: c }; } } }
    if (!best) { skipped.push(it.name); continue; }
    taken.push(best.b); const [x0, y0, x1, y1] = best.b, x = (x0 + x1) / 2;
    if (best.from) { const ex = Math.max(x0, Math.min(x1, c[0])), ey = Math.max(y0, Math.min(y1, c[1])); if (Math.hypot(ex - c[0], ey - c[1]) > 7) lines += `<path d="M${c.map((v) => v.toFixed(1))}L${ex.toFixed(1)},${ey.toFixed(1)}" stroke="${INK}" stroke-width="1.3"/><circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="2.6" fill="${INK}"/>`; }
    best.rows.forEach((r, i) => { text += `<text x="${x.toFixed(1)}" y="${(y0 + best.size * (0.84 + i * 1.08)).toFixed(1)}" font-size="${best.size.toFixed(1)}">${esc(r)}</text>`; });
  }
  return { svg: `<svg viewBox="0 0 ${W} ${H}" width="${w}mm" height="${h}mm">${out}${lines}<g font-family="Google Sans" font-weight="700" text-anchor="middle" fill="${INK}" stroke="#fff" stroke-width="3.4" stroke-linejoin="round" paint-order="stroke" stroke-opacity=".82">${text}</g></svg>`, names: drawn.map((o) => o.name), skipped, units: drawn };
}

const PAGE = { letter: ["11in", "8.5in"], a4: ["297mm", "210mm"] };
const css = (size) => `@page{size:${PAGE[size].join(" ")};margin:0}*{box-sizing:border-box}body{margin:0;font:15px/1.32 "Google Sans";color:${INK};-webkit-print-color-adjust:exact}
.s{width:${PAGE[size][0]};height:${PAGE[size][1]};break-after:page;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}.in{width:262mm;height:194mm;display:flex;flex-direction:column}
.top{display:flex;align-items:flex-end;gap:7mm;height:21mm}.yr{font-size:69px;line-height:.86;font-weight:700;letter-spacing:-.045em}.top h1{font-size:29px;line-height:1.02;margin:0;letter-spacing:-.02em;flex:1}.top small{font-size:15px;color:#555;text-align:right;line-height:1.2}
svg{display:block;margin-top:3mm;border-radius:2.5mm}.say{display:grid;grid-template-columns:repeat(3,1fr);gap:7mm;margin-top:3.4mm;font-size:16.5px;line-height:1.27}.say p{margin:0;text-wrap:pretty}
.side{display:grid;grid-template-columns:172mm 1fr;gap:8mm;align-items:center}.side .say{grid-template-columns:1fr;gap:8mm;font-size:21px;line-height:1.25;margin:0}.line{margin-top:auto;height:12.5mm;flex:none;position:relative}.line i{position:absolute;left:0;right:0;top:3mm;height:1.6mm;background:#141414}.line span{position:absolute;top:0;transform:translateX(-50%);font-size:13px;font-weight:600;color:#666;text-align:center;line-height:1}.line span:before{content:"";display:block;width:4mm;height:4mm;border-radius:50%;background:#fff;border:.8mm solid #141414;margin:1.8mm auto 1.6mm}.line .now{color:#141414;font-size:15px;font-weight:700}.line .now:before{background:#c2410c;border-color:#c2410c}
.legend{display:flex;flex-wrap:wrap;gap:1.2mm 6mm;margin-top:2.4mm;font-size:14px;font-weight:600}.legend b{display:inline-block;width:5mm;height:3.6mm;border:.3mm solid #4a4a4a;margin-right:1.6mm;vertical-align:-.4mm}
.foot{margin-top:auto;font-size:11px;color:#666}.cov{justify-content:center;align-items:center;text-align:center}.cov h1{font-size:84px;letter-spacing:-.045em;line-height:.95;margin:0 0 5mm}.cov h2{font-size:30px;font-weight:500;margin:0;max-width:210mm;line-height:1.15;text-wrap:balance}.cov ol{text-align:left;font-size:17px;margin:9mm 0 0;padding-left:6mm}.cov li{margin:1.4mm 0}.cov .line{width:100%}
.do{display:grid;grid-template-columns:1fr 2.2fr;gap:8mm;margin-top:3mm;font-size:14.5px;line-height:1.3}.do p{margin:0 0 1mm}.do ul{columns:4;margin:0;padding:0;list-style:none}.do li:before{content:"☐ "}.name{font-size:14px;color:#333}`;
const strip = (sheets, at) => `<div class="line"><i></i>${sheets.map(([y], i) => `<span class="${i === at ? "now" : ""}" style="left:${((i + 0.5) / sheets.length) * 100}%">${y}</span>`).join("")}</div>`;
const legend = (s) => (s?.groups ? `<div class="legend">${s.groups.map(([n, f]) => `<span><b style="background:${PAINT[f]}"></b>${n}</span>`).join("")}</div>` : "");
const FOOT = "Borders are rough and made from the provinces of today. Pale land belonged to people and states that aren’t named here. It was not empty.";

async function main() {
  const [OUT, which = "", size = "letter"] = process.argv.slice(2), want = which.split(",").filter(Boolean), on = (id) => !want.length || want.includes(id); fs.mkdirSync(OUT, { recursive: true });
  dress([...new Set([...WORLD.map((x) => x[0]), ...REGIONS.flatMap((r) => r.sheets.map((s) => s[0]))])]);
  const pages = {}, say = (l) => `<div class="say">${l.map((t) => `<p>${esc(t)}</p>`).join("")}</div>`;
  if (on("world")) pages.world = WORLD.map(([y, head, l]) => { const s = SIDES[`world${y}`], m = draw({ w: 262, h: s ? 128 : 136, year: y, sides: s, key: `w${y}` }); console.log(y, "left out:", m.skipped.join(", ")); return `<div class="s"><div class="in"><div class="top"><div class="yr">${y}</div><h1>${esc(head)}</h1><small>The world<br>AP World History</small></div>${m.svg}${legend(s)}${say(l)}<div class="foot">${{ 1942: "Pale lands were neutral, or ruled by the part of France that had stopped fighting. Borders are rough.", 1965: "Pale countries were in none of these groups. Borders are rough.", 2001: "Pale countries were in none of these groups. Morocco was the one African country outside the African Union." }[y] ?? FOOT}</div></div></div>`; });
  if (on("blank")) pages.blank = WORLD.map(([y, head]) => { const s = SIDES[`world${y}`], full = draw({ w: 262, h: 128, year: y, sides: s, key: "x" }), m = draw({ w: 262, h: 128, year: y, sides: s, blank: true, key: `b${y}` }), names = s ? s.labels.map((x) => x[0]) : full.units.filter((o) => !full.skipped.includes(o.name)).sort((a, b) => geoSize(b) - geoSize(a)).slice(0, 12).map((o) => (o.whose ? `${o.name} colonies` : o.name));
    return `<div class="s"><div class="in"><div class="top"><div class="yr">${y}</div><h1>${esc(head)}</h1><small class="name">Name ______________________<br><br>Date ______________</small></div>${m.svg}<div class="do"><div><p><strong>1.</strong> Find and label these.</p><p><strong>2.</strong> Color each one and check it off.</p><p><strong>3.</strong> On the back: which one had the most power, and how do you know?</p></div><ul>${names.sort((a, b) => a.localeCompare(b)).map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div></div></div>`; });
  for (const r of REGIONS) if (on(r.id)) {
    const cover = `<div class="s"><div class="in cov"><h1>${r.name}</h1><h2>${esc(r.ask)}</h2><ol><li>Tape the sheets side by side in order.</li><li>Pick one empire or country and follow its color from sheet to sheet.</li><li>At each new sheet, ask what changed, what stayed and why.</li></ol><p class="foot" style="margin-top:12mm">${FOOT}</p></div></div>`;
    pages[r.id] = [cover, ...r.sheets.map(([y, head, l], i) => { const s = SIDES[`${r.id}${y}`], m = draw({ w: 262, h: r.tall ? 156 : s ? 125 : 132, ...(r.tall ? { w: r.tall } : {}), box: r.box, year: y, sides: s, key: `${r.id}${y}` }); console.log(r.id, y, "left out:", m.skipped.join(", ")); return `<div class="s"><div class="in"><div class="top"><div class="yr">${y}</div><h1>${esc(head)}</h1><small>${r.name}<br>${i + 1} of ${r.sheets.length}</small></div>${r.tall ? `<div class="side" style="grid-template-columns:${r.tall}mm 1fr">${m.svg}${say(l)}</div>` : `${m.svg}${legend(s)}${say(l)}`}${strip(r.sheets, i)}</div></div>`; })];
  }
  if (lost.size) console.log("NOT FOUND:", [...lost].join("; "));
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
  for (const [id, list] of Object.entries(pages)) { const p = await b.newPage(); await p.setContent(`<!doctype html><meta charset="utf8"><style>${css(size)}</style>${list.join("")}`); await p.evaluate(() => document.fonts.ready);
    const over = await p.evaluate(() => [...document.querySelectorAll(".in")].flatMap((e, i) => ( [...e.querySelectorAll(".say,.foot,.line,.legend")].some((x, k, a) => k && x.getBoundingClientRect().top < a[k - 1].getBoundingClientRect().bottom - 1) ? [i + 1] : []))); if (over.length) console.log(id, "TOO TALL on", over.join());
    const f = path.join(OUT, `${id}${size === "a4" ? "-a4" : ""}.pdf`); await p.pdf({ path: f, preferCSSPageSize: true, printBackground: true }); console.log(f, list.length, "pages", Math.round(fs.statSync(f).size / 1000), "KB"); await p.close(); }
  await b.close();
}
const geoSize = (o) => o.ids.reduce((n, i) => { const b = lands.all[i].box; return n + Math.min(60, b[2] - b[0]) * (b[3] - b[1]) * Math.cos((((b[1] + b[3]) / 2) * Math.PI) / 180); }, 0);
if (process.argv[1] === import.meta.filename) await main();
