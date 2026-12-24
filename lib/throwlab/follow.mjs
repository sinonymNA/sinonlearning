// Following a disc through a film. Pure: it is handed pictures (plain arrays of dots) and hands back places.
//
// Two jobs. `Steady` finds how the camera moved between two pictures by watching some sixty corners of things that stand still.
// `follow` looks, in each new picture, near where the disc ought to be, for something that was not there a moment before and is gone a moment after.

const at = (im, w, h, x, y) => { x = x < 0 ? 0 : x > w - 1.001 ? w - 1.001 : x; y = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y; const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * w + i; return (im[k] * (1 - a) + im[k + 1] * a) * (1 - b) + (im[k + w] * (1 - a) + im[k + w + 1] * a) * b; };

/** A picture (in colour, or already grey) in greys at four sizes, each half the one before. The largest is no more than `most` dots long. */
export function greys({ w, h, data }, most = 960) {
  const k = Math.max(1, Math.ceil(Math.max(w, h) / most)), W = Math.floor(w / k), H = Math.floor(h / k), a = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; if (data.length === w * h) for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) s += data[(y * k + v) * w + x * k + u]; else for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) { const p = ((y * k + v) * w + x * k + u) * 4; s += data[p] * 0.3 + data[p + 1] * 0.59 + data[p + 2] * 0.11; } a[y * W + x] = s / (k * k); }
  const list = [{ w: W, h: H, a }];
  for (let l = 1; l < 4; l++) { const p = list[l - 1], w2 = p.w >> 1, h2 = p.h >> 1, b = new Float32Array(w2 * h2); for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const q = 2 * y * p.w + 2 * x; b[y * w2 + x] = (p.a[q] + p.a[q + 1] + p.a[q + p.w] + p.a[q + p.w + 1]) / 4; } list.push({ w: w2, h: h2, a: b }); }
  return { k, list };
}

/** How different two pictures are, on average, looking at one dot in many. */
export function apart(a, b) { const p = a.list[2], q = b.list[2]; let s = 0; for (let i = 0; i < p.a.length; i++) s += Math.abs(p.a[i] - q.a[i]); return s / p.a.length; }

export const STILL = [1, 0, 0, 0]; // turn-and-size (two numbers), then across and down
export const move = ([a, b, c, d], [x, y]) => [a * x - b * y + c, b * x + a * y + d];
export const join = ([a, b, c, d], [p, q, r, s]) => [a * p - b * q, b * p + a * q, a * r - b * s + c, b * r + a * s + d]; // first the second one, then the first
export const undo = ([a, b, c, d]) => { const n = a * a + b * b, p = a / n, q = -b / n; return [p, q, -(p * c - q * d), -(q * c + p * d)]; };

/**
 * Watches one picture's corners, and says for any other picture how a place in it maps back onto the first.
 * `band` is [top, bottom], the part of the picture to look for them in.
 */
