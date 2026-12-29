// Clips from YouTube. Nothing is copied: the storyboard keeps only the video's id
// and where the clip starts (the scene's length is the clip's length), and
// YouTube's own player plays that part (editor/Tube.tsx). Pure.

export const MOST = 120; // seconds: the longest a scene can be
export const HOME = "https://www.youtube-nocookie.com";

const ID = /^[\w-]{11}$/;
export function tubeId(link: string): string | null {
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./i, "").toLowerCase(), [first, second] = u.pathname.split("/").filter(Boolean);
  const id = host === "youtu.be" ? first : host === "youtube.com" || host === "youtube-nocookie.com" ? (first === "watch" ? u.searchParams.get("v") : ["shorts", "embed", "live"].includes(first) ? second : null) : null;
  return id && ID.test(id) ? id : null;
}

/** "1:20", "1:02:05", "80", "80.5" or "1m20s" as seconds; null when it is not a time. */
export function readTime(text: string): number | null {
  const t = text.trim().toLowerCase();
  if (/^(\d+:){0,2}\d+(\.\d+)?$/.test(t)) return t.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
  const m = /^(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+(?:\.\d+)?)s)?$/.exec(t);
  return m && t ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : null;
}
export function clockOf(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
/** The moment a link was copied at, if it says (?t=90, ?t=1m30s, ?start=90). */
export function startIn(link: string): number {
  const t = /[?&#](?:t|start)=([0-9hms.]+)/i.exec(link)?.[1];
  return (t && readTime(t)) || 0;
}

/** A clip from its two times: never shorter than a second or longer than a scene can be. */
export function clip(start: number, end: number): { start: number; seconds: number } {
  const from = Math.max(0, Math.round(start * 10) / 10);
  return { start: from, seconds: Math.min(MOST, Math.max(1, Math.round((end - from) * 10) / 10)) };
}

export const watchUrl = (id: string, start = 0) => `https://youtu.be/${id}${start >= 1 ? `?t=${Math.floor(start)}` : ""}`;
export const embedUrl = (id: string, start: number, origin: string) => `${HOME}/embed/${id}?enablejsapi=1&playsinline=1&rel=0&start=${Math.floor(start)}&origin=${encodeURIComponent(origin)}`;

/** Where the player sits in the picture, as parts of its width and height: 16 by 9, with room for words under it. */
export function tubeBox(width: number, height: number): { x: number; y: number; w: number; h: number } {
  const tall = height > width, w = tall ? 0.94 : Math.min(0.84, (0.68 * height * 16) / 9 / width), h = (w * width * 9) / 16 / height;
  return { x: (1 - w) / 2, y: tall ? 0.2 : 0.05, w, h };
}
