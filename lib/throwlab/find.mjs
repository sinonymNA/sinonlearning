// Finding the throw in a film by itself, with nobody pointing at anything. Pure: it is handed small grey pictures one at a time.
//
// Three steps. In each picture, note everything that is there now and was not a moment before and is not a moment after (a disc, but also hands, feet
// and leaves). Join those notes up from picture to picture, keeping only the ones that move the way a thrown thing does. Hand back the best few, best
// first. It never decides alone: `follow` looks again at full size, and the flight has to fit.
import { Hold, STILL, join, move, undo } from "./follow.mjs";
import { read } from "./space.mjs";

const MANY = 60;
/** How likely it is that some stray speck sits this near a place, going by how many there are round about. */
const stray = (n, [x, y], d, near) => 1 - Math.exp((-n.spots.reduce((c, o) => c + (Math.abs(o.x - x) < near && Math.abs(o.y - y) < near), 0) / (4 * near * near)) * Math.PI * d * d);

/** A curve through places: across and up-down, each with a start, a speed and a bend. `off` is how far the places sit from it. */
export function curve(list) {
  const t0 = list[0].t; let s1 = 0, s2 = 0, s3 = 0, s4 = 0, x0 = 0, x1 = 0, x2 = 0, y0 = 0, y1 = 0, y2 = 0; const s0 = list.length;
  for (const p of list) { const t = p.t - t0, u = t * t; s1 += t; s2 += u; s3 += u * t; s4 += u * u; x0 += p.x; x1 += p.x * t; x2 += p.x * u; y0 += p.y; y1 += p.y * t; y2 += p.y * u; }
  let x, y; if (s0 > 3) { // written out in full, because this runs a million times on a film with a net in it
    const a = s2 * s4 - s3 * s3, b = s2 * s3 - s1 * s4, c = s1 * s3 - s2 * s2, d = s0 * s4 - s2 * s2, e = s1 * s2 - s0 * s3, f = s0 * s2 - s1 * s1, k = s0 * a + s1 * b + s2 * c; if (!(Math.abs(k) > 1e-18)) return null;
    x = [(a * x0 + b * x1 + c * x2) / k, (b * x0 + d * x1 + e * x2) / k, (c * x0 + e * x1 + f * x2) / k]; y = [(a * y0 + b * y1 + c * y2) / k, (b * y0 + d * y1 + e * y2) / k, (c * y0 + e * y1 + f * y2) / k];
  } else { const k = s0 * s2 - s1 * s1; if (!(k > 1e-12)) return null; x = [(s2 * x0 - s1 * x1) / k, (s0 * x1 - s1 * x0) / k, 0]; y = [(s2 * y0 - s1 * y1) / k, (s0 * y1 - s1 * y0) / k, 0]; }
  const at = (t) => { const u = t - t0; return [x[0] + x[1] * u + x[2] * u * u, y[0] + y[1] * u + y[2] * u * u]; };
  return { at, x, y, get off() { return Math.sqrt(list.reduce((s, p) => { const [a, b] = at(p.t); return s + (a - p.x) ** 2 + (b - p.y) ** 2; }, 0) / list.length); } };
}

