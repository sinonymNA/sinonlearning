// What goes out with a film: its title, the words under it, and where it can
// go. Everything here is the author's own: the studio only sets it out. Pure.
import { creditsOf } from "../credits.ts";
import { shortOf, shortPick } from "../formats.ts";
import { postSchema, sceneStarts, totalFrames, type Post, type Scene, type Sent, type Storyboard } from "../schema.ts";
import { unstar } from "../text.ts";
import { spoken } from "../type.ts";

export const placeIds = ["youtube", "shorts", "tiktok", "instagram"] as const;
export type PlaceId = (typeof placeIds)[number];
export const places: Record<PlaceId, { name: string; cut: "film" | "short"; to: Sent["to"]; most: number; words: number }> = {
  // `most` is the longest cut it takes, in seconds; `words` how many letters fit under it.
  youtube: { name: "YouTube", cut: "film", to: "youtube", most: 12 * 3600, words: 5000 },
  shorts: { name: "YouTube Shorts", cut: "short", to: "youtube", most: 180, words: 5000 },
  tiktok: { name: "TikTok", cut: "short", to: "tiktok", most: 600, words: 2200 },
  instagram: { name: "Instagram Reels", cut: "short", to: "instagram", most: 180, words: 2200 },
};

export const seconds = (sb: Storyboard) => totalFrames(sb) / sb.meta.fps;
export const isTall = (sb: Storyboard) => sb.meta.height > sb.meta.width;
export const clock = (t: number) => { const s = Math.floor(t), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`; };
// The scenes in the short: the author's choice, while those scenes still exist.
export function cutOf(sb: Storyboard): string[] {
  const mine = (sb.post?.cut ?? []).filter((id) => sb.scenes.some((s) => s.id === id));
  return mine.length ? mine : shortPick(sb);
}
export const theShort = (sb: Storyboard): Storyboard => (isTall(sb) ? sb : shortOf(sb, cutOf(sb)));

const plainOf = (s: Scene) => unstar(("headline" in s && s.headline) || (s.type === "title" ? s.title : s.type === "question" ? s.question : s.type === "quote" ? s.quote : "")).replace(/\s+/g, " ").trim();
// YouTube draws chapters when the first is at 0:00, there are three, and each lasts ten seconds.
export function chaptersOf(sb: Storyboard): string[] {
  const starts = sceneStarts(sb).map((f) => f / sb.meta.fps), end = seconds(sb), list: { at: number; name: string }[] = [];
  sb.scenes.forEach((s, i) => {
    const name = s.type === "credits" ? "Sources" : plainOf(s) || ("caption" in s && typeof s.caption === "string" ? spoken(s.caption) : "");
    if (!name || name.length > 90 || end - starts[i] < 10) return;
    const last = list[list.length - 1];
    if (!last) list.push({ at: 0, name });
    else if (starts[i] - last.at >= 10) list.push({ at: starts[i], name });
  });
  return list.length < 3 ? [] : list.map((c) => `${clock(c.at)} ${c.name}`);
}

// What the page starts with: the film's own title and the author's own first words.
export function postOf(sb: Storyboard): Post {
  if (sb.post) return sb.post;
  const title = unstar(sb.meta.title).slice(0, 100), opening = sb.scenes.map((s) => s.narrationText.trim()).find(Boolean) ?? "";
  return postSchema.parse({ title, about: opening.length > 400 ? `${opening.slice(0, 400).replace(/\s+\S*$/, "")}…` : opening, short: title });
}
// The angle brackets that YouTube refuses become plain ones.
const allowed = (s: string) => s.replace(/</g, "‹").replace(/>/g, "›");
export function underIt(sb: Storyboard, post: Post, place: PlaceId): string {
  if (places[place].cut === "short" && place !== "shorts") return allowed(post.short.trim() || post.title.trim()).slice(0, places[place].words);
  const film = place === "youtube", from = film ? sb : theShort(sb), chapters = film && post.chapters ? chaptersOf(sb) : [], sources = creditsOf(from, true);
  const parts = [film ? post.about.trim() : post.short.trim() || post.about.trim(), chapters.length && ["Chapters", ...chapters].join("\n"), sources.length && ["Sources and credits", ...sources].join("\n")].filter(Boolean) as string[];
  let text = allowed(parts.join("\n\n"));
  if (text.length > places[place].words) text = `${text.slice(0, places[place].words - 60).replace(/\n[^\n]*$/, "")}\n(The full list of sources is in the film.)`;
  return text;
}
// "#moneyhistory" and "money history" are the same tag; YouTube counts 500 letters in all.
export function tagsOf(text: string): string[] {
  const out: string[] = [];
  let room = 480;
  for (const raw of text.split(/[,\n]|(?=#)/)) {
    const tag = raw.replace(/^#+/, "").replace(/[<>"]/g, "").trim().slice(0, 60);
    if (!tag || out.some((t) => t.toLowerCase() === tag.toLowerCase()) || room < tag.length + 3) continue;
    out.push(tag);
    room -= tag.length + 3;
  }
  return out;
}

export type Snag = { text: string; stop?: boolean }; // `stop`: it cannot go out like this
export function snagsOf(sb: Storyboard, post: Post, to: PlaceId[]): Snag[] {
  const said = sb.scenes.filter((s) => s.narrationText.trim()), silent = said.filter((s) => !s.voiceUrl).length, bare = sb.scenes.filter((s) => ((s.type === "framedClip" || s.type === "dive") && !s.mediaUrl && !(s.type === "framedClip" && s.tube)) || (s.type === "photos" && !s.items.length)).length, short = theShort(sb), long = Math.round(seconds(short));
  const list: Snag[] = [];
  if (!post.title.trim()) list.push({ text: "It needs a title.", stop: true });
  const tubes = sb.scenes.filter((s) => s.type === "framedClip" && s.tube).length;
  if (tubes) list.push({ text: `${tubes} YouTube ${tubes === 1 ? "clip shows" : "clips show"} only as a card with a link: the moving video is not in the file.` });
  if (silent && !sb.meta.voiceoverUrl) list.push({ text: silent === said.length ? "Nobody is talking in it yet." : `${silent} ${silent === 1 ? "scene has" : "scenes have"} words but no voice.` });
  if (bare) list.push({ text: `${bare} ${bare === 1 ? "scene is" : "scenes are"} still waiting for a picture or clip.` });
  for (const id of to) if (places[id].cut === "short" && long > places[id].most) list.push({ text: `The tall cut is ${long} seconds. ${places[id].name} takes ${places[id].most} at most.`, stop: true });
  if (to.some((id) => places[id].cut === "short") && long > 60 && !isTall(sb)) list.push({ text: `The tall cut is ${long} seconds. Under a minute, more people reach the end.` });
  return list;
}
// The scenes that went out, by the names they have in the film: a short's own scenes are copies.
export const cutsOf = (sb: Storyboard, cut: "film" | "short"): [string, number][] => {
  const ids = cut === "short" && !isTall(sb) ? cutOf(sb) : null;
  return sb.scenes.filter((s) => !ids || ids.includes(s.id)).map((s) => [s.id, s.durationInSeconds]);
};
export const withSent = (sb: Storyboard, one: Sent): Storyboard => ({ ...sb, sent: [...(sb.sent ?? []), one].slice(-40) });