export class Steady {
  constructor(home, band = null) {
    this.home = home; this.last = null; this.spots = [];
    const { w, h, a } = home.list[1], cols = 12, rows = 8, r = 4, [from, to] = band ? band.map((y) => Math.min(h, Math.max(0, y / home.k / 2))) : [0, h], tall = to - from;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      let top = null; for (let y = Math.max(r + 2, Math.floor(from + (j * tall) / rows)); y < Math.min(h - r - 2, from + ((j + 1) * tall) / rows); y += 3) for (let x = Math.max(r + 2, Math.floor((i * w) / cols)); x < Math.min(w - r - 2, ((i + 1) * w) / cols); x += 3) {
        let xx = 0, xy = 0, yy = 0; for (let v = -r; v <= r; v += 2) for (let u = -r; u <= r; u += 2) { const p = (y + v) * w + x + u, gx = a[p + 1] - a[p - 1], gy = a[p + w] - a[p - w]; xx += gx * gx; xy += gx * gy; yy += gy * gy; }
        const s = (xx + yy) / 2 - Math.hypot((xx - yy) / 2, xy); if (s > 150 && (!top || s > top.s)) top = { s, x: x * 2, y: y * 2, trust: 1 };
      }
      if (top) this.spots.push(top);
    }
  }
  /** The whole picture's slide, roughly, at the smallest size. */
  rough(im) {
    const p = this.home.list[3], q = im.list[3], sx = Math.round(p.w * 0.28), sy = Math.round(p.h * 0.28); let best = [Infinity, 0, 0];
    for (let dy = -sy; dy <= sy; dy++) for (let dx = -sx; dx <= sx; dx++) { let s = 0, n = 0; for (let y = Math.max(0, -dy); y < Math.min(p.h, p.h - dy); y += 2) for (let x = Math.max(0, -dx); x < Math.min(p.w, p.w - dx); x += 2) { s += Math.abs(p.a[y * p.w + x] - q.a[(y + dy) * p.w + x + dx]); n++; } const c = s / n + 0.004 * Math.hypot(dx, dy); if (c < best[0]) best = [c, dx, dy]; }
    return [1, 0, best[1] * 8, best[2] * 8];
  }
  /** Where a place in `im` was in the first picture, as four numbers for `move`. Null when the two do not match up. */
  find(im) {
    const go = (guess) => {
      const pairs = []; for (const s of this.spots) { const [gx, gy] = move(guess, [s.x, s.y]), p = this.trace(im, s.x, s.y, gx, gy); if (p) pairs.push([s.x, s.y, ...p, s]); }
      if (pairs.length < 6) return null; let best = [], most = 0, seed = 7; const pick = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % pairs.length; };
      const fit = (set) => { let mx = 0, my = 0, nx = 0, ny = 0; for (const [x, y, u, v] of set) { mx += x; my += y; nx += u; ny += v; } const n = set.length; mx /= n; my /= n; nx /= n; ny /= n; let c = 0, d = 0, e = 0; for (const [x, y, u, v] of set) { const p = x - mx, q = y - my, r = u - nx, t = v - ny; c += p * r + q * t; d += p * t - q * r; e += p * p + q * q; } if (e < 1e-6) return null; const a = c / e, b = d / e; return [a, b, nx - a * mx + b * my, ny - b * mx - a * my]; };
      const good = (m) => pairs.filter(([x, y, u, v]) => { const [p, q] = move(m, [x, y]); return Math.hypot(p - u, q - v) < 1.2; });
      for (let i = 0; i < 120; i++) { const m = fit([pairs[pick()], pairs[pick()]]); if (!m || Math.abs(Math.hypot(m[0], m[1]) - 1) > 0.1) continue; const g = good(m), sum = g.reduce((n, p) => n + p[4].trust, 0); if (sum > most) { best = g; most = sum; } }
      if (best.length < Math.max(6, pairs.length * 0.35)) return null; this.held = best.length / pairs.length; const m = fit(best), last = m && good(m); if (!last) return null;
      // Behind a net there are two pictures in one, sliding at different rates. Whichever it has been going by, it stays with: changing over halfway bends the flight.
      const same = new Set(last); for (const p of pairs) p[4].trust = Math.max(0.2, 0.6 * p[4].trust + (same.has(p) ? 0.4 : 0)); return fit(last);
    };
    const m = (this.last && go(this.last)) || go(STILL) || go(this.rough(im)); if (!m) return null; this.last = m;
    const k = this.home.k; return undo([m[0], m[1], m[2] * k, m[3] * k]);
  }
  /** One corner, followed from the first picture into another, from the smallest size to the largest. */
  trace(im, x, y, gx, gy) {
    let dx = (gx - x) / 8, dy = (gy - y) / 8; const r = 5;
    for (let l = 3; l >= 0; l--) {
      const p = this.home.list[l], q = im.list[l], s = 1 << l, px = x / s, py = y / s; if (l < 3) { dx *= 2; dy *= 2; }
      let xx = 0, xy = 0, yy = 0; const I = [], X = [], Y = [];
      for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const a = at(p.a, p.w, p.h, px + u + 1, py + v) - at(p.a, p.w, p.h, px + u - 1, py + v), b = at(p.a, p.w, p.h, px + u, py + v + 1) - at(p.a, p.w, p.h, px + u, py + v - 1); I.push(at(p.a, p.w, p.h, px + u, py + v)); X.push(a / 2); Y.push(b / 2); xx += (a * a) / 4; xy += (a * b) / 4; yy += (b * b) / 4; }
      const det = xx * yy - xy * xy; if (det < 1e-3) { if (l) continue; return null; }
      let left = 0; for (let n = 0; n < 12; n++) { let ex = 0, ey = 0, i = 0; left = 0; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++, i++) { const e = I[i] - at(q.a, q.w, q.h, px + u + dx, py + v + dy); ex += e * X[i]; ey += e * Y[i]; left += Math.abs(e); } const ax = (yy * ex - xy * ey) / det, ay = (xx * ey - xy * ex) / det; dx += ax; dy += ay; if (Math.hypot(ax, ay) < 0.02) break; }
      if (!l) { const u = x + dx, v = y + dy; return left / ((2 * r + 1) ** 2) < 22 && u > 2 && v > 2 && u < q.w - 3 && v < q.h - 3 ? [u, v] : null; }
    }
    return null;
  }
}