export class Finder {
  /** @param lag how long before and after to look, in the film's own seconds. Long enough for the disc to have moved off itself */
  constructor({ lag = 0.1 } = {}) { this.lag = lag; this.wait = []; this.notes = []; this.hold = null; this.base = STILL; this.jump = 0; }
  /** The next small picture, from `greys`. Pictures must come in order; gaps and repeats are fine. */
  add(t, g) {
    if (this.wait.length && t < this.wait[this.wait.length - 1].t + this.lag * 0.24) return; // four pictures to a look is plenty
    this.hold ??= new Hold(g); let to = this.hold.find(g);
    if (to) to = join(this.base, to); else { this.base = this.wait.length ? this.wait[this.wait.length - 1].to : STILL; this.hold = new Hold(g); to = this.base; this.jump++; } // the camera swung away: carry on from here
    this.wait.push({ t, g, to, from: undo(to) });
    while (true) { // the first picture that has a later one to be compared with, and has not been looked at
      const now = this.wait.find((f) => !f.seen); if (!now) break; const next = this.wait.find((f) => f.t >= now.t + this.lag * 0.95); if (!next) break;
      const prev = [...this.wait].reverse().find((f) => f.t <= now.t - this.lag * 0.95); now.seen = true; if (prev) this.notes.push({ t: now.t, to: now.to, spots: this.look(now, prev, next) }); while (this.wait.length && this.wait[0].t < now.t - this.lag * 1.6) this.wait.shift();
    }
  }
  look(now, prev, next) {
    const { w, h } = now.g.list[0], k = now.g.k, m = (this.map ??= new Float32Array(w * h)), on = 16; m.fill(0);
    const soft = (g) => { if (g.soft) return g.soft; const a = g.list[0].a, b = (g.soft = new Float32Array(a.length)); for (let i = 1; i < a.length - 1; i++) b[i] = (a[i] * 2 + a[i - 1] + a[i + 1]) / 4; return b; };
    const a = soft(now.g), [A, B] = [prev, next].map((s) => soft(s.g)), [P, Q] = [prev, next].map((s) => { const [p, q, r, u] = join(s.from, now.to); return [p, q, r / k, u / k]; });
    // How different a dot is from the same place in another picture. A leaf that stirred, or a camera a little out of true, matches next door.
    const least = (v, b, [c, s, l, t], x, y, most) => {
      const p = Math.round(c * x - s * y + l), q = Math.round(s * x + c * y + t); if (p < 3 || q < 3 || p > w - 4 || q > h - 4) return 0; const j = q * w + p; let d = Math.abs(v - b[j]); if (d < on) return 0; if (d > most) d = most;
      for (let e = j - w - 1; e <= j + w - 1; e += w) for (let c = e; c < e + 3; c++) { const f = Math.abs(v - b[c]); if (f < d) { if (f < on) return 0; d = f; } } return d;
    };
    for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) { const i = y * w + x, v = a[i], d = least(v, A, P, x, y, 255); if (d) m[i] = least(v, B, Q, x, y, d); }
    const out = [], todo = []; for (let i = 0; i < m.length; i++) if (m[i] >= on) {
      let n = 0, sx = 0, sy = 0, s = 0, top = 0, l = w, r = 0, t = h, b = 0; todo.push(i); const lead = m[i]; m[i] = 0; let v = lead;
      const take = (j) => { if (m[j] >= on) { todo.push(j, 0); back.push(m[j]); m[j] = 0; } }, back = [v]; todo.length = 0; todo.push(i, 0);
      while (todo.length) { todo.pop(); const j = todo.pop(); v = back.pop(); const x = j % w, y = (j / w) | 0; n++; s += v; sx += v * x; sy += v * y; if (v > top) top = v; if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; for (const e of [j - 1, j + 1, j - w, j + w, j - w - 1, j - w + 1, j + w - 1, j + w + 1]) take(e); }
      if (n < 3 || r - l > w * 0.06 || b - t > w * 0.06) continue; const [X, Y] = move(now.to, [((sx / s) + 0.5) * k - 0.5, ((sy / s) + 0.5) * k - 0.5]); out.push({ x: X, y: Y, n, top, s });
    }
    return out.sort((p, q) => q.s - p.s).slice(0, MANY);
  }
  /** The likeliest throws, best first: [{ marks: [{ t, x, y }], score }], places as seen from the first picture. */
  done(wide) {
    const notes = this.notes, least = wide * 0.004, all = [], bits = [], usual = notes.length > 1 ? notes.slice(1).map((n, i) => n.t - notes[i].t).sort((a, b) => a - b)[(notes.length - 1) >> 1] : 1 / 30, gap = Math.max(3.3 * usual, this.lag * 0.7);
    // How unlikely it is that stray specks would line up this well. A speck close to where the path says is worth more the emptier the picture is round there:
    // behind a swaying net it means little once and a great deal twenty times running. Any four places can be joined by a curve, so what the curve used up is taken off.
    const near = wide * 0.06, away = [0, 0.4, 0.8, 1.4, 2.2, 3.4].map((d) => (d * 0.1) / this.lag);
    const rate = (m, part = false) => { // `part`: only a piece of a throw, so it may be level or coming down, and need not get far
      const f = curve(m); if (!f || (!part && (f.y[1] >= 0 || f.y[2] <= 0))) return 0; const xs = m.map((p) => p.x), ys = m.map((p) => p.y), far = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / wide;
      let top = 0; for (const d of away) { // a disc flying away from the camera slows and shrinks towards a point: the same curve, divided by how far off it has got
        if (d && m.length < 6) break; const t0 = m[0].t, deep = (p) => 1 + d * (p.t - t0), g = d ? curve(m.map((p) => ({ t: p.t, x: p.x * deep(p), y: p.y * deep(p) }))) : f; if (!g) continue;
        const sum = m.reduce((s, p) => { const [x, y] = g.at(p.t), k = deep(p), off = Math.hypot(x / k - p.x, y / k - p.y) / (wide * 0.0006); return s - Math.log(1 - (1 - p.fluke) ** Math.max(1, off * off)); }, 0) * (1 - (d ? 7 : 6) / (2 * m.length)); if (sum > top) top = sum;
      }
      return part ? top : top * Math.min(1, far / 0.1);
    };
    const like = (a, b, k) => a.n < k * b.n && b.n < k * a.n, put = (n, s) => ({ t: n.t, x: s.x, y: s.y, top: s.top, n: s.n, fluke: (s.fluke ??= stray(n, [s.x, s.y], wide * 0.0006, near)) });
    // Every pair of dots that could be the first two of a throw (quick enough, and going up the picture) starts a path of its own. The swing of the arm runs
    // straight into the flight, so one path cannot be allowed to swallow another: the clean one, from the first dot after the hand, is always among them.
    for (let i = 0; i < notes.length - 3; i++) for (let j = i + 1; j <= i + 2 && j < notes.length && notes[j].t - notes[i].t <= gap; j++) for (const p of notes[i].spots) for (const q of notes[j].spots) {
      const dt = notes[j].t - notes[i].t, step = Math.hypot(q.x - p.x, q.y - p.y), v = (step / dt / wide) * this.lag, up = v >= 0.015 && q.y <= p.y - 0.3 * step; if (v > 0.4 || v < 0.006 || !like(p, q, 5)) continue;
      let size = (p.n + q.n) / 2, on = false; // Most pairs lead nowhere. A look straight ahead, in the next picture and the one after, rules them out before anything slower is tried.
      for (let k = j + 1; !on && k <= j + 2 && k < notes.length && notes[k].t - notes[j].t <= gap; k++) { const u = (notes[k].t - notes[j].t) / dt, dx = (q.x - p.x) * u, dy = (q.y - p.y) * u, r = least * 0.6 + 0.24 * Math.hypot(dx, dy) + 1e-6; for (const s of notes[k].spots) { const a = s.x - q.x - dx, b = s.y - q.y - dy; if (a < r && a > -r && b < r && b > -r && a * a + b * b < r * r && s.n < 5 * size && s.n > size / 6) { on = true; break; } } }
      if (!on) continue; const m = [put(notes[i], p), put(notes[j], q)];
      for (let k = j + 1; k < notes.length && notes[k].t - m[m.length - 1].t <= gap; k++) {
        // Two or three dots only give a straight line, and a flight bends, so the fourth may sit a little further off. A cord of the net across the disc moves its middle, by more the bigger it looks.
        const n = notes[k], f = curve(m.slice(-8)), [x, y] = f.at(n.t), a = m[m.length - 1], ran = Math.hypot(x - a.x, y - a.y), r = (m.length < 4 ? least * 0.6 + 0.24 * ran : least * 0.8 + 0.08 * ran) + 0.3 * Math.sqrt(size); let best = null;
        for (const s of n.spots) { const d = Math.hypot(s.x - x, s.y - y); if (d < r && (!best || d < best.d) && s.n < 5 * size && s.n > size / 6) best = { d, s }; } if (best) { m.push(put(n, best.s)); size = size * 0.6 + best.s.n * 0.4; } else if (m.length === 2 && k > j + 1) break;
      }
      // It may run on into a post or a tree. Keep it only as far as it goes on looking like one smooth flight.
      const sum = [0]; for (const q of m) sum.push(sum[sum.length - 1] - Math.log(q.fluke)); // the most it could score if every place sat exactly on the curve
      let top = [up ? 2 : 12, null]; for (let n = m.length; n >= 4; n--) { if (sum[n] * (1 - 3 / n) <= top[0]) continue; const w = m.slice(0, n), v = rate(w, !up); if (v > top[0]) top = [v, w]; } if (top[1]) (up ? all : bits).push({ score: top[0], marks: top[1], from: top[1][0].t, till: top[1][top[1].length - 1].t });
    }
    // A dark disc in front of dark trees is gone for a moment, and by the time it is back it may be flying level. So every clean piece is tried as the second half of
    // every path that stops shortly before it, wherever the one points at the other. Two halves of one throw are worth far more together than either is alone.
    // The same dots turn up in many paths. `pick` keeps the best path, then the best that is mostly other dots, and so on.
    const key = (m) => `${m.t} ${m.x}`, pick = (list, most) => { const out = []; for (const c of list.sort((a, b) => b.score - a.score)) { if (out.length >= most) break; if (!out.some((o) => c.marks.filter((m) => o.has.has(key(m))).length > 0.4 * c.marks.length)) out.push({ ...c, has: new Set(c.marks.map(key)) }); } return out; };
    for (const b of pick(bits, 24)) {
      const [c, c2] = b.marks; let top = null;
      for (const a of all) {
        const e = a.marks[a.marks.length - 1], d = a.marks[a.marks.length - 2], off = c.t - e.t; if (a.score < 4 || off <= 0 || off > this.lag * 4) continue;
        const u = [(c.x - e.x) / off, (c.y - e.y) / off], v = [(e.x - d.x) / (e.t - d.t), (e.y - d.y) / (e.t - d.t)], run = Math.hypot(...u), was = Math.hypot(...v); if (run > 1.3 * was || run < 0.6 * Math.hypot((c2.x - c.x) / (c2.t - c.t), (c2.y - c.y) / (c2.t - c.t)) || u[0] * v[0] + u[1] * v[1] < 0.6 * run * was) continue; // much the same way, and no faster than it was going
        const marks = [...a.marks, ...b.marks], score = rate(marks); if (score > 1.2 * a.score && score > (top?.score ?? 0)) top = { score, marks, from: a.from, till: b.till };
      }
      if (top) all.push(top);
    }
    return pick(all, 20);
  }
}

