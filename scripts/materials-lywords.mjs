// The "-ly words" organizer for AP World writing: words sorted by the job they do, each job drawn as its own picture.
// node scripts/materials-lywords.mjs <outDir>   writes ly-words.pdf (one letter page), ly-words-18x24.pdf and ly-words-tape.pdf
// (four letter sheets), and names any words that touch or run off the page.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
const ROOT = path.resolve(import.meta.dirname, "..");
const K = "#17181a", SOFT = "#5b5f66", W = "#ffffff", BLUE = "#1f6feb", ORANGE = "#d9480f", GREEN = "#1a7a4c", PURPLE = "#6d3fc4", GOLD = "#f2b705", PINK = "#c2255c", GRAY = "#d9dce1";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.s ?? 30}" font-weight="${o.w ?? 500}" text-anchor="${o.a ?? "start"}" fill="${o.f ?? K}">${esc(s)}</text>`;
/** A word and, under it, what it means. */
const word = (x, y, w, mean, c = K, a = "middle", s = 40) => T(x, y, w, { s, w: 800, f: c, a }) + T(x, y + 31, mean, { s: 26, f: SOFT, a });
const R = (x, y, w, h, f, r = 16, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${more}/>`;
const C = (x, y, r, f, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${more}/>`;
const P = (d, stroke, width, more = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const F = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
/** A panel: a thin frame in its color, and a tab with the question a student is asking. */
const panel = (x, y, w, h, c, ask, when) => R(x, y, w, h, "none", 34, `stroke="${c}" stroke-width="6"`) + R(x, y, w, 92, c, 34) + R(x, y + 46, w, 46, c, 0) + T(x + 32, y + 63, ask, { s: 46, w: 800, f: W }) + T(x + w - 32, y + 59, when, { s: 27, f: W, a: "end" });

function header() {
  return T(60, 188, "-ly", { s: 210, w: 800, f: ORANGE }) + T(372, 112, "Words that make you", { s: 76, w: 800 }) + T(372, 198, "sound like a historian", { s: 76, w: 800 }) +
    T(1740, 100, "Ask what you’re trying to say.", { s: 34, a: "end" }) + T(1740, 146, "Go to that picture.", { s: 34, a: "end" }) + T(1740, 194, "Then add “because.”", { s: 38, w: 800, a: "end", f: ORANGE });
}

// What changed: one ride from left to right, and the shape of the track is the meaning of the word.
function change() {
  const y = 250;
  const track = "M110 790 H330 C420 790 500 765 560 741 H610 V715 H662 V689 H714 V663 H766 C850 660 900 627 930 578 L1000 513 V440 H1070 C1100 440 1110 440 1130 505 C1150 570 1160 578 1180 505 C1190 473 1200 456 1230 452 C1300 444 1340 757 1400 770 C1470 782 1500 627 1590 611 H1690";
  const dot = (x, py) => C(x, py, 15, W, `stroke="${BLUE}" stroke-width="9"`);
  const post = (x, y0, y1) => P(`M${x} ${y0}V${y1}`, BLUE, 4, `stroke-dasharray="2 12"`);
  return panel(40, y, 1720, 650, BLUE, "What changed? How fast?", "continuity and change") +
    P(track, "#cfe0ff", 42) + P(track, BLUE, 14) +
    dot(110, 790) + word(150, 845, "initially", "at the start") +
    dot(250, 790) + post(270, 680, 772) + word(270, 625, "consistently", "stayed the same") +
    dot(470, 769) + word(465, 845, "gradually", "little by little") +
    dot(688, 689) + word(600, 610, "steadily", "even steps") +
    dot(890, 631) + word(880, 735, "increasingly", "more and more") +
    dot(965, 545) + word(825, 535, "rapidly", "very fast") +
    dot(1000, 476) + word(860, 440, "suddenly", "out of nowhere") +
    dot(1155, 568) + post(1155, 585, 640) + word(1155, 680, "temporarily", "only for a while") +
    dot(1318, 611) + word(1455, 408, "dramatically", "a huge swing") + P("M1440 455 L1335 590", SOFT, 4) +
    dot(1500, 690) + word(1545, 770, "eventually", "after a long time", K, "start") +
    dot(1690, 611) + word(1610, 530, "permanently", "never went back") +
    // the little cart that rides it
    `<g transform="translate(372 778) rotate(-6)">${R(-46, -56, 92, 46, ORANGE, 14)}${C(-26, -6, 13, K)}${C(26, -6, 13, K)}${C(0, -74, 18, K)}</g>`;
}

// How much: a gauge from a tiny bit to all of it.
function gauge() {
  const x = 40, y = 920, cx = 408, cy = 1360, r = 200;
  const at = (p, d) => [cx - d * Math.cos(Math.PI * p), cy - d * Math.sin(Math.PI * p)];
  const arc = (a, b, c) => { const [x0, y0] = at(a, r), [x1, y1] = at(b, r); return `<path d="M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}" fill="none" stroke="${c}" stroke-width="62"/>`; };
  const colors = ["#d8f0e4", "#b5e2cc", "#8fd2b2", "#66bf95", "#3fa878", "#27905f", "#1a7a4c", "#0f5c37"];
  const words = ["barely", "slightly", "partly", "equally", "largely", "primarily", "overwhelmingly", "entirely"];
  const [nx, ny] = at(0.69, 160);
  return panel(x, y, 850, 520, GREEN, "How much?", "“to what extent”") +
    words.map((_, i) => arc(i / 8 + 0.004, (i + 1) / 8 - 0.004, colors[i])).join("") +
    words.map((w, i) => { const [lx, ly] = at((i + 0.5) / 8, r + 54); return T(Math.round(lx), Math.round(ly) + 8, w, { s: 34, w: 800, a: i < 4 ? "end" : "start" }); }).join("") +
    P(`M${cx} ${cy}L${nx} ${ny}`, K, 16) + C(cx, cy, 30, K) +
    T(cx + 35, 1420, "Also: mostly, mainly, partially, completely", { s: 28, a: "middle", f: SOFT });
}

// Why: dominoes. One push, and what follows.
function dominoes() {
  const x = 910, y = 920, floor = 1310;
  const tile = (bx, h, turn, c) => `<g transform="translate(${bx} ${floor}) rotate(${turn})">${R(-52, -h, 52, h, c, 9)}${C(-26, -h * 0.72, 8, W)}${C(-26, -h * 0.28, 8, W)}</g>`;
  return panel(x, y, 850, 520, ORANGE, "Why did it happen?", "causation") +
    P(`M${x + 30} ${floor + 5}H${x + 820}`, K, 8) +
    tile(1070, 150, 38, ORANGE) + tile(1215, 150, 30, ORANGE) + tile(1360, 160, 20, ORANGE) + tile(1520, 190, 6, ORANGE) + tile(1690, 200, 0, "#8f2f08") +
    P("M940 1150 L1020 1160", K, 10) + F("M1042 1163 L1008 1140 L1004 1178 Z", K) +
    word(1005, 1070, "directly", "the push itself", K, "middle", 36) +
    word(1218, 1060, "consequently", "so, as a result", K, "middle", 36) +
    word(1455, 1060, "indirectly", "through others", K, "middle", 36) +
    word(1660, 1058, "ultimately", "in the end", K, "middle", 36) +
    // roots under the floor: the deep cause
    P(`M1052 ${floor + 8}c-6 26-34 30-44 52M1052 ${floor + 8}c4 30 2 44 10 62M1052 ${floor + 8}c14 22 36 26 46 46`, "#8a5a36", 7) +
    word(1120, 1368, "fundamentally", "the deep root cause", K, "start") +
    R(1452, 1334, 282, 90, "#fff3d6", 14, `stroke="${GOLD}" stroke-width="5"`) + T(1593, 1372, "subsequently", { s: 34, w: 800, a: "middle" }) + T(1593, 1406, "= after, not because", { s: 26, a: "middle", f: ORANGE, w: 700 });
}

// Alike or different: two circles.
function venn() {
  const y = 1460;
  const ring = (cx, c) => C(cx, 1760, 208, c, `fill-opacity="0.13" stroke="${c}" stroke-width="7"`);
  const stack = (cx, y0, words, step = 58) => words.map((w, i) => T(cx, y0 + i * step, w, { s: 34, w: 800, a: "middle" })).join("");
  return panel(40, y, 850, 520, PURPLE, "Alike or different?", "comparison") +
    ring(330, PURPLE) + ring(600, BLUE) +
    T(252, 1640, "only this one", { s: 25, a: "middle", f: SOFT }) + T(678, 1640, "only that one", { s: 25, a: "middle", f: SOFT }) + T(465, 1655, "both", { s: 27, a: "middle", f: PURPLE, w: 800 }) +
    stack(225, 1710, ["uniquely", "distinctly", "exclusively"]) +
    stack(465, 1710, ["similarly", "equally", "comparably", "mutually"], 52) +
    stack(705, 1710, ["differently", "conversely", "separately"]);
}

// The author's tone: faces.
function faces() {
  const x = 910, y = 1460;
  const eye = (dx, dy = -10) => C(dx, dy, 7, K);
  const M = {
    proudly: eye(-20, -16) + eye(20, -16) + P("M-24 16q24 20 48 0", K, 7) + P("M-34 -34h24M10 -34h24", K, 6),
    harshly: eye(-20) + eye(20) + P("M-34 -34l26 14M34 -34l-26 14", K, 7) + P("M-22 28q22-20 44 0", K, 7),
    hopefully: eye(-20, -18) + eye(20, -18) + P("M-22 18q22 16 44 0", K, 7) + P("M-32 -36q12-10 24-2M8 -38q12-8 24 2", K, 5),
    fearfully: eye(-20) + eye(20) + C(0, 26, 13, K) + P("M-32 -26l24-12M32 -26l-24-12", K, 6),
    secretly: P("M-32 -10h24M8 -10h24", K, 7) + P("M-12 22h24", K, 7) + R(-9, 2, 18, 52, "#f0c39b", 9, `stroke="${K}" stroke-width="5"`),
    openly: eye(-20) + eye(20) + F("M-28 12q28 40 56 0z", K),
    sympathetically: P("M-30 -8q10-10 20 0M10 -8q10-10 20 0", K, 7) + P("M-20 20q20 14 40 0", K, 7) + F("M28 24c10-18 32-4 12 14l-12 10l-12-10c-20-18 2-32 12-14z", PINK),
    mockingly: eye(-20) + P("M10 -10h22", K, 7) + P("M-26 20q30 14 52-10", K, 7),
  };
  const colors = [GOLD, "#f08c6c", "#9ed0f5", "#c7b3ee", "#b9c0c9", "#ffd36e", "#f3b0c6", "#b7dfa0"];
  return panel(x, y, 850, 520, PINK, "How does the author sound?", "for HIP") +
    Object.entries(M).map(([w, m], i) => { const cx = 1017 + (i % 4) * 212, cy = 1645 + Math.floor(i / 4) * 165; return `<g transform="translate(${cx} ${cy})">${C(0, 0, 58, colors[i])}${m}</g>` + T(cx, cy + 94, w, { s: w.length > 12 ? 27 : 32, w: 800, a: "middle" }); }).join("") +
    T(x + 425, 1958, "“The author proudly claims … because …”", { s: 28, a: "middle", f: SOFT });
}

// Complexity: a scale with what it looks like on one side and what is really so on the other.
function scale() {
  const y = 2000;
  const pan = (cx, py, title, words, c) => P(`M${cx} ${py - 62}L${cx - 200} ${py + 8}M${cx} ${py - 62}L${cx + 200} ${py + 8}`, K, 4) + F(`M${cx - 230} ${py + 6}H${cx + 230}Q${cx + 200} ${py + 74} ${cx} ${py + 74}Q${cx - 200} ${py + 74} ${cx - 230} ${py + 6}Z`, c) + T(cx, py - 4, title, { s: 26, a: "middle", f: SOFT }) + T(cx, py + 48, words, { s: 32, w: 800, a: "middle", f: W });
  return R(40, y, 1720, 214, "#f4f5f7", 34) +
    T(72, y + 66, "Two things", { s: 46, w: 800 }) + T(72, y + 116, "can be true", { s: 46, w: 800 }) + T(72, y + 160, "the complexity point", { s: 27, f: SOFT }) +
    P(`M600 ${y + 70}L1420 ${y + 56}`, K, 12) + F(`M1010 ${y + 60}L966 ${y + 196}H1054Z`, K) +
    pan(600, y + 132, "it looks like…", "seemingly · admittedly", SOFT) + pan(1420, y + 118, "but really…", "ultimately · largely", ORANGE) +
    T(1010, y + 38, "simultaneously (at the same time)", { s: 28, w: 800, a: "middle" });
}

function footer() {
  return R(40, 2230, 1270, 140, K, 30) +
    T(72, 2288, "Although ______ partly caused ______, ______ was", { s: 40, w: 700, f: W }) +
    T(72, 2346, "primarily responsible because ______.", { s: 40, w: 700, f: W }) +
    R(1330, 2230, 430, 140, "none", 30, `stroke="${PINK}" stroke-width="5" stroke-dasharray="14 10"`) +
    T(1545, 2272, "Leave these out", { s: 30, w: 800, a: "middle", f: PINK }) +
    [["totally", 1440, 2316], ["basically", 1640, 2316], ["literally", 1440, 2352], ["obviously", 1640, 2352]].map(([w, x, y]) => T(x, y, w, { s: 30, a: "middle" }) + P(`M${x - 66} ${y - 10}L${x + 66} ${y - 10}`, PINK, 5)).join("");
}

export const art = () => header() + change() + gauge() + dominoes() + venn() + faces() + scale() + footer();

/**
 * Draws a 1800x2400 poster as one letter page, four sheets to tape together and 18x24, and names words that touch,
 * run off the page or are wider than their data-max. Files are <name>.pdf, <name>-tape.pdf and <name>-18x24.pdf.
 */
export async function printPoster(drawn, name, title, out) {
  const { chromium } = createRequire(import.meta.url)("playwright"), exe = "/opt/pw-browsers/chromium";
  const b = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {}), font = (w) => `@font-face{font-family:P;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, `public/fonts/materials/national-park-latin-${w}-normal.woff2`)).toString("base64")})}`;
  const svg = (view, w, h) => `<svg viewBox="${view}" style="display:block;width:${w};height:${h};font-family:P">${drawn}</svg>`;
  const make = async (file, width, height, sheets) => {
    const g = await b.newPage();
    await g.setContent(`<!doctype html><html lang="en"><title>${title}</title><style>${[400, 500, 700, 800].map(font).join("")}@page{size:${width}in ${height}in;margin:0}html,body{margin:0;background:#fff}div{width:${width}in;height:${height}in;display:flex;align-items:center;justify-content:center;overflow:hidden;break-after:page}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>${sheets.map((s) => `<div>${s}</div>`).join("")}`);
    await g.evaluate(() => document.fonts.ready);
    await g.pdf({ path: path.join(out, file), preferCSSPageSize: true, printBackground: true });
    return g;
  };
  fs.mkdirSync(out, { recursive: true });
  const g = await make(`${name}-18x24.pdf`, 18, 24, [svg("0 0 1800 2400", "17.4in", "23.2in")]);
  const wrong = await g.evaluate(() => {
    const boxes = [...document.querySelectorAll("text")].map((t) => { const r = t.getBBox(); return { t: t.textContent, max: +t.dataset.max || 0, x: r.x, y: r.y + r.height * 0.18, w: r.width, h: r.height * 0.64 }; }), bad = [];
    boxes.forEach((a, i) => {
      if (a.x < 40 || a.x + a.w > 1762 || a.y < 0 || a.y + a.h > 2400) bad.push(`off the page: ${a.t}`);
      if (a.max && a.w > a.max) bad.push(`too wide (${Math.round(a.w)} of ${a.max}): ${a.t}`);
      for (const c of boxes.slice(i + 1)) if (a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h) bad.push(`touching: ${a.t} / ${c.t}`);
    });
    return bad;
  });
  await g.close();
  await (await make(`${name}.pdf`, 8.5, 11, [svg("0 0 1800 2400", "7.9in", "10.533in")])).close();
  // four letter sheets: each is a quarter, to trim and tape into a poster about 16 by 21 inches
  await (await make(`${name}-tape.pdf`, 8.5, 11, [[0, 0], [900, 0], [0, 1200], [900, 1200]].map(([x, y]) => svg(`${x} ${y} 900 1200`, "7.875in", "10.5in")))).close();
  await b.close();
  console.log(wrong.length ? `${name}:\n${wrong.join("\n")}` : `${name}: no words touch or run off`);
}
if (process.argv[1] === import.meta.filename) await printPoster(art(), "ly-words", "-ly words for AP World writing", process.argv[2] ?? "/tmp/lywords");