/**
 * Keeps hold of the view for as long as it can. A cage net sways and a hand drifts, so after a second few of the corners it began with still agree. When less than
 * half do, it takes a fresh hold on the last picture it was sure of and carries on from there. Not before: every fresh hold adds a little error of its own.
 */
export class Hold {
  constructor(home, band = null) { this.band = band; this.steady = new Steady(home, band); if (this.steady.spots.length < 20) this.steady = new Steady(home, (this.band = null)); this.base = STILL; this.last = { g: home, to: STILL }; this.fresh = 0; }
  /** How a place in this picture maps back onto the very first. Null when it could be anywhere. */
  find(g) {
    let to = this.steady.find(g); if (to) to = join(this.base, to);
    if ((!to || this.steady.held < 0.5) && this.last.g !== this.steady.home) { const next = new Steady(this.last.g, this.band), step = next.find(g); if (step) { this.steady = next; this.base = this.last.to; to = join(this.base, step); this.fresh++; } }
    if (to) this.last = { g, to }; return to;
  }
}

/** The place, near `want`, of whatever is in the middle picture and not in the ones either side. */
function spot(now, sides, want, r) {
  const { w, h } = now.pic, x0 = Math.round(want[0]) - r - 6, y0 = Math.round(want[1]) - r - 6, n = 2 * r + 13; if (want[0] < 4 || want[1] < 4 || want[0] > w - 5 || want[1] > h - 5) return null;
  const soft = (P, x, y, c) => { // a small blur, so the grain of the film counts for little
    const d = P.data, W = P.w, H = P.h, i = Math.min(W - 2, Math.max(1, Math.round(x))), j = Math.min(H - 2, Math.max(1, Math.round(y))), k = (j * W + i) * 4 + c, s = W * 4;
    return (4 * d[k] + 2 * (d[k - 4] + d[k + 4] + d[k - s] + d[k + s]) + d[k - s - 4] + d[k - s + 4] + d[k + s - 4] + d[k + s + 4]) / 16;
  };
  const m = new Float32Array(n * n), home = now.to, back = sides.map((s) => s.from);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = x0 + x, Y = y0 + y; if (X < 1 || Y < 1 || X > w - 2 || Y > h - 2) continue; let low = 255; const p = move(home, [X, Y]);
    for (let i = 0; i < sides.length; i++) { const q = move(back[i], p); let most = 0; for (let c = 0; c < 3; c++) most = Math.max(most, Math.abs(soft(now.pic, X, Y, c) - soft(sides[i].pic, q[0], q[1], c))); low = Math.min(low, most); }
    m[y * n + x] = low;
  }
  let top = 0, k = -1; const c = (n - 1) / 2; for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) if (Math.hypot(x - c, y - c) <= r + 1 && m[y * n + x] > top) { top = m[y * n + x]; k = y * n + x; }
  const usual = [...m].sort((a, b) => a - b)[(m.length * 0.6) | 0]; if (k < 0 || top < 20 || top < 4.5 * usual + 4) return null;
  // Everything joined on to the brightest dot.
  const on = Math.max(12, top * 0.42), todo = [k], got = new Set([k]); let sx = 0, sy = 0, s = 0;
  while (todo.length) { const p = todo.pop(), v = m[p]; sx += v * (p % n); sy += v * ((p / n) | 0); s += v; for (const q of [p - 1, p + 1, p - n, p + n]) if (q > 0 && q < m.length && !got.has(q) && m[q] > on && Math.abs((q % n) - (p % n)) < 2) { got.add(q); todo.push(q); } }
  if (got.size < 3 || got.size > n * n * 0.4) return null; return { x: x0 + sx / s, y: y0 + sy / s, size: Math.sqrt(got.size), top };
}

