// Finds the person or thing inside a rough loop. This is GrabCut (Rother,
// Kolmogorov and Blake, 2004): learn the colours outside the loop and well
// inside it, then find the cheapest border between the two, and repeat. It is
// plain arithmetic, with no model to download, and nothing leaves the page.
// Everything here is pure and works on small pictures (about 400 pixels).

export type Pt = [x: number, y: number];
export const OUT = 0, IN = 1, MAYBE = 2; // what is known about each pixel before the search

/* Loops and masks */

// Which pixels are inside a loop, by crossing count. Coordinates in pixels.
export function fillLoop(loop: Pt[], w: number, h: number): Uint8Array {
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const at: number[] = [], cy = y + 0.5;
    loop.forEach((a, i) => {
      const b = loop[(i + 1) % loop.length];
      if (a[1] <= cy !== b[1] <= cy) at.push(a[0] + ((cy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    });
    at.sort((a, b) => a - b);
    for (let k = 0; k + 1 < at.length; k += 2) for (let x = Math.max(0, Math.ceil(at[k] - 0.5)); x < w && x + 0.5 <= at[k + 1]; x++) m[y * w + x] = 1;
  }
  return m;
}

// How far each set pixel is from the nearest unset one (or, with `to` 1, the other way round).
export function depth(m: Uint8Array, w: number, h: number, to = 0): Float32Array {
  const d = new Float32Array(w * h);
  const D = Math.SQRT2;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? (to ? 1e6 : 0) : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = m[y * w + x] === to ? 0 : Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + D, at(x + 1, y - 1) + D);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) d[y * w + x] = Math.min(d[y * w + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + D, at(x - 1, y + 1) + D);
  return d;
}
// Closes gaps and notches narrower than 2r, as a hand with scissors would.
export function close(m: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const fat = depth(m, w, h, 1).map((d) => (d <= r ? 1 : 0));
  const back = depth(Uint8Array.from(fat), w, h, 0);
  return m.map((v, i) => (v || back[i] > r ? 1 : 0));
}
// The connected pieces, as a label per pixel (0 is empty) and a size per label.
export function pieces(m: Uint8Array, w: number, h: number) {
  const of = new Int32Array(w * h), size = [0], todo: number[] = [];
  for (let s = 0; s < m.length; s++) {
    if (!m[s] || of[s]) continue;
    const id = size.length;
    size.push(0);
    of[s] = id;
    todo.push(s);
    while (todo.length) {
      const i = todo.pop()!, x = i % w;
      size[id]++;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < m.length && m[j] && !of[j]) {
        of[j] = id;
        todo.push(j);
      }
    }
  }
  return { of, size };
}

// The outside edge of the largest piece, as a loop. A hat held in a hand that
// was lost against the sky is still part of the person: pieces of any size are
// joined by closing wider gaps before the small ones are let go.
export function edgeOf(mask: Uint8Array, w: number, h: number): Pt[] {
  const unit = Math.max(w, h) / 400;
  let m = mask, p = pieces(m, w, h);
  for (const r of [4, 7, 11, 16]) {
    m = close(mask, w, h, r * unit);
    p = pieces(m, w, h);
    const big = Math.max(...p.size);
    if (p.size.filter((n) => n > big * 0.03).length <= 1) break;
  }
  const best = p.size.indexOf(Math.max(...p.size));
  if (!best) return [];
  const has = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && p.of[y * w + x] === best;
  const start = p.of.indexOf(best), sx = start % w, sy = (start - sx) / w;
  // Walks along the cracks between pixels, keeping the piece on the right.
  const out: Pt[] = [];
  let [x, y, d] = [sx, sy, 0]; // a corner, and a heading: 0 east, 1 south, 2 west, 3 north
  do {
    out.push([x, y]);
    const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][d];
    x += dx;
    y += dy;
    // The two pixels ahead, left and right of the heading.
    const left = [has(x, y - 1), has(x, y), has(x - 1, y), has(x - 1, y - 1)][d];
    const right = [has(x, y), has(x - 1, y), has(x - 1, y - 1), has(x, y - 1)][d];
    if (left) d = (d + 3) % 4;
    else if (!right) d = (d + 1) % 4;
  } while ((x !== sx || y !== sy) && out.length < w * h * 2);
  return out;
}

/* The colours of each side: five clouds of colour, each with its own spread */

