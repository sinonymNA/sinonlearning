// The media library. Every clip, picture and recording the user adds is kept
// in this browser (IndexedDB), so an episode still has its media after a
// reload. A storyboard points at one as "media:<id>". Nothing is uploaded.
import { useSyncExternalStore } from "react";
import { isFull, keep } from "./keep.ts";
import { upToDate, type Storyboard } from "./schema.ts";

export type MediaItem = { id: string; name: string; type: "image" | "video" | "audio"; blob: Blob; added: number; aspect?: number; seconds?: number; credit?: string; from?: string };
export type Project = { id: string; updated: number; storyboard: Storyboard };

let items: MediaItem[] = [];
const urls = new Map<string, string>();
const watchers = new Set<() => void>();
let db = false; // whether this browser stores anything
const files = keep("storystudio", (d) => {
  d.createObjectStore("media", { keyPath: "id" });
  d.createObjectStore("projects", { keyPath: "id" });
});


function publish(next: MediaItem[]) {
  items = next;
  for (const m of items) if (!urls.has(m.id)) urls.set(m.id, URL.createObjectURL(m.blob));
  watchers.forEach((f) => f());
}

let opening: Promise<boolean> | null = null;
// Resolves to false when the browser will not store anything (private windows).
export function openLibrary(): Promise<boolean> {
  return (opening ??= (async () => {
    try {
      publish(((await files.use("media", "readonly", (s) => s.getAll())) as MediaItem[]).sort((a, b) => b.added - a.added));
      db = true;
      void navigator.storage?.persist?.().catch(() => {});
      return true;
    } catch {
      return false;
    }
  })());
}

const subscribe = (f: () => void) => {
  watchers.add(f);
  return () => void watchers.delete(f);
};
export const useLibrary = () => useSyncExternalStore(subscribe, () => items, () => items);

export const kindOf = (type: string, name: string): MediaItem["type"] | null =>
  /^image\//.test(type) || /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(name) ? "image"
  : /^video\//.test(type) || /\.(mp4|webm|mov|m4v|mkv)$/i.test(name) ? "video"
  : /^audio\//.test(type) || /\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(name) ? "audio"
  : null;

function measure(url: string, type: MediaItem["type"]): Promise<{ aspect?: number; seconds?: number }> {
  return new Promise((ok) => {
    const give = setTimeout(() => ok({}), 8000);
    const end = (v: { aspect?: number; seconds?: number }) => {
      clearTimeout(give);
      ok(v);
    };
    if (type === "image") {
      const img = new Image();
      img.onload = () => end({ aspect: img.naturalWidth / (img.naturalHeight || 1) || 1 });
      img.onerror = () => end({});
      img.src = url;
      return;
    }
    const el = document.createElement(type);
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      const aspect = el instanceof HTMLVideoElement && el.videoHeight ? el.videoWidth / el.videoHeight : undefined;
      if (Number.isFinite(el.duration)) return end({ aspect, seconds: el.duration });
      // Browser recordings have no length until they have been read to the end.
      el.ondurationchange = () => Number.isFinite(el.duration) && end({ aspect, seconds: el.duration });
      el.currentTime = 1e7;
    };
    el.onerror = () => end({});
    el.src = url;
  });
}