/** Where a smooth path goes next: a curve through the last few places, straight when there are few. */
export function ahead(list, t) {
  const l = list.slice(-7), t0 = l[l.length - 1].t, k = l.length > 3 ? 3 : 2, out = [];
  for (const c of ["x", "y"]) {
    const A = Array.from({ length: k }, () => new Float64Array(k + 1)); for (const p of l) { const u = [1, p.t - t0, (p.t - t0) ** 2]; for (let i = 0; i < k; i++) { for (let j = 0; j < k; j++) A[i][j] += u[i] * u[j]; A[i][k] += u[i] * p[c]; } }
    for (let i = 0; i < k; i++) { let p = i; for (let j = i + 1; j < k; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; for (let j = 0; j < k; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let q = i; q <= k; q++) A[j][q] -= f * A[i][q]; } }
    const d = t - t0; out.push(A[0][k] / A[0][0] + (A[1][k] / A[1][1]) * d + (k > 2 ? (A[2][k] / A[2][2]) * d * d : 0));
  }
  return out;
}

/**
 * @param home   the picture the circle was marked in
 * @param next   () => Promise of the next picture { t, w, h, data } in order, starting at the first mark, or null at the end
 * @param marks  [{ t, x, y }] two or more places somebody tapped, each in its own picture
 * @param twice  true when the film shows every picture twice (a screen recording does)
 * @param guess  given the places so far, a function from a time to where the disc should be, or null. Asked only while the disc is hidden:
 *               a curve through the last few places is good for the next picture and poor for the fifth
 * @param said   told how many pictures it has been found in and the newest place, each time there is one more
 * @param known  [{ t, x, y }] places already found, as seen in `home`, instead of `marks`: carry on from the last of them. With every time made negative and the
 *               pictures handed over backwards, starting three after the first place, this traces the disc back to the hand
 * @param hints  [{ t, x, y }] every place the finder is sure of, each in its own picture. Until the last of them the disc is looked for there and nowhere else, so
 *               it cannot be mistaken for a bit of net while it crosses the trees
 * @returns      what was seen: { marks, moves } with every place moved to where it would be in `home` (`give` is how many dots that may be off by), or { error: "moved" } when the view swung away before enough was seen
 */