const K = 5;
type Cloud = { share: number; mean: number[]; inv: number[]; norm: number };
function clouds(px: Float32Array, which: Uint32Array, label: Uint8Array): Cloud[] {
  const n = new Float64Array(K), s = new Float64Array(K * 3), q = new Float64Array(K * 6);
  for (const i of which) {
    const k = label[i], r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2];
    n[k]++;
    s[k * 3] += r; s[k * 3 + 1] += g; s[k * 3 + 2] += b;
    q[k * 6] += r * r; q[k * 6 + 1] += r * g; q[k * 6 + 2] += r * b; q[k * 6 + 3] += g * g; q[k * 6 + 4] += g * b; q[k * 6 + 5] += b * b;
  }
  const out: Cloud[] = [];
  for (let k = 0; k < K; k++) {
    if (!n[k]) continue;
    const [r, g, b] = [s[k * 3] / n[k], s[k * 3 + 1] / n[k], s[k * 3 + 2] / n[k]];
    // A little noise, so that a perfectly flat or grey colour still has a spread.
    const e = 2;
    const [a, d, c, f, u, v] = [q[k * 6] / n[k] - r * r + e, q[k * 6 + 1] / n[k] - r * g, q[k * 6 + 2] / n[k] - r * b, q[k * 6 + 3] / n[k] - g * g + e, q[k * 6 + 4] / n[k] - g * b, q[k * 6 + 5] / n[k] - b * b + e];
    const det = Math.max(1e-6, a * (f * v - u * u) - d * (d * v - u * c) + c * (d * u - f * c));
    out.push({ share: n[k] / which.length, mean: [r, g, b], inv: [(f * v - u * u) / det, (c * u - d * v) / det, (d * u - c * f) / det, (a * v - c * c) / det, (d * c - a * u) / det, (a * f - d * d) / det], norm: 1 / Math.sqrt(det) });
  }
  return out;
}
const near = (c: Cloud, r: number, g: number, b: number) => {
  const x = r - c.mean[0], y = g - c.mean[1], z = b - c.mean[2], v = c.inv;
  return c.norm * Math.exp(-0.5 * (x * x * v[0] + y * y * v[3] + z * z * v[5] + 2 * (x * y * v[1] + x * z * v[2] + y * z * v[4])));
};
// First guess at the clouds: k-means, begun from the darkest to the lightest.
function sort(px: Float32Array, which: Uint32Array, label: Uint8Array) {
  const light = Float32Array.from(which, (i) => px[i * 3] + px[i * 3 + 1] + px[i * 3 + 2]);
  const order = Float32Array.from(light).sort();
  const cut = Array.from({ length: K - 1 }, (_, k) => order[Math.floor(((k + 1) / K) * order.length)]);
  which.forEach((i, n) => (label[i] = cut.filter((c) => light[n] > c).length));
  for (let t = 0; t < 6; t++) {
    const n = new Float64Array(K), s = new Float64Array(K * 3);
    for (const i of which) {
      n[label[i]]++;
      for (let c = 0; c < 3; c++) s[label[i] * 3 + c] += px[i * 3 + c];
    }
    for (const i of which) {
      let best = Infinity;
      for (let k = 0; k < K; k++) {
        if (!n[k]) continue;
        let d = 0;
        for (let c = 0; c < 3; c++) d += (px[i * 3 + c] - s[k * 3 + c] / n[k]) ** 2;
        if (d < best) [best, label[i]] = [d, k];
      }
    }
  }
}

/* The cheapest border: a minimum cut on the grid of pixels (Boykov and Kolmogorov, 2004) */

