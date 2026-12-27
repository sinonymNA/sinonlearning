// Colours for the peoples on a map: enough of them to tell a dozen apart, on
// this theme's land, for every kind of eye. The theme's own come first. Pure.
import { hexOf, toneOf } from "./look.ts";
import type { Theme } from "./themes.ts";
import { contrast } from "./tidy.ts";

type C3 = [number, number, number];
const rgb = (c: string): C3 => { const six = c.length < 7 ? [...c.slice(1, 4)].map((x) => x + x).join("") : c.slice(1, 7); return [0, 2, 4].map((i) => parseInt(six.slice(i, i + 2), 16)) as C3; };
export const mix = (a: string, b: string, t: number) => { const [x, y] = [rgb(a), rgb(b)]; return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), unlin = (v: number) => 255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
// How the two common kinds of colour blindness see it (Machado and others, 2009).
const eyes: (number[][] | null)[] = [null, [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]], [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]];
const lab = (c: C3): C3 => { const t = toneOf(...c); return [t.l, t.c * Math.cos(t.h), t.c * Math.sin(t.h)]; };
const seen = (c: string): C3[] => { const l = rgb(c).map(lin); return eyes.map((m) => lab(m ? (m.map((r) => unlin(r[0] * l[0] + r[1] * l[1] + r[2] * l[2])) as C3) : rgb(c))); };
// How different two colours look, to whoever finds them most alike.
export const unlike = (a: string, b: string) => { const x = seen(a), y = seen(b); return Math.min(...x.map((p, i) => Math.hypot(p[0] - y[i][0], p[1] - y[i][1], p[2] - y[i][2]))); };

// Lettering that can be read on a colour.
export const wordsOn = (c: string) => (contrast("#FFFFFF", c) >= 3.6 || contrast("#FFFFFF", c) > contrast("#1D1712", c) ? "#FFFFFF" : "#1D1712");
export const WASH = 0.66; // how much of its colour lies over the land
const inks = ["#244689", "#BD6954", "#398B8B", "#8A6020", "#7A5185", "#334F20", "#642737", "#6E7EBD", "#CC6677", "#332288", "#117733", "#882255", "#44AA99", "#999933", "#AA4499", "#C48A5A", "#88CCEE", "#DDCC77"];
const made = new Map<string, string[]>();
export function mapColors(t: Theme): string[] {
  const own = [t.accent, t.sides?.[0], t.highlight, t.sides?.[1]].filter((c): c is string => !!c), key = [t.land, t.world, ...own].join();
  const had = made.get(key);
  if (had) return had;
  const pale = toneOf(...rgb(t.land)).l > 0.7, more = inks.flatMap((c) => { const x = toneOf(...rgb(c)); return pale ? [c, hexOf({ ...x, l: x.l * 0.72 })] : [hexOf({ ...x, l: 0.8, c: Math.min(0.13, x.c) }), hexOf({ ...x, l: 0.93, c: Math.min(0.1, x.c) }), hexOf({ ...x, l: 0.24, c: Math.min(0.08, x.c) })]; });
  // The silent screen was tinted, not coloured.
  const pool = t.world === "newsreel" ? more.map((c) => { const x = toneOf(...rgb(c)); return hexOf({ ...x, c: x.c * 0.55 }); }) : more;
  const fits = (c: string) => contrast(c, t.land) >= 1.7, wash = (c: string) => mix(t.land, c, WASH), list: string[] = [];
  const least = (c: string) => Math.min(1, ...list.map((o) => unlike(wash(o), wash(c))));
  for (const c of own) if (fits(c) && least(c) > 0.1) list.push(c);
  const left = pool.filter(fits);
  while (list.length < 12 && left.length) {
    const far = left.map((c) => ({ c, d: least(c) })).reduce((a, b) => (b.d > a.d ? b : a));
    if (far.d < 0.035) break;
    list.push(far.c);
  }
  made.set(key, list);
  return list;
}