export async function follow({ home, next, marks = /** @type {any[]} */ ([]), known = /** @type {any[] | null} */ (null), hints = /** @type {any[]} */ ([]), twice = false, secs = 1.6, said = /** @type {any} */ (null), guess = /** @type {any} */ (null) }) {
  // Two holds. To see the disc, the whole view has to be still, the net of a cage most of all. To say where it is, it has to be held against what is far away,
  // because the disc soon is: when the phone moves sideways the ground slides twice as far as the trees. A disc leaves the hand at about the height of the phone,
  // which puts it near the horizon in any film, and what stands round there is far off.
  const long = Math.max(home.w, home.h), level = (known ? known[known.length - 1] : [...marks].sort((a, b) => a.t - b.t)[0]).y;
  const grey = greys(home), hold = new Hold(grey), distant = new Hold(grey, [level - 0.2 * long, level + 0.1 * long]), tapped = [...marks].sort((a, b) => a.t - b.t), near = (a, b) => Math.abs(a - b) < 0.004; let past = [], todo = [], before = null, lost = 0, done = false, wild = 0, run = 0, sure = null; const found = known ? [...known] : [], from = known ? known[known.length - 1].t : tapped[0].t, blind = known ? 1 : 5, sent = hints.length ? hints[hints.length - 1].t : -Infinity, moves = [], gaps = [], GAP = 3;
  const take = async () => { // the next picture that is truly a new one
    while (!done) {
      const pic = await next(); if (!pic || pic.t > from + secs) { done = true; return null; }
      const g = greys(pic); if (before && twice) { const d = apart(before, g); gaps.push(d); const top = [...gaps].sort((a, b) => b - a)[gaps.length >> 2]; if (d < 0.4 * top && !tapped.some((m) => near(m.t, pic.t))) { before = g; continue; } }
      before = g; const to = hold.find(g); if (!to) { wild++; if (++run > 4) { done = true; return null; } continue; } run = 0; const far = distant.find(g) ?? to; return { pic, to, from: undo(to), far, t: pic.t };
    }
    return null;
  };
  while (true) {
    while (todo.length <= GAP) { const f = await take(); if (!f) break; todo.push(f); }
    const now = todo.shift(); if (!now) break; moves.push({ t: now.t, to: now.far });
    if (known && now.t < from + 0.004) { past.push(now); if (past.length > GAP) past.shift(); continue; }
    const mine = tapped.find((m) => near(m.t, now.t)), sides = [past[past.length - GAP] ?? null, todo[GAP - 1] ?? null].filter(Boolean); if (!sides.length && todo.length) sides.push(todo[todo.length - 1]);
    let hit = null;
    if (mine) { const p = spot(now, sides, [mine.x, mine.y], 9), ok = p && Math.hypot(p.x - mine.x, p.y - mine.y) < 7; hit = ok ? p : { x: mine.x, y: mine.y, size: 6 }; }
    else if (found.length >= 2 && sides.length && now.t < sent + 0.004) {
      const at = hints.findIndex((m) => m.t > now.t - 0.004), told = near(hints[at].t, now.t) ? [hints[at].x, hints[at].y] : ahead(hints.slice(Math.max(0, at - 4), at + 3), now.t), p = spot(now, sides, told, 9); if (p && Math.hypot(p.x - told[0], p.y - told[1]) < 7) hit = p;
    } else if (found.length >= 2 && sides.length) {
      if (lost && !sure && found.length > 3) sure = guess?.(found) ?? null;
      const g = (lost && sure?.(now.t)) || ahead(found, now.t), want = move(undo(now.far), g), a = found[found.length - 1], b = found[found.length - 2], step = Math.hypot(a.x - b.x, a.y - b.y);
      const known = lost > 0 && !!sure; // the flight says where it comes out from behind something, so there is no need to look far
      hit = spot(now, sides, want, Math.round(known ? 9 + lost : Math.min(44, Math.max(9, step * 0.4) + 3 * lost)));
      // Far fainter than it has been lately means it is something else, seen after the disc went behind a post or into the trees.
      const tops = found.slice(-6).map((f) => f.top).filter(Boolean).sort((p, q) => p - q);
      if (hit && tops.length > 2 && hit.top < (lost > 3 ? 0.35 : 0.2) * tops[tops.length >> 1]) hit = null;
    }
    // The further the view has slid, the less it can be trusted: near and far things slide at different rates, by about a quarter of it in the films that were measured.
    if (hit) { const [x, y] = move(now.far, [hit.x, hit.y]); found.push({ t: now.t, x, y, give: Math.min(0.25 * Math.hypot(x - hit.x, y - hit.y), 0.004 * long), tapped: !!mine, top: hit.top ?? 0, size: hit.size }); lost = 0; sure = null; said?.(found.length, { t: now.t, x: hit.x, y: hit.y }); }
    else if (found.length >= 2 && now.t > Math.max(sent, tapped[tapped.length - 1]?.t ?? from) && ++lost > blind && now.t - found[found.length - 1].t > blind * 0.04) break; // a cage post hides it for four or five pictures
    past.push(now); if (past.length > GAP) past.shift();
  }
  const scale = moves.map((m) => Math.hypot(m.to[0], m.to[1])); // Losing hold of the view at the end only ends the following. What was followed until then still stands, if there is enough of it.
  if ((wild > 4 && found.length < 8) || (scale.length && Math.max(...scale) / Math.min(...scale) > 1.08)) return { error: "moved" };
  // Something suddenly much smaller than on either side, or than on the open side of a gap, is the disc half behind a post, and the middle of what shows is not the middle of the disc.
  const usual = moves.length > 2 ? moves.slice(1).map((m, i) => m.t - moves[i].t).sort((a, b) => a - b)[moves.length >> 1] : 1, gap = (i) => i > 0 && i < found.length && found[i].t - found[i - 1].t > 1.5 * usual;
  const sliver = (f, i) => { const side = gap(i + 1) ? found.slice(Math.max(0, i - 3), i) : gap(i) ? found.slice(i + 1, i + 4) : i > 1 && i < found.length - 2 ? [found[i - 2], found[i - 1], found[i + 1], found[i + 2]] : []; return !f.tapped && side.length > 1 && f.size < (side.length > 3 ? 0.62 : 0.75) * (side.reduce((n, g) => n + g.size, 0) / side.length); };
  return { marks: found.filter((f, i) => !sliver(f, i)), moves };
}