const S = 1, T = 2, ROOT = 8, NONE = 9;
// `cap[i * 8 + d]` is the cost of parting pixel i from its neighbour d;
// `pull[i]` above 0 draws the pixel in, below 0 out. Returns 1 for in.
export function minCut(w: number, h: number, cap: Float32Array, pull: Float32Array): Uint8Array {
  const step = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]; // the opposite of d is 7 - d
  const N = w * h;
  const tree = new Uint8Array(N), parent = new Uint8Array(N).fill(NONE), far = new Int32Array(N), seen = new Int32Array(N), waiting = new Uint8Array(N);
  let now = 0;
  let queue: number[] = [], head = 0;
  const wake = (i: number) => {
    if (waiting[i]) return;
    waiting[i] = 1;
    queue.push(i);
  };
  const orphans: number[] = [];
  for (let i = 0; i < N; i++) if (pull[i]) {
    tree[i] = pull[i] > 0 ? S : T;
    parent[i] = ROOT;
    far[i] = 1;
    wake(i);
  }
  const lose = (i: number) => {
    parent[i] = NONE;
    orphans.push(i);
  };
  // Steps from here to its root, or 0 if it hangs off an orphan.
  const reach = (from: number) => {
    let i = from, n = 0;
    for (;;) {
      if (seen[i] === now) {
        n += far[i];
        break;
      }
      if (parent[i] === NONE) return 0;
      n++;
      if (parent[i] === ROOT) break;
      i += step[parent[i]];
    }
    // Remember it along the way, for the next one who asks.
    let left = n;
    for (i = from; seen[i] !== now; i += step[parent[i]]) {
      seen[i] = now;
      far[i] = left--;
      if (parent[i] === ROOT) break;
    }
    return n;
  };
  while (head < queue.length) {
    if (head > 1e5) {
      queue = queue.slice(head);
      head = 0;
    }
    const i = queue[head];
    if (!tree[i]) {
      waiting[i] = 0;
      head++;
      continue;
    }
    // Grow this pixel's tree until it touches the other one.
    let s = -1, by = 0;
    for (let d = 0; d < 8; d++) {
      const j = i + step[d];
      if (j < 0 || j >= N) continue;
      if ((tree[i] === S ? cap[i * 8 + d] : cap[j * 8 + 7 - d]) <= 0) continue;
      if (!tree[j]) {
        tree[j] = tree[i];
        parent[j] = 7 - d;
        far[j] = far[i] + 1;
        seen[j] = seen[i];
        wake(j);
      } else if (tree[j] !== tree[i]) {
        [s, by] = tree[i] === S ? [i, d] : [j, 7 - d];
        break;
      }
    }
    if (s < 0) {
      waiting[i] = 0;
      head++;
      continue;
    }
    now++;
    // Push as much as the path from root to root will carry.
    const t = s + step[by];
    let most = cap[s * 8 + by];
    let k = s;
    for (; parent[k] !== ROOT; k += step[parent[k]]) most = Math.min(most, cap[(k + step[parent[k]]) * 8 + 7 - parent[k]]);
    most = Math.min(most, pull[k]);
    for (k = t; parent[k] !== ROOT; k += step[parent[k]]) most = Math.min(most, cap[k * 8 + parent[k]]);
    most = Math.min(most, -pull[k]);
    cap[s * 8 + by] -= most;
    cap[t * 8 + 7 - by] += most;
    for (k = s; ; ) {
      const d = parent[k];
      if (d === ROOT) {
        if ((pull[k] -= most) <= 1e-4) {
          pull[k] = 0;
          lose(k);
        }
        break;
      }
      const up = k + step[d];
      cap[k * 8 + d] += most;
      if ((cap[up * 8 + 7 - d] -= most) <= 1e-4) {
        cap[up * 8 + 7 - d] = 0;
        lose(k);
      }
      k = up;
    }
    for (k = t; ; ) {
      const d = parent[k];
      if (d === ROOT) {
        if ((pull[k] += most) >= -1e-4) {
          pull[k] = 0;
          lose(k);
        }
        break;
      }
      const up = k + step[d];
      cap[up * 8 + 7 - d] += most;
      if ((cap[k * 8 + d] -= most) <= 1e-4) {
        cap[k * 8 + d] = 0;
        lose(k);
      }
      k = up;
    }
    if (cap[s * 8 + by] <= 1e-4) cap[s * 8 + by] = 0;
    // Find a new parent for everyone cut loose, or set them free.
    while (orphans.length) {
      const o = orphans.pop()!;
      let best = NONE, close = Infinity;
      for (let d = 0; d < 8; d++) {
        const j = o + step[d];
        if (j < 0 || j >= N || tree[j] !== tree[o] || (tree[o] === S ? cap[j * 8 + 7 - d] : cap[o * 8 + d]) <= 0) continue;
        const n = reach(j);
        if (n && n < close) [best, close] = [d, n];
      }
      if (best !== NONE) {
        parent[o] = best;
        far[o] = close + 1;
        seen[o] = now;
        continue;
      }
      for (let d = 0; d < 8; d++) {
        const j = o + step[d];
        if (j < 0 || j >= N || tree[j] !== tree[o]) continue;
        if ((tree[o] === S ? cap[j * 8 + 7 - d] : cap[o * 8 + d]) > 0) wake(j);
        if (parent[j] < 8 && j + step[parent[j]] === o) lose(j);
      }
      tree[o] = 0;
    }
  }
  return tree.map((v) => (v === S ? 1 : 0));
}

