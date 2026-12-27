// Edits to a storyboard as pure functions, so every one can be undone and tested.
import { framedClipSceneSchema, halos, newId, sceneFrames, type Layer, type Meta, type OwnLook, type Scene, type Storyboard } from "./schema.ts";
import { splitDates } from "./econ/dates.ts";
import { isEcon, splitObjects } from "./econ/edit.ts";
import { diveTimes, frontTimes, HIDDEN, stepTimes } from "./sound.ts";
import { captionChunks } from "./text.ts";
import { cameraAt } from "./camera.ts";
import { fixDates, momentsOf, retime, shiftMoments } from "./moments.ts";
import { themes, type FontPairId, type Theme, type ThemeId } from "./themes.ts";
import { shared } from "./strips.ts";

export const withMeta = (sb: Storyboard, p: Partial<Meta>): Storyboard => ({ ...sb, meta: { ...sb.meta, ...p } });
// A look is a theme with the typeface that suits it.
export function withLook(sb: Storyboard, theme: ThemeId): Storyboard {
  const suits = (themes[theme] as Theme).fonts as FontPairId | undefined, had = (themes[sb.meta.theme] as Theme).fonts;
  return withMeta(sb, { theme, own: undefined, accent: undefined, fonts: suits ?? (sb.meta.fonts === had ? "chunky" : sb.meta.fonts) });
}
export const withOwnLook = (sb: Storyboard, own: OwnLook): Storyboard =>
  withMeta(sb, { theme: "atlas", own, accent: undefined, fonts: (themes[sb.meta.theme] as Theme).fonts === sb.meta.fonts ? "chunky" : sb.meta.fonts });
export const withScene = (sb: Storyboard, id: string, f: (s: Scene) => Scene): Storyboard => ({ ...sb, scenes: sb.scenes.map((s) => (s.id === id ? f(s) : s)) });
export const withLayer = (sb: Storyboard, sceneId: string, id: string, p: Partial<Layer>): Storyboard =>
  withScene(sb, sceneId, (s) => ({ ...s, layers: s.layers.map((l) => (l.id === id ? ({ ...l, ...p } as Layer) : l)) }));

export function insertScenes(sb: Storyboard, after: string | null, added: Scene[]): Storyboard {
  let i = after ? sb.scenes.findIndex((s) => s.id === after) : sb.scenes.length - 1;
  // The credits stay last: a new scene goes in front of them.
  if (i === sb.scenes.length - 1 && sb.scenes[i]?.type === "credits" && added.every((s) => s.type !== "credits")) i--;
  return { ...sb, scenes: [...sb.scenes.slice(0, i + 1), ...added, ...sb.scenes.slice(i + 1)] };
}

export function moveScene(sb: Storyboard, id: string, to: number): Storyboard {
  const from = sb.scenes.findIndex((s) => s.id === id);
  if (from < 0) return sb;
  const scenes = sb.scenes.filter((s) => s.id !== id);
  scenes.splice(Math.min(scenes.length, Math.max(0, to > from ? to - 1 : to)), 0, sb.scenes[from]);
  return { ...sb, scenes };
}

export const removeScene = (sb: Storyboard, id: string): Storyboard => (sb.scenes.length > 1 ? { ...sb, scenes: sb.scenes.filter((s) => s.id !== id) } : sb);

export function copyScene(s: Scene): Scene {
  const c = structuredClone(s);
  return { ...c, id: newId(c.type), layers: c.layers.map((l) => ({ ...l, id: newId(l.kind) })) };
}

export function moveLayer(sb: Storyboard, sceneId: string, id: string, by: 1 | -1): Storyboard {
  return withScene(sb, sceneId, (s) => {
    const i = s.layers.findIndex((l) => l.id === id), j = i + by;
    if (i < 0 || j < 0 || j >= s.layers.length) return s;
    const layers = [...s.layers];
    [layers[i], layers[j]] = [layers[j], layers[i]];
    return { ...s, layers };
  });
}