/** The film inside the picture: [left, top, wide, high]. A screen recording has black bars round it, and they are not part of what the lens saw. */
export function inside({ w, h, data }) {
  const lit = (x, y) => { const p = (y * w + x) * 4; return data[p] + data[p + 1] + data[p + 2] > 60; };
  const column = (x) => { let n = 0; for (let y = 0; y < h; y += 5) n += lit(x, y); return n > h / 100; }, line = (y) => { let n = 0; for (let x = 0; x < w; x += 5) n += lit(x, y); return n > w / 100; };
  let l = 0, r = w - 1, t = 0, b = h - 1; while (l < w * 0.4 && !column(l)) l++; while (r > w * 0.6 && !column(r)) r--; while (t < h * 0.4 && !line(t)) t++; while (b > h * 0.6 && !line(b)) b--;
  // Bars come in pairs of the same width. One dark side is only a dark place in the film.
  if (Math.abs(l - (w - 1 - r)) > w * 0.02 || l < w * 0.01 || l >= w * 0.39) { l = 0; r = w - 1; } if (Math.abs(t - (h - 1 - b)) > h * 0.02 || t < h * 0.01 || t >= h * 0.39) { t = 0; b = h - 1; }
  return [l, t, r - l + 1, b - t + 1];
}

/** True when the changes from picture to picture go big, nothing, big, nothing: every picture is there twice. */
export function doubled(gaps) {
  if (gaps.length < 6) return false; const s = [...gaps].sort((a, b) => a - b), low = s[Math.floor(s.length * 0.25)], high = s[Math.floor(s.length * 0.75)]; if (!(high > 0.004 && low < 0.35 * high)) return false; // a phone that is propped up changes very little from picture to picture
  let turns = 0; for (let i = 1; i < gaps.length; i++) turns += gaps[i] > (low + high) / 2 !== gaps[i - 1] > (low + high) / 2; return turns >= gaps.length * 0.6;
}
