// The scissors: turns a rough loop drawn around someone into a paper cut-out.
// The geometry is pure; only `snip` touches a canvas.
import { dab, depth, edgeOf, fillLoop, hints, IN, lift, OUT, pieces, type Pt } from "./lift.ts";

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
export const outline = (loop: Pt[], look: Look, snug: boolean, dabs: Dab[] = []): Pt[] => cutLines(loop, look, snug, dabs)[0] ?? [];
// The same, with whatever is seen through it: the handle of a cup, the arm on a hip.
export function cutLines(loop: Pt[], look: Look, snug: boolean, dabs: Dab[] = [], through = false): Pt[][] {
  const { w, h, px } = look, r = BRUSH * Math.max(w, h);
  const scale = (p: Pt[]) => p.map(([x, y]): Pt => [x * w, y * h]);
  const drawn = scale(loop);
  let m = fillLoop(drawn, w, h);
  const size = (of: Uint8Array) => of.reduce((n, v) => n + v, 0);
  if (snug) {
    const known = hints(drawn, w, h);
    if (through) { const bare = backdrop(px, w, h, m); bare?.forEach((v, i) => { if (v) known[i] = OUT; }); }
    for (const d of dabs) dab(known, w, h, scale(d.path), r, d.keep ? IN : OUT);
    const found = lift(px, w, h, known);
    // If next to nothing stood out from its background, the drawing is the better guide.
    if (size(found) > size(m) * 0.12) m = found;
  }
  for (const d of dabs) dab(m, w, h, scale(d.path), r, d.keep ? 1 : 0);
  if (through && snug) m = Uint8Array.from(depth(m, w, h), (d) => (d > 1 ? 1 : 0)); // a hair inside, so that no backdrop comes along
  const edge = snug || dabs.length ? edgeOf(m, w, h) : drawn, soft = (e: Pt[]) => smooth(even(e, 2), snug ? 4 : 1).map(([x, y]): Pt => [Math.min(1, Math.max(0, x / w)), Math.min(1, Math.max(0, y / h))]);
  return edge.length < 3 ? [] : [soft(edge), ...(through ? holesIn(m, edge, w, h).map(soft) : [])];
}
// Things are often photographed on a plain sheet, a table or a wall. Its colour
// changes only slowly from one side to the other, so it can be worked out for
// every pixel from what lies outside the loop: whatever inside looks the same
// is backdrop too. Null when what lies outside is not plain.
export function backdrop(px: Uint8ClampedArray, w: number, h: number, inside: Uint8Array): Uint8Array | null {
  const base = (i: number) => { const x = (i % w) / w - 0.5, y = Math.floor(i / w) / h - 0.5; return [1, x, y, x * x, x * y, y * y]; }, out: number[] = [], N = 6;
  for (let i = 0; i < w * h; i += 3) if (!inside[i]) out.push(i);
  if (out.length < 300) return null;
  let use = out, fit: number[][] = [], spread = 0;
  const off = (i: number, b = base(i)) => Math.hypot(...[0, 1, 2].map((c) => px[i * 4 + c] - fit[c].reduce((s, v, k) => s + v * b[k], 0)));
  for (let go = 0; go < 4; go++) { // each time without what does not belong: a label, a ruler, a shadow
    const A = Array.from({ length: N }, () => new Array(N + 3).fill(0));
    for (const i of use) { const b = base(i); for (let r = 0; r < N; r++) { for (let c = 0; c < N; c++) A[r][c] += b[r] * b[c]; for (let c = 0; c < 3; c++) A[r][N + c] += b[r] * px[i * 4 + c]; } }
    for (let r = 0; r < N; r++) { A[r][r] += 1e-3; const p = A[r][r]; for (let q = 0; q < N; q++) if (q !== r) { const f = A[q][r] / p; for (let c = r; c < N + 3; c++) A[q][c] -= A[r][c] * f; } }
    fit = [0, 1, 2].map((c) => A.map((r, k) => r[N + c] / r[k]));
    const far = out.map((i) => off(i)), mid = [...far].sort((a, b) => a - b)[Math.floor(far.length * 0.5)], most = Math.max(9, mid * 3);
    use = out.filter((_, k) => far[k] < most); spread = mid;
  }
  if (use.length < out.length * 0.55 || spread > 11) return null;
  const near = Math.max(13, spread * 3.4), like = new Uint8Array(w * h), sure = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!inside[i]) continue; const d = off(i), step = Math.max(...[0, 1, 2].map((c) => Math.max(Math.abs(px[(i + 1) * 4 + c] - px[(i - 1) * 4 + c]), Math.abs(px[(i + w) * 4 + c] - px[(i - w) * 4 + c])))); like[i] = d < near && step < 16 ? 1 : 0; sure[i] = d < near * 0.7 && step < 10 ? 1 : 0; }
  // In from the outside it may go anywhere; shut in by the thing itself, only where it is large and surely the same.
  const deep = depth(like, w, h), core = Uint8Array.from(deep, (d) => (d > 1.5 ? 1 : 0)), p = pieces(Uint8Array.from(core, (v, i) => (v || !inside[i] ? 1 : 0)), w, h), open = new Set<number>(), n = p.size.map(() => 0), sum = p.size.map(() => 0), size = inside.reduce((a, v) => a + v, 0);
  p.of.forEach((k, i) => { if (!k) return; if (!inside[i]) open.add(k); else { n[k]++; sum[k] += sure[i]; } });
  const bare = Uint8Array.from(p.of, (k, i) => (k && inside[i] && (open.has(k) || (n[k] > size * 0.006 && sum[k] > n[k] * 0.86)) ? 1 : 0)), back = depth(bare, w, h, 1);
  return Uint8Array.from(back, (d, i) => (inside[i] && d <= 1.5 && like[i] ? 1 : 0));
}
// What is empty inside an edge. Glints and specks are not holes.
export function holesIn(m: Uint8Array, edge: Pt[], w: number, h: number): Pt[][] {
  const whole = fillLoop(edge, w, h), size = whole.reduce((n, v) => n + v, 0), open = Uint8Array.from(whole, (v, i) => (v && !m[i] ? 1 : 0)), p = pieces(open, w, h), out: { n: number; line: Pt[] }[] = [], deep = depth(open, w, h), most = new Float32Array(p.size.length);
  p.of.forEach((k, i) => { if (deep[i] > most[k]) most[k] = deep[i]; });
  p.size.forEach((n, k) => { if (k && n > size * 0.004 && most[k] > Math.max(w, h) * 0.009) { const line = edgeOf(Uint8Array.from(p.of, (v) => (v === k ? 1 : 0)), w, h); if (line.length > 8) out.push({ n, line }); } });
  return out.sort((a, b) => b.n - a.n).slice(0, 8).map((x) => x.line);
}
// The outline of a picture that is already cut out, or null when it is not.
export function cutAlready(img: HTMLImageElement): { look: Look; lines: Pt[][] } | null {
  const k = Math.min(1, LOOK / Math.max(img.naturalWidth, img.naturalHeight)), { c, g } = canvas(img.naturalWidth * k, img.naturalHeight * k), { width: w, height: h } = c;
  g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); let n = 0;
  for (let i = 0; i < m.length; i++) n += m[i] = px[i * 4 + 3] > 127 ? 1 : 0;
  if (n > m.length * 0.97 || n < m.length * 0.02) return null;
  const edge = edgeOf(m, w, h), soft = (e: Pt[]) => smooth(even(e, 2), 2).map(([x, y]): Pt => [x / w, y / h]);
  return edge.length < 8 ? null : { look: { w, h, px }, lines: [soft(edge), ...holesIn(m, edge, w, h).map(soft)] };
}

export async function snip(img: HTMLImageElement, loop: Pt[], border: boolean, holes: Pt[][] = []): Promise<Cut> {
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
  for (const o of holes) { o.forEach(([x, y], i) => path[i ? "lineTo" : "moveTo"]((x - box.x) * iw * k + pad, (y - box.y) * ih * k + pad)); path.closePath(); }
  g.clip(path, "evenodd");
  g.imageSmoothingQuality = "high";
  g.drawImage(img, pad - box.x * iw * k, pad - box.y * ih * k, iw * k, ih * k);
  g.restore();
  const blob = (await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", 0.92))) ?? (await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png")));
  if (!blob) throw new Error("This picture could not be saved.");
  return { blob, aspect: c.width / c.height, box };
}
