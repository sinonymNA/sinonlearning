// Every contender gets its own pixel creature, generated from its name: the same name always makes the same creature, and nobody's artwork is used.
// A creature is 16x16 characters (symmetric): k outline, p body, d shade, s belly, e eye white, c cheek, m mouth, a accent.
import { rng } from "./engine.mjs";

const hash = (str) => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const PALETTES = [
  { p: "#ff5d73", d: "#c43a52", s: "#ffd1d9", a: "#ffd23f" }, { p: "#ff8a1f", d: "#c75f00", s: "#ffe0b8", a: "#3ee6ff" }, { p: "#ffd23f", d: "#d9a400", s: "#fff3b0", a: "#ff3d9a" },
  { p: "#7cff4f", d: "#43b81f", s: "#dcffc9", a: "#ff8a1f" }, { p: "#2fd1a5", d: "#119a78", s: "#c8fff0", a: "#ffd23f" }, { p: "#3ee6ff", d: "#1aa6c4", s: "#d2f8ff", a: "#ff3d9a" },
  { p: "#4d8dff", d: "#2a5fcf", s: "#d6e4ff", a: "#ffd23f" }, { p: "#9b6bff", d: "#6b3fd1", s: "#e6dbff", a: "#7cff4f" }, { p: "#ff3d9a", d: "#c4166f", s: "#ffd0e7", a: "#3ee6ff" },
  { p: "#ff9bc4", d: "#d9669a", s: "#ffe3ef", a: "#7cff4f" }, { p: "#c8a26b", d: "#98763f", s: "#f1e1c4", a: "#ff5d73" }, { p: "#e6e9f5", d: "#aab0cc", s: "#ffffff", a: "#ff8a1f" },
];
const INK = "#17102b";
export const paletteFor = (name) => ({ ...PALETTES[hash(name) % PALETTES.length], k: INK, e: "#ffffff", c: "#ff8fb1", m: INK });

const W = 16, H = 16;
const PROFILES = [[0, 3, 5, 6, 7, 7, 8, 8, 8, 8, 8, 7, 6, 4], [0, 2, 4, 5, 6, 7, 7, 7, 7, 7, 7, 6, 5, 3], [0, 4, 6, 7, 8, 8, 8, 8, 8, 8, 7, 6, 5, 5], [0, 3, 5, 6, 6, 6, 7, 7, 8, 8, 8, 7, 6, 5]];
const TOPPERS = ["none", "ears", "horns", "antenna", "tuft", "bow"], EYES = ["dots", "big", "sleepy", "wide"], MOUTHS = ["smile", "open", "fangs", "tongue", "cat"];

export function creature(name) {
  const r = rng(hash(name) ^ 0x9e3779b9), pickOf = (a) => a[Math.floor(r() * a.length)];
  const g = Array.from({ length: H }, () => Array(W).fill("."));
  const put = (x, y, ch) => { if (x >= 0 && x < W && y >= 0 && y < H) { g[y][x] = ch; g[y][W - 1 - x] = ch; } };          // always mirrored
  const prof = pickOf(PROFILES), top = 2 + Math.floor(r() * 2), topper = pickOf(TOPPERS), eyes = pickOf(EYES), mouth = pickOf(MOUTHS);
  // body: widths per row (half widths), outline around it, shade on the outer edge, a lighter belly
  const half = (row) => prof[Math.min(prof.length - 1, row)];
  for (let row = 0; row < prof.length; row++) {
    const y = top + row, w = half(row); if (w <= 0) continue;
    for (let dx = 0; dx < w; dx++) { const x = 7 - dx; put(x, y, dx >= w - 1 ? "k" : dx === w - 2 ? "d" : "p"); }
  }
  for (let y = top + prof.length - 1; y < H; y++) for (let x = 0; x < W; x++) if ("pds".includes(g[y][x]) && g[y][x] !== ".") g[y][x] = "k";   // flat bottom edge
  for (let row = Math.floor(prof.length / 2) + 1; row < prof.length - 1; row++) for (let dx = 0; dx < Math.min(3, half(row) - 3); dx++) put(7 - dx, top + row, "s");
  // topper
  const ty = top - 1;
  if (topper === "ears") { for (const x of [3, 4]) put(x, ty, "k"), put(x, ty + 1, x === 3 ? "d" : "a"); put(2, ty + 1, "k"); put(3, ty - 1, "k"); put(4, ty - 1, "k"); }
  if (topper === "horns") { put(4, ty, "a"); put(4, ty - 1, "a"); put(3, ty - 2, "a"); put(5, ty - 1, "k"); put(3, ty, "k"); }
  if (topper === "antenna") { put(7, ty, "k"); put(7, ty - 1, "k"); put(6, ty - 2, "a"); put(7, ty - 2, "a"); put(6, ty - 3, "a"); }
  if (topper === "tuft") { put(7, ty, "a"); put(6, ty - 1, "a"); put(7, ty - 1, "a"); put(5, ty, "a"); }
  if (topper === "bow") { put(5, ty, "a"); put(4, ty, "a"); put(6, ty, "k"); put(7, ty, "k"); put(5, ty - 1, "a"); put(4, ty - 1, "a"); }
  // eyes
  const ey = top + 4;
  if (eyes === "dots") { put(5, ey, "k"); put(5, ey + 1, "k"); }
  if (eyes === "big") { put(5, ey, "e"); put(4, ey, "e"); put(5, ey + 1, "e"); put(4, ey + 1, "e"); put(5, ey + 1, "k"); put(5, ey, "k"); }
  if (eyes === "sleepy") { put(4, ey + 1, "k"); put(5, ey + 1, "k"); put(6, ey + 1, "k"); put(5, ey, "e"); }
  if (eyes === "wide") { put(5, ey - 1, "e"); put(5, ey, "e"); put(4, ey, "e"); put(5, ey + 1, "e"); put(4, ey + 1, "e"); put(4, ey, "k"); put(4, ey - 1, "k"); put(6, ey - 1, "k"); }
  // cheeks and mouth
  put(3, ey + 2, "c");
  const my = ey + 3;
  if (mouth === "smile") { put(6, my, "m"); put(7, my, "m"); put(5, my - 1, "m"); }
  if (mouth === "open") { put(6, my, "m"); put(7, my, "m"); put(6, my + 1, "m"); put(7, my + 1, "m"); }
  if (mouth === "fangs") { put(5, my, "m"); put(6, my, "m"); put(7, my, "m"); put(6, my + 1, "e"); }
  if (mouth === "tongue") { put(6, my, "m"); put(7, my, "m"); put(7, my + 1, "c"); put(6, my + 1, "c"); }
  if (mouth === "cat") { put(7, my - 1, "m"); put(6, my, "m"); put(5, my - 1, "m"); put(8, my, "m"); }
  return g.map((row) => row.join(""));
}
export const SPRITE_W = W, SPRITE_H = H;

// A small trophy for the champion screen
export const TROPHY = [
  "..kkkkkkkkkkkk..", ".kyyyyyyyyyyyyk.", "kkyhhyyyyyyyykk.".slice(0, 16), "k.kyhyyyyyyyyk.k".slice(0, 16), "k.kyyyyyyyyyyk.k", "kkkyyyyyyyyyykkk", "..kyyyyyyyyyyk..", "...kyyyyyyyyk...", "....kkyyyykk....", ".....kkyykk.....", ".....kkyykk.....", "....kkyyyykk....", "...kyyyyyyyyk...", "..kddddddddddk..", "..kkkkkkkkkkkk..",
];
