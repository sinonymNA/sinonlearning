// Where the words go: every label keeps clear of the others and of the
// headline, stays in the picture, and holds that place for the whole scene.
import type { FontPair } from "../themes.ts";
import type { Meta } from "../schema.ts";
import { fitSize, linesOf, smallWidth, widthOf } from "../type.ts";
import { unstar } from "../text.ts";
import { boundsOf, thingOf } from "./things.ts";
import { camAt, figure, roomFor, seen, spotOf, stageAt, tableTimes, turns, type Label, type Table } from "./acts.ts";
import type { LookId } from "./schema.ts";

const suits: Partial<Record<Meta["theme"], LookId>> = { comic: "comic", papermoney: "banknote", retrocapitalism: "collage", casefile: "collage", newsreel: "studio", wallstreet: "studio", midnight: "studio", warroom: "studio", forensics: "studio", glasssteel: "studio", journal: "clay", museum: "clay" };
// And the other way round: a theme for the scenes that are not on the table.
export const goesWith: Record<LookId, Meta["theme"]> = { toys: "everyday", clay: "everyday", studio: "wallstreet", banknote: "papermoney", collage: "retrocapitalism", comic: "comic" };
export const lookOfTable = (s: Pick<Table, "look">, meta: Pick<Meta, "theme" | "table">): LookId => (s.look !== "auto" ? s.look : meta.table !== "auto" ? meta.table : (suits[meta.theme] ?? "toys"));

export type Tag = { key: string; w: number; h: number; dx: number; dy: number; big: number; small: number; lines: string[]; strong: boolean };
type Box = { l: number; t: number; r: number; b: number };
const wrap = (text: string, f: FontPair, size: number, w: number) => { const out: string[] = []; for (const word of text.split(/\s+/).filter(Boolean)) { const next = out.length ? `${out[out.length - 1]} ${word}` : word; if (out.length && smallWidth(next, f, size) <= w) out[out.length - 1] = next; else out.push(word); } return out; };

export function headFor(s: Table, f: FontPair, W: number, H: number) {
  const k = Math.min(W, H) / 1080, tall = W < H * 0.9, wide = W > H * 1.2, side = roomFor(s, W / H).l > 0.3, big = s.act === "show" && s.number.trim(), x = 110 * k, top = (wide ? 96 : tall ? 170 : 90) * k;
  const w = side ? W * (big ? 0.35 : 0.29) : W - 2 * x, h = side ? H * (big ? 0.27 : 0.42) : H * (big ? 0.13 : tall ? 0.105 : 0.115), max = (side ? (big ? 78 : 104) : tall ? 96 : 84) * k, text = unstar(s.headline), size = text.trim() ? fitSize(text, f, w, h, max, 0.5) : 0;
  const lines = text.trim() ? linesOf(text, f, w - size * 0.5, size) : [], tallness = lines.length * size * f.scale * 1.2;
  const nh = side ? H * 0.3 : H * (tall ? 0.12 : 0.13), figureTop = top + (lines.length ? tallness + 26 * k : 0);
  const middle = side && big ? Math.max(0, (H - (figureTop - top) - nh) / 2 - top) : side ? Math.max(0, H * 0.16 - top) : 0; // beside the thing, the words stand level with it
  return { x, y: top + middle, w, h, max, size, lines, number: big ? { x, y: figureTop + middle, w, h: nh, max: (side ? 300 : 220) * k } : null, box: { l: x, t: top + middle, r: x + Math.max(0, ...lines.map((l) => widthOf(l.map((i) => text.split(/\s+/).filter(Boolean)[i]).join(" "), f, size))) + size * 0.6, b: figureTop + middle + (big ? nh : 0) } as Box };
}

