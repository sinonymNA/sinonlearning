"use client";

/* eslint-disable react-hooks/exhaustive-deps */

import { useEffect, useRef } from "react";
import { makeSprite } from "./PixelOcean";
import { glyphs, centred, textW } from "./pixelFont";

/**
 * Themed Abyss scenes: five original, procedurally drawn pixel worlds on a low-res canvas scaled up with image-rendering: pixelated.
 * The player's fish rides a little glass bowl on wheels; every correct answer rolls the world forward (distance = points x 10),
 * and the scene keeps drifting while you think. All art is generated in code.
 */
export type ThemeId = "movies" | "sports" | "music" | "tv" | "games" | "apwh" | "econ";
export type SceneMood = "idle" | "nope" | "good" | "great" | "miss";
type Props = { paused?: boolean; theme: ThemeId; era?: number; dist: number; fishId?: string | null; mood?: SceneMood; onDist?: (n: number) => void; onArrive?: () => void; arriveKey?: number };

const PX_PER_UNIT = 0.9;
const rnd = (i: number, salt = 0) => { const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return x - Math.floor(x); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const hex = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`; };
type G = CanvasRenderingContext2D;
type Cached = { cv: HTMLCanvasElement; at: number };
type C = { g: G; W: number; H: number; gy: number; sc: number; era: number; t: number; now: number; mood: SceneMood; calm: boolean; cache: Map<string, Cached> };
const makeCanvas = (w: number, h: number) => { const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.ceil(w)); cv.height = Math.max(1, Math.ceil(h)); return cv; };
/**
 * Cached parallax strip. The tiles of a layer are drawn ONCE into an offscreen canvas (a repeating band of `tiles` tiles) and blitted every
 * frame with wrap-around, instead of re-issuing hundreds of fillRect calls per frame. `refresh` (ms) re-renders the strip for layers that
 * animate (0 = static). Only the vertical band [top, top+hgt) is allocated, to keep memory small on phones.
 */
function S(c: C, key: string, p: number, spacing: number, tiles: number, refresh: number, top: number, hgt: number, fn: (g: G, i: number, x: number, t: number) => void) {
  const w = spacing * tiles, k = `${key}|${w}x${Math.round(hgt)}|${Math.round(top)}`;
  let st = c.cache.get(k);
  if (!st || (refresh > 0 && c.now - st.at > refresh)) {
    if (!st) { st = { cv: makeCanvas(w, hgt), at: 0 }; c.cache.set(k, st); }
    const og = st.cv.getContext("2d")!; og.clearRect(0, 0, st.cv.width, st.cv.height); og.imageSmoothingEnabled = false;
    og.save(); og.translate(0, -top);
    for (let i = -1; i <= tiles; i++) fn(og, ((i % tiles) + tiles) % tiles, i * spacing, c.t);
    og.restore(); st.at = c.now;
  }
  const off = Math.floor(c.sc * p) % w; for (let x = -off; x < c.W; x += w) c.g.drawImage(st.cv, x, Math.round(top));
}
/** Cached full-screen backdrop (sky gradient, moon, stars ...): drawn once per screen size. */
function B(c: C, key: string, fn: (g: G) => void) {
  const k = `${key}|${c.W}x${c.H}`; let st = c.cache.get(k);
  if (!st) { st = { cv: makeCanvas(c.W, c.H), at: 0 }; c.cache.set(k, st); const og = st.cv.getContext("2d")!; og.imageSmoothingEnabled = false; fn(og); }
  c.g.drawImage(st.cv, 0, 0);
}
/** Cached horizontally scrolling text strip (LED boards, marquees): the text is rasterised once. */
function T(c: C, key: string, text: string, scale: number, color: string, x: number, y: number, speed: number, clipW = c.W) {
  const k = `txt:${key}|${scale}`; let st = c.cache.get(k);
  if (!st) { const w = text.length * 4 * scale; st = { cv: makeCanvas(w, 6 * scale), at: 0 }; c.cache.set(k, st); const og = st.cv.getContext("2d")!; glyphs(og, text, 0, 0, color, scale); }
  const w = st.cv.width, off = Math.floor(speed) % w; c.g.save(); c.g.beginPath(); c.g.rect(x, y, clipW, st.cv.height); c.g.clip();
  for (let xx = x - off; xx < x + clipW; xx += w) c.g.drawImage(st.cv, xx, y); c.g.restore();
}
const R = (g: G, color: string, x: number, y: number, w: number, h: number) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
function bands(g: G, W: number, y0: number, y1: number, top: string, bot: string, n = 14, pow = 1) {
  const h = (y1 - y0) / n; for (let i = 0; i < n; i++) R(g, mix(top, bot, Math.pow(i / (n - 1), pow)), 0, y0 + i * h, W, h + 1);
}
function beam(g: G, x: number, y: number, ang: number, len: number, wid: number, color: string) {
  g.fillStyle = color; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(ang - wid) * len, y - Math.cos(ang - wid) * len); g.lineTo(x + Math.sin(ang + wid) * len, y - Math.cos(ang + wid) * len); g.closePath(); g.fill();
}
const star5 = (g: G, x: number, y: number, color: string) => { R(g, color, x, y - 3, 1, 7); R(g, color, x - 3, y, 7, 1); R(g, color, x - 2, y - 2, 5, 1); R(g, color, x - 1, y + 2, 3, 1); R(g, color, x - 2, y + 2, 1, 1); R(g, color, x + 2, y + 2, 1, 1); };

// ================================================================================================ MOVIES: Neon Boulevard
function movies(c: C) {
  const { g, W, H, gy, t } = c;
  B(c, "movies-bg", (g) => {
    bands(g, W, 0, gy, "#140a3a", "#ff6fa8", 16, 1.7);
    for (let i = 0; i < 46; i++) R(g, "#fff", rnd(i, 1) * W, rnd(i, 2) * gy * 0.5, 1, 1);
    const mx = W * 0.78, my = gy * 0.2; for (let yy = -11; yy <= 11; yy++) { const w = Math.floor(Math.sqrt(121 - yy * yy)); R(g, "#fff3c4", mx - w, my + yy, w * 2, 1); } R(g, "#e6d6a0", mx - 4, my - 3, 3, 3); R(g, "#e6d6a0", mx + 3, my + 3, 4, 3); R(g, "#e6d6a0", mx - 6, my + 4, 2, 2);
  });
  for (let i = 0; i < 8; i++) { g.globalAlpha = (Math.sin(t * 3 + i * 1.9) + 1) / 2; R(g, "#fff", rnd(i, 11) * W, rnd(i, 12) * gy * 0.45, 2, 2); } g.globalAlpha = 1;
  for (let k = 0; k < 3; k++) beam(g, W * (0.18 + k * 0.32), gy - 6, Math.sin(t * 0.55 + k * 2.1) * 0.55, gy * 1.1, 0.045, "rgba(255,255,255,.10)");
  S(c, "m-far", 0.12, 34, 14, 0, gy - 82, 82, (g, i, x) => { const h = 26 + rnd(i, 3) * 46; R(g, "#2a1260", x, gy - h, 24, h); for (let w = 0; w < 6; w++) if (rnd(i * 9 + w, 4) > 0.55) R(g, "#ffd27a", x + 3 + (w % 3) * 7, gy - h + 5 + Math.floor(w / 3) * 8, 3, 3); });
  S(c, "m-hill", 0.1, 520, 2, 0, gy - 60, 60, (g, i, x) => { R(g, "#1c0c46", x - 10, gy - 26, 200, 26); for (let k = 0; k < 14; k++) R(g, "#1c0c46", x - 10 + k * 14, gy - 26 - Math.round(Math.sin(k * 0.9 + i) * 3 + 4), 14, 8); glyphs(g, "STARLIGHT", x + 4, gy - 42, "#ffe9b8", 3); });
  S(c, "m-mid", 0.3, 58, 12, 0, gy - 92, 92, (g, i, x) => { const h = 40 + rnd(i, 5) * 40, w = 30 + rnd(i, 6) * 12; R(g, "#1a0b40", x, gy - h, w, h); R(g, rnd(i, 7) > 0.5 ? "#ff5d9e" : "#4cc3ff", x, gy - h, w, 1); for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) if (rnd(i * 20 + r * 3 + q, 8) > 0.4) R(g, "#ffcf6a", x + 4 + q * 9, gy - h + 6 + r * 9, 4, 4); });
  S(c, "m-theatre", 0.62, 430, 3, 110, gy - 80, 80, (g, i, x, tt) => {
    const bw = 150; R(g, "#20083e", x, gy - 74, bw, 74); R(g, "#341060", x, gy - 74, bw, 4); R(g, "#ff5d9e", x + 6, gy - 66, 3, 52); glyphs(g, "CINEMA", x + 14, gy - 68, "#ff7ab5", 2);
    R(g, "#0b0420", x + 18, gy - 50, bw - 36, 22); R(g, "#ffd23f", x + 17, gy - 51, bw - 34, 1); R(g, "#ffd23f", x + 17, gy - 28, bw - 34, 1);
    for (let b = 0; b < 15; b++) R(g, (Math.floor(tt * 4) + b) % 2 ? "#fff7c2" : "#ff9a3c", x + 18 + b * 8, gy - 52, 3, 2);
    const msg = " NOW SHOWING * TRIVIA NIGHT * "; const off = Math.floor(tt * 14) % (msg.length * 8); g.save(); g.beginPath(); g.rect(x + 18, gy - 50, bw - 36, 22); g.clip(); for (let r = 0; r < 3; r++) glyphs(g, msg, x + 20 - off + r * msg.length * 8, gy - 44, "#ffe9a8", 2); g.restore();
    R(g, "#20083e", x + 14, gy - 51, 4, 24); R(g, "#20083e", x + bw - 18, gy - 51, 4, 24);
    for (let p = 0; p < 3; p++) { R(g, ["#4cc3ff", "#ff5d9e", "#ffd23f"][p], x + 20 + p * 40, gy - 22, 28, 18); R(g, "#0b0420", x + 22 + p * 40, gy - 20, 24, 14); glyphs(g, "NEW", x + 26 + p * 40, gy - 17, "#fff", 1); }
  });
  S(c, "m-palm", 0.8, 140, 8, 130, gy - 82, 82, (g, i, x, tt) => { if (rnd(i, 9) > 0.7) return; const h = 46 + rnd(i, 10) * 14; R(g, "#0a0522", x, gy - h, 3, h); for (let f = 0; f < 6; f++) { const a = -2.6 + f * 0.62, sw = Math.sin(tt * 1.4 + i) * 1.2; for (let s = 1; s < 11; s++) R(g, "#0a0522", x + 1 + Math.cos(a) * s * 1.8 + sw * s * 0.1, gy - h + Math.sin(a) * s * 0.9 + s * s * 0.07, 2, 2); } });
  S(c, "m-lamp", 1, 96, 8, 0, gy - 52, 52, (g, i, x) => { R(g, "#241a40", x, gy - 36, 2, 36); R(g, "#241a40", x - 4, gy - 38, 7, 2); R(g, "#ffe9a8", x - 3, gy - 36, 5, 2); g.globalAlpha = 0.14; for (let r = 14; r > 2; r -= 4) { g.fillStyle = "#ffd27a"; g.beginPath(); g.arc(x, gy - 34, r, 0, 7); g.fill(); } g.globalAlpha = 1; });
  const sw = Math.round(H * 0.07); R(g, "#3a2a5e", 0, gy, W, sw); R(g, "#2a1d48", 0, gy + sw - 2, W, 2);
  S(c, "m-walk", 1, 64, 6, 0, gy, sw, (g, i, x) => star5(g, x + 20, gy + 8, i % 2 ? "#ffd23f" : "#ff8ac0"));
  R(g, "#120a22", 0, gy + sw, W, H - gy - sw); S(c, "m-dash", 1, 44, 8, 0, gy + sw, H - gy - sw, (g, i, x) => R(g, "#e9b84a", x, gy + sw + (H - gy - sw) * 0.52, 22, 2));
  R(g, "rgba(255,93,158,.28)", 0, gy + sw, W, 1);
}

// ================================================================================================ SPORTS: Hardwood Arena
function sports(c: C) {
  const { g, W, H, gy, t, mood } = c;
  B(c, "sports-bg", (g) => bands(g, W, 0, gy, "#070b1f", "#1b2a5c", 14, 1.2));
  for (let k = 0; k < 5; k++) beam(g, W * (0.1 + k * 0.2), 0, Math.sin(t * 0.4 + k) * 0.18, gy * 1.0, 0.07, "rgba(255,236,190,.07)");
  const oy = Math.round(gy * 0.22), oy2 = Math.round(gy * 0.3), sy0 = Math.round(gy * 0.52);
  S(c, "s-stands", 0.2, 5, 24, mood === "great" ? 110 : 1000, sy0 - 6, 52, (g, i, x, tt) => { for (let r = 0; r < 6; r++) { const y = sy0 + r * 7; const hop = mood === "great" ? Math.round(Math.abs(Math.sin(tt * 6 + i * 0.7 + r)) * 3) : rnd(i * 7 + r, 3) > 0.985 ? 1 : 0; const col = ["#e5484d", "#3b82f6", "#ffd23f", "#f1f5ff", "#4a5278", "#34d399"][Math.floor(rnd(i * 13 + r, 4) * 6)]; R(g, "#0a0f26", x, y + 2, 5, 6); R(g, col, x + 1, y - hop, 3, 3); R(g, "#d9a679", x + 1, y - hop - 2, 3, 2); } });
  S(c, "s-banner", 0.26, 140, 6, 0, oy, 48, (g, i, x) => { if (rnd(i, 5) > 0.75) return; const col = ["#e5484d", "#3b82f6", "#ffd23f"][Math.floor(rnd(i, 6) * 3)]; R(g, "#555e82", x + 8, oy, 1, 14); R(g, col, x, oy + 14, 18, 30); R(g, "#0a0f26", x, oy + 40, 18, 4); glyphs(g, String(Math.floor(rnd(i, 7) * 90) + 3), x + 3, oy + 22, "#0a0f26", 2); });
  S(c, "s-board", 0.42, 560, 2, 700, oy2 + 8, 44, (g, i, x, tt) => { const y0 = oy2; R(g, "#0e1430", x, y0 + 10, 120, 40); R(g, "#2b3a78", x, y0 + 10, 120, 2); R(g, "#2b3a78", x, y0 + 48, 120, 2); glyphs(g, "HOME", x + 8, y0 + 16, "#9fb4e8", 1); glyphs(g, "GUEST", x + 76, y0 + 16, "#9fb4e8", 1); const hs = 60 + Math.floor((c.sc / 90 + i * 7) % 60), gs = 55 + Math.floor((c.sc / 110 + i * 5) % 60); glyphs(g, String(hs), x + 8, y0 + 26, "#ff5d5d", 3); glyphs(g, String(gs), x + 76, y0 + 26, "#ff5d5d", 3); const sec = Math.floor(tt) % 60; glyphs(g, `${11 - Math.floor(tt / 60) % 12}:${String(59 - sec).padStart(2, "0")}`, x + 44, y0 + 38, "#ffd23f", 1); });
  S(c, "s-hoop", 0.7, 760, 2, 0, gy - 76, 76, (g, i, x) => { R(g, "#c9d0e6", x, gy - 62, 3, 62); R(g, "#f1f5ff", x - 24, gy - 74, 26, 20); R(g, "#cfd6ee", x - 22, gy - 72, 22, 16); R(g, "#e5484d", x - 14, gy - 66, 10, 7); R(g, "#ff7a2e", x - 20, gy - 52, 14, 2); for (let k = 0; k < 4; k++) R(g, "#f1f5ff", x - 19 + k * 3, gy - 50, 1, 7 - (k % 2)); });
  R(g, "#05070f", 0, gy - 12, W, 12); T(c, "led", "SPORTS ARENA * TRIVIA NIGHT * GAME ON * ", 1, "#ff9a3c", 0, gy - 9, t * 24 + c.sc * 1.4); R(g, "#e5484d", 0, gy - 1, W, 1);
  B(c, "sports-floor", (g) => { for (let y = gy, k = 0; y < H; y += 5, k++) R(g, k % 2 ? "#c98a46" : "#d99b55", 0, y, W, 5); });
  S(c, "s-plank", 1, 16, 8, 0, gy, H - gy, (g, i, x) => R(g, "rgba(120,70,20,.35)", x, gy, 1, H - gy));
  const fh = H - gy;
  S(c, "s-court", 1, 520, 3, 0, gy, fh, (g, i, x) => {
    g.strokeStyle = "rgba(255,244,214,.75)"; g.lineWidth = 2; g.beginPath(); g.ellipse(x + 40, gy + fh * 0.45, 96, fh * 0.4, 0, -1.5, 1.5); g.stroke();
    R(g, "rgba(229,72,77,.45)", x + 40, gy + fh * 0.22, 90, fh * 0.46); R(g, "rgba(255,244,214,.8)", x + 40, gy + fh * 0.22, 90, 1); R(g, "rgba(255,244,214,.8)", x + 40, gy + fh * 0.68, 90, 1); R(g, "rgba(255,244,214,.8)", x + 130, gy + fh * 0.22, 1, fh * 0.46);
    centred(g, "TRIVIA", x + 280, gy + fh * 0.32, "rgba(255,244,214,.55)", 4);
  });
  R(g, "rgba(255,255,255,.08)", 0, gy + 1, W, 2);
}

// ================================================================================================ MUSIC: Stage Lights
function music(c: C) {
  const { g, W, H, gy, t, mood } = c;
  B(c, "music-bg", (g) => { bands(g, W, 0, gy, "#08041a", "#2a0f55", 14, 1.3); R(g, "#1b1236", 0, 0, W, 5); for (let x = 0; x < W; x += 8) R(g, "#2b2050", x, 0, 1, 5); });
  const beat = (Math.sin(t * 6.3) + 1) / 2, eqH = Math.round(gy * 0.62);
  let eq = c.cache.get(`eq|${eqH}`); if (!eq) { eq = { cv: makeCanvas(5, eqH), at: 0 }; c.cache.set(`eq|${eqH}`, eq); const og = eq.cv.getContext("2d")!; for (let y = 0; y < eqH; y += 3) R(og, mix("#ff5d9e", "#4cc3ff", y / eqH), 0, eqH - y - 3, 5, 2); }
  for (let i = 0, n = Math.ceil(W / 7); i < n; i++) { const h = Math.min(eqH, Math.round(((Math.sin(t * 3 + i * 0.7) + Math.sin(t * 5.2 + i * 1.3) + 2) / 4) * gy * 0.5 + (mood === "great" ? gy * 0.12 : 0))); if (h > 2) g.drawImage(eq.cv, 0, eqH - h, 5, h, i * 7, gy - h, 5, h); }
  const cols = ["rgba(255,93,158,.17)", "rgba(76,195,255,.15)", "rgba(169,139,255,.17)", "rgba(255,210,63,.13)", "rgba(134,239,172,.12)"];
  for (let k = 0; k < 5; k++) beam(g, W * (0.08 + k * 0.21), 0, Math.sin(t * (0.7 + k * 0.13) + k * 1.7) * 0.7, gy * 1.15, 0.05, cols[k]);
  S(c, "mu-ball", 0.3, 520, 2, 110, 4, 50, (g, i, x, tt) => { R(g, "#5a4f86", x + 12, 5, 1, 22); for (let yy = -10; yy <= 10; yy++) { const w = Math.floor(Math.sqrt(100 - yy * yy)); for (let xx = -w; xx <= w; xx += 2) R(g, (xx + yy + Math.floor(tt * 8)) % 6 === 0 ? "#fff" : (xx / 2 + yy) % 2 ? "#aab4d8" : "#7d86b0", x + 12 + xx, 38 + yy, 2, 1); } });
  S(c, "mu-spk", 0.5, 340, 4, 80, gy - 62, 62, (g, i, x) => { R(g, "#0a0716", x, gy - 56, 30, 56); R(g, "#1b1238", x, gy - 56, 30, 2); for (const [cy, r] of [[gy - 40, 7], [gy - 18, 9]] as const) { const pr = r + beat * 1.6; g.fillStyle = "#2a2150"; g.beginPath(); g.arc(x + 15, cy, pr, 0, 7); g.fill(); g.fillStyle = "#07040f"; g.beginPath(); g.arc(x + 15, cy, pr - 3, 0, 7); g.fill(); } });
  B(c, "music-floor", (g) => { R(g, "#120a2a", 0, gy, W, H - gy); R(g, "#ff5d9e", 0, gy, W, 2); R(g, "rgba(255,93,158,.2)", 0, gy + 2, W, 3); for (let y = gy + 6; y < H; y += 9) R(g, "rgba(76,195,255,.07)", 0, y, W, 2); });
  S(c, "mu-plank", 1, 32, 6, 0, gy + 3, H - gy - 3, (g, i, x) => R(g, "rgba(169,139,255,.18)", x, gy + 3, 1, H - gy));
  for (let i = 0; i < 9; i++) { const x = (rnd(i, 3) * W + c.sc * 0.15 * (i % 3 + 1)) % W, y = gy - 20 - ((t * (10 + rnd(i, 4) * 12) + rnd(i, 5) * 200) % (gy * 0.8)); const col = ["#ff5d9e", "#4cc3ff", "#ffd23f", "#a98bff"][i % 4]; R(g, col, x, y, 4, 3); R(g, col, x + 3, y - 9, 1, 10); R(g, col, x + 4, y - 9, 3, 2); }
  S(c, "mu-crowd", 1.25, 20, 24, mood === "great" ? 90 : 220, H - 24, 24, (g, i, x, tt) => { const hh = 6 + rnd(i, 6) * 5, arm = (mood === "great" || rnd(i, 7) > 0.55) ? Math.sin(tt * 4 + i) * 3 : 0; R(g, "#05030f", x, H - hh, 9, hh); R(g, "#05030f", x + 2, H - hh - 4, 5, 4); if (rnd(i, 8) > 0.5) R(g, "#05030f", x + 8, H - hh - 3 + arm, 2, 5); });
}

// ================================================================================================ TV: Channel Wall
function tvScreen(g: G, x: number, y: number, w: number, h: number, kind: number, t: number, id: number) {
  switch (kind) {
    case 0: for (let yy = 0; yy < h; yy += 3) for (let xx = 0; xx < w; xx += 3) R(g, rnd(xx * 3 + yy * 7 + Math.floor(t * 12), id) > 0.5 ? "#dfe6f0" : "#4a5468", x + xx, y + yy, 3, 3); break;
    case 1: ["#e5e5e5", "#e5e51a", "#1ae5e5", "#1ae51a", "#e51ae5", "#e51a1a", "#1a1ae5"].forEach((cc, k) => R(g, cc, x + (k * w) / 7, y, w / 7 + 1, h)); break;
    case 2: R(g, "#12304a", x, y, w, h); g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(x + w / 2 + Math.sin(t * 2 + id) * w * 0.25, y + h / 2 + Math.cos(t * 3 + id) * h * 0.2, Math.min(w, h) * 0.22, 0, 7); g.fill(); break;
    case 3: R(g, "#2a0f55", x, y, w, h); for (let k = 0; k < 4; k++) R(g, ["#ff5d9e", "#4cc3ff", "#ffd23f", "#86efac"][k], x, y + ((k * 6 + t * 18 + id * 3) % h), w, 3); break;
    case 4: for (let yy = 0; yy < h; yy += 4) for (let xx = 0; xx < w; xx += 4) R(g, (xx + yy + Math.floor(t * 3)) % 8 === 0 ? "#ff5d9e" : "#1b1236", x + xx, y + yy, 4, 4); break;
    default: R(g, "#0a0a12", x, y, w, h); R(g, "#ff5d5d", x + 3, y + 3, 4, 4); glyphs(g, "REC", x + 9, y + 3, "#ff5d5d", 1);
  }
}
function tv(c: C) {
  const { g, W, H, gy, t } = c;
  R(g, "#120c1c", 0, 0, W, gy);
  const tw = 34, th = 27, rows = Math.ceil((gy + th) / th);
  // the whole wall is one cached strip; the screens change a few times a second (that is how channel-surfing reads anyway)
  S(c, "tv-wall", 0.5, tw, 24, 250, 0, gy, (g, i, x, tt) => {
    for (let row = 0; row < rows; row++) {
      const id = i * 31 + row * 7, y = row * th - 4, kind = Math.floor(rnd(id + Math.floor(tt / 3 + rnd(id, 2) * 4), 1) * 6);
      R(g, "#2c2c3c", x, y, tw - 2, th - 2); R(g, "#44445a", x, y, tw - 2, 1); R(g, "#0a0a12", x + 2, y + 2, tw - 6, th - 8);
      tvScreen(g, x + 3, y + 3, tw - 8, th - 10, kind, tt, id); R(g, "rgba(255,255,255,.07)", x + 3, y + 3, tw - 8, 3); R(g, "#6b6b80", x + tw - 6, y + th - 5, 2, 2);
      g.globalAlpha = 0.06; R(g, kind === 1 ? "#ffd23f" : "#9fd4ff", x - 2, y - 2, tw + 2, th + 2); g.globalAlpha = 1;
    }
  });
  const sy0 = Math.round(gy * 0.5);
  S(c, "tv-air", 0.4, 780, 2, 700, sy0 - 8, 36, (g, i, x, tt) => { const on = Math.floor(tt * 1.4) % 2; R(g, "#2a0a0a", x, sy0, 78, 26); R(g, on ? "#ff3b3b" : "#7a1a1a", x + 2, sy0 + 2, 74, 22); glyphs(g, "ON AIR", x + 10, sy0 + 8, on ? "#fff" : "#c46a6a", 3); R(g, "#555", x + 38, sy0 - 6, 2, 6); });
  g.globalAlpha = 0.07; R(g, "#fff", 0, (t * 40) % (gy + 20) - 10, W, 12); g.globalAlpha = 1;
  R(g, "#8f3d14", 0, gy, W, H - gy); R(g, "#3a1a08", 0, gy, W, 3);
  S(c, "tv-carpet", 1, 24, 8, 0, gy, H - gy, (g, i, x) => { R(g, "#b4531e", x, gy + 2, 12, 5); R(g, "#d4752c", x + 12, gy + 9, 12, 5); R(g, "#6e2d0e", x, gy + 16, 12, 5); });
  S(c, "tv-lamp", 1, 460, 2, 0, gy - 62, 62, (g, i, x) => { R(g, "#241a40", x + 6, gy - 48, 3, 48); R(g, "#241a40", x, gy - 4, 16, 4); R(g, "#ffd88a", x - 4, gy - 58, 22, 12); g.globalAlpha = 0.12; g.fillStyle = "#ffd88a"; g.beginPath(); g.arc(x + 7, gy - 52, 30, 0, 7); g.fill(); g.globalAlpha = 1; });
  S(c, "tv-sofa", 0.9, 640, 2, 0, gy - 32, 32, (g, i, x) => { R(g, "#3a1a3a", x, gy - 20, 70, 20); R(g, "#4e2450", x + 4, gy - 28, 62, 10); R(g, "#2a102a", x - 4, gy - 24, 8, 24); R(g, "#2a102a", x + 66, gy - 24, 8, 24); });
}

// ================================================================================================ GAMES: Pixel Kingdom
function games(c: C) {
  const { g, W, H, gy, t } = c;
  B(c, "games-bg", (g) => { bands(g, W, 0, gy, "#3fb4ff", "#c6efff", 14, 1); R(g, "#fff3a8", W * 0.8 - 9, gy * 0.18 - 9, 18, 18); R(g, "#fff9d4", W * 0.8 - 6, gy * 0.18 - 6, 12, 12); });
  for (let i = 0; i < 6; i++) { const cw = 30 + rnd(i, 1) * 26, x = ((rnd(i, 2) * (W + 120) - c.sc * 0.08 - t * (2 + i)) % (W + 120) + (W + 120)) % (W + 120) - 60, y = 14 + rnd(i, 3) * gy * 0.38; R(g, "#fff", x + 4, y, cw - 8, 4); R(g, "#fff", x, y + 4, cw, 5); R(g, "#fff", x + 8, y - 4, cw / 2, 4); R(g, "#cfe6f6", x + 2, y + 9, cw - 4, 2); }
  S(c, "g-mtn", 0.15, 160, 6, 0, gy - 70, 70, (g, i, x) => { const h = 30 + rnd(i, 4) * 34; for (let k = 0; k < h; k += 2) R(g, "#7fc3d8", x + Math.floor(k * 0.7), gy - k, 120 - Math.floor(k * 1.4), 2); });
  S(c, "g-hill", 0.3, 120, 8, 0, gy - 40, 40, (g, i, x) => { const h = 16 + rnd(i, 5) * 22; for (let k = 0; k < h; k += 2) R(g, "#59c36a", x + Math.floor(k * 0.9), gy - k, 120 - Math.floor(k * 1.8), 2); R(g, "#3a9a4c", x + 30, gy - h * 0.4, 3, 3); });
  S(c, "g-castle", 0.42, 820, 2, 150, gy - 112, 112, (g, i, x, tt) => { R(g, "#8a7bd0", x, gy - 54, 90, 54); for (let k = 0; k < 6; k++) R(g, "#8a7bd0", x + k * 16, gy - 60, 9, 6); R(g, "#6a5cb0", x + 34, gy - 28, 20, 28); R(g, "#2a1a5a", x + 38, gy - 22, 12, 22); R(g, "#6a5cb0", x + 6, gy - 82, 18, 28); R(g, "#6a5cb0", x + 66, gy - 82, 18, 28); for (const tx of [6, 66]) { R(g, "#ff5d9e", x + tx - 2, gy - 90, 22, 8); R(g, "#ff5d9e", x + tx + 2, gy - 96, 14, 6); } R(g, "#fff", x + 14, gy - 106, 1, 10); R(g, "#ffd23f", x + 15 + Math.round(Math.sin(tt * 5)), gy - 106, 7, 4); });
  const itop = Math.round(gy * 0.3);
  S(c, "g-isle", 0.55, 270, 5, 160, itop, Math.round(gy * 0.5), (g, i, x, tt) => { const y = gy * (0.34 + rnd(i, 6) * 0.3) + Math.sin(tt * 1.2 + i) * 3, w = 40 + rnd(i, 7) * 30; R(g, "#8b5a2b", x + 3, y + 5, w - 6, 8); R(g, "#6e4620", x + 8, y + 13, w - 16, 5); R(g, "#3fbf4f", x, y, w, 5); R(g, "#7be08a", x, y, w, 1); if (rnd(i, 8) > 0.5) { R(g, "#5a3a1a", x + w / 2, y - 12, 2, 12); R(g, "#2f9c3f", x + w / 2 - 5, y - 20, 12, 10); } });
  const gtop = Math.round(gy * 0.5) - 4;
  S(c, "g-gem", 0.78, 190, 5, 140, gtop, Math.round(gy * 0.12) + 24, (g, i, x, tt) => { const y = gy * 0.5 + rnd(i, 9) * gy * 0.1; R(g, "#c47f17", x, y, 15, 15); R(g, "#ffd23f", x + 1, y + 1, 13, 13); R(g, "#fff3a8", x + 1, y + 1, 13, 2); const sp = (Math.sin(tt * 5 + i) + 1) / 2; R(g, "#fff", x + 6, y + 4, 3, 7); R(g, "#fff", x + 4, y + 6, 7, 3); g.globalAlpha = sp; R(g, "#7be0ff", x + 7, y + 7, 1, 1); g.globalAlpha = 1; });
  S(c, "g-coin", 0.9, 38, 16, 120, gy - 48, 48, (g, i, x, tt) => { if (rnd(i, 10) > 0.4) return; const y = gy - 24 - Math.abs(Math.sin(i * 0.5)) * 16, w = Math.abs(Math.sin(tt * 5 + i)) * 5 + 1; R(g, "#c47f17", x + 4 - w / 2, y, w + 1, 8); R(g, "#ffd23f", x + 4 - w / 2 + 1, y + 1, Math.max(1, w - 1), 6); });
  R(g, "#8b5a2b", 0, gy, W, H - gy); R(g, "#3fbf4f", 0, gy, W, 5); R(g, "#7be08a", 0, gy, W, 1);
  S(c, "g-ground", 1, 16, 10, 0, gy, H - gy, (g, i, x) => { R(g, "#6e4620", x, gy + 8, 15, 1); R(g, "#6e4620", x + (i % 2 ? 8 : 0), gy + 16, 1, 8); R(g, "#a06a35", x + 2, gy + 11, 5, 3); R(g, "#2f9c3f", x, gy + 5, 3, 2 + (i % 3)); });
}

// ================================================================================================ AP WORLD HISTORY: Time Dive
// One sunken set piece per course unit on a seabed that gets darker the further back in time you go (unit 9 = today, bright; unit 1 = 1200, black-blue).
// Every wreck is drawn once into a cached parallax strip (era is part of the cache key), so a frame is a handful of blits.
const ERA_YEARS = ["1200-1450", "1200-1450", "1450-1750", "1450-1750", "1750-1900", "1750-1900", "1900-NOW", "1900-NOW", "1900-NOW"];
const ERA_TOP = ["#050c22", "#07122c", "#0a1c3a", "#0e2a4c", "#143e62", "#1b567a", "#23728f", "#2c8ea8", "#38a8bf"];
const ERA_BOT = ["#02050f", "#030918", "#050f20", "#08182c", "#0b2438", "#0f3347", "#134356", "#175465", "#1b6474"];
const ERA_SAND = ["#34384a", "#3c3e4c", "#4a4a54", "#5a5650", "#6e6a58", "#827a60", "#968c66", "#a89c70", "#bcae7c"];
function hullRows(g: G, x: number, y: number, w: number, h: number, col: string, hi: string) { for (let r = 0; r < h; r++) { const inset = Math.floor(r * 0.5); R(g, r === 0 ? hi : col, x + inset, y + r, w - inset * 2, 1); } }
function growth(g: G, x: number, w: number, by: number, salt: number) {
  for (let k = 0; k < Math.floor(w / 9); k++) { const px = x + 3 + k * 9 + rnd(k, salt) * 5, h = 3 + Math.floor(rnd(k, salt + 1) * 7); R(g, k % 3 === 0 ? "#d9648a" : "#2f9a68", px, by - h, 2, h); if (k % 2) R(g, "#37b57a", px + 1, by - h + 2, 1, h - 2); }
}
function wreck(g: G, era: number, ox: number, by: number, tt: number) {
  const tat = (i: number, salt: number) => rnd(i, salt) > 0.28;                        // tattered sail pieces
  switch (era) {
    case 1: {            // Chinese junk with battened sails
      hullRows(g, ox + 6, by - 22, 88, 22, "#5a2f1c", "#7a4a2c"); R(g, "#6b3a22", ox + 78, by - 36, 16, 16); R(g, "#2a160c", ox + 82, by - 30, 4, 4);
      R(g, "#3a2214", ox + 44, by - 74, 3, 52); for (let k = 0; k < 6; k++) if (tat(k, 3)) { R(g, "#b07a40", ox + 22, by - 70 + k * 8, 42, 7); R(g, "#7a5028", ox + 22, by - 70 + k * 8 + 7, 42, 1); }
      R(g, "#c0392b", ox + 47, by - 76, 10, 3); R(g, "#e8c25c", ox + 12, by - 20, 4, 2); growth(g, ox + 6, 88, by, 1); break;
    }
    case 2: {            // lateen-sailed dhow + trade jars
      hullRows(g, ox + 8, by - 16, 78, 16, "#6b4a2a", "#8a6238"); R(g, "#6b4a2a", ox + 6, by - 28, 5, 14); R(g, "#3a2614", ox + 44, by - 62, 2, 46);
      for (let xi = 18; xi <= 76; xi++) { const top = by - 22 - Math.round((xi - 18) * 0.62); if (tat(xi, 4)) R(g, "#d8c8a0", ox + xi, top, 1, by - 18 - top); }
      for (const [jx, jh] of [[92, 10], [102, 7], [110, 9]] as const) { R(g, "#e8eef5", ox + jx, by - jh, 7, jh); R(g, "#2d5fa8", ox + jx, by - jh + 3, 7, 2); R(g, "#2d5fa8", ox + jx + 1, by - 3, 5, 1); }
      growth(g, ox + 8, 78, by, 2); break;
    }
    case 3: {            // domed palace of a gunpowder empire, a cannon in the sand
      R(g, "#8a7a64", ox + 14, by - 24, 68, 24); R(g, "#6a5c4a", ox + 14, by - 24, 68, 2);
      for (let r = 0; r < 18; r++) { const dy = 17 - r, w = Math.floor(Math.sqrt(324 - dy * dy)); R(g, r % 6 === 0 ? "#3d8a8a" : "#4f9a9a", ox + 48 - w, by - 42 + r, w * 2, 1); }
      R(g, "#e8c85c", ox + 47, by - 52, 1, 10); R(g, "#e8c85c", ox + 46, by - 54, 3, 3);
      for (const mx of [8, 84]) { R(g, "#c8b896", ox + mx, by - 62, 5, 62); R(g, "#a89878", ox + mx, by - 40, 5, 2); R(g, "#3d8a8a", ox + mx - 1, by - 68, 7, 6); R(g, "#e8c85c", ox + mx + 2, by - 72, 1, 4); R(g, "#e8c85c", ox + mx + 1, by - 74, 3, 2); }
      for (let k = 0; k < 4; k++) R(g, "#1a1612", ox + 24 + k * 14, by - 18, 6, 10);
      R(g, "#2a2a32", ox + 104, by - 9, 24, 6); R(g, "#2a2a32", ox + 100, by - 11, 6, 8); R(g, "#46464f", ox + 112, by - 6, 8, 6); growth(g, ox + 14, 68, by, 3); break;
    }
    case 4: {            // Spanish-style galleon with treasure
      hullRows(g, ox + 6, by - 26, 92, 26, "#5a3a22", "#7e5430"); R(g, "#6b4528", ox + 72, by - 52, 26, 26); R(g, "#4a2e18", ox + 72, by - 52, 26, 3);
      for (let k = 0; k < 3; k++) R(g, "#f0d060", ox + 77 + k * 7, by - 44, 3, 3);
      for (const [mx, mh] of [[26, 56], [46, 68], [64, 50]] as const) { R(g, "#3a2616", ox + mx, by - 26 - mh, 3, mh); for (let k = 0; k < 3; k++) if (tat(mx + k, 5)) R(g, "#e6dcc0", ox + mx - 9, by - 26 - mh + 4 + k * 14, 21, 10); }
      R(g, "#6b4a12", ox + 108, by - 12, 16, 12); R(g, "#e8c040", ox + 108, by - 12, 16, 2); R(g, "#f4d84a", ox + 112, by - 16, 3, 4); R(g, "#f4d84a", ox + 118, by - 15, 3, 3);
      R(g, "#5a5a64", ox + 0, by - 14, 2, 14); R(g, "#5a5a64", ox - 3, by - 4, 8, 2); growth(g, ox + 6, 92, by, 4); break;
    }
    case 5: {            // revolutionary-era frigate, tattered tricolour
      hullRows(g, ox + 6, by - 24, 96, 24, "#363b46", "#4c5362"); R(g, "#e8e0c8", ox + 10, by - 15, 88, 2);
      for (let k = 0; k < 8; k++) R(g, "#0a0c10", ox + 16 + k * 10, by - 12, 4, 3);
      for (const [mx, mh] of [[28, 50], [52, 62], [76, 46]] as const) { R(g, "#2a1c12", ox + mx, by - 24 - mh, 3, mh); if (tat(mx, 6)) R(g, "#d9d2bc", ox + mx - 8, by - 24 - mh + 8, 19, 12); if (tat(mx + 1, 6)) R(g, "#d9d2bc", ox + mx - 7, by - 24 - mh + 24, 17, 10); }
      R(g, "#2a4fa8", ox + 55, by - 90, 3, 7); R(g, "#f0f0f0", ox + 58, by - 90, 3, 7); R(g, "#d83a3a", ox + 61, by - 90, 3, 7);
      for (let k = 0; k < 5; k++) R(g, "#20242c", ox + 112 + (k % 3) * 4, by - 4 - Math.floor(k / 3) * 4, 4, 4); growth(g, ox + 6, 96, by, 5); break;
    }
    case 6: {            // steamship with a funnel, a paddle wheel and a gear
      hullRows(g, ox + 4, by - 22, 100, 22, "#2b2e36", "#454a56"); R(g, "#8a2a24", ox + 10, by - 6, 88, 3); R(g, "#bfc3cc", ox + 26, by - 38, 30, 16); for (let k = 0; k < 4; k++) R(g, "#1a2a3a", ox + 30 + k * 7, by - 33, 4, 5);
      R(g, "#1a1a1e", ox + 62, by - 62, 12, 40); R(g, "#c0392b", ox + 62, by - 52, 12, 5); R(g, "#1a1a1e", ox + 60, by - 64, 16, 3);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; R(g, "#6a4a2a", ox + 94 + Math.round(Math.cos(a) * 9), by - 22 + Math.round(Math.sin(a) * 9), 2, 2); } R(g, "#6a4a2a", ox + 92, by - 24, 6, 4);
      R(g, "#7a6a52", ox + 118, by - 18, 14, 14); R(g, "#2b2e36", ox + 122, by - 14, 6, 6); for (const [dx, dy] of [[-3, 4], [14, 4], [4, -3], [4, 14]] as const) R(g, "#7a6a52", ox + 118 + dx, by - 18 + dy, 3, 5 - (dy === 4 ? 1 : 0)); growth(g, ox + 4, 100, by, 6); break;
    }
    case 7: {            // submarine and drifting mines
      R(g, "#4a5058", ox + 8, by - 20, 98, 14); R(g, "#4a5058", ox + 4, by - 17, 5, 8); R(g, "#4a5058", ox + 104, by - 17, 5, 8); R(g, "#5a626c", ox + 8, by - 20, 98, 2);
      R(g, "#3e444c", ox + 50, by - 34, 16, 14); R(g, "#3e444c", ox + 58, by - 46, 2, 12); R(g, "#3e444c", ox + 58, by - 46, 7, 2); R(g, "#2a2e34", ox + 78, by - 25, 12, 3); for (let k = 0; k < 9; k++) R(g, "#2e343a", ox + 14 + k * 10, by - 12, 1, 1);
      for (const mx of [126, 148]) { const cy = by - 24 - (mx % 3) * 6; for (let r = -5; r <= 5; r++) { const w = Math.floor(Math.sqrt(36 - r * r)); R(g, "#3a3f46", ox + mx - w, cy + r, w * 2 + 1, 1); } for (const [dx, dy] of [[0, -8], [0, 7], [-8, 0], [7, 0], [-6, -6], [6, 6], [6, -6], [-6, 6]] as const) R(g, "#c9ccd2", ox + mx + dx, cy + dy, 1, 1); R(g, "#2a2e34", ox + mx, cy + 6, 1, by - cy - 6); }
      growth(g, ox + 8, 98, by, 7); break;
    }
    case 8: {            // big submarine, a fallen satellite and a rocket nose
      R(g, "#2e3640", ox + 8, by - 26, 118, 20); R(g, "#2e3640", ox + 3, by - 22, 6, 12); R(g, "#2e3640", ox + 124, by - 22, 8, 12); R(g, "#3d4752", ox + 8, by - 26, 118, 3);
      R(g, "#2a3038", ox + 62, by - 44, 20, 18); R(g, "#2a3038", ox + 66, by - 48, 3, 4); R(g, "#c0392b", ox + 40, by - 18, 18, 2);
      R(g, "#23292f", ox + 118, by - 10, 14, 4); R(g, "#23292f", ox + 128, by - 14, 4, 12);
      const sx = ox + 154, sy = by - 12; for (let r = -6; r <= 6; r++) { const w = Math.floor(Math.sqrt(36 - r * r)); R(g, "#cfd6df", sx - w, sy + r, w * 2 + 1, 1); } R(g, "#9aa4b0", sx - 3, sy - 3, 3, 3);
      for (let k = 1; k <= 8; k++) { R(g, "#cfd6df", sx + 6 + k, sy - 6 - Math.floor(k / 2), 1, 1); R(g, "#cfd6df", sx - 6 - k, sy - 4 + Math.floor(k / 3), 1, 1); R(g, "#cfd6df", sx + 5 + k, sy + 4 + Math.floor(k / 2), 1, 1); }
      R(g, "#d83a3a", ox + 178, by - 12, 8, 3); R(g, "#e8ecf0", ox + 168, by - 12, 10, 3); growth(g, ox + 8, 118, by, 8); break;
    }
    default: {           // container ship, spilled boxes
      hullRows(g, ox + 6, by - 20, 126, 20, "#25395a", "#3a5280");
      const cols = ["#d9482b", "#2f80ed", "#f2c94c", "#27ae60", "#8e44ad", "#e67e22"];
      for (let c = 0; c < 6; c++) for (let r = 0; r < 3; r++) if (c + r < 6 && rnd(c * 3 + r, 9) > 0.1) R(g, cols[(c * 2 + r) % 6], ox + 14 + c * 17 + r, by - 20 - (r + 1) * 9, 16, 8);
      R(g, "#e8ecf0", ox + 114, by - 50, 12, 30); for (let k = 0; k < 3; k++) R(g, "#2a3a4a", ox + 116, by - 46 + k * 7, 8, 3);
      R(g, "#d9482b", ox + 140, by - 8, 16, 8); R(g, "#2f80ed", ox + 160, by - 8, 16, 8); R(g, "#f2c94c", ox + 150, by - 16, 16, 8);
      growth(g, ox + 6, 126, by, 9); break;
    }
  }
  void tt;
}
function apwh(c: C) {
  const { g, W, H, gy, t, era } = c, e = clamp(era, 1, 9), i = e - 1, dark = (9 - e) / 8;
  B(c, `apwh-bg${e}`, (g) => { bands(g, W, 0, gy, ERA_TOP[i], ERA_BOT[i], 16, 1.1); R(g, `rgba(190,240,255,${0.35 * (1 - dark)})`, 0, 0, W, 1); });
  for (let k = 0; k < 5; k++) beam(g, W * (0.06 + k * 0.22), 0, Math.PI + Math.sin(t * 0.3 + k * 1.7) * 0.22, gy * 1.0, 0.06, `rgba(200,245,255,${0.10 * (1 - dark) + 0.02})`);
  S(c, `ap-far${e}`, 0.12, 120, 8, 0, gy - 46, 46, (g, k, x) => { const h = 14 + rnd(k, 3) * 30; for (let r = 0; r < h; r += 2) R(g, mix(ERA_BOT[i], ERA_TOP[i], 0.28), x + Math.floor(r * 0.7), gy - r, 80 - Math.floor(r * 1.4), 2); });
  S(c, `ap-wreck${e}`, 0.6, 430, 4, 0, gy - 112, 114, (g, k, x) => {
    if (k % 2 === 0) wreck(g, e, x + 20, gy, 0);
    else { R(g, mix(ERA_SAND[i], "#000000", 0.25), x + 80, gy - 8, 30, 8); R(g, mix(ERA_SAND[i], "#000000", 0.4), x + 86, gy - 14, 18, 6); growth(g, x + 80, 30, gy, k); }
  });
  S(c, `ap-sign${e}`, 0.95, 760, 2, 0, gy - 44, 44, (g, k0, x0) => { const x = x0 + 330, k = k0; void k;
    R(g, "#6b5a3c", x + 41, gy - 30, 2, 30); R(g, "#2a3a4a", x + 14, gy - 40, 56, 19); R(g, "#e8c25c", x + 14, gy - 40, 56, 1); R(g, "#e8c25c", x + 14, gy - 22, 56, 1); R(g, "#e8c25c", x + 14, gy - 40, 1, 19); R(g, "#e8c25c", x + 69, gy - 40, 1, 19);
    centred(g, `UNIT ${e}`, x + 42, gy - 37, "#f3e3b0", 1); centred(g, ERA_YEARS[i], x + 42, gy - 29, "#9fdcdc", 1);
  });
  g.globalAlpha = 0.32 * dark; R(g, "#02060f", 0, 0, W, gy); g.globalAlpha = 1;          // deeper in time = darker water over the set pieces
  for (let k = 0; k < 6; k++) { const fx = ((rnd(k, 11) * (W + 60) - t * (5 + k * 2) - c.sc * 0.18) % (W + 60) + (W + 60)) % (W + 60) - 30, fy = gy * (0.18 + rnd(k, 12) * 0.5) + Math.sin(t * 1.4 + k) * 2; R(g, mix("#0a1c2c", "#6fd0d8", 0.25 + 0.4 * (1 - dark)), fx, fy, 5, 2); R(g, mix("#0a1c2c", "#6fd0d8", 0.25 + 0.4 * (1 - dark)), fx + 5, fy - 1, 2, 4); R(g, "#fff", fx, fy, 1, 1); }
  for (let k = 0; k < 26; k++) { g.globalAlpha = 0.35; R(g, "#d8f2ff", (rnd(k, 5) * W + c.sc * 0.1 * (k % 3 + 1)) % W, (rnd(k, 6) * gy + t * (4 + k % 5)) % gy, 1, 1); } g.globalAlpha = 1;
  R(g, ERA_SAND[i], 0, gy, W, H - gy); R(g, mix(ERA_SAND[i], "#000000", 0.35), 0, gy, W, 2);
  S(c, `ap-floor${e}`, 1, 22, 12, 0, gy, H - gy, (g, k, x) => { R(g, mix(ERA_SAND[i], "#000000", 0.18), x + 3, gy + 6 + rnd(k, 1) * (H - gy - 10), 8, 1); R(g, mix(ERA_SAND[i], "#ffffff", 0.12), x + 12, gy + 4 + rnd(k, 2) * (H - gy - 8), 4, 1); });
  if (e === 9) { const cy = gy + Math.round((H - gy) * 0.34); R(g, "rgba(80,255,220,.35)", 0, cy, W, 1); for (let k = 0; k < 5; k++) R(g, "rgba(150,255,235,.9)", ((t * 46 + k * 70 + c.sc * 0.4) % (W + 20)), cy, 6, 1); }
}

// ================================================================================================ ECONOMICS & PERSONAL FINANCE
// One sunken landmark per course topic on a seabed that darkens as the course goes deeper (topic 1 = bright shallows, topic 7 = the open ocean).
// Same technique as the history scene: each landmark strip is drawn once into a cached parallax strip (the topic is part of the cache key).
const EC_TOP = ["#2f9fb8", "#27889f", "#1f7288", "#195d72", "#14495c", "#0f384a", "#0b2a3a"];
const EC_BOT = ["#0e4a5c", "#0c3f50", "#0a3444", "#082b3a", "#06222e", "#051a24", "#04131b"];
const EC_SAND = ["#d8c58a", "#c9b57c", "#b6a370", "#9d8d63", "#847657", "#6a5f48", "#524a3a"];
const EC_NAME = ["SCARCITY", "MARKETS", "PAYCHECK", "INVEST", "CREDIT", "SAFETY", "TRADE"];
function coin(g: G, x: number, y: number, r = 5) { for (let k = -r; k <= r; k++) { const w = Math.floor(Math.sqrt(r * r - k * k)); R(g, "#c47f17", x - w, y + k, w * 2 + 1, 1); } for (let k = -r + 1; k <= r - 1; k++) { const w = Math.floor(Math.sqrt((r - 1) * (r - 1) - k * k)); R(g, "#f4cf4a", x - w, y + k, w * 2 + 1, 1); } R(g, "#fff1a8", x - 1, y - r + 2, 2, 2); }
function landmark(g: G, topic: number, ox: number, by: number) {
  switch (topic) {
    case 1: {            // a balance scale: scarcity is a trade-off
      R(g, "#7a5a2c", ox + 44, by - 70, 4, 70); R(g, "#7a5a2c", ox + 34, by - 4, 24, 4);
      for (let k = 0; k < 64; k++) R(g, "#b8924e", ox + 14 + k, by - 72 + Math.floor((k - 32) * 0.12), 1, 3);
      R(g, "#f4cf4a", ox + 43, by - 78, 6, 6);
      for (const x of [16, 28]) R(g, "#6d5a3a", ox + x, by - 69, 1, 22); R(g, "#b8924e", ox + 12, by - 47, 22, 3);
      for (const x of [58, 70]) R(g, "#6d5a3a", ox + x, by - 61, 1, 16); R(g, "#b8924e", ox + 54, by - 45, 22, 3);
      coin(g, ox + 18, by - 53); coin(g, ox + 28, by - 53); coin(g, ox + 23, by - 60); R(g, "#8a6a3a", ox + 60, by - 56, 10, 11); R(g, "#a8854a", ox + 60, by - 56, 10, 2);
      growth(g, ox + 34, 24, by, 11); break;
    }
    case 2: {            // a market stall with a supply-and-demand sign
      R(g, "#6b4a2a", ox + 12, by - 50, 3, 50); R(g, "#6b4a2a", ox + 92, by - 50, 3, 50);
      for (let k = 0; k < 8; k++) R(g, k % 2 ? "#f2efe6" : "#d9483b", ox + 8 + k * 12, by - 56, 12, 8);
      R(g, "#a8854a", ox + 12, by - 22, 83, 6); R(g, "#7a5a2c", ox + 16, by - 16, 75, 16);
      for (let k = 0; k < 5; k++) { R(g, ["#e8643c", "#f4cf4a", "#79c05a", "#e8643c", "#f4cf4a"][k], ox + 18 + k * 14, by - 28, 10, 6); }
      R(g, "#173247", ox + 110, by - 62, 40, 30); R(g, "#f4cf4a", ox + 110, by - 62, 40, 1);
      for (let k = 0; k < 24; k++) { R(g, "#5cd0ff", ox + 116 + k, by - 38 - Math.floor(k * 0.9), 2, 2); R(g, "#ff8a5c", ox + 116 + k, by - 58 + Math.floor(k * 0.9), 2, 2); }
      R(g, "#6b4a2a", ox + 128, by - 32, 3, 32); growth(g, ox + 12, 83, by, 12); break;
    }
    case 3: {            // a paycheck, a coin stack and a tax booth
      R(g, "#e8e2c8", ox + 8, by - 34, 56, 26); R(g, "#2d5f3a", ox + 8, by - 34, 56, 3); R(g, "#9a9680", ox + 12, by - 24, 30, 2); R(g, "#9a9680", ox + 12, by - 18, 22, 2); R(g, "#2d5f3a", ox + 46, by - 24, 14, 10);
      for (let k = 0; k < 6; k++) { R(g, "#c47f17", ox + 78, by - 6 - k * 5, 18, 5); R(g, "#f4cf4a", ox + 78, by - 6 - k * 5, 18, 3); }
      R(g, "#3a4a5a", ox + 112, by - 52, 44, 52); R(g, "#2a3644", ox + 112, by - 52, 44, 5); R(g, "#0e1620", ox + 120, by - 40, 28, 16); R(g, "#f4cf4a", ox + 120, by - 40, 28, 1);
      centred(g, "TAX", ox + 134, by - 48, "#f3e3b0", 1); R(g, "#7aa0c4", ox + 126, by - 36, 16, 3); growth(g, ox + 8, 56, by, 13); break;
    }
    case 4: {            // a bank vault door and a rising bar chart
      for (let r = -22; r <= 22; r++) { const w = Math.floor(Math.sqrt(22 * 22 - r * r)); R(g, "#6a7480", ox + 36 - w, by - 34 + r, w * 2 + 1, 1); }
      for (let r = -17; r <= 17; r++) { const w = Math.floor(Math.sqrt(17 * 17 - r * r)); R(g, "#8d98a6", ox + 36 - w, by - 34 + r, w * 2 + 1, 1); }
      R(g, "#d8dde3", ox + 33, by - 37, 6, 6); for (const [dx, dy] of [[-15, 0], [15, 0], [0, -15], [0, 15]] as const) R(g, "#d8dde3", ox + 35 + dx, by - 35 + dy, 3, 3);
      R(g, "#4a525c", ox + 10, by - 12, 52, 12);
      for (let k = 0; k < 6; k++) { const h = 12 + k * 9; R(g, k % 2 ? "#3fbf8f" : "#2f9a72", ox + 84 + k * 13, by - h, 10, h); R(g, "#7fe0b8", ox + 84 + k * 13, by - h, 10, 2); }
      R(g, "#d9dee4", ox + 82, by - 70, 1, 70); R(g, "#d9dee4", ox + 82, by - 1, 80, 1); growth(g, ox + 10, 52, by, 14); break;
    }
    case 5: {            // a house and a credit card
      R(g, "#8b6a52", ox + 14, by - 40, 60, 40); for (let r = 0; r < 24; r++) R(g, r % 6 === 0 ? "#6a3a2a" : "#8a4a34", ox + 6 + Math.floor(r * 0.6), by - 40 - r, 76 - Math.floor(r * 1.2), 1);
      R(g, "#3a2616", ox + 40, by - 26, 12, 26); R(g, "#f4cf4a", ox + 49, by - 14, 2, 2); R(g, "#cfe8f4", ox + 20, by - 32, 12, 12); R(g, "#cfe8f4", ox + 58, by - 32, 12, 12); R(g, "#7a5a2c", ox + 57, by - 50, 8, 10);
      for (let k = 0; k < 4; k++) R(g, "#2d3a4a", ox + 96 + k, by - 40 + k * 3, 52, 30 - k * 3);
      R(g, "#3a6fc4", ox + 98, by - 38, 52, 28); R(g, "#1a2a4a", ox + 98, by - 32, 52, 6); R(g, "#f4cf4a", ox + 104, by - 22, 10, 8); R(g, "#e8eef5", ox + 120, by - 20, 26, 2); R(g, "#e8eef5", ox + 120, by - 16, 18, 2);
      growth(g, ox + 14, 60, by, 15); break;
    }
    case 6: {            // an umbrella, a shield, and a phishing hook
      for (let r = 0; r < 26; r++) { const w = Math.floor(Math.sqrt(26 * 26 - (26 - r) * (26 - r))); R(g, r % 2 ? "#d9483b" : "#f2efe6", ox + 40 - w, by - 62 + r, w * 2, 1); }
      R(g, "#6b4a2a", ox + 39, by - 36, 3, 36); R(g, "#6b4a2a", ox + 33, by - 3, 8, 3); R(g, "#6b4a2a", ox + 33, by - 6, 3, 4);
      R(g, "#3a6fc4", ox + 88, by - 52, 36, 30); for (let r = 0; r < 16; r++) R(g, "#3a6fc4", ox + 88 + Math.floor(r * 0.5), by - 22 + r, 36 - r, 1); R(g, "#cfe0f4", ox + 92, by - 48, 28, 3); R(g, "#f4cf4a", ox + 104, by - 42, 4, 16); R(g, "#f4cf4a", ox + 98, by - 36, 16, 4);
      R(g, "#cfd6df", ox + 146, by - 66, 2, 46); R(g, "#cfd6df", ox + 138, by - 22, 10, 2); R(g, "#cfd6df", ox + 138, by - 28, 2, 8); R(g, "#cfd6df", ox + 137, by - 29, 3, 2); R(g, "#ff8a5c", ox + 150, by - 24, 6, 4);
      growth(g, ox + 30, 20, by, 16); break;
    }
    default: {           // a globe, a crane and spilled containers
      for (let r = -22; r <= 22; r++) { const w = Math.floor(Math.sqrt(22 * 22 - r * r)); R(g, "#2f78b8", ox + 36 - w, by - 46 + r, w * 2 + 1, 1); }
      for (const [x, y, w, h] of [[24, -52, 12, 8], [38, -42, 14, 12], [20, -38, 8, 6], [42, -58, 8, 6]] as const) R(g, "#4fa070", ox + x, by + y, w, h);
      R(g, "#d9dee4", ox + 18, by - 46, 36, 1); R(g, "#d9dee4", ox + 36, by - 68, 1, 44); R(g, "#6a7480", ox + 30, by - 20, 12, 20); R(g, "#6a7480", ox + 24, by - 4, 24, 4);
      const cols = ["#d9482b", "#2f80ed", "#f2c94c", "#27ae60"]; for (let k = 0; k < 4; k++) { R(g, cols[k], ox + 74 + k * 20, by - 10, 18, 10); R(g, "rgba(0,0,0,.25)", ox + 74 + k * 20, by - 10, 18, 2); }
      R(g, cols[1], ox + 86, by - 20, 18, 10); R(g, cols[2], ox + 106, by - 20, 18, 10);
      R(g, "#c0392b", ox + 150, by - 70, 4, 70); R(g, "#c0392b", ox + 130, by - 72, 40, 4); R(g, "#2a2a32", ox + 132, by - 68, 1, 30); growth(g, ox + 74, 80, by, 17); break;
    }
  }
}
function econ(c: C) {
  const { g, W, H, gy, t, era } = c, e = clamp(era, 1, 7), i = e - 1, dark = i / 6;
  B(c, `ec-bg${e}`, (g) => { bands(g, W, 0, gy, EC_TOP[i], EC_BOT[i], 16, 1.1); R(g, `rgba(200,245,255,${0.4 * (1 - dark)})`, 0, 0, W, 1); });
  for (let k = 0; k < 5; k++) beam(g, W * (0.06 + k * 0.22), 0, Math.PI + Math.sin(t * 0.3 + k * 1.7) * 0.22, gy * 1.0, 0.06, `rgba(200,245,255,${0.10 * (1 - dark) + 0.02})`);
  S(c, `ec-far${e}`, 0.12, 120, 8, 0, gy - 46, 46, (g, k, x) => { const h = 14 + rnd(k, 3) * 30; for (let r = 0; r < h; r += 2) R(g, mix(EC_BOT[i], EC_TOP[i], 0.28), x + Math.floor(r * 0.7), gy - r, 80 - Math.floor(r * 1.4), 2); });
  S(c, `ec-mark${e}`, 0.6, 430, 4, 0, gy - 112, 114, (g, k, x) => {
    if (k % 2 === 0) landmark(g, e, x + 20, gy);
    else { for (let q = 0; q < 3; q++) coin(g, x + 90 + q * 18, gy - 4 - (q % 2) * 2, 4); R(g, mix(EC_SAND[i], "#000000", 0.3), x + 70, gy - 6, 20, 6); growth(g, x + 70, 20, gy, k); }
  });
  S(c, `ec-sign${e}`, 0.95, 760, 2, 0, gy - 44, 44, (g, k0, x0) => { const x = x0 + 330; void k0;
    R(g, "#6b5a3c", x + 41, gy - 30, 2, 30); R(g, "#12304a", x + 14, gy - 40, 56, 19); R(g, "#f2c14e", x + 14, gy - 40, 56, 1); R(g, "#f2c14e", x + 14, gy - 22, 56, 1); R(g, "#f2c14e", x + 14, gy - 40, 1, 19); R(g, "#f2c14e", x + 69, gy - 40, 1, 19);
    centred(g, `TOPIC ${e}`, x + 42, gy - 37, "#f3e3b0", 1); centred(g, EC_NAME[i], x + 42, gy - 29, "#8fe0c0", 1);
  });
  g.globalAlpha = 0.3 * dark; R(g, "#02060f", 0, 0, W, gy); g.globalAlpha = 1;
  for (let k = 0; k < 6; k++) { const fx = ((rnd(k, 11) * (W + 60) - t * (5 + k * 2) - c.sc * 0.18) % (W + 60) + (W + 60)) % (W + 60) - 30, fy = gy * (0.18 + rnd(k, 12) * 0.5) + Math.sin(t * 1.4 + k) * 2; R(g, mix("#0a1c2c", "#6fd0d8", 0.25 + 0.4 * (1 - dark)), fx, fy, 6, 2); R(g, mix("#0a1c2c", "#6fd0d8", 0.25 + 0.4 * (1 - dark)), fx + 6, fy - 1, 2, 4); }
  for (let k = 0; k < 26; k++) { g.globalAlpha = 0.35; R(g, "#d8f2ff", (rnd(k, 5) * W + c.sc * 0.1 * (k % 3 + 1)) % W, (rnd(k, 6) * gy + t * (4 + k % 5)) % gy, 1, 1); } g.globalAlpha = 1;
  R(g, EC_SAND[i], 0, gy, W, H - gy); R(g, mix(EC_SAND[i], "#000000", 0.35), 0, gy, W, 2);
  S(c, `ec-floor${e}`, 1, 22, 12, 0, gy, H - gy, (g, k, x) => { R(g, mix(EC_SAND[i], "#000000", 0.18), x + 3, gy + 6 + rnd(k, 1) * (H - gy - 10), 8, 1); R(g, mix(EC_SAND[i], "#ffffff", 0.12), x + 12, gy + 4 + rnd(k, 2) * (H - gy - 8), 4, 1); });
}

const SCENES: Record<ThemeId, (c: C) => void> = { movies, sports, music, tv, games, apwh, econ };

// ================================================================================================ the vehicle: a fish in a rolling bowl
function bowl(c: C, st: { sprite: HTMLCanvasElement | null; hop: number }, x: number, ground: number, theme: ThemeId, moving: boolean, shake: number, dim: boolean) {
  const { g, t, sc } = c;
  const bounce = theme === "sports" ? Math.abs(Math.sin(sc * 0.045 + t * 2)) * 9 : Math.sin(t * 3.2) * 1.2;
  const y = ground - 4 - bounce - st.hop, squash = theme === "sports" ? 1 + (1 - bounce / 9) * 0.0 : 0;
  g.globalAlpha = dim ? 0.55 : 1;
  g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(x, ground + 2, 15 - bounce * 0.3, 3, 0, 0, 7); g.fill();
  // wheels
  for (const dx of [-9, 9]) { const wx = x + dx + shake; R(g, "#1a1a2a", wx - 4, y + 1, 9, 9); R(g, "#6b7090", wx - 3, y + 2, 7, 7); R(g, "#1a1a2a", wx - 1, y + 4, 3, 3); const a = sc * 0.18 + dx; R(g, "#c9cde6", wx + Math.round(Math.cos(a) * 2) - 0, y + 5 + Math.round(Math.sin(a) * 2), 1, 1); }
  R(g, "#ff5d9e", x - 12 + shake, y - 2, 25, 4); R(g, "#ffd23f", x - 12 + shake, y - 2, 25, 1);
  // glass
  const bx = x + shake, by = y - 15; g.fillStyle = "rgba(120,200,255,.35)"; g.beginPath(); g.arc(bx, by, 13, 0, 7); g.fill(); g.fillStyle = "rgba(70,150,230,.45)"; g.beginPath(); g.arc(bx, by + 2, 11, 0, Math.PI); g.fill();
  if (st.sprite) { g.imageSmoothingEnabled = false; g.drawImage(st.sprite, Math.round(bx - 11), Math.round(by - 11 + Math.sin(t * 2.4) * 1), 22, 22); }
  g.strokeStyle = "rgba(235,248,255,.85)"; g.lineWidth = 1; g.beginPath(); g.arc(bx, by, 13, 0, 7); g.stroke();
  R(g, "rgba(255,255,255,.85)", bx - 8, by - 9, 3, 1); R(g, "rgba(255,255,255,.85)", bx - 9, by - 8, 1, 3);
  for (let i = 0; i < 2; i++) R(g, "rgba(235,248,255,.8)", bx + 3 + i * 3, by - 6 - ((t * 9 + i * 5) % 7), 1, 1);
  g.globalAlpha = 1; void squash; void moving;
}

export default function ThemeScene({ paused = false, theme, era = 9, dist, fishId = null, mood = "idle", onDist, onArrive, arriveKey = 0 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cb = useRef({ onDist, onArrive }); cb.current = { onDist, onArrive };
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const cache = useRef<Map<string, Cached>>(new Map());
  const st = useRef({ cur: dist, from: dist, to: dist, start: 0, dur: 1, moving: false, sprite: null as HTMLCanvasElement | null, mood, theme, era, drift: 0, lastInt: -1, hop: 0, hopV: 0, parts: [] as { x: number; y: number; vx: number; vy: number; l: number; c: string }[], lastMood: mood });
  st.current.mood = mood; st.current.theme = theme; st.current.era = era;

  useEffect(() => {
    const s = st.current;
    if (Math.abs(dist - s.cur) < 0.5) { if (!s.moving) setTimeout(() => cb.current.onArrive?.(), 650); return; }
    s.from = s.cur; s.to = dist; s.start = performance.now(); s.dur = clamp(900 + Math.abs(dist - s.cur) * 3, 1300, 3600); s.moving = true;
  }, [dist, arriveKey]);

  useEffect(() => { let live = true; if (fishId) makeSprite(fishId).then((cv) => { if (live) st.current.sprite = cv; }); else st.current.sprite = null; return () => { live = false; }; }, [fishId]);

  useEffect(() => {
    const canvas = ref.current!, g = canvas.getContext("2d")!; let raf = 0, W = 150, H = 300, last = performance.now();
    const calm = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const resize = () => { const r = canvas.getBoundingClientRect(); const scale = clamp(r.height / 300, 2.6, 4.6); W = Math.max(120, Math.round(r.width / scale)); H = Math.max(120, Math.ceil(r.height / scale)); canvas.width = W; canvas.height = H; };
    const resizeAll = () => { resize(); cache.current.clear(); }; resizeAll(); const ro = new ResizeObserver(resizeAll); ro.observe(canvas);
    let lastDraw = 0, lastTheme = st.current.theme, lastEra = st.current.era;
    const frame = (now: number) => {
      if (pausedRef.current || document.hidden) { last = now; raf = requestAnimationFrame(frame); return; }
      if (!calm && now - lastDraw < 30) { raf = requestAnimationFrame(frame); return; }          // 30 fps is plenty for slow parallax and halves the work on phones
      const s = st.current, dt = Math.min(0.05, (now - last) / 1000); last = now; lastDraw = now; if (s.theme !== lastTheme || s.era !== lastEra) { cache.current.clear(); lastTheme = s.theme; lastEra = s.era; } const t = calm ? 0 : now / 1000;
      if (s.moving) { const f = Math.min(1, (now - s.start) / s.dur), e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2; s.cur = lerp(s.from, s.to, e); if (f >= 1) { s.moving = false; s.cur = s.to; cb.current.onArrive?.(); } }
      const iv = Math.round(s.cur); if (iv !== s.lastInt) { s.lastInt = iv; cb.current.onDist?.(iv); }
      if (!calm) s.drift += dt * (s.moving ? 70 : 9);
      const sc = s.cur * PX_PER_UNIT + s.drift;
      const gy = Math.round(H * 0.58);
      if (s.mood !== s.lastMood) { if (s.mood === "good" || s.mood === "great") s.hopV = s.mood === "great" ? 11 : 7; s.lastMood = s.mood; }
      if (s.hopV !== 0 || s.hop > 0) { s.hop = Math.max(0, s.hop + s.hopV * dt * 12); s.hopV -= dt * 26; if (s.hop <= 0) { s.hop = 0; s.hopV = 0; } }
      g.imageSmoothingEnabled = false;
      const ctx: C = { g, W, H, gy, sc, era: s.era, t, now, mood: s.mood, calm, cache: cache.current };
      SCENES[s.theme](ctx);
      // speed streaks while rolling
      if (s.moving && !calm) { g.globalAlpha = 0.5; for (let i = 0; i < 9; i++) R(g, "#fff", ((rnd(i, 3) * W - now * 0.6 * (1 + i % 3)) % W + W) % W, gy + 6 + rnd(i, 4) * (H - gy - 12), 10 + rnd(i, 5) * 16, 1); g.globalAlpha = 1; }
      const bx = Math.round(W * 0.5), ground = Math.round(H * 0.735);
      const shake = s.mood === "nope" ? Math.round(Math.sin(now / 35) * 2) : 0;
      if (s.mood === "great" && !calm && Math.random() < 0.7) s.parts.push({ x: bx + (Math.random() - 0.5) * 30, y: ground - 24, vx: (Math.random() - 0.5) * 50, vy: -50 - Math.random() * 40, l: 1, c: ["#ff5d9e", "#ffd23f", "#4cc3ff", "#86efac", "#fff"][Math.floor(Math.random() * 5)] });
      if (s.moving && !calm && Math.random() < 0.5) s.parts.push({ x: bx - 10, y: ground, vx: -30 - Math.random() * 30, vy: -8 - Math.random() * 8, l: 0.5, c: "rgba(255,255,255,.55)" });
      bowl(ctx, s, bx, ground, s.theme, s.moving, shake, s.mood === "miss");
      for (const p of s.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; p.l -= dt * 0.9; g.globalAlpha = clamp(p.l * 1.6, 0, 1); R(g, p.c, p.x, p.y, 2, 2); }
      g.globalAlpha = 1; s.parts = s.parts.filter((p) => p.l > 0);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return <canvas ref={ref} className="px-canvas" aria-hidden style={{ imageRendering: "pixelated" }} />;
}

export { textW };