const HOLD = 100e6; // bytes that may be copied in one go
export async function addMedia(given: Blob, name: string, more: Partial<MediaItem> = {}): Promise<MediaItem> {
  const type = kindOf(given.type, name);
  if (!type) throw new Error(`${name} is not a picture, video or sound file.`);
  // A copy of its own from the start: the file it came from may be moved, renamed
  // or saved over, and a film must not stop because of that. (A private window
  // stores only a link to the file, so what comes back from storage is not enough.)
  const blob = given instanceof File && given.size < HOLD ? new Blob([await given.arrayBuffer()], { type: given.type }) : given;
  const id = Math.random().toString(36).slice(2, 11);
  const url = URL.createObjectURL(blob);
  urls.set(id, url);
  const item: MediaItem = { id, name, type, blob, added: Date.now(), ...(await measure(url, type)), ...more };
  if (db) {
    try {
      await files.use("media", "readwrite", (s) => s.put(item));
      // One too large for that is read from storage from here on.
      const kept = blob !== given ? undefined : await files.use<MediaItem | undefined>("media", "readonly", (s) => s.get(id)).catch(() => undefined);
      if (kept?.blob?.size === blob.size) {
        item.blob = kept.blob;
        urls.set(id, URL.createObjectURL(kept.blob));
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      publish([item, ...items]);
      throw new Error(`${name} works for now, but this browser ${isFull(e) ? "is out of space" : "would not store it"}, so it will be gone after a reload.`);
    }
  }
  publish([item, ...items]);
  return item;
}

export async function removeMedia(id: string) {
  if (db) await files.use("media", "readwrite", (s) => s.delete(id));
  const url = urls.get(id);
  if (url) URL.revokeObjectURL(url);
  urls.delete(id);
  publish(items.filter((m) => m.id !== id));
}

export const refOf = (m: MediaItem) => "media:" + m.id;
export const itemFrom = (link: string) => items.find((m) => m.from === link); // brought in from this address before
export const itemOf = (url: string | undefined) => (url?.startsWith("media:") ? items.find((m) => m.id === url.slice(6)) : undefined);
// An address the page can load, or "" when the file is not in this browser. A
// link to another site is not played from there: it is brought in first (links.ts),
// or the picture would be missing from the exported video.
export const playable = (url: string | undefined) =>
  !url || /^(blob|https?):/i.test(url) ? "" : url.startsWith("media:") ? (urls.get(url.slice(6)) ?? "") : url;
export const isLink = (url: string | undefined) => /^https?:\/\//i.test(url ?? "");
export const isMissing = (url: string | undefined) => !!url && !playable(url);

// The words and settings of the last episode that would not save, in the small
// storage that nearly always works: read back in once, the next time.
const RESCUE = "storystudio:rescue";
export function rescue(p: Project): boolean {
  try {
    localStorage.setItem(RESCUE, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
const rescued = () => { try { return JSON.parse(localStorage.getItem(RESCUE) ?? "null") as Project | null; } catch { return null; } };
const settled = (id: string) => { try { if (rescued()?.id === id) localStorage.removeItem(RESCUE); } catch {} };

export async function listProjects(): Promise<Project[]> {
  const list = db ? ((await files.use("projects", "readonly", (s) => s.getAll())) as Project[]) : [], safe = rescued();
  if (safe?.storyboard && !list.some((p) => p.id === safe.id && p.updated >= safe.updated)) list.splice(0, list.length, safe, ...list.filter((p) => p.id !== safe.id));
  return list.map((p) => ({ ...p, storyboard: upToDate(p.storyboard) })).sort((a, b) => b.updated - a.updated);
}
export async function saveProject(p: Project) {
  if (!db) return;
  await files.use("projects", "readwrite", (s) => s.put(p));
  settled(p.id);
}
export async function deleteProject(id: string) {
  if (db) await files.use("projects", "readwrite", (s) => s.delete(id));
  settled(id);
}

// Every media reference in a storyboard, wherever it sits.
export function mediaIds(sb: Storyboard): string[] {
  return [...new Set([...JSON.stringify(sb).matchAll(/"media:([a-z0-9]+)"/g)].map((m) => m[1]))];
}

// A project file is the storyboard and its media in one file, for moving to
// another computer: "STORY1\n", the header's length, the header, the media.
export async function packProject(sb: Storyboard): Promise<Blob> {
  const media = mediaIds(sb).flatMap((id) => items.find((m) => m.id === id) ?? []);
  const header = new TextEncoder().encode(
    JSON.stringify({ storyboard: sb, media: media.map(({ blob, ...m }) => ({ ...m, size: blob.size, mime: blob.type })) }),
  );
  return new Blob([`STORY1\n${header.length}\n`, header, ...media.map((m) => m.blob)], { type: "application/octet-stream" });
}

// Returns the storyboard as unknown JSON; the caller validates it.
export async function unpackProject(file: Blob): Promise<unknown | null> {
  const head = await file.slice(0, 32).text();
  const m = /^STORY1\n(\d+)\n/.exec(head);
  if (!m) return null;
  let at = m[0].length + Number(m[1]);
  const { storyboard, media } = JSON.parse(await file.slice(m[0].length, at).text());
  const added: MediaItem[] = [];
  for (const { size, mime, ...item } of media) {
    const blob = file.slice(at, at + size, mime);
    at += size;
    if (items.some((x) => x.id === item.id) || !/^[a-z0-9]+$/.test(item.id)) continue;
    const kept = { ...item, blob } as MediaItem;
    if (db) await files.use("media", "readwrite", (s) => s.put(kept));
    added.push(kept);
  }
  publish([...added, ...items]);
  return storyboard;
}
