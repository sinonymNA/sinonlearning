// A look of your own, taken from a picture: a poster, a map, a painting. Its
// colours are sorted into the parts a video needs, and every pair that has to
// be read together is pushed apart until it can be. Pure.
import type { Theme } from "./themes.ts";
import { themes } from "./themes.ts";
import type { Meta, OwnLook } from "./schema.ts";

// Every colour a scene reads comes through here.
export const themeOf = (meta: Pick<Meta, "theme" | "own" | "accent">): Theme => {
  const base: Theme = meta.own ? { ...themes.atlas, ...meta.own } : themes[meta.theme];
  return meta.accent ? { ...base, accent: meta.accent, bright: undefined, onAccent: inkFor(meta.accent) } : base;
};
const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const inkFor = (hex: string) => {
  const [r, g, b] = parts(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b < 150 ? "#FFFFFF" : "#1D1712";
};
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const curved = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const shine = (hex: string) => {
  const [r, g, b] = parts(hex).map((v) => linear(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const readable = (a: string, b: string) => (Math.max(shine(a), shine(b)) + 0.05) / (Math.min(shine(a), shine(b)) + 0.05);

// Lightness, strength and hue, evenly spaced to the eye (Oklab).
type Tone = { l: number; c: number; h: number };
export function toneOf(r: number, g: number, b: number): Tone {
  const [x, y, z] = [r, g, b].map((v) => linear(v / 255));
  const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z), m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z), s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, k = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, k), h: Math.atan2(k, a) };
}
export function hexOf({ l, c, h }: Tone): string {
  for (let k = c; ; k -= 0.005) {
    const a = k * Math.cos(h), b = k * Math.sin(h);
    const [x, y, z] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
    const rgb = [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z];
    // A colour no screen can show is made a little paler, never a different hue.
    if (k <= 0 || rgb.every((v) => v >= -0.002 && v <= 1.002)) return "#" + rgb.map((v) => Math.round(255 * curved(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, "0")).join("").toUpperCase();
  }
}
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// The picture's own colours, most common first.
export function coloursIn(pixels: Uint8ClampedArray | number[]): (Tone & { share: number })[] {
  const bins = new Map<number, [number, number, number, number]>();
  let all = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const key = ((pixels[i] >> 4) << 8) | ((pixels[i + 1] >> 4) << 4) | (pixels[i + 2] >> 4), b = bins.get(key) ?? [0, 0, 0, 0];
    b[0] += pixels[i]; b[1] += pixels[i + 1]; b[2] += pixels[i + 2]; b[3]++;
    bins.set(key, b);
    all++;
  }
  const found: (Tone & { share: number })[] = [];
  for (const [r, g, b, n] of [...bins.values()].sort((a, b) => b[3] - a[3])) {
    const t = toneOf(r / n, g / n, b / n);
    const near = found.find((o) => Math.hypot(o.l - t.l, o.c * Math.cos(o.h) - t.c * Math.cos(t.h), o.c * Math.sin(o.h) - t.c * Math.sin(t.h)) < 0.085);
    if (near) near.share += n / all;
    else found.push({ ...t, share: n / all });
  }
  return found.sort((a, b) => b.share - a.share);
}

// Pushed lighter or darker until it can be read against another colour.
function apart(t: Tone, on: string, least: number, up: boolean): string {
  let l = t.l, hex = hexOf(t);
  while (readable(hex, on) < least && l > 0.05 && l < 0.98) hex = hexOf({ ...t, l: (l += up ? 0.015 : -0.015) });
  return hex;
}

export function lookFrom(pixels: Uint8ClampedArray | number[]): OwnLook | null {
  const found = coloursIn(pixels);
  if (!found.length) return null;
  const mean = found.reduce((n, t) => n + t.l * t.share, 0), pale = mean > 0.74;
  const ground = found.find((t) => t.share > 0.04 && (pale ? t.l > 0.72 : t.l < 0.6)) ?? found[0];
  const g = { h: ground.h, c: Math.min(ground.c, pale ? 0.045 : 0.075) }, at = (l: number, c = g.c) => hexOf({ l, c, h: g.h });
  const bg = at(pale ? 0.91 : Math.min(0.33, Math.max(0.24, ground.l)));
  // The loudest colours: strong, and not just a speck.
  const loud = found.filter((t) => t.c > 0.055 && t.share > 0.004).sort((a, b) => b.c * b.share ** 0.25 - a.c * a.share ** 0.25);
  const first = loud[0] ?? { l: 0.7, c: 0.14, h: 1.45 };
  const second = loud.find((t) => turn(t.h, first.h) > 0.7) ?? { l: 0.58, c: Math.max(0.09, first.c * 0.8), h: first.h + 2.3 };
  const accent = apart({ ...first, l: pale ? Math.min(first.l, 0.58) : Math.max(first.l, 0.6), c: Math.max(first.c, 0.1) }, bg, 3.4, !pale);
  const ink = at(pale ? 0.23 : 0.97, pale ? 0.03 : 0.012), card = at(0.975, 0.012), onCard = at(0.22, 0.03), ocean = at(pale ? 0.8 : 0.4, Math.max(g.c, 0.03)), land = at(pale ? 0.985 : 0.94, 0.02);
  return {
    name: "Your look", bg, ink, card, onCard, ocean, land, accent,
    muted: apart({ l: pale ? 0.45 : 0.82, c: 0.03, h: g.h }, bg, 4.6, !pale), cardMuted: apart({ l: 0.48, c: 0.03, h: g.h }, card, 4.6, false),
    onAccent: readable("#FFFFFF", accent) >= readable("#1D1712", accent) ? "#FFFFFF" : "#1D1712",
    contour: at(pale ? 0.85 : 0.38), waterline: at(pale ? 0.66 : 0.55, Math.max(g.c, 0.04)), landSide: at(0.17, 0.03), border: at(pale ? 0.72 : 0.7, 0.03),
    highlight: apart({ ...second, l: Math.min(0.62, second.l), c: Math.max(second.c, 0.09) }, land, 2.4, false),
    alert: "#E0453A",
  };
}
