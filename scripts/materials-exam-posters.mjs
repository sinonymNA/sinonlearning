// Two posters for the AP World writing parts, drawn like the -ly words one:
//   "Evidence Wall": one example for each theme in each time period, with room to add more. Every example is one the study guides teach.
//   "Set the Scene": the context point as a camera zoom, the world, then the region, then the moment, one sentence each.
// node scripts/materials-exam-posters.mjs <outDir>   writes evidence-wall*.pdf and set-the-scene*.pdf and names words that touch or run out.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
import { geoEquirectangular, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import { printPoster } from "./materials-lywords.mjs";

const K = "#17181a", SOFT = "#5b5f66", W = "#ffffff", BLUE = "#1f6feb", ORANGE = "#d9480f", GREEN = "#1a7a4c", PURPLE = "#6d3fc4", GOLD = "#f2b705", PINK = "#c2255c", GRAY = "#d9dce1", BROWN = "#8a5a36", SLATE = "#3d4a5c", AMBER = "#9a6700";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.s ?? 30}" font-weight="${o.w ?? 500}" text-anchor="${o.a ?? "start"}" fill="${o.f ?? K}"${o.max ? ` data-max="${o.max}"` : ""}>${esc(s)}</text>`;
const lines = (x, y, list, o = {}) => list.map((s, i) => T(x, y + i * (o.h ?? (o.s ?? 30) * 1.25), s, o)).join("");
const R = (x, y, w, h, f, r = 16, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${more}/>`;
const C = (x, y, r, f, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${more}/>`;
const P = (d, stroke, width, more = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const F = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;

// ---- things for the wall, each about 110 wide and 100 high around 0,0
const things = {
  rice: () => [-28, 0, 28].map((x, i) => P(`M${x} 46Q${x} -10 ${x + 18 * (i - 1) + 10} -40`, "#5c8a2f", 6) + [0, 1, 2, 3].map((n) => `<ellipse cx="${x + 18 * (i - 1) * (1 - n / 5) + 10 + (n % 2 ? 9 : -9)}" cy="${-40 + n * 14}" rx="7" ry="11" fill="${GOLD}"/>`).join("")).join(""),
  book: () => F("M0 -30Q-30 -52 -60 -36V38Q-30 24 0 44z", PURPLE) + F("M0 -30Q30 -52 60 -36V38Q30 24 0 44z", "#9b7be0") + P("M-44 -18l28 6M-44 4l28 6M16 -12l28 -6M16 10l28 -6", W, 5),
  bow: () => P("M-20 -50Q56 0 -20 50", BROWN, 12) + P("M-20 -50L-20 50", K, 4) + P("M-55 0H50", K, 7) + F("M62 0L38 -13V13z", K) + P("M-55 0l-10 -11M-55 0l-10 11M-42 0l-10 -11M-42 0l-10 11", BLUE, 5),
  note: () => R(-62, -36, 124, 72, "#e9d8a6", 6, `stroke="${BROWN}" stroke-width="5"`) + R(-48, -24, 96, 48, "none", 3, `stroke="${BROWN}" stroke-width="3"`) + C(0, 0, 14, "#b23a2b") + P("M-36 -10v20M36 -10v20", BROWN, 5),
  castle: () => F("M-56 46V-22h12v-20h14v20h14v-30h32v30h14v-20h14v20h12V46z", SLATE) + F("M-12 46V18a12 14 0 0 1 24 0V46z", W) + R(-38, -4, 10, 18, W, 4) + R(28, -4, 10, 18, W, 4),
  compass: () => C(0, 0, 50, W, `stroke="${K}" stroke-width="8"`) + F("M0 -38L13 0H-13z", ORANGE) + F("M0 38L13 0H-13z", SLATE) + C(0, 0, 6, W),
  crops: () => F("M-30 -44c34 0 34 78 0 90c-34 -12 -34 -90 0 -90z", GOLD) + P("M-30 -34v68M-44 -20v42M-16 -20v42M-52 0h44M-48 -18h36M-48 18h36", "#c98f00", 3) + F("M-30 46Q-62 30 -56 -4Q-36 14 -30 46zM-30 46Q2 30 -4 -4Q-24 14 -30 46z", "#5c8a2f") + `<ellipse cx="34" cy="16" rx="30" ry="24" fill="#b88a58"/>` + C(24, 8, 4, BROWN) + C(44, 20, 4, BROWN) + C(32, 28, 4, BROWN),
  door: () => F("M-42 48V-18a42 36 0 0 1 84 0V48z", BROWN) + P("M0 -52V48", "#5c3a20", 5) + R(-28, -20, 36, 46, "#fff6dc", 3) + P("M-20 -8h20M-20 2h20M-20 12h14", K, 3) + C(-10, -20, 5, K),
  crown: () => F("M-56 30L-62 -34L-30 -6L0 -46L30 -6L62 -34L56 30z", GOLD) + R(-56, 30, 112, 16, "#c98f00", 4) + C(-62, -38, 8, ORANGE) + C(0, -50, 8, ORANGE) + C(62, -38, 8, ORANGE),
  coins: () => [[-26, 30, 3], [28, 30, 2]].map(([x, y, n]) => Array.from({ length: n }, (_, i) => `<ellipse cx="${x}" cy="${y - i * 17}" rx="30" ry="12" fill="#cfd5dc" stroke="${SLATE}" stroke-width="4"/>`).join("")).join("") + C(20, -26, 22, "#e3e7ec", `stroke="${SLATE}" stroke-width="4"`) + P("M28 -34c-4 -7 -18 -6 -17 2s17 5 18 13s-13 10 -18 2M20 -41v30", SLATE, 4),
  chain: () => `<g fill="none" stroke="${SLATE}" stroke-width="10">${[-40, 0, 40].map((x) => `<ellipse cx="${x}" cy="0" rx="28" ry="17"/>`).join("")}</g>`,
  caravel: () => F("M-60 14H62L42 44H-40z", BROWN) + P("M-20 14V-46M22 14V-36", K, 6) + F("M-20 -46L20 2H-20z", W, `stroke="${K}" stroke-width="4"`) + F("M22 -36L56 2H22z", W, `stroke="${K}" stroke-width="4"`) + P("M-66 50q12 -8 24 0t24 0t24 0t24 0t24 0t24 0", BLUE, 5),
  smoke: () => F("M-60 46V0l30 18V0l30 18V0l30 18V-22h24V46z", SLATE) + R(34, -38, 20, 22, SLATE, 0) + C(28, -48, 12, GRAY) + C(8, -54, 16, GRAY) + C(-18, -48, 13, GRAY) + [-44, -14, 16].map((x) => R(x, 26, 14, 12, GOLD, 2)).join(""),
  candle: () => R(-16, -6, 32, 46, "#fff1cc", 4, `stroke="${AMBER}" stroke-width="4"`) + F("M0 -52q22 26 0 42q-22 -16 0 -42z", ORANGE) + F("M0 -34q10 13 0 21q-10 -8 0 -21z", GOLD) + P("M-42 44h84", K, 9) + P("M-40 -28l-14 -8M40 -28l14 -8M-38 -4h-16M38 -4h16", GOLD, 5),
  flag: () => P("M-40 -50V50", K, 8) + F("M-36 -48Q-6 -62 20 -46T60 -46V6Q40 -6 20 8T-36 6z", BLUE) + C(10, -22, 13, W),
  gear: () => C(0, 0, 34, ORANGE) + Array.from({ length: 8 }, (_, i) => `<rect x="-9" y="-50" width="18" height="22" rx="3" fill="${ORANGE}" transform="rotate(${i * 45})"/>`).join("") + C(0, 0, 14, W),
  ballot: () => R(-48, -4, 96, 52, BLUE, 6) + R(-58, -14, 116, 14, SLATE, 4) + `<g transform="rotate(-9)">${R(-22, -52, 44, 46, W, 3, `stroke="${K}" stroke-width="4"`)}${P("M-10 -34l8 8l14 -16", GREEN, 6)}</g>`,
  train: () => F("M-60 -4h70V-30h44V26H-60z", K) + R(-46, -36, 18, 32, K, 3) + R(20, -22, 24, 18, W, 3) + C(-37, -46, 10, GRAY) + C(-18, -54, 13, GRAY) + [-40, -6, 34].map((x, i) => C(x, 30, i === 2 ? 20 : 15, ORANGE, `stroke="${K}" stroke-width="5"`)).join(""),
  wheat: () => [-30, 0, 30].map((x) => P(`M${x / 3} 48L${x} -34`, "#c98f00", 6) + [0, 1, 2].map((n) => `<ellipse cx="${x - n * x / 12 - 9}" cy="${-30 + n * 17}" rx="7" ry="12" fill="${GOLD}" transform="rotate(-25 ${x - n * x / 12 - 9} ${-30 + n * 17})"/><ellipse cx="${x - n * x / 12 + 9}" cy="${-30 + n * 17}" rx="7" ry="12" fill="${GOLD}" transform="rotate(25 ${x - n * x / 12 + 9} ${-30 + n * 17})"/>`).join("")).join(""),
  reel: () => C(0, 0, 50, SLATE) + [0, 72, 144, 216, 288].map((a) => C(28 * Math.sin((a * Math.PI) / 180), -28 * Math.cos((a * Math.PI) / 180), 13, W)).join("") + C(0, 0, 7, W) + P("M18 46q26 10 44 -2", SLATE, 9),
  globe: () => C(0, 0, 50, "#bcd8fb", `stroke="${BLUE}" stroke-width="7"`) + P("M-50 0h100M0 -50v100", BLUE, 4) + `<ellipse rx="24" ry="50" fill="none" stroke="${BLUE}" stroke-width="4"/>`,
  crash: () => P("M-56 -48V46H60", K, 7) + P("M-48 -26l24 -10l18 22l16 -8l30 52", ORANGE, 10) + F("M46 46L20 36L42 16z", ORANGE),
  hands: () => [[-36, PINK], [0, "#8d5a3a"], [36, PURPLE]].map(([x, c], i) => R(x - 13, -18 - (i === 1 ? 14 : 0), 26, 68 + (i === 1 ? 14 : 0), c, 12) + [-10, 0, 10].map((d) => R(x + d - 4, -36 - (i === 1 ? 14 : 0), 9, 28, c, 4)).join("")).join(""),
  laptop: () => R(-48, -40, 96, 66, K, 8) + R(-40, -32, 80, 50, "#bcd8fb", 3) + F("M-64 30H64l-8 14H-56z", SLATE) + P("M-16 -4q16 -16 32 0M-8 6q8 -8 16 0", BLUE, 5),
};

const PERIODS = ["1200–1450", "1450–1750", "1750–1900", "1900–today"];
// [theme, small words, color, four of: [thing, name, fact line, fact line, also]]
export const WALL = [
  ["Environment", "people + nature", GREEN, [["rice", "Champa rice", "Fast rice from Vietnam", "fed a bigger China.", "the Black Death, 1347"], ["crops", "Columbian Exchange", "Food, animals and disease", "crossed the Atlantic.", "maize, smallpox, horses"], ["smoke", "Coal and factories", "Cities filled with smoke", "and crowded housing.", "cholera in cities"], ["wheat", "Green Revolution", "New seeds and fertilizer", "grew far more food.", "climate change"]]],
  ["Culture", "ideas + religion", PURPLE, [["book", "Islam spreads", "Merchants and Sufis", "carried it along trade routes.", "Neo-Confucianism"], ["door", "Reformation", "Martin Luther challenged", "the Catholic Church, 1517.", "Sikhism, Vodun"], ["candle", "Enlightenment", "Thinkers argued that", "people have natural rights.", "nationalism"], ["reel", "Global pop culture", "Bollywood films found fans", "in Africa and the Middle East.", "human rights, 1948"]]],
  ["Government", "power + states", BLUE, [["bow", "Mongol Empire", "The largest land empire", "in history.", "China’s civil service exam"], ["crown", "Absolute rulers", "Louis XIV kept nobles", "close at Versailles.", "Akbar, the Ottomans"], ["flag", "Revolutions", "American, French", "and Haitian.", "Meiji Japan, 1868"], ["globe", "Independence", "India broke free", "from Britain in 1947.", "United Nations, Cold War"]]],
  ["Economy", "money + trade", AMBER, [["note", "Paper money", "Song China printed it", "instead of heavy coins.", "Silk Roads, Indian Ocean"], ["coins", "Silver", "Potosí silver flowed", "all the way to China.", "Dutch East India Co."], ["gear", "Industrial capitalism", "Adam Smith argued for", "free markets in 1776.", "the Opium Wars"], ["crash", "Great Depression", "After the 1929 crash, millions", "lost work around the world.", "China’s market reforms"]]],
  ["Society", "who had power", PINK, [["castle", "Serfs in Europe", "Peasants could not leave", "without a lord’s permission.", "foot binding in China"], ["chain", "Atlantic slave trade", "About 12.5 million Africans", "were forced onto ships.", "the casta system"], ["ballot", "Women’s rights", "Women met at Seneca Falls", "to ask for the vote, 1848.", "Russia frees serfs, 1861"], ["hands", "End of apartheid", "South Africans of all", "races voted in 1994.", "US civil rights"]]],
  ["Technology", "tools", SLATE, [["compass", "Magnetic compass", "From China, it helped", "sailors find their way.", "gunpowder, dhows"], ["caravel", "Caravel", "A small, light ship that", "carried Portugal far.", "astrolabe, printing press"], ["train", "Steam engine", "Powered factories,", "trains and ships.", "telegraph, Suez Canal"], ["laptop", "The internet", "News and money cross", "the world in seconds.", "vaccines, atomic bombs"]]],
];

export function wall() {
  const left = 260, col = 375, top = 300, row = 322;
  return T(56, 138, "Evidence Wall", { s: 128, w: 800 }) + T(60, 196, "Find your years. Find your topic. Name it.", { s: 36, f: SOFT }) +
    T(1740, 108, "Then say what it proves.", { s: 46, w: 800, a: "end", f: ORANGE }) + T(1740, 164, "Found one that isn’t here? Add it on a blank line.", { s: 30, a: "end" }) +
    PERIODS.map((p, i) => R(left + i * col + 6, 222, col - 12, 66, K, 18) + T(left + i * col + col / 2, 268, p, { s: 40, w: 800, f: W, a: "middle" })).join("") +
    WALL.map(([theme, what, c, cells], r) => {
      const y = top + r * row;
      return R(40, y + 6, 208, row - 12, c, 22) + T(144, y + row / 2 - 2, theme, { s: theme.length > 8 ? 29 : 38, w: 800, f: W, a: "middle", max: 196 }) + T(144, y + row / 2 + 38, what, { s: 25, f: W, a: "middle", max: 196 }) +
        cells.map(([thing, name, a, b, also], i) => {
          const x = left + i * col, mid = x + col / 2;
          return R(x + 6, y + 6, col - 12, row - 12, "none", 22, `stroke="${c}" stroke-width="5"`) + `<g transform="translate(${mid} ${y + 70})">${things[thing]()}</g>` +
            T(mid, y + 165, name, { s: 33, w: 800, a: "middle", f: c, max: col - 26 }) + lines(mid, y + 199, [a, b], { s: 26, h: 30, a: "middle", max: col - 26 }) +
            T(mid, y + 266, `also: ${also}`, { s: 24, a: "middle", f: SOFT, max: col - 26 }) + T(x + 30, y + 303, "+", { s: 30, w: 800, f: c }) + P(`M${x + 58} ${y + 302}H${x + col - 30}`, c, 3, `stroke-dasharray="3 10"`);
        }).join("");
    }).join("") +
    R(40, 2246, 1720, 122, K, 28) + T(900, 2296, "ACE it:  For example, ______.  This shows that ______ because ______.", { s: 40, w: 700, f: W, a: "middle", max: 1660 }) + T(900, 2342, "A name by itself earns nothing. The “because” is where the point is.", { s: 30, f: GOLD, a: "middle" });
}

// ---- Set the Scene
const atlas = createRequire(import.meta.url)("world-atlas/land-50m.json"), land = feature(atlas, atlas.objects.land);
const SHOT = { x: 60, w: 800, h: 460 };
/** A map in a camera frame: `box` is [west, south, east, north], `more` draws on top with the same projection. */
function shot(n, y, box, c, more, world) {
  const { x, w, h } = SHOT, frame = [[x, y], [x + w, y + h]];
  const proj = world ? geoNaturalEarth1().rotate([-20, 0]).fitExtent(frame, { type: "Sphere" }) : geoEquirectangular();
  if (!world) { const [west, south, east, north] = box; proj.center([(west + east) / 2, (south + north) / 2]).translate([x + w / 2, y + h / 2]).scale(Math.max(w / (((east - west) * Math.PI) / 180), h / (((north - south) * Math.PI) / 180))); }
  proj.clipExtent(frame);
  const path = geoPath(proj), at = (lon, lat) => proj([lon, lat]);
  const corner = (cx, cy, dx, dy) => P(`M${cx} ${cy + dy * 40}V${cy}H${cx + dx * 40}`, K, 9);
  return R(x, y, w, h, "#dcebfa", 4) + F(path(land), "#cdbf9c") + more(path, at) +
    corner(x - 8, y - 8, 1, 1) + corner(x + w + 8, y - 8, -1, 1) + corner(x - 8, y + h + 8, 1, -1) + corner(x + w + 8, y + h + 8, -1, -1) +
    C(x + 46, y + 46, 30, c) + T(x + 46, y + 58, String(n), { s: 34, w: 800, f: W, a: "middle" });
}
const route = (path, points, c, width = 6, dash = "") => `<path d="${path({ type: "LineString", coordinates: points })}" fill="none" stroke="${c}" stroke-width="${width}" stroke-linecap="round" ${dash ? `stroke-dasharray="${dash}"` : ""}/>`;
const tag = (x, y, words, c = K, a = "middle") => { const w = words.length * 13.6 + 28, x0 = a === "middle" ? x - w / 2 : a === "end" ? x - w : x; return R(x0, y - 31, w, 44, W, 10, `stroke="${c}" stroke-width="3"`) + T(x0 + w / 2, y, words, { s: 27, w: 800, f: c, a: "middle", max: w - 6 }); };
const zoomBox = (at, [west, south, east, north], c) => { const [x0, y0] = at(west, north), [x1, y1] = at(east, south); return R(x0, y0, x1 - x0, y1 - y0, "none", 6, `stroke="${c}" stroke-width="7" stroke-dasharray="16 12"`); };
const note = (y, c, name, ask, starter, sentence) =>
  T(910, y + 62, name, { s: 56, w: 800, f: c }) + T(910, y + 112, ask, { s: 33, max: 850 }) + T(910, y + 162, starter, { s: 32, w: 800, f: SOFT }) +
  R(900, y + 190, 860, 60 + sentence.length * 46, "#f4f5f7", 24) + lines(930, y + 252, sentence, { s: 35, h: 46, w: 700, max: 810 });

export function scene() {
  const y1 = 440, y2 = 980, y3 = 1520;
  const down = (from, to, c) => P(`M460 ${from}V${to - 22}`, c, 12) + F(`M460 ${to - 6}l-24 -30h48z`, c);
  return T(56, 160, "Set the Scene", { s: 146, w: 800 }) + T(1740, 90, "The context point", { s: 40, w: 800, a: "end", f: ORANGE }) + T(1740, 144, "3 sentences before your thesis", { s: 32, a: "end" }) + T(1740, 190, "1 point on the DBQ and the LEQ", { s: 32, a: "end" }) +
    T(60, 228, "Be a camera: start wide, move closer, then stop on your topic.", { s: 40, f: SOFT }) +
    R(40, 270, 1720, 130, K, 28) + T(80, 320, "THE PROMPT", { s: 28, w: 800, f: GOLD }) + T(80, 370, "Evaluate the extent to which ocean voyages changed the Americas from 1450 to 1750.", { s: 39, w: 700, f: W, max: 1640 }) +
    shot(1, y1, null, BLUE, (path, at) => route(path, [[108.9, 34.3], [66.9, 39.6], [44.4, 33.3], [29, 41]], ORANGE) + route(path, [[113.3, 23.1], [104, 1], [80, 6], [75.8, 11.2], [57, 25]], BLUE) + route(path, [[75.8, 11.2], [50, 10], [39.5, -9]], BLUE) +
      zoomBox(at, [-85, -40, 80, 62], BLUE) + tag(at(-100, 15)[0], at(-100, 15)[1], "on their own", PURPLE) + tag(at(100, 55)[0], at(100, 55)[1], "linked by trade", ORANGE), true) +
    note(y1, BLUE, "The wide shot", "What was the world like just before?", "“Before 1450, …”", ["Before 1450, trade routes linked", "Asia, Africa and Europe, while", "the Americas lived apart from them."]) +
    down(y1 + 470, y2 - 4, BLUE) +
    shot(2, y2, [-80, -40, 90, 55], GREEN, (path, at) => route(path, [[-9, 38.7], [-18, 28], [-23, 14], [-14, -5], [2, -28], [19, -37], [34, -28], [41, -12], [55, 2], [75.8, 11.2]], GREEN, 8, "18 12") + route(path, [[-7, 37], [-16, 28], [-40, 22], [-74, 22]], ORANGE, 8, "18 12") +
      zoomBox(at, [-68, 0, 3, 44], GREEN) + tag(at(7, 45)[0], at(7, 45)[1], "Portugal and Spain", K, "start") + tag(at(36, -16)[0] + 40, at(36, -16)[1], "to Asia", GREEN, "start") + tag(at(-40, 14)[0], at(-40, 14)[1], "west", ORANGE)) +
    note(y2, GREEN, "Closer", "What was going on in that part of it?", "“At this time, …”", ["At this time, Europeans wanted Asian", "spices without paying middlemen,", "so Portugal and Spain paid for new", "sea routes."]) +
    down(y2 + 470, y3 - 4, GREEN) +
    shot(3, y3, [-105, -15, 15, 52], ORANGE, (path, at) => {
      const arc = (a, b, lift, c) => { const [x0, y0] = at(...a), [x1, y1] = at(...b), mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + lift, ang = Math.atan2(y1 - my, x1 - mx); return P(`M${x0} ${y0}Q${mx} ${my} ${x1} ${y1}`, c, 11) + F(`M${x1 + 12 * Math.cos(ang)} ${y1 + 12 * Math.sin(ang)}L${x1 - 30 * Math.cos(ang - 0.55)} ${y1 - 30 * Math.sin(ang - 0.55)}L${x1 - 30 * Math.cos(ang + 0.55)} ${y1 - 30 * Math.sin(ang + 0.55)}z`, c); };
      const mid = at(-42, 27);
      return arc([-76, 27], [-10, 42], -110, GREEN) + arc([-9, 33], [-70, 17], 110, ORANGE) + `<g transform="translate(${mid[0]} ${mid[1]})">${things.caravel()}</g>` + tag(at(-42, 46)[0], at(-42, 46)[1], "maize, potatoes", GREEN) + tag(at(-35, 6)[0], at(-35, 6)[1], "horses, wheat, smallpox", ORANGE);
    }) +
    note(y3, ORANGE, "Zoom in", "What happens right before your story starts?", "“Then, …”", ["Then in 1492 Columbus reached the", "Caribbean, and ships began carrying", "crops, animals, diseases and people", "across the Atlantic."]) +
    R(40, 2040, 1720, 150, "#fff3d6", 28, `stroke="${GOLD}" stroke-width="6"`) + T(80, 2098, "THEN YOUR THESIS", { s: 28, w: 800, f: AMBER }) +
    T(80, 2154, "From 1450 to 1750, ocean voyages greatly changed the Americas because ______ and ______.", { s: 35, w: 800, max: 1650 }) +
    R(40, 2220, 860, 150, "none", 28, `stroke="${PINK}" stroke-width="5" stroke-dasharray="14 10"`) + T(470, 2262, "Never open with", { s: 30, w: 800, f: PINK, a: "middle" }) +
    [["Since the dawn of time", 260, 2308], ["Throughout history", 690, 2308], ["In today’s world", 260, 2350], ["People have always", 690, 2350]].map(([w, x, y]) => T(x, y, w, { s: 30, a: "middle" }) + P(`M${x - w.length * 7.4} ${y - 9}H${x + w.length * 7.4}`, PINK, 3)).join("") +
    R(930, 2220, 830, 150, K, 28) + T(1345, 2262, "Check it", { s: 30, w: 800, f: GOLD, a: "middle" }) + lines(1345, 2308, ["Could your three sentences start any essay?", "Then you’re still too wide."], { s: 32, h: 42, w: 700, f: W, a: "middle", max: 790 });
}

if (process.argv[1] === import.meta.filename) {
  const out = process.argv[2] ?? "/tmp/posters";
  await printPoster(wall(), "evidence-wall", "Evidence Wall for AP World", out);
  await printPoster(scene(), "set-the-scene", "Set the Scene: the context point", out);
}
