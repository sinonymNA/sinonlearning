// One story, many formats: what goes on the poster, on each slide and in the
// short. Pure: the pictures are drawn by exportVideo.ts.
import { newId, sceneStarts, withAspect, type Scene, type Storyboard } from "./schema.ts";
import { spoken } from "./type.ts";
import { unstar } from "./text.ts";
import { upright } from "./upright.ts";

type Poster = { title: string; kicker?: string; question?: string; by?: string; picture?: { url: string; aspect?: number }; place?: [number, number] };
export function posterOf(sb: Storyboard): Poster {
  const title = sb.scenes.find((s) => s.type === "title"), ask = sb.scenes.find((s) => s.type === "question"), credits = sb.scenes.find((s) => s.type === "credits");
  const still = (type?: string) => type !== "video" && type !== undefined;
  // The best picture the author chose: a full one first, then a cut-out.
  const picture = sb.scenes.flatMap((s): Poster["picture"][] => ("mediaUrl" in s && s.mediaUrl && still(s.mediaType) ? [{ url: s.mediaUrl, aspect: "aspect" in s ? s.aspect : undefined }] : s.type === "photos" ? s.items.filter((i) => i.mediaUrl && still(i.mediaType)).map((i) => ({ url: i.mediaUrl, aspect: i.aspect })) : [])).find(Boolean)
    ?? sb.scenes.flatMap((s) => s.layers.flatMap((l) => (l.kind === "image" && l.mediaUrl && l.mediaType !== "video" ? [{ url: l.mediaUrl, aspect: l.aspect }] : [])))[0];
  const map = sb.scenes.find((s) => s.type === "map"), who = credits?.people.filter((p) => p.name.trim()) ?? [];
  return {
    title: title?.title.trim() || sb.meta.title,
    kicker: title?.kicker?.trim() || undefined,
    question: ask?.question.trim() ? unstar(ask.question) : title?.subtitle?.trim() || undefined,
    by: who.map((p) => [p.role, p.name].filter((x) => x?.trim()).join(" ")).join("   ") || undefined,
    picture, place: title?.globe ?? map?.focusCoords,
  };
}

// The frame that shows a scene complete: late, but before anything leaves. A
// question is shown before its answer.
export function fullFrame(s: Scene, start: number, fps: number): number {
  const d = s.durationInSeconds, exits = s.layers.flatMap((l) => (l.end !== undefined && l.end > d * 0.5 ? [l.end - 0.5] : []));
  const at = s.type === "question" ? d * 0.45 : Math.min(d - 0.25, ...exits);
  return Math.floor((start + Math.max(0, at)) * fps);
}
export type Slide = { id: string; frame: number; notes: string };
export function slidesOf(sb: Storyboard): Slide[] {
  const starts = sceneStarts(sb);
  return sb.scenes.map((s, i) => {
    const source = "sourceLabel" in s ? spoken(s.sourceLabel) : s.type === "dataCallout" ? spoken(s.chartLabel) : s.type === "tabletop" ? s.source : "";
    const answer = s.type === "question" && s.answer.trim() ? `Answer: ${unstar(s.answer)}` : "";
    return { id: s.id, frame: fullFrame(s, starts[i] / sb.meta.fps, sb.meta.fps), notes: [s.narrationText.trim(), answer, source && `Source: ${source}`].filter(Boolean).join("\n\n") };
  });
}

// The scenes a short would take if nobody chose: the opening, then the
// liveliest, in order, until the time is up. Credits always fit in the description.
const pull: Partial<Record<Scene["type"], number>> = { title: 5, dataCallout: 4, versus: 4, dive: 3, map: 3, battle: 4, tabletop: 5, play: 5, document: 3, quote: 2, framedClip: 2, photos: 2, timeline: 1, canvas: 1 };
export function shortPick(sb: Storyboard, most = 50): string[] {
  const fit = sb.scenes.filter((s) => s.type !== "credits" && s.audience !== "class");
  const picked = new Set<string>();
  let left = most;
  for (const s of [...fit.slice(0, 1), ...fit.slice(1).sort((a, b) => (pull[b.type] ?? 0) + b.layers.length * 0.2 - (pull[a.type] ?? 0) - a.layers.length * 0.2)]) {
    if (s.durationInSeconds > left) continue;
    picked.add(s.id);
    left -= s.durationInSeconds;
  }
  return sb.scenes.filter((s) => picked.has(s.id)).map((s) => s.id);
}
export function shortOf(sb: Storyboard, ids: string[]): Storyboard {
  const scenes = sb.scenes.filter((s) => ids.includes(s.id)).map((s) => ({ ...(sb.meta.width > sb.meta.height ? upright(s, sb.meta) : s), id: newId("scene") }));
  return withAspect({ ...(sb.econ ? { econ: sb.econ } : {}), meta: { ...sb.meta, title: `${sb.meta.title} (short)` }, scenes: scenes.length ? scenes : sb.scenes }, "9:16");
}