/**
 * Which of the paths is the throw. A discus of this weight that went this far has to fit it, seen by somebody standing at a sensible distance, and the
 * disc has to go on being where that flight says it will be. Arms, feet and birds do not manage both.
 * @param film  { size, tape, disc, zoom } as `read` takes them, in the finder's own dots
 * @param slow  how many times slower than life the film runs
 * @param rest  awaited between paths, so that a page can go on drawing. Return true to give up
 * @returns     the likeliest: { marks: [{ t, x, y, own: [x, y] }], worth, cost }, t in film seconds, `own` as seen in its own picture. Null when nothing in the
 *              film flies like a discus. A real throw is worth ten or more, and the best of the arms and feet about three
 */
export async function judge(finder, { wide, slow = 1, ...film }, rest) {
  const { notes } = finder, least = wide * 0.004, loose = !film.tape, bare = loose ? { ...film, tape: 45 } : film, cap = loose ? 9 : 6; // with no tape yet, any throw will do: 45 metres, and the misfit is judged more kindly
  const near = (n, [x, y], r) => n.spots.reduce((b, s) => { const d = Math.hypot(s.x - x, s.y - y); return d < r && (!b || d < b.d) ? { d, s } : b; }, null)?.s;
  // Half behind a post or a net, the middle of what shows is not the middle of the disc. How much smaller it suddenly looks says how far off that may be.
  const hid = (marks, i) => { const l = marks.slice(Math.max(0, i - 3), i + 4).map((m) => m.n).sort((a, b) => a - b), usual = l[l.length >> 1], gone = 1 - marks[i].n / usual; return gone > 0.15 ? Math.min(1, gone) * Math.sqrt(usual) : 0; };
  // The further the view has slid since the start of the path, the rougher a place is, as in `follow`.
  const byTime = new Map(notes.map((n) => [n.t, n])), at = new Map(notes.map((n) => [n.t, move(n.to, [wide / 2, wide / 2])])), slid = (m, o) => { const [a, b] = [at.get(m.t), at.get(o.t)]; return Math.min(0.25 * Math.hypot(a[0] - b[0], a[1] - b[1]), least); };
  const solve = (marks) => {
    // The solver may set a few places aside. That is right for reading a throw and wrong for judging one, so here each of those counts against the path.
    const r = read({ ...bare, ring: null, quick: true, marks: marks.map((m, i) => ({ ...m, t: m.t / slow, give: Math.hypot(hid(marks, i), slid(m, marks[0])) })) }), odd = marks.length - r.marks.length; return r.error ? null : { ...r, odd, cost: r.cost + 12 * odd };
  };
  // A longer path is only the same throw if it is flown about as well, with no more than one place left unexplained. The swing of an arm fails this and a smudge beside a post does not.
  const same = (g, n, f, was) => g && g.odd <= f.odd + 1 && g.cost / n < Math.max(2.5, 1.3 * (f.cost / was));
  let best = null; const paths = finder.done(wide); for (const c of paths) {
    if (best?.worth > 10) break; if (await rest?.()) return null; let marks = c.marks.map(({ t, x, y, n }) => ({ t, x, y, n })), f = solve(marks); if (!f || f.cost / marks.length > cap) continue;
    // Forward: does the disc turn up where this flight says? Three looks, each with a surer flight than the last.
    for (let round = 0; round < 3; round++) {
      const last = marks[marks.length - 1].t, seen = notes.filter((n) => n.t > last && n.t < last + [0.25, 0.5, 0.9][round] * slow), at = f.draw(seen.map((n) => n.t / slow)), more = [];
      let quiet = last;
      // A speck near the right place is only the disc if a stray one is unlikely to be there, and once nothing has turned up for a quarter of a second the disc has gone.
      for (const [i, n] of seen.entries()) { const s = near(n, at[i], least * (1.5 + (3 * (n.t - last)) / slow)); if (s && stray(n, at[i], Math.hypot(s.x - at[i][0], s.y - at[i][1]), wide * 0.06) < 0.1) { more.push({ t: n.t, x: s.x, y: s.y, n: s.n }); quiet = n.t; } else if (n.t - quiet > 0.25 * slow) break; } if (!more.length) continue;
      const all = [...marks, ...more], g = solve(all); if (g && g.cost / all.length < Math.max(2.5, 1.5 * (f.cost / marks.length))) { marks = all; f = g; } if (await rest?.()) return null;
    }
    // Back to the hand: the pictures before, for as long as the disc sits on the same curve. A post can hide it for a few of them, so look past that, and
    // keep what turns up only if the longer throw is flown as well as the shorter one was.
    const reach = (from, slack, blind) => { let list = from, miss = 0; for (let i = notes.findIndex((n) => n.t >= from[0].t) - 1; i >= 0 && miss <= blind && from[0].t - notes[i].t < 0.6 * slow; i--) { const p = notes[i], s = near(p, curve(list.slice(0, 7)).at(p.t), least * (slack + 0.5 * miss)); if (s) { list = [{ t: p.t, x: s.x, y: s.y, n: s.n }, ...list]; miss = 0; } else miss++; } return list; };
    for (const [slack, blind] of [[1.6, 3], [1, 0]]) { const all = reach(marks, slack, blind), g = all.length > marks.length && solve(all); if (same(g, all.length, f, marks.length)) { marks = all; f = g; break; } }
    // Or a whole piece of the flight from before the post turned up as a path of its own. If both pieces are flown as one throw, they are one.
    for (const o of paths) { const head = o.marks.filter((m) => m.t < marks[0].t - 1e-4).map(({ t, x, y, n }) => ({ t, x, y, n })); if (o === c || head.length < 3 || marks[0].t - head[head.length - 1].t > 0.3 * slow) continue; const all = [...head, ...marks], g = solve(all); if (same(g, all.length, f, marks.length)) { marks = all; f = g; break; } }
    const start = curve(marks.slice(0, 5)), till = marks[Math.min(4, marks.length - 1)].t, between = []; for (const n of notes) if (n.t > marks[0].t && n.t < till && !marks.some((m) => m.t === n.t)) { const s = near(n, start.at(n.t), least); if (s) between.push({ t: n.t, x: s.x, y: s.y, n: s.n }); }
    marks = [...marks, ...between].sort((a, b) => a.t - b.t); // Worth: places that fit the flight, and more for a path that crosses a good part of the picture. An arm or a foot can bend like a flight, but not for far.
    const far = Math.hypot(...["x", "y"].map((k) => Math.max(...marks.map((m) => m[k])) - Math.min(...marks.map((m) => m[k])))) / wide, clear = marks.reduce((c, m) => c + 1 / byTime.get(m.t).spots.filter((o) => Math.hypot(o.x - m.x, o.y - m.y) < 0.05 * wide).length, 0) / marks.length; // a disc soon has the air to itself, and an arm is always in a crowd: hands, shirt, feet, and the net in front of them
    const worth = Math.min(1, 2 * clear) * Math.min(24, marks.length) * Math.exp(-((f.cost / marks.length) ** 1.5) / 2) * Math.min(3, Math.max(0.5, far / 0.15));
    if (!best || worth > best.worth) best = { worth, cost: f.cost, marks };
  }
  if (best) best.marks = together(best.marks, notes.slice(1).map((n, i) => n.t - notes[i].t).sort((a, b) => a - b)[(notes.length - 1) >> 1]);
  return best && { ...best, marks: best.marks.map((m) => ({ ...m, own: move(undo(notes.find((n) => n.t === m.t).to), [m.x, m.y]) })) };
}

