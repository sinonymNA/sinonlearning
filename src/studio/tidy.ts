// Design that fixes itself: words back inside the frame, clear of the
// captions and of each other, large enough and strong enough to read. It only
// touches what is wrong, and never a word. Pure.
import { readingTime } from "./script.ts";
import type { Layer, LayerOf, Meta, Scene, Storyboard } from "./schema.ts";
import { fontPairs} from "./themes.ts";
import { themeOf } from "./look.ts";
import { widthOf } from "./type.ts";

export type Fixed = { scene: string; layer?: string; what: string };
const round = (v: number) => Math.round(v * 1000) / 1000;
const sixOf = (hex: string) => (hex.length < 7 ? [...hex.slice(1, 4)].map((c) => c + c).join("") : hex.slice(1, 7));
const shine = (hex: string) => {
  const six = sixOf(hex);
  const [r, g, b] = [0, 2, 4].map((i) => (parseInt(six.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
};
export const contrast = (a: string, b: string) => Math.max(shine(a), shine(b)) / Math.min(shine(a), shine(b));
// The same colour, made lighter or darker until it can be read on another.
export function readableOn(colour: string, on: string, want = 4.5): string {
  const six = sixOf(colour), [r, g, b] = [0, 2, 4].map((i) => parseInt(six.slice(i, i + 2), 16)), to = shine(on) < 0.32 ? 255 : 0;
  for (let u = 0; u <= 1; u += 0.05) {
    const now = "#" + [r, g, b].map((v) => Math.round(v + (to - v) * u).toString(16).padStart(2, "0")).join("");
    if (contrast(now, on) >= want) return now;
  }
  return to ? "#ffffff" : "#000000";
}

// How much room a text layer takes up, as fractions of the frame.
export function textBox(l: LayerOf<"text">, meta: Meta): { w: number; h: number } {
  const { width: W, height: H } = meta, size = l.size * Math.min(W, H), block = l.fill === "label" || l.fill === "tape" || l.fill === "highlight";
  const face = fontPairs[l.font === "display" || l.font === "hand" || l.font === "text" ? meta.fonts : l.font], pad = block ? size * 0.76 : 0, room = l.w * W - pad;
  const wide = (s: string) => (l.font === "hand" ? s.length * size * 0.47 : l.font === "text" ? s.length * size * 0.53 : widthOf(s, face, size));
  let lines = 0, most = 0;
  for (const row of l.text.split("\n")) {
    let used = 0;
    lines++;
    for (const word of row.split(/\s+/).filter(Boolean)) {
      const w = wide(word);
      if (used && used + wide(" ") + w > room) {
        lines++;
        used = w;
      } else used += (used ? wide(" ") : 0) + w;
      most = Math.max(most, used);
    }
  }
  return { w: Math.min(l.w * W, most + pad) / W, h: (lines * size * 1.2 + (block ? size * 0.36 : 0)) / H };
}

function tidyScene(scene: Scene, meta: Meta): { scene: Scene; fixed: Fixed[] } {
  const fixed: Fixed[] = [], theme = themeOf(meta), tall = meta.height > meta.width;
  const long = scene.durationInSeconds, captions = meta.captions !== "off" && !!scene.narrationText.trim();
  // The caption keeps a strip to itself.
  const strip: [number, number] | null = !captions ? null : tall ? [0.835, 0.9] : [meta.width === meta.height ? 0.86 : 0.88, 0.99];
  const said: { x: number; y: number; w: number; h: number; from: number; to: number }[] = [];
  const layers = scene.layers.map((l): Layer => {
    const note = (what: string) => fixed.push({ scene: scene.id, layer: l.id, what });
    let next = { ...l } as Layer;
    if (next.start > long - 0.8) {
      next.start = round(Math.max(0, long - 2));
      note("brought in earlier");
    }
    // Marks are drawn round something: they stay where they were put.
    if (next.kind === "mark") return next;
    if (Math.abs(next.rotation) > 0 && Math.abs(next.rotation) < 0.9) {
      next.rotation = 0;
      note("straightened");
    }
    if (Math.abs(next.x - 0.5) > 0.0005 && Math.abs(next.x - 0.5) < 0.014) {
      next.x = 0.5;
      note("centred");
    }
    if (next.kind !== "text") return next;
    let t: LayerOf<"text"> = next;
    if (t.size < 0.034) {
      t = { ...t, size: 0.04 };
      note("made large enough to read");
    }
    if (t.color && (t.fill === "none") && contrast(t.color, theme.bg) < 1.7) {
      t = { ...t, color: undefined };
      note("made easier to read");
    }
    let box = textBox(t, meta);
    if (box.w > 0.95 || box.h > 0.9) {
      while ((box.w > 0.95 || box.h > 0.9) && t.size > 0.034) {
        t = { ...t, size: round(t.size * 0.94), w: Math.min(t.w, 0.94) };
        box = textBox(t, meta);
      }
      note("made to fit");
    }
    const keep = (v: number, half: number, edge: number) => Math.min(1 - edge - half, Math.max(edge + half, v));
    // Its words, rather than its box, have to stay on: the box may be wider.
    const lean = t.align === "center" ? 0 : ((t.align === "left" ? -1 : 1) * (t.w - box.w)) / 2;
    const x = keep(t.x + lean, box.w / 2, 0.02) - lean, y = keep(t.y, box.h / 2, 0.025);
    if (Math.abs(x - t.x) > 0.004 || Math.abs(y - t.y) > 0.004) {
      t = { ...t, x: round(x), y: round(y) };
      note("back inside the frame");
    }
    if (strip && t.y + box.h / 2 > strip[0] && t.y - box.h / 2 < strip[1]) {
      const up = strip[0] - 0.012 - box.h / 2;
      if (up - box.h / 2 > 0.02) {
        t = { ...t, y: round(up) };
        note("moved off the captions");
      }
    }
    const from = t.start, to = t.end ?? long, cx = t.x + lean;
    const under = said.find((o) => from < o.to && to > o.from && Math.abs(o.x - cx) < (o.w + box.w) / 2 - 0.01 && Math.abs(o.y - t.y) < (o.h + box.h) / 2 - 0.012);
    if (under && !t.moveTo) {
      const gap = (under.h + box.h) / 2 + 0.015, below = under.y + gap, above = under.y - gap;
      const floor = strip ? strip[0] - 0.012 : 0.975;
      const y2 = t.y >= under.y && below + box.h / 2 <= floor ? below : above - box.h / 2 >= 0.025 ? above : below + box.h / 2 <= floor ? below : null;
      if (y2 !== null) {
        t = { ...t, y: round(y2) };
        note("no longer on top of other words");
      }
    }
    said.push({ x: cx, y: t.y, w: box.w, h: box.h, from, to });
    next = t;
    return next;
  });
  let durationInSeconds = long;
  const needs = readingTime(scene.narrationText);
  if (!scene.voiceUrl && scene.narrationText.trim() && needs > long + 0.5) {
    durationInSeconds = needs;
    fixed.push({ scene: scene.id, what: "given time for its words" });
  }
  return { scene: fixed.length ? ({ ...scene, layers, durationInSeconds } as Scene) : scene, fixed };
}

export function tidyBoard(sb: Storyboard, only?: string): { board: Storyboard; fixed: Fixed[] } {
  const fixed: Fixed[] = [];
  const scenes = sb.scenes.map((s) => {
    if (only && s.id !== only) return s;
    const t = tidyScene(s, sb.meta);
    fixed.push(...t.fixed);
    return t.scene;
  });
  return { board: fixed.length ? { ...sb, scenes } : sb, fixed };
}
