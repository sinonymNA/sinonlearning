// The graphs and tables of the questions, in black, white and gray for a copier. Every one is made from a line of words, never drawn by hand.
const X = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"), f = (v) => +v.toFixed(1);
const t = (x, y, s, o = {}) => s === "" ? "" : `<text x="${f(x)}" y="${f(y)}" font-size="${o.z ?? 10.5}" font-weight="${o.b ? 700 : 400}" text-anchor="${o.a ?? "start"}" fill="${o.c ?? "#111"}" stroke="none">${X(s)}</text>`;
const ln = (a, b, c, d, o = "") => `<line x1="${f(a)}" y1="${f(b)}" x2="${f(c)}" y2="${f(d)}" stroke="#111" stroke-width="1.6" ${o}/>`, dash = 'stroke-dasharray="5 4"', thin = 'stroke="#bbb" stroke-width=".7"';
const path = (d, o = "") => `<path d="${d}" fill="none" stroke="#111" stroke-width="1.8" ${o}/>`, dot = (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="3" fill="#111"/>`;
const arrow = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), p = (s) => `${f(x2 - 6 * Math.cos(a + s))} ${f(y2 - 6 * Math.sin(a + s))}`; return `<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}M${p(0.5)}L${f(x2)} ${f(y2)}L${p(-0.5)}" fill="none" stroke="#111" stroke-width="1.2"/>`; };
const spot = (x, y, l) => `<circle cx="${f(x)}" cy="${f(y)}" r="8" fill="#fff" stroke="#111" stroke-width="1.2"/>${t(x, y + 3.7, l, { a: "middle", b: 1, z: 10.5 })}`;
const svg = (w, h, body, alt) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${X(alt).replace(/"/g, "&quot;")}" font-family="AP Sans, system-ui, sans-serif">${body}</svg>`;
const axes = (y, x, w = 240, h = 172) => ln(30, 14, 30, h - 22) + ln(30, h - 22, w - 6, h - 22) + t(4, 10, y, { b: 1, z: 9.5 }) + t(w - 6, h - 8, x, { a: "end", b: 1, z: 9.5 });
const cut = (list) => list.split(/\s*,\s*/);

const KINDS = {
  // supply and demand without numbers. D2, S2: left or right. law: ceiling, floor, highceiling, lowfloor
  sd(o) {
    const move = { left: -38, right: 38 }, D = (s) => [54 + s, 30, 202 + s, 134], S = (s) => [54 + s, 134, 202 + s, 30], k = 104 / 148, meet = (d, s) => { const x = (104 / k + 54 + d + 54 + s) / 2; return [x, 30 + k * (x - 54 - d)]; };
    const d2 = move[o.D2] ?? 0, s2 = move[o.S2] ?? 0, name = o.names === "no" ? ["", ""] : ["D", "S"]; let b = axes("Price", o.x ?? "Quantity") + ln(...D(0)) + ln(...S(0));
    const e1 = meet(0, 0), e2 = meet(d2, s2);
    if (!d2) b += t(206, 138, name[0], { b: 1 }); else b += t(d2 > 0 ? 176 : 206, d2 > 0 ? 143 : 138, name[0] && "D1", { b: 1 }) + ln(...D(d2), dash) + t(202 + d2 - (d2 > 0 ? 22 : -4), 138 + (d2 > 0 ? -18 : 4), name[0] && "D2", { b: 1 }) + arrow(d2 > 0 ? 82 : 78, 46, d2 > 0 ? 108 : 50, 46);
    if (!s2) b += t(206, 32, name[1], { b: 1 }); else b += t(s2 > 0 ? 182 : 206, s2 > 0 ? 28 : 32, name[1] && "S1", { b: 1 }) + ln(...S(s2), dash) + t(202 + s2 - (s2 > 0 ? 16 : -4), s2 > 0 ? 58 : 34, name[1] && "S2", { b: 1 }) + arrow(s2 > 0 ? 82 : 78, 120, s2 > 0 ? 108 : 50, 120);
    if (o.law) { const y = { ceiling: 108, floor: 56, highceiling: 52, lowfloor: 110 }[o.law]; b += ln(30, y, 226, y, 'stroke-dasharray="2 3"') + t(128, y > 82 ? y + 11 : y - 5, /ceil/.test(o.law) ? "Price ceiling" : "Price floor", { a: "middle", z: 9.5, b: 1 }); }
    if (!o.spots) b += dot(...e1) + (d2 || s2 ? dot(...e2) : ""); else b += "";
    return { w: 240, h: 172, b, at: { eq: e1, eq2: e2, surplus: [128, 47], shortage: [128, 119], highprice: [72, 44], d: [184, 121], s: [184, 43], left: [66, 82], right: [196, 82], low: [76, 119] }, alt: `A supply and demand graph${d2 ? `. Demand moves ${o.D2}` : ""}${s2 ? `. Supply moves ${o.S2}` : ""}${o.law ? ` with a ${o.law.replace("high", "high ").replace("low", "low ").replace("ceiling", "price ceiling").replace("floor", "price floor")}` : ""}` };
  },
  // the donut market with numbers, or any other five prices. line=price:label
  grid(o) {
    const P = (o.prices ? cut(o.prices) : [1, 2, 3, 4, 5]).map(Number), D = o.D === "no" ? null : (o.D ? cut(o.D) : [50, 40, 30, 20, 10]).map(Number), S = o.S === "no" ? null : (o.S ? cut(o.S) : [10, 20, 30, 40, 50]).map(Number), top = Math.max(...(D ?? []), ...(S ?? [])), step = top / 5, x = (q) => 34 + (q / top) * 184, y = (p) => 150 - ((p - P[0] + (P[1] - P[0])) / (P.at(-1) - P[0] + (P[1] - P[0]))) * 126;
    let b = t(4, 11, o.title ?? "Price of a donut", { b: 1, z: 9.5 }) + t(236, 170, o.x ?? "Donuts each day", { a: "end", b: 1, z: 9.5 });
    for (const p of P) b += `<line x1="34" x2="226" y1="${f(y(p))}" y2="${f(y(p))}" ${thin}/>` + t(30, y(p) + 3.5, `$${p}`, { a: "end", z: 9.5 }); for (let i = 1; i <= 5; i++) b += `<line x1="${f(x(i * step))}" x2="${f(x(i * step))}" y1="20" y2="150" ${thin}/>` + t(x(i * step), 161, String(+(i * step).toFixed(1)), { a: "middle", z: 9.5 });
    b += ln(34, 18, 34, 150) + ln(34, 150, 228, 150); const draw = (q, l, o2 = "") => path(q.map((v, i) => `${i ? "L" : "M"}${f(x(v))} ${f(y(P[i]))}`).join(""), o2) + t(x(q.at(l === "D" || l === "D1" || l === "D2" ? 0 : -1)) + 5, y(P.at(l[0] === "D" ? 0 : -1)) + (l[0] === "D" ? -3 : -3), l, { b: 1 });
    if (D) b += draw(D, "D"); if (S) b += draw(S, "S"); if (o.spots) b = b.replace(/<text[^>]*>[DS]<\/text>/g, ""); if (o.line) { const [p, l] = o.line.split(":"); b += ln(34, y(+p), 226, y(+p), dash) + t(37, y(+p) - 4, l, { b: 1, z: 9 }); }
    const at = {}; P.forEach((p, i) => { if (D) at[`d${p}`] = [x(D[i]), y(p)]; if (S) at[`s${p}`] = [x(S[i]), y(p)]; });
    return { w: 240, h: 174, b, at, alt: `${o.title ?? "Price of a donut"}: ${[D && `buyers want ${D.join(", ")}`, S && `sellers make ${S.join(", ")}`].filter(Boolean).join("; ")} at prices of ${P.map((p) => `$${p}`).join(", ")}` };
  },
  ppc(o) {
    const at = { on1: [84, 48], on2: [160, 92], in: [88, 104], out: [186, 46], endy: [30, 34], endx: [186, 150], in2: [66, 122] }, curve = "M30 34C104 36 182 76 186 150"; let b = axes(o.y ?? "Donuts", o.x ?? "Pizzas") + path(curve);
    if (o.shift === "out") b += path("M30 22C124 24 218 66 222 150", dash) + arrow(140, 72, 160, 58); if (o.shift === "in") b += path("M30 62C90 64 138 92 142 150", dash) + arrow(136, 70, 112, 86); if (o.shift === "x") b += path("M30 34C124 36 218 76 222 150", dash) + arrow(176, 108, 200, 104);
    for (const p of o.pts ? cut(o.pts) : []) { const [l, w] = p.split(":"), a = at[w]; b += dot(...a) + t(a[0] + 6, a[1] - 4, l, { b: 1 }); }
    return { w: 240, h: 172, b, at, alt: `A production possibilities curve for ${o.y ?? "donuts"} and ${o.x ?? "pizzas"}${o.shift ? `, and a second curve ${o.shift === "in" ? "inside" : "outside"} it` : ""}` };
  },
  cycle(o) { const at = { exp: [55, 98], peak: [84, 52], rec: [113, 82], trough: [140, 116], exp2: [172, 74], trend: [214, 62] }; return { w: 240, h: 172, b: axes("Real GDP", "Time") + `<line x1="32" y1="122" x2="226" y2="52" stroke="#777" stroke-width="1.2" stroke-dasharray="4 4"/>` + path("M34 128C52 122 62 52 84 52S120 116 140 116S168 40 200 34"), at, alt: "The business cycle: real GDP rises, falls and rises again over time" }; },
  bars(o) {
    const rows = o.list.map((r) => { const i = r.lastIndexOf(":"); return [r.slice(0, i).trim(), +r.slice(i + 1).replace(/[$,%M]/g, ""), r.slice(i + 1).trim()]; }), max = Math.max(...rows.map((r) => r[1])), L = Math.min(104, Math.max(...rows.map((r) => r[0].length)) * 5.4 + 6), h = rows.length * 21 + (o.title ? 18 : 4), y0 = o.title ? 18 : 2, room = 240 - L - 46;
    return { w: 240, h, b: (o.title ? t(2, 11, o.title, { b: 1, z: 9.5 }) : "") + rows.map((r, i) => t(L - 5, y0 + i * 21 + 13, r[0], { a: "end", z: 9.8 }) + `<rect x="${L}" y="${y0 + i * 21 + 2}" width="${f(Math.max(1, (r[1] / max) * room))}" height="15" fill="#c8c8c8" stroke="#111" stroke-width="1"/>` + t(L + (r[1] / max) * room + 4, y0 + i * 21 + 13.5, r[2], { b: 1, z: 9.8 })).join(""), at: {}, alt: `${o.title ?? "Bars"}: ${rows.map((r) => `${r[0]} ${r[2]}`).join(", ")}` };
  },
  line(o) {
    const xs = cut(o.x), [lo, hi, st] = cut(o.y).map(Number), pre = o.pre ?? "", post = o.post ?? "", x = (i) => 40 + (i / (xs.length - 1)) * 168, y = (v) => 146 - ((v - lo) / (hi - lo)) * 122; let b = t(2, 11, o.title ?? "", { b: 1, z: 9.5 }), said = [];
    for (let v = lo; v <= hi + 1e-9; v += st) b += `<line x1="40" x2="212" y1="${f(y(v))}" y2="${f(y(v))}" ${thin}/>` + t(36, y(v) + 3.5, `${pre}${v.toLocaleString("en-US")}${post}`, { a: "end", z: 9 }); xs.forEach((s, i) => { b += t(x(i), 159, s, { a: "middle", z: 9 }); });
    b += ln(40, 20, 40, 146) + ln(40, 146, 214, 146); o.list.forEach((r, k) => { const [n, vs] = r.split(":"), v = cut(vs.trim()).map(Number); said.push(`${n.trim()} ${v.join(", ")}`); b += path(v.map((a, i) => `${i ? "L" : "M"}${f(x(i))} ${f(y(a))}`).join(""), k ? dash : "") + t(214, y(v.at(-1)) + 4, n.trim(), { b: 1, z: 10 }); });
    return { w: 240, h: 164, b, at: {}, alt: `${o.title ?? "A line graph"} for ${xs.join(", ")}: ${said.join("; ")}` };
  },
  flow(o) { // the names are left out where the letters stand
    const at = { households: [44, 86], businesses: [196, 86], product: [120, 24], resource: [120, 148], money: [66, 48], goods: [92, 62] }, box = (k, l) => { const [x, y] = at[k], w = 70; return `<rect x="${x - w / 2}" y="${y - 12}" width="${w}" height="24" fill="#fff" stroke="#111" stroke-width="1.4"/>${o.spots?.includes(k) ? "" : t(x, y + 3.5, l, { a: "middle", b: 1, z: 9.2 })}`; };
    return { w: 240, h: 172, b: arrow(44, 72, 84, 30) + arrow(156, 30, 196, 72) + arrow(196, 100, 156, 142) + arrow(84, 142, 44, 100) + t(38, 42, "$ spending", { a: "middle", z: 9 }) + t(202, 42, "$ sales", { a: "middle", z: 9 }) + t(202, 134, "$ wages paid", { a: "middle", z: 9 }) + t(38, 134, "$ paychecks", { a: "middle", z: 9 }) + box("households", "Households") + box("businesses", "Businesses") + box("product", "Goods market") + box("resource", "Labor market"), at, alt: "A circular flow diagram with four boxes and arrows that show money" };
  },
  stretch(o) { return { w: 240, h: 132, b: axes("Price", "", 116, 130) + ln(56, 24, 78, 100) + t(80, 34, "A", { b: 1, z: 12 }) + ln(152, 14, 152, 108) + ln(152, 108, 234, 108) + t(126, 10, "Price", { b: 1, z: 9.5 }) + ln(160, 52, 228, 76) + t(200, 44, "B", { b: 1, z: 12 }) + t(110, 122, "Quantity", { a: "end", b: 1, z: 9.5 }) + t(234, 122, "Quantity", { a: "end", b: 1, z: 9.5 }), at: {}, alt: "Two demand curves: A is steep and B is almost flat" }; },
  taxes(o) { const g = (x, d) => ln(x, 24, x, 92) + ln(x, 92, x + 62, 92) + path(d, ""); return { w: 240, h: 118, b: t(2, 10, "Percent of income paid", { b: 1, z: 9.5 }) + g(8, "M12 82L64 34") + g(90, "M94 58L146 58") + g(172, "M176 36L228 80") + t(236, 106, "Income goes up", { a: "end", z: 9 }), at: { prog: [38, 40], prop: [120, 42], reg: [208, 44] }, alt: "Three graphs of the percent of income paid: one line goes up, one is flat, one goes down" }; },
  grow(o) { const y = (v) => 150 - ((v - 1000) / 5000) * 122, A = Array.from({ length: 11 }, (_, i) => `${i ? "L" : "M"}${f(34 + i * 17)} ${f(y(1000 * 1.06 ** (i * 3)))}`).join(""); return { w: 240, h: 172, b: axes("Money", "Years") + path(A) + ln(34, 150, 204, y(1000 * (1 + 0.06 * 30)), dash) + t(208, y(1000 * 1.06 ** 30) + 4, "A", { b: 1, z: 12 }) + t(208, y(2800) + 4, "B", { b: 1, z: 12 }), at: {}, alt: "Two lines that start together. A curves up faster and faster, and B is straight" }; },
  tariff(o) { const y = (p) => 150 - (p / 5) * 122, x = (q) => 34 + (q / 60) * 184; let b = t(4, 11, "Price of a shirt", { b: 1, z: 9.5 }) + t(236, 170, "Shirts (millions)", { a: "end", b: 1, z: 9.5 }); for (let p = 1; p <= 5; p++) b += `<line x1="34" x2="226" y1="${f(y(p))}" y2="${f(y(p))}" ${thin}/>` + t(30, y(p) + 3.5, `$${p}`, { a: "end", z: 9.5 }); for (let q = 10; q <= 50; q += 10) b += `<line x1="${f(x(q))}" x2="${f(x(q))}" y1="20" y2="150" ${thin}/>` + t(x(q), 161, q, { a: "middle", z: 9.5 }); return { w: 240, h: 174, b: b + ln(34, 18, 34, 150) + ln(34, 150, 228, 150) + ln(x(10), y(5), x(50), y(1)) + ln(x(10), y(1), x(50), y(5)) + t(x(50) + 4, y(1) - 3, "D", { b: 1 }) + t(x(50) + 4, y(5) + 4, "S", { b: 1 }) + ln(34, y(2), 226, y(2), dash) + t(226, y(2) - 4, "With a tariff", { a: "end", b: 1, z: 9 }) + ln(34, y(1), 226, y(1), 'stroke-dasharray="2 3"') + t(130, y(1) + 11, "World price", { a: "middle", b: 1, z: 9 }), at: {}, alt: "American supply and demand for shirts. The world price is $1 and the price with a tariff is $2" }; },
};
export const kindsOf = Object.keys(KINDS);
/** "sd ; D2=right" as a picture. `letters` are the letters for the spots in `spots`, in that order. A table comes back as rows. */
export function figure(line, letters) {
  const [, kind, more] = /^(\w+)\s*;?\s*(.*)$/.exec(line), bits = more.split(/\s*;\s*/).map((s) => s.trim());
  if (kind === "table") { const rows = bits.map((r) => r.replace(/^\*/, "").split(/\s+\/\s+/)); return { table: { head: rows[0], rows: rows.slice(1) }, star: bits.slice(1).findIndex((r) => r[0] === "*") }; }
  if (!KINDS[kind]) throw new Error(`no picture called "${kind}"`);
  const o = { list: [] }; for (const b of bits) { const m = /^(\w+)=(.*)$/.exec(b); if (m) o[m[1]] = m[2]; else if (b.includes(":")) o.list.push(b); else if (b) o.title = b; } o.spots = o.spots ? cut(o.spots) : null;
  const d = KINDS[kind](o); let b = d.b;
  if (o.spots) o.spots.forEach((s, i) => { if (!d.at[s]) throw new Error(`${kind} has no spot "${s}"`); b += spot(...d.at[s], letters?.[i] ?? "?"); });
  return { svg: svg(d.w, d.h, b, d.alt), spots: o.spots?.length ?? 0 };
}
