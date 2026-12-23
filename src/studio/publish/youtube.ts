// Sending a film to YouTube straight from this browser, and asking it later
// how long people stayed. The author signs in with Google in Google's own
// window; the key it gives lasts an hour and is kept in memory only. No server
// of ours sees the film or the key.
import type { Post } from "../schema.ts";

export const scopes = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/yt-analytics.readonly"];
const CLIENT = "studio:youtube";
type Kept = { client?: string; channel?: string };
const kept = (): Kept => { try { return JSON.parse(localStorage.getItem(CLIENT) ?? "{}") as Kept; } catch { return {}; } };
const keep = (p: Kept) => { try { localStorage.setItem(CLIENT, JSON.stringify({ ...kept(), ...p })); } catch {} };
export const goodClient = (id: string) => /^[\w-]+\.apps\.googleusercontent\.com$/.test(id.trim());
export const clientId = () => kept().client || process.env.NEXT_PUBLIC_STUDIO_GOOGLE_CLIENT_ID || "";
export const setClientId = (id: string) => { key = null; keep({ client: id.trim(), channel: undefined }); };
export const channelName = () => kept().channel ?? "";

type Key = { token: string; until: number };
let key: Key | null = null;
export const signedIn = () => !!key && key.until > Date.now() + 60_000;
type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void };
type Google = { accounts: { oauth2: { initTokenClient: (o: { client_id: string; scope: string; callback: (r: { access_token?: string; expires_in?: string | number; error?: string; error_description?: string; scope?: string }) => void; error_callback: (e: { type?: string; message?: string }) => void }) => TokenClient; revoke: (t: string, done?: () => void) => void } } };
const google = () => (window as unknown as { google?: Google }).google;
let loading: Promise<void> | null = null;
// Google's sign-in is only fetched once somebody wants to connect. It has to
// be there before the click that opens its window, or browsers block it.
export function readySignIn(): Promise<void> {
  if (google()?.accounts?.oauth2) return Promise.resolve();
  return (loading ??= new Promise<void>((ok, no) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => { loading = null; s.remove(); no(new Error("Google's sign-in could not be loaded. Check the connection, or a blocker in this browser.")); };
    document.head.append(s);
  }));
}
export async function signIn(): Promise<string> {
  if (signedIn()) return key!.token;
  await readySignIn();
  const got = await new Promise<Key>((ok, no) => {
    google()!.accounts.oauth2.initTokenClient({
      client_id: clientId(), scope: scopes.join(" "),
      callback: (r) => {
        if (r.error || !r.access_token) return no(new Error(r.error === "access_denied" ? "Google was told no. Nothing was sent." : r.error_description || r.error || "Google did not let you in."));
        if (r.scope && !r.scope.includes("youtube.upload")) return no(new Error("The box that allows uploading was left empty in Google's window. Try again and tick it."));
        ok({ token: r.access_token, until: Date.now() + Number(r.expires_in ?? 3600) * 1000 });
      },
      error_callback: (e) => no(new Error(e.type === "popup_closed" ? "Google's window was closed before you were done." : e.type === "popup_failed_to_open" ? "This browser blocked Google's window. Allow pop-ups for this page and try again." : e.message || "Google did not let you in.")),
    }).requestAccessToken(kept().channel ? { prompt: "" } : undefined);
  });
  key = got;
  void ask<{ items?: { snippet?: { title?: string } }[] }>("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true").then((r) => keep({ channel: r.items?.[0]?.snippet?.title ?? "" }), () => {});
  return got.token;
}
export function signOut() {
  if (key) google()?.accounts?.oauth2.revoke(key.token);
  key = null;
  keep({ channel: undefined });
}

