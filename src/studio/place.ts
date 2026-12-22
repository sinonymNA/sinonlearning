// Where the words on a map go. Everything that has to be read gets a place of
// its own: clear of the title, the clock, the markers and each other, inside
// the frame, and as near as can be to what it names. Pure.
export type Box = { l: number; t: number; r: number; b: number };
// `fixed` stays put. Otherwise the choices are places in order of preference.
export type Item = { key: string; choices: Box[]; near?: number; never?: boolean[] }; // never: only when nothing else is left
export type Places = Map<string, number>; // which choice each item took

const over = (a: Box, b: Box, gap: number) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l) + gap) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t) + gap);
const size = (b: Box) => Math.max(1, (b.r - b.l) * (b.b - b.t));

export function place(items: Item[], fixed: Box[], frame: Box, before?: Places): Places {
  const got: Places = new Map();
  const cost = (it: Item, i: number) => {
    const b = it.choices[i], own = size(b);
    let bad = it.never?.[i] ? 200 : 0;
    for (const f of fixed) bad += over(b, f, 12) / Math.min(own, size(f)) * 60;
    for (const o of items) {
      const j = o === it ? undefined : got.get(o.key);
      if (j !== undefined) { const c = o.choices[j]; bad += (over(b, c, 10) / Math.min(own, size(c))) * 60; }
    }
    const inside = Math.max(0, Math.min(b.r, frame.r) - Math.max(b.l, frame.l)) * Math.max(0, Math.min(b.b, frame.b) - Math.max(b.t, frame.t));
    bad += (1 - inside / own) * 80;
    // The first places are the best, and what is already somewhere had better stay.
    return bad + i * 0.35 * (it.near ?? 1) + (before?.has(it.key) && before.get(it.key) !== i ? 4 : 0);
  };
  const choose = (it: Item) => {
    let best = 0, low = Infinity;
    for (let i = 0; i < it.choices.length; i++) { const c = cost(it, i); if (c < low - 1e-9) [low, best] = [c, i]; }
    got.set(it.key, best);
  };
  for (const it of items) if (it.choices.length) choose(it);
  // Then each may think again, now that the others are down.
  for (let k = 0; k < 3; k++) for (const it of items) if (it.choices.length > 1) choose(it);
  return got;
}
export const clash = (a: Box, b: Box) => over(a, b, 0) > 0;

// Beside, above or below a marker, then farther out on a thread.
export function aroundPoint(m: Box, w: number, h: number, left: boolean): Box[] {
  const at = (cx: number, cy: number): Box => ({ l: cx - w / 2, r: cx + w / 2, t: cy - h / 2, b: cy + h / 2 });
  const s = left ? -1 : 1, x = (m.l + m.r) / 2, y = (m.t + m.b) / 2, out: Box[] = [], aside = (k: number) => (k > 0 ? m.r + 16 + w / 2 : m.l - 16 - w / 2), up = m.t - 14 - h / 2, down = m.b + 14 + h / 2;
  out.push(at(aside(s), y), at(aside(-s), y), at(x, up), at(x, down), at(aside(s) - s * 26, up), at(aside(s) - s * 26, down), at(aside(-s) + s * 26, up), at(aside(-s) + s * 26, down));
  for (const far of [1, 2, 3.2]) for (const [dx, dy] of [[0, -1], [0, 1], [s, -0.8], [s, 0.8], [-s, -0.8], [-s, 0.8]]) out.push(at(dx ? aside(dx) + dx * far * 22 : x, (dy < 0 ? up : down) + dy * h * far * 1.05));
  return out;
}
