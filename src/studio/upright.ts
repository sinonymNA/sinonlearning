// From a wide scene to a tall one. The scenes lay themselves out again by
// themselves; what the author placed by hand has to be carried along: a ring
// round a ticket stays round the ticket, and stickers beside a title come to
// stand under it. Used for the tall cut, never on a film of the author's own.
// Everything here is in pixels of the picture (1920 x 1080, 1080 x 1920). Pure.
import type { Layer, Meta, Scene, SceneOf } from "./schema.ts";
import { cutAspect } from "./host.ts";
import { themeOf } from "./look.ts";
import { fontPairs, type FontPair } from "./themes.ts";
import { fitSize, linesOf, metricParts, fitLine, smallWidth, spoken, widthOf } from "./type.ts";

export type Box = { l: number; t: number; w: number; h: number };
export const FLOOR = 1580; // in a tall picture, captions and the phone's own buttons start here

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(lo, hi), Math.max(lo, v)), plain = (s: string) => s.replace(/\*/g, "");
export const heading = (text: string, f: FontPair, w: number, h: number, max: number) => {
  const said = plain(text).split(/\s+/).filter(Boolean).join(" "), size = fitSize(said, f, w, h, max), lines = said ? linesOf(said, f, w, size) : [];
  return { said, size, lines, line: size * f.scale * (f.upper ? 1.08 : 1.12) };
};
const rows = (text: string, f: FontPair, size: number, w: number) => (text ? Math.max(1, Math.ceil((smallWidth(text, f, size) * 1.06) / w)) : 0);
const strip = (text: string, f: FontPair, size: number, w: number) => (text ? rows(text, f, size, w - size * 0.92) * size * 1.28 + size * 0.6 : 0);

// The frame round a clip or a picture. A torn print or a card is cut to the shape of what it holds.
// A long scroll or panorama shown whole is a sliver. The frame is a window on
// it, and the picture passes by behind.
export const sweeps = (s: SceneOf<"framedClip">) => !!s.aspect && s.aspect > 2.4 && s.aspect <= 9 && s.mediaType !== "video" && s.move !== "still" && s.cropZoom <= 1;
export function clipFrame(scene: SceneOf<"framedClip">, shape: { tall: boolean; square: boolean }, world: string | undefined) {
  const { tall, square } = shape, quote = !!scene.highlightQuote?.trim(), cuts = scene.frameStyle === "torn" || scene.frameStyle === "evidenceCard";
  const most = square ? [quote ? 760 : 900, quote ? 500 : 640] : tall ? [world ? 850 : 960, quote ? 800 : 1080] : [quote ? 1080 : 1240, world === "museum" ? 610 : quote ? 680 : 730];
  const cut = scene.aspect && cuts ? Math.min(sweeps(scene) ? 1.7 : 2.4, Math.max(0.55, scene.aspect)) : 0, w = cut ? Math.min(most[0], (most[1] - 50) * cut + 50) : most[0];
  return { w, h: cut ? (w - 50) / cut + 50 : tall ? (quote ? 760 : 900) : most[1] };
}

// How tall the chart may be, standing under its number: whatever the words leave of the picture.
const TOP = 120;
export function chartRoom(scene: SceneOf<"dataCallout">, f: FontPair): { ch: number; under: number } {
  const metric = scene.metric?.trim() ?? "", [figure, unit] = metricParts(metric), size = fitLine(figure || "0", f, 920, 340 * (unit ? 0.76 : 1)), head = heading(scene.headline, f, 920, metric ? 260 : 460, metric ? 104 : 150);
  const words = head.lines.length * head.line + (metric ? size * f.scale * 1.02 + size * 0.12 + (unit ? size * 0.75 : 0) : 0) + (spoken(scene.sublabel) ? 14 + strip(spoken(scene.sublabel), f, 48, 920) : 0);
  const points = (scene.bulletPoints ?? []).reduce((n, b) => n + rows(b, f, 48, 840) * 48 * 1.28 + 26, 0) + (scene.bulletPoints?.length ? 14 : 0);
  const under = scene.layers.some((l) => l.kind === "text" && l.y > 0.72 && l.y < 0.84) ? 130 : 0; // words of the author's own standing under it
  return { ch: clamp(FLOOR - TOP - 56 - words - points - under, 330, 640), under };
}

