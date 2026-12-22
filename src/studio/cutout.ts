// Turns a picture on a plain background into a cut-out with a white paper
// edge. It works outwards from the picture's edges, clearing colours close to
// what it finds there, so it suits scans, stamps, maps, coins and studio
// photos. It cannot find a person in a busy photograph.
const MAX = 1600;

export async function cutOut(blob: Blob, tolerance: number, outline: boolean): Promise<{ blob: Blob; aspect: number; cleared: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX / Math.max(img.naturalWidth || 1000, img.naturalHeight || 1000));
    const w = Math.max(1, Math.round((img.naturalWidth || 1000) * scale)), h = Math.max(1, Math.round((img.naturalHeight || 1000) * scale));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, w, h);
    const data = g.getImageData(0, 0, w, h);
    const cleared = clearBackground(data.data, w, h, tolerance);
    g.putImageData(data, 0, 0);
    const box = bounds(data.data, w, h);
    const edge = outline ? Math.max(4, Math.round(Math.max(box.w, box.h) * 0.014)) : 0;
    const out = document.createElement("canvas");
    out.width = box.w + edge * 2 + 2;
    out.height = box.h + edge * 2 + 2;
    const o = out.getContext("2d")!;
    const put = (dx: number, dy: number) => o.drawImage(c, box.x, box.y, box.w, box.h, edge + 1 + dx, edge + 1 + dy, box.w, box.h);
    if (edge) {
      for (let i = 0; i < 40; i++) put(Math.cos((i / 40) * Math.PI * 2) * edge, Math.sin((i / 40) * Math.PI * 2) * edge);
      o.globalCompositeOperation = "source-in";
      o.fillStyle = "#fff";
      o.fillRect(0, 0, out.width, out.height);
      o.globalCompositeOperation = "source-over";
    }
    put(0, 0);
    const png = await new Promise<Blob | null>((ok) => out.toBlob(ok, "image/png"));
    if (!png) throw new Error("This picture could not be saved.");
    return { blob: png, aspect: out.width / out.height, cleared };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Clears from the borders inwards; returns the share of the picture removed.
export function clearBackground(px: Uint8ClampedArray, w: number, h: number, tolerance: number): number {
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  // The background is the average of the corners' surroundings, plus whatever
  // each step finds next to it, so gentle shading is followed.
  const limit = tolerance * tolerance * 3;
  const border = stack.map((i) => i * 4).filter((i) => px[i + 3] > 0);
  const mid = (k: number) => border.map((i) => px[i + k]).sort((a, b) => a - b)[border.length >> 1] ?? 255;
  const bg = [mid(0), mid(1), mid(2)];
  const far = (i: number, r: number, g: number, b: number) => (px[i] - r) ** 2 + (px[i + 1] - g) ** 2 + (px[i + 2] - b) ** 2;
  let gone = 0;
  while (stack.length) {
    const p = stack.pop()!;
    if (seen[p]) continue;
    const i = p * 4;
    if (px[i + 3] > 0 && far(i, bg[0], bg[1], bg[2]) > limit) continue;
    seen[p] = 1;
    px[i + 3] = 0;
    gone++;
    const x = p % w;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (p >= w) stack.push(p - w);
    if (p < w * (h - 1)) stack.push(p + w);
  }
  // Soften the cut by one pixel.
  for (let p = 0; p < w * h; p++) {
    if (seen[p]) continue;
    const x = p % w;
    const open = (x > 0 && seen[p - 1] ? 1 : 0) + (x < w - 1 && seen[p + 1] ? 1 : 0) + (p >= w && seen[p - w] ? 1 : 0) + (p < w * (h - 1) && seen[p + w] ? 1 : 0);
    if (open) px[p * 4 + 3] = Math.round(px[p * 4 + 3] * (1 - open * 0.2));
  }
  return gone / (w * h);
}

function bounds(px: Uint8ClampedArray, w: number, h: number) {
  let l = w, t = h, r = -1, b = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (px[(y * w + x) * 4 + 3] > 20) {
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      }
  return r < 0 ? { x: 0, y: 0, w, h } : { x: l, y: t, w: r - l + 1, h: b - t + 1 };
}