const kept = new WeakMap<Table, Map<string, Map<string, Tag>>>();
export function tagsFor(s: Table, f: FontPair, W: number, H: number, margin = 44): Map<string, Tag> {
  const id = `${W}x${H}:${margin}:${f.display}`, had = kept.get(s)?.get(id);
  if (had) return had;
  const k = Math.min(W, H) / 1080, tall = W < H * 0.9, aspect = W / H, ends: [number, Map<string, Label>][] = (turns(s) ? [Math.max(1.6, tableTimes(s).turn - 0.02), s.durationInSeconds] : [s.durationInSeconds]).map((t) => [t, new Map(stageAt(s, t + (t === s.durationInSeconds ? 2 : 0), aspect).labels.filter((l) => l.show > 0.5).map((l) => [l.key, l]))]);
  const all = new Map(ends.flatMap(([, m]) => [...m])), many = all.size; let tags: (Tag & { ax: number; ay: number; x: number; y: number })[] = [];
  for (const less of [1, 0.88, 0.77]) { // too many for the picture: a size smaller, and again
  tags = []; let settled = false;
  const most = (s.act === "voyage" ? (many > 3 ? 0.74 : 0.86) : many > 6 ? 0.82 : 1) * less, widest = (tall ? 280 : many > 5 ? 250 : 330) * k * (s.act === "stacks" && s.parts.length > 5 ? 0.8 : 1);
  // Those that stand in a row share its width.
  const row = s.act === "stacks" || (s.act === "split" && thingOf(s, s.thing).cut === "strips") ? many : s.act === "pass" ? (tall && many > 3 ? Math.ceil(many / 2) : many) : 1, share = (W - 2 * margin * k) / row - 14 * k - 34 * k;
  for (const [key, l] of all) {
    const strong = l.strong, big0 = (strong ? 74 : 56) * most * k * (tall ? 0.94 : 1), small = Math.min((strong ? 34 : 31) * Math.max(0.9, most) * less * k, ...l.sub.split(/\s+/).map((x) => (30 * k * share) / Math.max(1, smallWidth(x, f, 30 * k)))), texts = ends.flatMap(([, m]) => (m.get(key) ? [m.get(key)!] : [])), nums = texts.map((x) => x.text);
    if (s.act === "price" && key === "now") nums.push(figure(Math.max(s.from ?? 0, s.to ?? 0), s, true));
    const big = l.text ? Math.min(big0, ...nums.map((n) => (big0 * Math.min(share, widest * 1.15)) / Math.max(1, widthOf(n, f, big0)))) : big0, sets = texts.map((x) => wrap(x.sub, f, small, Math.min(share, widest))), lines = sets.sort((a, b) => b.length - a.length)[0] ?? [];
    const wide = Math.max(...sets.flat().map((x) => smallWidth(x, f, small)), ...nums.map((n) => widthOf(n, f, big)), 0) + 34 * k, high = (nums.some(Boolean) ? big * f.scale * 1.14 : 0) + lines.length * small * 1.24 + 22 * k;
    const at = ends.map(([t, m]) => (m.get(key) ? seen(camAt(s, t, aspect), m.get(key)!.at) : null)).filter(Boolean) as [number, number, number][], [ax, ay] = [at[at.length - 1][0] * W, at[at.length - 1][1] * H];
    tags.push({ key, w: wide, h: high, big, small, lines, strong, dx: 0, dy: 0, ax, ay, x: ax, y: ay - high / 2 });
  }
  const head = s.headline.trim() || s.number.trim() ? headFor(s, f, W, H).box : null, me = spotOf(s, aspect), host = me && { l: me.x * W - me.tall * H * 0.27, r: me.x * W + me.tall * H * 0.27, t: (me.foot - me.tall) * H, b: me.foot * H }, edge = margin * k, foot = H - (tall ? 345 : 156) * k /* the captions go below */, gap = 12 * k;
  // The names on a map leave the ship in sight where it ends up, if there is room.
  const ship = s.act === "voyage" ? stageAt(s, s.durationInSeconds + 2, aspect).pieces.find((p) => p.key === "ride") : undefined, ride = ship && ((): Box => { const cam = camAt(s, s.durationInSeconds, aspect), b = boundsOf(thingOf(s, ship.thing)), [x, y] = seen(cam, ship.at), top = seen(cam, [ship.at[0], ship.at[1] + b.h * ship.size, ship.at[2]])[1], side = Math.abs(seen(cam, [ship.at[0] + (b.w * ship.size * Math.abs(Math.cos(ship.turn))) / 2, ship.at[1], ship.at[2]])[0] - x); return { l: (x - side) * W, r: (x + side) * W, t: top * H, b: y * H }; })();
  const inside = (t: (typeof tags)[number]) => { t.x = Math.min(W - edge - t.w / 2, Math.max(edge + t.w / 2, t.x)); t.y = Math.min(foot - t.h / 2, Math.max(edge + t.h / 2, t.y)); };
  for (let go = 0; go < 320; go++) {
    let still = true;
    const push = (a: (typeof tags)[number], b: Box, part: number, other?: (typeof tags)[number]) => {
      const ox = Math.min(a.x + a.w / 2, b.r) - Math.max(a.x - a.w / 2, b.l) + gap, oy = Math.min(a.y + a.h / 2, b.b) - Math.max(a.y - a.h / 2, b.t) + gap;
      if (ox <= 0 || oy <= 0) return;
      still = false; const [cx, cy] = [(b.l + b.r) / 2, (b.t + b.b) / 2];
      if (go > 70 ? go % 40 < 20 === ox * 0.8 < oy : ox * 0.8 < oy) { const d = (a.x < cx || (a.x === cx && !!other) ? -1 : 1) * ox * part; a.x += d; if (other) other.x -= d; } else { const d = (a.y < cy ? -1 : 1) * oy * part; a.y += d; if (other) other.y -= d; }
    };
    for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) { const b = tags[j]; push(tags[i], { l: b.x - b.w / 2, r: b.x + b.w / 2, t: b.y - b.h / 2, b: b.y + b.h / 2 }, 0.5, b); }
    for (const t of tags) { if (head) push(t, head, 1); if (host) push(t, host, 1); if (ride && go < 200) push(t, ride, 1); inside(t); }
    if (still) { settled = true; break; }
  }
  // In one row, a last sweep from either side settles what pushing did not.
  if (row === many && row > 2) {
    const q = [...tags].sort((a, b) => a.x - b.x), clear = (a: (typeof tags)[number], b: (typeof tags)[number]) => Math.abs(a.y - b.y) >= (a.h + b.h) / 2 + gap * 0.5;
    for (let i = 1; i < q.length; i++) if (!clear(q[i - 1], q[i])) q[i].x = Math.max(q[i].x, q[i - 1].x + (q[i - 1].w + q[i].w) / 2 + gap);
    q[q.length - 1].x = Math.min(q[q.length - 1].x, W - edge - q[q.length - 1].w / 2);
    for (let i = q.length - 2; i >= 0; i--) if (!clear(q[i], q[i + 1])) q[i].x = Math.min(q[i].x, q[i + 1].x - (q[i].w + q[i + 1].w) / 2 - gap);
    settled = true;
  }
  if (settled) break;
  }
  const out = new Map(tags.map((t) => [t.key, { key: t.key, w: t.w, h: t.h, big: t.big, small: t.small, lines: t.lines, strong: t.strong, dx: t.x - t.ax, dy: t.y - t.ay }]));
  if (!kept.has(s)) kept.set(s, new Map()); kept.get(s)!.set(id, out);
  return out;
}
export const subLines = (text: string, tag: Tag, f: FontPair, k: number) => (text.split(/\s+/).filter(Boolean).join(" ") === tag.lines.join(" ") ? tag.lines : wrap(text, f, tag.small, tag.w - 34 * k + 1));