function clipPicture(scene: SceneOf<"framedClip">, f: FontPair, world: string | undefined, tall: boolean): Box {
  const { w, h } = clipFrame(scene, { tall, square: false }, world), polaroid = scene.frameStyle === "polaroid", caption = polaroid ? "" : spoken(scene.caption), from = spoken(scene.sourceLabel), most = Math.max(w - 60, tall ? 800 : 700);
  const block = h + (polaroid ? 26 : world === "museum" ? 58 : -34) + (caption ? strip(caption, f, tall ? 48 : 38, most) + 12 : 0) + rows(from, f, tall ? 34 : 27, most) * (tall ? 34 : 27) * 1.3, quote = scene.highlightQuote?.trim() ?? "";
  if (!tall) return { l: quote ? (1920 - w - 80 - 600) / 2 : (1920 - w) / 2, t: (world === "museum" ? 80 + (1080 - 200 - block) / 2 : (950 - block) / 2), w, h };
  const q = heading(quote, f, 900, 330, 104), all = block + (quote ? 50 + q.lines.length * q.line : 0);
  return { l: (1080 - w) / 2, t: 120 + (1920 - 450 - all) / 2, w, h };
}

// Where a title and every word of it stand.
function titleWords(scene: SceneOf<"title">, f: FontPair, tall: boolean, world: boolean, above: boolean) {
  const mid = scene.align === "center", beside = !mid && !tall && (scene.backdrop === "map" || scene.layers.some((l) => l.x > 0.6)), w = tall ? 920 : beside ? 960 : 1560, q = heading(scene.title, f, w, above ? 500 : tall ? 800 : 580, tall ? 190 : 200);
  const kick = scene.kicker ? strip(scene.kicker, f, tall ? 48 : 42, w) + 30 : 0, sub = scene.subtitle ? strip(scene.subtitle, f, tall ? 50 : 44, w) + 34 : 0, all = kick + q.lines.length * q.line + sub;
  const top = above ? (world ? 190 : 170) : ((tall ? 1560 : 970) - all) / 2, left = mid ? ((tall ? 1080 : 1920) - w) / 2 : tall ? 80 : 100, words = q.said.split(" ");
  const boxes = q.lines.map((line, n) => {
    const text = line.map((i) => words[i]).join(" "), wide = widthOf(text, f, q.size), from = left + (mid ? (w - wide) / 2 : 0);
    return line.map((i, k) => { const before = line.slice(0, k).map((j) => words[j] + " ").join(""); return { i, n, l: from + widthOf(before, f, q.size), t: top + kick + n * q.line, w: widthOf(words[i], f, q.size), h: q.line }; });
  });
  return { boxes, top, bottom: top + all };
}
const round = (list: Box[]): Box => { const l = Math.min(...list.map((b) => b.l)), t = Math.min(...list.map((b) => b.t)); return { l, t, w: Math.max(...list.map((b) => b.l + b.w)) - l, h: Math.max(...list.map((b) => b.t + b.h)) - t }; };