// Cuts a scene in two at `at` seconds. A clip carries on where it was, layers
// go to the half they are seen in, and narration divides at a line break.
export function splitScene(sb: Storyboard, id: string, at: number): Storyboard {
  const i = sb.scenes.findIndex((s) => s.id === id);
  const s = sb.scenes[i] && fixDates(sb.scenes[i]);
  const cut = Math.round(at * 10) / 10;
  if (!s || cut < 1 || s.durationInSeconds - cut < 1) return sb;
  const lines = captionChunks(s.narrationText, 60);
  const n = Math.round((lines.length * cut) / s.durationInSeconds);
  const b = copyScene(s);
  const first = { ...s, durationInSeconds: cut, narrationText: lines.slice(0, n).join(" "), layers: s.layers.filter((l) => l.start < cut), shots: s.shots.filter((c) => c.at < cut), hushAt: s.hushAt !== undefined && s.hushAt < cut ? s.hushAt : undefined } as Scene;
  // The second half opens on the view the first one closed with.
  const { left, top, zoom } = cameraAt(s.shots, cut), held = zoom > 1.01 ? [{ at: 0, x: left + 0.5 / zoom, y: top + 0.5 / zoom, zoom, glide: 0.05 }] : [];
  const second = {
    ...shiftMoments(b, cut),
    durationInSeconds: Math.round((s.durationInSeconds - cut) * 10) / 10,
    narrationText: lines.slice(n).join(" "),
    transition: "cut",
    voiceUrl: undefined,
    voiceBy: undefined,
    voiceSeconds: undefined,
    speech: undefined,
    score: "keep",
    hushAt: s.hushAt !== undefined && s.hushAt >= cut ? s.hushAt - cut : undefined,
    shots: [...held, ...s.shots.filter((c) => c.at >= cut).map((c) => ({ ...c, at: c.at - cut }))],
    layers: b.layers
      .filter((l) => l.end === undefined || l.end > cut)
      .map((l) => ({ ...l, start: Math.max(0, l.start - cut), end: l.end === undefined ? undefined : l.end - cut, enter: l.start < cut ? "none" : l.enter, ...(l.kind === "image" && l.mediaType === "video" ? { startFromSeconds: l.startFromSeconds + cut } : {}) })),
  } as Scene;
  // What the first half never reaches is not in it.
  if (s.type === "map" && first.type === "map") {
    const reached = <T extends { at?: number }>(steps: T[], t: number[]) => steps.map((x, j) => ({ ...x, at: t[j] })).filter((x) => x.at < cut);
    first.areas = s.areas.map((a, k) => ({ ...a, steps: reached(a.steps, stepTimes(s, k)) }));
    first.fronts = s.fronts.map((a, k) => ({ ...a, steps: reached(a.steps, frontTimes(s, k)) }));
    // Kept but never shown, so that the others keep their colours.
    Object.assign(first, retime(first, Object.fromEntries(momentsOf(s).filter((m) => m.own && m.at >= cut && /^(pins|routes|areas|fronts):\d+$/.test(m.key)).map((m) => [m.key, HIDDEN]))));
  }
  if (isEcon(s) && isEcon(first) && isEcon(second)) { [first.dates, second.dates] = splitDates(s.dates, cut); [first.objects, second.objects] = splitObjects(sb, s, cut); second.transition = sb.meta.transition === "auto" ? undefined : "auto"; }
  const [mine, along] = shared(s, cut);
  Object.assign(first, mine);
  Object.assign(second, along);
  if (second.type === "framedClip") second.startFromSeconds += cut * second.speed;
  let rest = second;
  if (s.type === "dive") {
    // Past the way in, the second half is simply the clip.
    const { clear } = diveTimes(s);
    if (first.type === "dive") first.ending = "stay";
    if (cut >= clear) {
      const { mediaUrl, mediaType, mediaName, cropX, cropY, cropZoom, speed, volume, muted, look, sourceLabel } = s;
      rest = framedClipSceneSchema.parse({ ...second, type: "framedClip", frameStyle: "fullBleed", move: "still", mediaUrl, mediaType, mediaName, cropX, cropY, cropZoom, speed, volume, muted, look, sourceLabel, startFromSeconds: s.startFromSeconds + (cut - (s.screen === "painting" ? 0 : clear)) * speed });
    }
  }
  if (s.type === "photos" && first.type === "photos" && rest.type === "photos" && s.items.length > 1) {
    const n = Math.min(s.items.length - 1, Math.max(1, Math.round((s.items.length * cut) / s.durationInSeconds)));
    first.items = s.items.slice(0, n);
    rest.items = s.items.slice(n);
  }
  return { ...sb, scenes: [...sb.scenes.slice(0, i), first, rest, ...sb.scenes.slice(i + 1)] };
}

// The scene playing at a frame, and how far into it we are.
export function sceneAt(sb: Storyboard, frame: number): { index: number; start: number; seconds: number } {
  let start = 0;
  for (let i = 0; i < sb.scenes.length; i++) {
    const n = sceneFrames(sb.scenes[i], sb.meta.fps);
    if (frame < start + n || i === sb.scenes.length - 1) return { index: i, start, seconds: (frame - start) / sb.meta.fps };
    start += n;
  }
  return { index: 0, start: 0, seconds: 0 };
}

// Pop it: a halftone circle behind the picture, a dash of its colour beside it,
// a springy arrival, and the small jumps of a paper puppet. Asked again, it
// tries the next colour. Neighbours start on different colours by themselves.
export function popIt(sb: Storyboard, sceneId: string, id: string): Storyboard {
  const l = sb.scenes.find((s) => s.id === sceneId)?.layers.find((x) => x.id === id);
  if (l?.kind !== "image") return sb;
  const colours = halos.filter((h) => h !== "none");
  if (l.halo !== "none") return withLayer(sb, sceneId, id, { halo: colours[(colours.indexOf(l.halo) + 1) % colours.length] });
  const used = sb.scenes.flatMap((s) => s.layers.flatMap((x) => (x.kind === "image" && x.halo !== "none" ? [x.halo] : [])));
  const halo = colours.slice(0, 5).sort((a, b) => used.filter((u) => u === a).length - used.filter((u) => u === b).length)[0];
  // Something meant to be looked at should be large: over half the frame's height, or most of a tall frame's width.
  const { width, height } = sb.meta;
  const w = Math.max(l.w, Math.min((height * 0.56 * l.aspect) / width, 0.66));
  return withLayer(sb, sceneId, id, { halo, sparks: true, enter: "pop", motion: l.motion === "none" ? "stopMotion" : l.motion, w: Math.round(w * 1000) / 1000 });
}

// What each audience gets: the class sees everything, everyone else skips the
// stops for questions.
export function forAudience(sb: Storyboard, who: "all" | "class"): Storyboard {
  const scenes = who === "class" ? sb.scenes : sb.scenes.filter((s) => s.audience !== "class");
  return scenes.length && scenes.length < sb.scenes.length ? { ...sb, scenes } : sb;
}
