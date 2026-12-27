// Pictures given as links. A chatbot cannot hand over a picture, only say
// where it is, so an episode may arrive with addresses in it. They are fetched
// into the library, with their credits, and the addresses are swapped for them.
// Pure, apart from bringIn, so arcade-server/tests/studioProcess.test.mjs can load it.
import { bestOf, commonsFile, fetchPicture, shrink } from "./commons.ts";
import { askIn, searchIn } from "./search.ts";
import { addMedia, isLink, itemFrom, kindOf, refOf, type MediaItem } from "./media.ts";
import { museumByLink } from "./museum.ts";
import type { Scene, Storyboard } from "./schema.ts";
import { isNote } from "./type.ts";

// The address in a piece of text, also out of Markdown's [words](address).
export function linkIn(text: string | undefined): string {
  let url = /https?:\/\/[^\s<>"\]]+/i.exec(text ?? "")?.[0] ?? "";
  const count = (c: string) => url.split(c).length - 1;
  while (/[.,;:!?'’*]$/.test(url) || (url.endsWith(")") && count(")") > count("("))) url = url.slice(0, -1);
  return url.replace(/^http:/i, "https:");
}
export const siteOf = (url: string) => /^https?:\/\/(?:www\.)?([^/?#]+)/i.exec(url)?.[1] ?? "that site";

// Any address of a file on Wikimedia Commons, as its name: the file's page in
// any language, the picture itself, or one of its smaller copies.
export function commonsTitle(url: string): string | null {
  if (!/^(?:[\w-]+\.)*(?:wikimedia|wikipedia)\.org$/i.test(siteOf(url))) return null;
  let u = url;
  try { u = decodeURIComponent(url); } catch {}
  const name = /upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?\w\/\w\w\/([^/?#]+)/i.exec(u)?.[1]
    ?? /Special:(?:FilePath|Redirect\/file)\/([^?#]+)/i.exec(u)?.[1]
    ?? /(?:\/wiki\/|[?&]title=|#\/media\/)[^/:?&#]+:([^/?&#]+\.(?:jpe?g|png|gif|webp|svg|tiff?|webm))/i.exec(u)?.[1];
  return name ? name.replace(/_/g, " ").trim() : null;
}

type Pic = { mediaUrl?: string };
type Place = "main" | "item" | "side" | "event" | "layer";
// Every place in a scene that holds a picture.
function overPictures(s: Scene, f: <T extends Pic>(p: T, where: Place) => T): Scene {
  let next = "mediaUrl" in s ? f(s, "main") : s;
  if (next.type === "photos") next = { ...next, items: next.items.map((p) => f(p, "item")) };
  if (next.type === "versus") next = { ...next, left: f(next.left, "side"), right: f(next.right, "side") };
  if (next.type === "timeline") next = { ...next, events: next.events.map((e) => f(e, "event")) };
  return { ...next, layers: next.layers.map((l) => (l.kind === "image" ? f(l, "layer") : l)) } as Scene;
}
const hasLink = (sb: Storyboard) => /"mediaUrl":"https?:/i.test(JSON.stringify(sb));
export function linksOf(sb: Storyboard): string[] {
  if (!hasLink(sb)) return [];
  const all = new Set<string>();
  for (const s of sb.scenes) overPictures(s, (p) => (isLink(p.mediaUrl) && all.add(p.mediaUrl!), p));
  return [...all];
}

export type Brought = { url: string; name: string; type: "image" | "video"; aspect?: number; credit?: string };
// Puts the pictures where their links were, and who made them on the credits.
export function swapLinks(sb: Storyboard, got: Map<string, Brought>): Storyboard {
  if (!got.size || !hasLink(sb)) return sb;
  const credits = new Set<string>();
  const between = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const scenes = sb.scenes.map((s) => overPictures(s, (p, where) => {
    const m = got.get(p.mediaUrl ?? "");
    if (!m) return p;
    if (m.credit) credits.add(`${(p as { mediaName?: string }).mediaName || m.name}: ${m.credit}`);
    if (where === "event") return { ...p, mediaUrl: m.url };
    const was = p as Pic & { mediaName?: string; caption?: string; sourceLabel?: string; credit?: string; style?: string; w?: number };
    const next: object = { ...p, mediaUrl: m.url, mediaType: m.type, mediaName: was.mediaName || m.name };
    if (where === "item") Object.assign(next, { aspect: between(m.aspect ?? 1.33, 0.2, 5), credit: was.credit || m.credit });
    if (where === "layer") {
      const aspect = between(m.aspect ?? 1, 0.05, 20), most = (0.62 * sb.meta.height * aspect) / sb.meta.width; // never taller than the stage
      Object.assign(next, { aspect, w: between(was.w ?? 0.3, 0.05, Math.max(0.05, most)), ...(was.style === "plain" && !/\.(png|svg|webp)$/i.test(m.name) ? { style: "print" } : {}) });
    }
    if (where === "main") {
      if (s.type === "framedClip" || s.type === "dive" || s.type === "document") Object.assign(next, { sourceLabel: was.sourceLabel || m.credit || "", ...(isNote(was.caption) ? { caption: "" } : {}) });
      if (s.type === "dive" && m.type === "image" && (m.aspect ?? 1.6) < 1.1) Object.assign(next, { fit: "contain" }); // a tall picture is shown whole
      if (s.type === "framedClip" && m.aspect) Object.assign(next, { aspect: between(m.aspect, 0.05, 20) });
      if (s.type === "document") Object.assign(next, { aspect: between(m.aspect ?? 0.77, 0.2, 5) });
      if (s.type === "title" || s.type === "canvas") Object.assign(next, { backdrop: "picture" });
    }
    return next as typeof p;
  }));
  return { ...sb, scenes: scenes.map((s) => (s.type === "credits" ? { ...s, sources: [...new Set([...s.sources, ...credits])].slice(0, 24) } : s)) };
}

// Every picture of the film in order, for looking them over: where it is,
// what is said while it shows, and the words it was looked for with.
export type Shown = { n: number; scene: string; url: string; words: string; caption: string; credit: string; said: string };
export function picturesIn(sb: Storyboard): Shown[] {
  const out: Shown[] = [];
  let n = -1;
  for (const s of sb.scenes) overPictures(s, (p, where) => {
    n++;
    const x = p as Pic & { mediaName?: string; caption?: string; label?: string; sourceLabel?: string; credit?: string; mediaType?: string };
    const note = isNote(x.caption) ? x.caption!.replace(/^[^:]*:\s*/, "") : "", caption = note ? "" : (x.caption ?? x.label ?? ""), waits = where === "item" || (where === "main" && (s.type === "framedClip" || s.type === "dive" || s.type === "document"));
    if ((p.mediaUrl || waits || (x.mediaName && where === "side")) && where !== "layer" && x.mediaType !== "video") out.push({ n, scene: s.id, url: p.mediaUrl ?? "", words: (x.mediaName || note || caption || s.narrationText).slice(0, 90), caption, credit: x.sourceLabel ?? x.credit ?? "", said: s.narrationText });
    return p;
  });
  return out;
}
// Another picture in the same place, with its own credit and shape.
export function swapPicture(sb: Storyboard, at: number, to: Brought): Storyboard {
  let n = -1, old = "";
  const mark = "https://swap.invalid/";
  const scenes = sb.scenes.map((s) => overPictures(s, (p) => {
    if (++n !== at) return p;
    const x = p as Pic & { sourceLabel?: string; credit?: string; mediaName?: string };
    old = x.sourceLabel || x.credit || "";
    return { ...p, mediaUrl: mark, ...("sourceLabel" in x ? { sourceLabel: "" } : {}), ...("credit" in x ? { credit: undefined } : {}) };
  }));
  const still = old && JSON.stringify(scenes.filter((s) => s.type !== "credits")).includes(JSON.stringify(old).slice(1, -1));
  const left = old && !still ? scenes.map((s) => (s.type === "credits" ? { ...s, sources: s.sources.filter((x) => !x.endsWith(`: ${old}`)) } : s)) : scenes;
  return swapLinks({ ...sb, scenes: left }, new Map([[mark, to]]));
}

// A search that found nothing leaves its words behind, for whoever looks by hand.
export function dropSearches(sb: Storyboard, lost: string[]): Storyboard {
  if (!lost.length || !hasLink(sb)) return sb;
  return { ...sb, scenes: sb.scenes.map((s) => overPictures(s, (p, where) => {
    const words = p.mediaUrl && lost.includes(p.mediaUrl) ? searchIn(p.mediaUrl) : null;
    if (!words) return p;
    const caption = (p as { caption?: string }).caption;
    return { ...p, mediaUrl: "", ...("mediaName" in p || where !== "event" ? { mediaName: words } : {}), ...(where === "main" && caption === "" ? { caption: `Find: ${words}` } : {}) };
  })) };
}

const brought = (m: MediaItem): Brought => ({ url: refOf(m), name: m.name, type: m.type as "image" | "video", aspect: m.aspect, credit: m.credit });
// Fetches what a link points at. Wikimedia and the Smithsonian tell who made
// it; from anywhere else only the picture itself can be had, if the site lets it.
export async function bringIn(link: string): Promise<Brought> {
  const had = itemFrom(link);
  if (had) return brought(had);
  if (/^(?:[\w-]+\.)*(youtube\.com|youtu\.be|vimeo\.com|tiktok\.com|instagram\.com)$/i.test(siteOf(link))) throw new Error("That is a video page, and its video cannot be copied from here.");
  // Not a picture but words to look for one with.
  const what = askIn(link);
  if (what) {
    const p = await bestOf(what);
    if (!p) throw new Error(`Nothing free was found for “${what.words}”.`);
    const { blob, name } = await fetchPicture(p);
    return brought(await addMedia(blob, name, { credit: p.credit, from: link }));
  }
  const title = commonsTitle(link), known = title ? await commonsFile(title) : await museumByLink(link);
  if (title && !known) throw new Error("Wikimedia Commons does not have that file.");
  if (known) {
    const { blob, name } = await fetchPicture(known);
    return brought(await addMedia(blob, name, { credit: known.credit, from: link }));
  }
  const res = await fetch(link, { referrerPolicy: "no-referrer", credentials: "omit" }).catch(() => null);
  const blob = res?.ok ? await res.blob().catch(() => null) : null;
  if (!blob) throw new Error(`${siteOf(link)} does not let other pages copy its pictures.`);
  const kind = kindOf(blob.type, "");
  if (kind !== "image" && kind !== "video") throw new Error("That link opens a page and not a picture.");
  const last = link.split(/[?#]/)[0].split("/").pop() ?? "";
  let name = last;
  try { name = decodeURIComponent(last); } catch {}
  return brought(await addMedia(kind === "image" ? await shrink(blob) : blob, name.slice(0, 80) || siteOf(link), { from: link }));
}