/** One place by itself, some pictures before all the others, is as likely the hand as the disc, and nothing moves the angle more. `toHand` looks there again, one picture at a time. */
export function together(marks, step) { let i = 0; while (marks.length - i > 8 && marks[i + 1].t - marks[i].t > 2.5 * step) i++; return marks.slice(i); }

/**
 * How far on the flight goes. Up to `till` the finder saw the disc itself. After that the disc may be gone into the trees and the net still moving, so a later place
 * only counts while it is where the flight so far says it should be. A disc is there in most pictures and a stray cord in a few, so the first quarter of a second with
 * the disc in less than half of the pictures is the end.
 */
export function onward({ film, marks, till }) {
  const least = Math.max(film.size[2], film.size[3]) * 0.004, keep = marks.filter((m) => m.t < till + 0.004); if (keep.length < 5) return marks; const step = keep.slice(1).map((m, i) => m.t - keep[i].t).sort((a, b) => a - b)[(keep.length - 1) >> 1]; let rest = marks.slice(keep.length);
  while (rest.length) {
    const last = keep[keep.length - 1].t, near = rest.filter((m) => m.t < last + 0.25), f = near.length ? read({ ...film, marks: keep }) : null; if (!f || f.error) break;
    const at = f.draw(near.map((m) => m.t)), ok = near.filter((m, i) => Math.hypot(m.x - at[i][0], m.y - at[i][1]) < least * (1.5 + 3 * (m.t - last)) + (m.give ?? 0) / 2); if (ok.length < 0.5 * Math.min(0.25, marks[marks.length - 1].t - last) / step) break; keep.push(...ok); rest = rest.slice(near.length);
  }
  return keep;
}

/**
 * How far back towards the hand the flight goes. `early` are places from just before `marks`, in order of time: first the arm swinging, then the disc on its own.
 * Each one nearer the hand is kept for as long as the same flight explains it about as well as it explains the rest. Three pictures more or less here move the angle by five degrees.
 */
export function toHand({ film, marks, early }) {
  const cost = (list) => { const r = read({ ...film, marks: list }); return r.error ? Infinity : r.cost + 12 * (list.length - r.marks.length); }, base = cost(marks), loose = Math.max(1, base / marks.length / 2); let keep = marks;
  for (let k = 1; k <= early.length; k++) { const list = [...early.slice(-k), ...marks]; if (cost(list) < base + 8 * k * loose) keep = list; }
  return keep;
}
