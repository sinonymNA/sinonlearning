// Where a picture came from, for the clip label, the credits card and the credits file.
import type { Storyboard } from "./schema.ts";
import { econCredits } from "./econ/report.ts";
import { itemOf } from "./media.ts";
import { cutoutOf } from "./pack.ts";
import { spoken } from "./type.ts";
import { watchUrl } from "./tube.ts";

export const creditOf = (url: string | undefined) => itemOf(url)?.credit ?? cutoutOf(url)?.credit;

// Every source in an episode, once. `named` puts the file's name before it.
export function creditsOf(sb: Storyboard, named = false): string[] {
  const all = JSON.stringify(sb.scenes.filter((s) => s.type !== "credits"));
  const typed = sb.scenes.flatMap((s) => (s.type === "framedClip" || s.type === "dive" || s.type === "document" ? [spoken(s.sourceLabel)] : s.type === "photos" ? s.items.map((i) => i.credit ?? "") : s.type === "dataCallout" ? [spoken(s.chartLabel)] : s.type === "battle" ? [s.source.trim() && `The battle: ${s.source.trim()}`] : []));
  const found = [...new Set(all.match(/media:[\w-]+/g) ?? [])].flatMap((u) => {
    const m = itemOf(u);
    return m?.credit && !typed.includes(m.credit) ? [named ? `${m.name}: ${m.credit}` : m.credit] : [];
  });
  const packed = (all.match(/\/studio\/pack\/[\w-]+\.webp/g) ?? []).map((u) => cutoutOf(u)?.credit ?? "");
  const maps = sb.scenes.flatMap((s) => ((s.type === "battle" && s.coords) || (s.type === "econ" && s.objects.some((o) => o.kind === "world")) ? ["Maps: Natural Earth, public domain"] : s.type !== "map" ? [] : ["Maps: Natural Earth, public domain", s.pins.length || s.routes.length ? "Places: GeoNames, CC BY 4.0" : "", ...s.areas.map((a) => a.source.trim() && `Borders: ${a.source.trim()}`), s.figures?.source.trim() ? `Figures: ${s.figures.source.trim()}` : ""]));
  const read = sb.scenes.some((s) => s.voiceBy && s.voiceUrl) ? ["Narration: a computer voice, Kokoro, Apache 2.0"] : [];
  const tubes = sb.scenes.flatMap((s) => (s.type === "framedClip" && s.tube ? [`${s.tube.title ? `“${s.tube.title}”` : "A video"}, YouTube, ${watchUrl(s.tube.id).replace("https://", "")}`] : []));
  return [...new Set([...typed, ...tubes, ...found, ...packed, ...maps, ...econCredits(sb), ...read].map((s) => s.trim()))].filter(Boolean);
}