// The whole search. `known` says OUT, IN or MAYBE for every pixel.
export function lift(rgba: Uint8ClampedArray, w: number, h: number, known: Uint8Array, rounds = 4): Uint8Array {
  const N = w * h, px = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) px[i * 3 + c] = rgba[i * 4 + c];
  const step = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1], len = [Math.SQRT2, 1, Math.SQRT2, 1, 1, Math.SQRT2, 1, Math.SQRT2];
  // How unlike each pixel is from its neighbours, measured against the usual.
  const unlike = new Float32Array(N * 8).fill(-1);
  let sum = 0, count = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let d = 4; d < 8; d++) {
    const nx = x + [1, -1, 0, 1][d - 4], ny = y + (d > 4 ? 1 : 0);
    if (nx < 0 || nx >= w || ny >= h) continue;
    const i = y * w + x, j = i + step[d];
    const v = (px[i * 3] - px[j * 3]) ** 2 + (px[i * 3 + 1] - px[j * 3 + 1]) ** 2 + (px[i * 3 + 2] - px[j * 3 + 2]) ** 2;
    unlike[i * 8 + d] = unlike[j * 8 + 7 - d] = v;
    sum += v;
    count++;
  }
  const beta = 1 / Math.max(1e-3, (2 * sum) / count), GAMMA = 50;
  const cost = unlike.map((v, n) => (v < 0 ? 0 : (GAMMA * Math.exp(-beta * v)) / len[n % 8]));

  const mask = Uint8Array.from(known, (k) => (k === OUT ? 0 : 1));
  const label = new Uint8Array(N);
  const sides = () => [0, 1].map((side) => Uint32Array.from(mask.keys()).filter((i) => mask[i] === side));
  for (let r = 0; r < rounds; r++) {
    const [out, inn] = sides();
    if (out.length < K || inn.length < K) return mask;
    if (!r) for (const which of [out, inn]) sort(px, which, label);
    const outs = clouds(px, out, label), ins = clouds(px, inn, label);
    const cap = new Float32Array(N * 8), pull = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      if (known[i] !== MAYBE) continue;
      const [a, b, c] = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
      let [o, n] = [1e-30, 1e-30];
      for (const q of outs) o += q.share * near(q, a, b, c);
      for (const q of ins) n += q.share * near(q, a, b, c);
      pull[i] = Math.log(n) - Math.log(o);
      for (let d = 0; d < 8; d++) {
        if (unlike[i * 8 + d] < 0) continue;
        const j = i + step[d];
        // What is already known pulls on its neighbours instead of being searched.
        if (known[j] === MAYBE) cap[i * 8 + d] = cost[i * 8 + d];
        else pull[i] += known[j] === IN ? cost[i * 8 + d] : -cost[i * 8 + d];
      }
    }
    const got = minCut(w, h, cap, pull);
    for (let i = 0; i < N; i++) if (known[i] === MAYBE) mask[i] = got[i];
    // Every pixel joins the cloud it is most like, on its own side.
    const both = [outs, ins];
    if (r < rounds - 1) for (let i = 0; i < N; i++) {
      let best = -1;
      both[mask[i]].forEach((q, k) => {
        const v = q.share * near(q, px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);
        if (v > best) [best, label[i]] = [v, k];
      });
    }
  }
  return mask;
}

// What a rough loop says: outside it is out, and along its middle is in. The
// middle is followed everywhere, so a head on wide shoulders has its own.
export function hints(loop: Pt[], w: number, h: number): Uint8Array {
  const inside = fillLoop(loop, w, h), d = depth(inside, w, h);
  const known = inside.map((v) => (v ? MAYBE : OUT));
  const deep = d.reduce((a, b) => Math.max(a, b), 0) * 0.5;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (d[i] <= deep) continue;
    // On a ridge: no neighbour across from another is deeper.
    if ([1, w, w + 1, w - 1].some((s) => d[i] >= d[i - s] && d[i] >= d[i + s] && d[i] * 2 > d[i - s] + d[i + s] + 0.4)) dab(known, w, h, [[x + 0.5, y + 0.5]], d[i] * 0.37, IN);
  }
  return known;
}
// A stroke of the touch-up brush.
export function dab(m: Uint8Array, w: number, h: number, stroke: Pt[], r: number, value: number) {
  stroke.forEach((a, n) => {
    const b = stroke[Math.max(0, n - 1)], steps = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / (r / 2)));
    for (let k = 0; k <= steps; k++) {
      const cx = b[0] + ((a[0] - b[0]) * k) / steps, cy = b[1] + ((a[1] - b[1]) * k) / steps;
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, cx + r); x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) m[y * w + x] = value;
    }
  });
}