// What YouTube says when it refuses, in words that help.
const reasons: Record<string, string> = {
  quotaExceeded: "YouTube's daily limit for this project is used up. It starts again at midnight in California.",
  uploadLimitExceeded: "This channel has sent as many videos today as YouTube allows. Try again tomorrow.",
  youtubeSignupRequired: "This Google account has no YouTube channel yet. Make one on youtube.com, then send it again.",
  accessNotConfigured: "The YouTube Data API is not switched on in your Google project. Step 2 of the set-up does that.",
  forbidden: "This account may not do that. Check that you signed in with the channel's own account.",
  invalidTitle: "YouTube did not accept the title.", invalidDescription: "YouTube did not accept the words under the video.", invalidTags: "YouTube did not accept the tags.",
};
async function refusal(res: Response): Promise<Error> {
  const body = await res.json().catch(() => null) as { error?: { message?: string; errors?: { reason?: string }[] } } | null, why = body?.error?.errors?.[0]?.reason ?? "";
  if (res.status === 401) key = null;
  return new Error(reasons[why] ?? (res.status === 401 ? "The hour that Google gave is over. Press send again, nothing is lost." : body?.error?.message?.replace(/<[^>]+>/g, "") ?? `YouTube answered ${res.status}.`));
}
async function ask<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${key?.token ?? ""}` } });
  if (!res.ok) throw await refusal(res);
  return res.json() as Promise<T>;
}

const PIECE = 8 * 1024 * 1024; // sent in pieces, so that a lost connection costs one piece
const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener("abort", () => { clearTimeout(t); no(signal.reason); }, { once: true }); });
export type Sending = { token: string; file: Blob; post: Pick<Post, "title" | "who" | "kids">; about: string; tags: string[]; signal?: AbortSignal; onProgress?: (p: number) => void; pause?: number };
export async function upload({ token, file, post, about, tags, signal, onProgress, pause = 1000 }: Sending): Promise<{ id: string; url: string; who: Post["who"] }> {
  const type = file.type || "video/mp4", auth = { Authorization: `Bearer ${token}` };
  const start = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST", signal, headers: { ...auth, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": type, "X-Upload-Content-Length": String(file.size) },
    body: JSON.stringify({ snippet: { title: post.title.replace(/[<>]/g, "").trim().slice(0, 100), description: about, tags, categoryId: "27", defaultLanguage: "en" }, status: { privacyStatus: post.who, selfDeclaredMadeForKids: post.kids, embeddable: true } }),
  });
  if (!start.ok) throw await refusal(start);
  const to = start.headers.get("Location");
  if (!to) throw new Error("YouTube did not say where to send the film.");
  let at = 0, tries = 0;
  const reached = (res: Response) => { const r = /bytes=0-(\d+)/.exec(res.headers.get("Range") ?? ""); return r ? Number(r[1]) + 1 : null; };
  for (;;) {
    let res: Response | null = null;
    const end = Math.min(file.size, at + PIECE);
    try {
      res = await fetch(to, { method: "PUT", signal, headers: { "Content-Type": type, "Content-Range": `bytes ${at}-${end - 1}/${file.size}` }, body: file.slice(at, end, type) });
    } catch (e) {
      if (signal?.aborted) throw e;
    }
    if (res?.ok) {
      const v = (await res.json()) as { id: string; status?: { privacyStatus?: Post["who"] } };
      onProgress?.(1);
      return { id: v.id, url: `https://youtu.be/${v.id}`, who: v.status?.privacyStatus ?? post.who };
    }
    if (res?.status === 308) { at = reached(res) ?? end; tries = 0; onProgress?.(at / file.size); continue; }
    if (res && res.status < 500 && res.status !== 429) throw await refusal(res);
    if (++tries > 6) throw new Error("The connection to YouTube kept breaking. The film is still here, so you can send it again.");
    await wait(Math.min(30_000, pause * 2 ** tries), signal);
    // How much of it did arrive?
    const asked = await fetch(to, { method: "PUT", signal, headers: { "Content-Range": `bytes */${file.size}` } }).catch((e) => { if (signal?.aborted) throw e; return null; });
    if (asked?.ok) { const v = (await asked.json()) as { id: string; status?: { privacyStatus?: Post["who"] } }; onProgress?.(1); return { id: v.id, url: `https://youtu.be/${v.id}`, who: v.status?.privacyStatus ?? post.who }; }
    if (asked?.status === 308) at = reached(asked) ?? 0;
  }
}
export async function setThumbnail(token: string, id: string, picture: Blob): Promise<void> {
  const res = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?uploadType=media&videoId=${encodeURIComponent(id)}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": picture.type || "image/jpeg" }, body: picture });
  if (!res.ok) throw await refusal(res);
}

// How many of those who started were still watching at each hundredth of it.
export type Stayed = { at: number; share: number }[];
export type Watched = { stayed: Stayed; views: number; average: number }; // `average`: seconds
type Report = { columnHeaders?: { name: string }[]; rows?: number[][] };
export async function whoStayed(id: string, today = new Date()): Promise<Watched> {
  const q = (metrics: string, dimensions?: string) => `https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ ids: "channel==MINE", startDate: "2006-01-01", endDate: today.toISOString().slice(0, 10), metrics, filters: `video==${id}`, ...(dimensions ? { dimensions, sort: dimensions } : {}) })}`;
  const [curve, sums] = await Promise.all([ask<Report>(q("audienceWatchRatio", "elapsedVideoTimeRatio")), ask<Report>(q("views,averageViewDuration"))]);
  return { stayed: (curve.rows ?? []).map(([at, share]) => ({ at, share })), views: sums.rows?.[0]?.[0] ?? 0, average: sums.rows?.[0]?.[1] ?? 0 };
}