const tallOf = (l: Layer) => (l.kind === "image" || l.kind === "mark" ? l.w / l.aspect : l.kind === "icon" ? l.w : l.kind === "host" ? l.w / cutAspect : l.kind === "text" ? (l.size * 1080 * 1.4) / 1920 : 0.1) * 1920;
// A layer set down again: its middle at (x, y) and everything about it `k` times as large.
function put<L extends Layer>(l: L, x: number, y: number, k: number): L {
  const w = Math.min(l.kind === "text" ? 0.94 : 2, (l.w * 1920 * k) / 1080), go = l.moveTo && { ...l.moveTo, x: x / 1080 + ((l.moveTo.x - l.x) * 1920 * k) / 1080, y: y / 1920 + ((l.moveTo.y - l.y) * 1080 * k) / 1920 };
  return { ...l, x: x / 1080, y: y / 1920, w, ...(l.kind === "text" ? { size: l.size * Math.max(0.85, Math.min(1.15, k)) } : {}), ...(go ? { moveTo: go } : {}) };
}
const within = <L extends Layer>(l: L): L => (l.kind === "mark" ? l : { ...l, x: l.w < 0.96 ? clamp(l.x, l.w / 2 + 0.03, 0.97 - l.w / 2) : 0.5, y: clamp(l.y, 0.06, 0.8) });
// Rides on a thing: the same place on it, wherever the thing is now.
const ride = <L extends Layer>(l: L, a: Box, b: Box, k = b.w / a.w): L => put(l, b.l + ((l.x * 1920 - a.l) / a.w) * b.w, b.t + ((l.y * 1080 - a.t) / a.h) * b.h, k);
const on = (l: Layer, b: Box, room = 0.04) => { const x = (l.x * 1920 - b.l) / b.w, y = (l.y * 1080 - b.t) / b.h; return x > -room && x < 1 + room && y > -room && y < 1 + room; };
// With nothing to hold on to: the same place in the picture, about as large to the eye.
const loose = <L extends Layer>(l: L): L => {
  if (l.kind === "host") { const w = Math.min(0.46, l.w * 1.75); return { ...l, w, x: clamp(l.x, w / 2 + 0.01, 0.99 - w / 2), y: 0.975 - ((w / cutAspect) * 1080) / 1920 / 2 }; }
  return within(put(l, l.x * 1080, l.y * 1920, l.kind === "text" ? 0.95 : 0.8));
};
// Several things keep their arrangement and are fitted together into one place.
function together(list: Layer[], into: Box): Layer[] {
  if (!list.length) return [];
  const size = (l: Layer) => { const w = l.w * 1920, h = tallOf(l), ring = l.kind === "image" && l.halo !== "none" ? Math.max(w, h) * 1.14 : 0; return [Math.max(w, ring), Math.max(h, ring)]; };
  const a = round(list.map((l) => { const [w, h] = size(l); return { l: l.x * 1920 - w / 2, t: l.y * 1080 - h / 2, w, h }; })), k = Math.min(into.w / a.w, into.h / a.h, 1.25), x = into.l + (into.w - a.w * k) / 2, y = into.t + (into.h - a.h * k) / 2;
  return list.map((l) => put(l, x + (l.x * 1920 - a.l) * k, y + (l.y * 1080 - a.t) * k, k));
}

// Words that would lie on each other move down until they can all be read, unless they are never there together.
function apart(layers: Layer[], f: FontPair): Layer[] {
  const boxes: { b: Box; l: Layer }[] = [], hit = (a: Box, b: Box) => a.l < b.l + b.w && b.l < a.l + a.w && a.t < b.t + b.h && b.t < a.t + a.h;
  return layers.map((l) => {
    if (l.kind !== "text" || l.moveTo) return l;
    const size = l.size * 1080, room = l.w * 1080, full = (l.font === "hand" ? l.text.length * 0.44 * size : l.font === "text" ? smallWidth(l.text, f, size) : widthOf(l.text, f, size)) + size * 0.8, w = Math.min(room, full), h = Math.ceil(full / room) * size * 1.2 + size * 0.5;
    let y = l.y * 1920; const at = (): Box => ({ l: l.x * 1080 - w / 2, t: y - h / 2, w, h }), met = boxes.filter((o) => o.l.start < (l.end ?? Infinity) && l.start < (o.l.end ?? Infinity));
    for (let i = 0; i < 40 && met.some((o) => hit(o.b, at())); i++) y += 24;
    if (y + h / 2 > FLOOR) y = l.y * 1920;
    boxes.push({ b: at(), l }); return y === l.y * 1920 ? l : { ...l, y: y / 1920 };
  });
}

