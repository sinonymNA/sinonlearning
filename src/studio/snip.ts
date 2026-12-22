// The scissors: turns a rough loop drawn around someone into a paper cut-out.
// The geometry is pure; only `snip` touches a canvas.
import { dab, edgeOf, fillLoop, hints, IN, lift, OUT, type Pt } from "./lift.ts";

const gap = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// The same loop as evenly spaced points, `step` apart. Coordinates in pixels.
export function even(loop: Pt[], step: number): Pt[] {
  const out: Pt[] = [];
  let left = 0;
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length], long = gap(a, b);
    let at = left;
    for (; at < long; at += step) out.push([a[0] + ((b[0] - a[0]) * at) / long, a[1] + ((b[1] - a[1]) * at) / long]);
    left = at - long;
  });
  return out;
}

export function smooth(loop: Pt[], times: number): Pt[] {
  let p = loop;
  for (let k = 0; k < times; k++) p = p.map((b, i) => {
    const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length];
    return [(a[0] + b[0] * 2 + c[0]) / 4, (a[1] + b[1] * 2 + c[1]) / 4];
  });
  return p;
}

// An uneven border, the way scissors leave one: between 0.7 and 1.3 of `edge`.
export function wobble(i: number, n: number): number {
  const t = (i / n) * Math.PI * 2;
  return 1 + 0.14 * Math.sin(t * 7 + 1) + 0.1 * Math.sin(t * 17 + 2) + 0.06 * Math.sin(t * 41);
}

export const area = (loop: Pt[]) => Math.abs(loop.reduce((s, a, i) => s + a[0] * loop[(i + 1) % loop.length][1] - loop[(i + 1) % loop.length][0] * a[1], 0)) / 2;

const MAX = 1600, LOOK = 400; // the longest side of the cut-out, and of the copy the outline is found on
export type Cut = { blob: Blob; aspect: number; box: { x: number; y: number; w: number; h: number } }; // box: where it was, in fractions

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return { c, g: c.getContext("2d", { willReadFrequently: true })! };
};

// A small copy, to find the outline on.
export type Look = { w: number; h: number; px: Uint8ClampedArray };
export function lookAt(img: HTMLImageElement): Look {
  const k = Math.min(1, LOOK / Math.max(img.naturalWidth, img.naturalHeight));
  const { c, g } = canvas(img.naturalWidth * k, img.naturalHeight * k);
  // See-through parts read as white paper.
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  return { w: c.width, h: c.height, px: g.getImageData(0, 0, c.width, c.height).data };
}

export type Dab = { keep: boolean; path: Pt[] }; // a stroke of the touch-up brush
export const BRUSH = 0.022; // its radius, as a part of the picture's longest side

// The line the scissors will follow, in fractions of the picture: round what
// is inside the loop (`snug`), or exactly where the loop was drawn.
export function outline(loop: Pt[], look: Look, snug: boolean, dabs: Dab[] = []): Pt[] {
  const { w, h, px } = look, r = BRUSH * Math.max(w, h);
  const scale = (p: Pt[]) => p.map(([x, y]): Pt => [x * w, y * h]);
  const drawn = scale(loop);
  let m = fillLoop(drawn, w, h);
  const size = (of: Uint8Array) => of.reduce((n, v) => n + v, 0);
  if (snug) {
    const known = hints(drawn, w, h);
    for (const d of dabs) dab(known, w, h, scale(d.path), r, d.keep ? IN : OUT);
    const found = lift(px, w, h, known);
    // If next to nothing stood out from its background, the drawing is the better guide.
    if (size(found) > size(m) * 0.12) m = found;
  }
  for (const d of dabs) dab(m, w, h, scale(d.path), r, d.keep ? 1 : 0);
  const edge = snug || dabs.length ? edgeOf(m, w, h) : drawn;
  return edge.length < 3 ? [] : smooth(even(edge, 2), snug ? 4 : 1).map(([x, y]) => [Math.min(1, Math.max(0, x / w)), Math.min(1, Math.max(0, y / h))]);
}

export async function snip(img: HTMLImageElement, loop: Pt[], border: boolean): Promise<Cut> {
  const xs = loop.map((p) => p[0]), ys = loop.map((p) => p[1]);
  const box = { x: Math.min(...xs), y: Math.min(...ys), w: 0, h: 0 };
  box.w = Math.max(...xs) - box.x;
  box.h = Math.max(...ys) - box.y;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const k = Math.min(1, MAX / Math.max(box.w * iw, box.h * ih));
  const w = box.w * iw * k, h = box.h * ih * k;
  const edge = border ? Math.max(5, Math.max(w, h) * 0.013) : 0, pad = Math.ceil(edge * 1.4) + 1;
  const { c, g } = canvas(w + pad * 2, h + pad * 2);
  const pts = loop.map(([x, y]): Pt => [(x - box.x) * iw * k + pad, (y - box.y) * ih * k + pad]);
  const path = new Path2D();
  pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  if (edge) {
    g.fillStyle = "#FBFAF6";
    g.fill(path);
    const dots = even(pts, Math.max(1, edge * 0.3));
    for (let i = 0; i < dots.length; i++) {
      g.beginPath();
      g.arc(dots[i][0], dots[i][1], edge * wobble(i, dots.length), 0, Math.PI * 2);
      g.fill();
    }
  }
  g.save();
  g.clip(path);
  g.imageSmoothingQuality = "high";
  g.drawImage(img, pad - box.x * iw * k, pad - box.y * ih * k, iw * k, ih * k);
  g.restore();
  const blob = (await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", 0.92))) ?? (await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png")));
  if (!blob) throw new Error("This picture could not be saved.");
  return { blob, aspect: c.width / c.height, box };
}