// In a tall quote with things beside the words, the words keep to the top.
export const quoteTop = (scene: SceneOf<"quote">) => !scene.mediaUrl && scene.layers.some((l) => l.kind === "image" && l.y > 0.55);

export function upright<S extends Scene>(given: S, meta: Pick<Meta, "fonts" | "theme" | "own" | "accent">): S {
  const scene: Scene = given, f = fontPairs[meta.fonts], world = themeOf(meta).world, all = (layers: Layer[], more: object = {}) => ({ ...given, ...more, layers: apart(layers, f) }) as S;
  // Inside the screen, a wide clip is shown whole. A tall one fills the picture either way.
  if (scene.type === "dive") return all(scene.layers.map(loose), scene.cropZoom > 1 ? {} : { fit: "contain" });
  if (!scene.layers.length) return given;
  if (scene.type === "title") {
    const was = titleWords(scene, f, false, !!world, false), words = round(was.boxes.flat().length ? was.boxes.flat() : [{ l: 0, t: 0, w: 1, h: 1 }]), clear = (l: Layer) => l.kind === "text" && l.x > 0.5 && !on(l, words, 0.02) && l.y * 1080 > was.top;
    const stands = (l: Layer) => l.kind === "image" || l.kind === "icon" || l.kind === "host" || clear(l), beside = scene.layers.filter((l) => stands(l) && (scene.align === "center" || l.x > 0.5)), above = beside.some((l) => l.kind === "image") || (!!world && scene.backdrop === "map" && scene.align !== "center"); // as TitleScene has it
    const now = titleWords(scene, f, true, !!world, above), t = Math.max(now.bottom + 50, above ? 960 : 0), set = new Map<Layer, Layer>(together(beside, { l: 75, t, w: 930, h: Math.max(200, FLOOR - 30 - t) }).map((l, i) => [beside[i], l]));
    return all(scene.layers.map((l) => {
      const moved = set.get(l); if (moved) return moved;
      // Words over the title or under it keep their distance from it.
      if (l.kind === "text" && l.y * 1080 < was.top) return within(put(l, l.x * 1080, Math.max(118, now.top - (was.top - l.y * 1080)), 0.95));
      if (l.kind === "text" && l.y * 1080 > was.bottom) return within(put(l, l.x * 1080, now.bottom + (l.y * 1080 - was.bottom), 0.95));
      if (l.kind !== "mark" || !was.boxes.length) return loose(l);
      // A mark belongs to the words it touches, or to the line nearest to it.
      const x = l.x * 1920, y = l.y * 1080, w = (l.w * 1920) / 2, h = tallOf(l) / 2, every = was.boxes.flat(), touched = every.filter((b) => b.l + b.w * 0.75 > x - w && b.l + b.w * 0.25 < x + w && b.t + b.h * 0.7 > y - h && b.t + b.h * 0.3 < y + h);
      const near = was.boxes.reduce((a, b) => (Math.abs(b[0].t + b[0].h / 2 - y) < Math.abs(a[0].t + a[0].h / 2 - y) ? b : a)), mine = touched.length ? touched : near.filter((b) => b.l + b.w > x - w && b.l < x + w);
      if (!mine.length) return loose(l);
      const ids = mine.map((b) => b.i), there = now.boxes.map((line) => line.filter((b) => ids.includes(b.i))).filter((b) => b.length), line = touched.length ? there.reduce((a, b) => (round(b).w > round(a).w ? b : a)) : there[there.length - 1], a = round(mine), b = round(line);
      // Under or over a line, it keeps its distance; on the words, its place on them.
      const k = b.w / a.w, off = y - (a.t + a.h / 2);
      return put(l, b.l + ((x - a.l) / a.w) * b.w, b.t + b.h / 2 + off * (b.h / a.h), k);
    }));
  }
  if (scene.type === "quote" && !scene.mediaUrl) {
    const beside = scene.layers.filter((l) => l.kind !== "mark"); if (!beside.some((l) => l.kind === "image")) return all(scene.layers.map(loose));
    const q = heading(scene.quote, f, 900, 560, 136), t = 110 + 126 + q.lines.length * q.line + (scene.speaker ? 36 + 108 + (scene.role ? 80 : 0) : 0) + 40, set = new Map<Layer, Layer>(together(beside, { l: 75, t, w: 930, h: FLOOR - 20 - t }).map((l, i) => [beside[i], l]));
    return all(scene.layers.map((l) => set.get(l) ?? loose(l)));
  }
  if (scene.type === "framedClip") {
    if (scene.frameStyle === "fullBleed") {
      if (scene.cropZoom > 1) return all(scene.layers.map(loose));
      // The part of the clip in view changes, and goes to where the marks are.
      const a = scene.aspect ?? 16 / 9, wide = a * 1920, whole: Box = a > 16 / 9 ? { l: -scene.cropX * (1080 * a - 1920), t: 0, w: 1080 * a, h: 1080 } : { l: 0, t: -scene.cropY * (1920 / a - 1080), w: 1920, h: 1920 / a }, marks = scene.layers.filter((l) => l.kind === "mark");
      const middle = marks.length ? marks.reduce((n, l) => n + (l.x * 1920 - whole.l) / whole.w, 0) / marks.length : null, cropX = middle === null || wide <= 1080 ? scene.cropX : clamp((middle * wide - 540) / (wide - 1080), 0, 1);
      if (wide <= 1080) return all(scene.layers.map(loose));
      const seen: Box = { l: -cropX * (wide - 1080), t: 0, w: wide, h: 1920 };
      return all(scene.layers.map((l) => (l.kind === "mark" ? ride(l, whole, seen) : loose(l))).filter((l) => l.kind !== "mark" || (l.x > 0 && l.x < 1)), { cropX });
    }
    const was = clipPicture(scene, f, world, false), mine = scene.layers.some((l) => on(l, was));
    // What is marked on a picture has to be seen the same way, so the frame keeps its shape.
    const kept = mine && !scene.aspect && (scene.frameStyle === "torn" || scene.frameStyle === "evidenceCard") ? { ...scene, aspect: (was.w - 50) / (was.h - 50) } : scene, now = clipPicture(kept, f, world, true);
    return all(scene.layers.map((l) => (on(l, was) ? (l.kind === "mark" ? ride(l, was, now) : within(ride(l, was, now, Math.max(0.78, now.w / was.w)))) : loose(l))), kept === scene ? {} : { aspect: kept.aspect });
  }
  if (scene.type === "versus" && ["split", "pair", "myth", "accounts"].includes(scene.layout)) {
    // The right-hand side is the lower half now.
    const top = scene.headline ? 280 : 130;
    return all(scene.layers.map((l) => { const right = l.x > 0.5; return l.kind === "host" ? loose(l) : within(ride(l, { l: right ? 960 : 0, t: 150, w: 960, h: 760 }, right ? { l: 0, t: 1010, w: 1080, h: 540 } : { l: 0, t: top, w: 1080, h: 860 - top }, 0.85)); }));
  }
  if (scene.type === "dataCallout" && scene.chartPoints && scene.chartPoints.length > 1) {
    const { ch, under } = chartRoom(scene, f), h = scene.bulletPoints?.length ? 440 : 580, was: Box = { l: 990, t: (950 - h) / 2, w: 840, h }, now: Box = { l: 80, t: FLOOR - under - ch, w: 920, h: ch };
    return all(scene.layers.map((l) => (l.kind === "host" ? loose(l) : on(l, was) ? ride(l, was, now) : l.kind === "text" && under && l.y > 0.72 ? within(put(l, 540, FLOOR - 62, 0.95)) : loose(l))));
  }
  if (scene.type === "tabletop") {
    // The things fill the middle of a tall table, so words written beside them go along its near edge.
    const words = scene.layers.filter((l) => l.kind === "text");
    return all(scene.layers.map((l) => (l.kind === "text" ? within(put(l, ((words.indexOf(l) + 0.5) / words.length) * 1080, 1524, 0.95)) : loose(l))));
  }
  return all(scene.layers.map(loose));
}
