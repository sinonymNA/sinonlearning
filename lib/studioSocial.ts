// TikTok and Instagram for Story Studio. Both only talk to a server that holds
// the app's secret, so these are the few calls that need one: signing in, and
// passing the finished film on in pieces. Nothing is stored here: the author's
// keys live in their own browser, in a cookie only this server can open.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export type Place = "tiktok" | "instagram";
export const isPlace = (s: string): s is Place => s === "tiktok" || s === "instagram";
export type Keys = { id: string; secret: string };
type Env = Record<string, string | undefined>;
export function keysFor(place: Place, env: Env = process.env): Keys | null {
  const [id, secret] = place === "tiktok" ? [env.TIKTOK_CLIENT_KEY, env.TIKTOK_CLIENT_SECRET] : [env.INSTAGRAM_APP_ID, env.INSTAGRAM_APP_SECRET];
  return id && secret ? { id, secret } : null;
}
export type Pass = { access: string; refresh?: string; until: number; user?: string; name?: string };

// Sealed with the app's own secret, so a cookie from elsewhere opens to nothing.
const lock = (keys: Keys) => createHash("sha256").update(`studio-social:${keys.secret}`).digest();
export function seal(value: unknown, keys: Keys): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", lock(keys), iv), body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}
export function unseal<T>(text: string | undefined, keys: Keys): T | null {
  if (!text) return null;
  try {
    const b = Buffer.from(text, "base64url"), d = createDecipheriv("aes-256-gcm", lock(keys), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}

const GRAPH = "https://graph.instagram.com/v24.0";
export function signInUrl(place: Place, keys: Keys, back: string, state: string): string {
  return place === "tiktok"
    ? `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({ client_key: keys.id, scope: "user.info.basic,video.upload", response_type: "code", redirect_uri: back, state })}`
    : `https://www.instagram.com/oauth/authorize?${new URLSearchParams({ client_id: keys.id, redirect_uri: back, response_type: "code", scope: "instagram_business_basic,instagram_business_content_publish", state })}`;
}
type Answer = Record<string, unknown> & { error?: unknown; error_description?: string; error_message?: string; message?: string };
async function call(url: string, init?: RequestInit): Promise<Answer> {
  const res = await fetch(url, init), body = (await res.json().catch(() => ({}))) as Answer, e = body.error as { code?: string; message?: string } | string | undefined;
  // TikTok answers every call with an error object, whose code is "ok" when there is none.
  const bad = typeof e === "string" ? body.error_description || e : e && e.code !== "ok" ? e.message || e.code : body.error_message || (!res.ok ? body.message || `It answered ${res.status}.` : "");
  if (bad) throw new Error(String(bad).slice(0, 300));
  return body;
}
const form = (o: Record<string, string>) => ({ method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(o).toString() });
const passOf = (r: Answer, now: number): Pass => ({ access: String(r.access_token ?? ""), refresh: r.refresh_token ? String(r.refresh_token) : undefined, until: now + Number(r.expires_in ?? 3600) * 1000, user: r.open_id || r.user_id ? String(r.open_id ?? r.user_id) : undefined });

export async function finishSignIn(place: Place, keys: Keys, code: string, back: string, now = Date.now()): Promise<Pass> {
  if (place === "tiktok") {
    const pass = passOf(await call("https://open.tiktokapis.com/v2/oauth/token/", form({ client_key: keys.id, client_secret: keys.secret, code, grant_type: "authorization_code", redirect_uri: back })), now);
    const who = await call("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name", { headers: { Authorization: `Bearer ${pass.access}` } }).catch(() => null), user = (who?.data as { user?: { display_name?: string } } | undefined)?.user;
    return { ...pass, name: user?.display_name };
  }
  // Instagram adds "#_" to the code it sends back.
  const first = await call("https://api.instagram.com/oauth/access_token", form({ client_id: keys.id, client_secret: keys.secret, grant_type: "authorization_code", redirect_uri: back, code: code.replace(/#_$/, "") }));
  const short = passOf(Array.isArray(first.data) ? (first.data[0] as Answer) : first, now);
  const long = await call(`https://graph.instagram.com/access_token?${new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: keys.secret, access_token: short.access })}`);
  const pass = { ...passOf(long, now), user: short.user }, me = await call(`${GRAPH}/me?${new URLSearchParams({ fields: "user_id,username", access_token: pass.access })}`).catch(() => null);
  return { ...pass, user: me?.user_id ? String(me.user_id) : pass.user, name: me?.username ? String(me.username) : undefined };
}
// A pass that is about to run out is swapped for a fresh one.
export async function fresh(place: Place, keys: Keys, pass: Pass, now = Date.now()): Promise<Pass> {
  if (place === "tiktok") {
    if (pass.until - now > 10 * 60_000 || !pass.refresh) return pass;
    return { ...passOf(await call("https://open.tiktokapis.com/v2/oauth/token/", form({ client_key: keys.id, client_secret: keys.secret, grant_type: "refresh_token", refresh_token: pass.refresh })), now), user: pass.user, name: pass.name };
  }
  if (pass.until - now > 7 * 86_400_000) return pass;
  return { ...passOf(await call(`https://graph.instagram.com/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: pass.access })}`), now), user: pass.user, name: pass.name };
}

// Pieces of ten megabytes; the last one takes what is left over, as TikTok asks.
export const PIECE = 10 * 1024 * 1024;
export function piecesOf(size: number): { size: number; count: number } {
  return size <= PIECE * 1.5 ? { size, count: 1 } : { size: PIECE, count: Math.floor(size / PIECE) };
}
export type Begun = { id: string; to: string; piece: number; count: number };
export async function begin(place: Place, pass: Pass, size: number, words: string): Promise<Begun> {
  if (place === "tiktok") {
    const p = piecesOf(size), r = await call("https://open.tiktokapis.com/v2/post/publish/inbox/video/init/", { method: "POST", headers: { Authorization: `Bearer ${pass.access}`, "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify({ source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: p.size, total_chunk_count: p.count } }) });
    const d = r.data as { publish_id: string; upload_url: string };
    return { id: d.publish_id, to: d.upload_url, piece: p.size, count: p.count };
  }
  const r = await call(`${GRAPH}/${pass.user}/media`, { method: "POST", headers: { Authorization: `Bearer ${pass.access}`, "Content-Type": "application/json" }, body: JSON.stringify({ media_type: "REELS", upload_type: "resumable", caption: words, share_to_feed: true }) });
  return { id: String(r.id), to: String(r.uri ?? `https://rupload.facebook.com/ig-api-upload/v24.0/${r.id}`), piece: size, count: 1 };
}
// Only ever to the places the film was meant for, whatever the sealed address says.
export function goodAddress(place: Place, to: string): boolean {
  try {
    const u = new URL(to);
    return u.protocol === "https:" && (place === "tiktok" ? /(^|\.)tiktokapis\.com$/.test(u.hostname) : u.hostname === "rupload.facebook.com");
  } catch {
    return false;
  }
}
export async function sendPiece(place: Place, pass: Pass, begun: Begun, body: BodyInit, from: number, to: number, size: number, type: string): Promise<void> {
  if (!goodAddress(place, begun.to)) throw new Error("That is not where the film was going.");
  const init: RequestInit & { duplex: "half" } = place === "tiktok"
    ? { method: "PUT", headers: { "Content-Type": type, "Content-Length": String(to - from), "Content-Range": `bytes ${from}-${to - 1}/${size}` }, body, duplex: "half" }
    : { method: "POST", headers: { Authorization: `OAuth ${pass.access}`, offset: String(from), file_size: String(size), "Content-Length": String(to - from), "Content-Type": "application/octet-stream" }, body, duplex: "half" };
  const res = await fetch(begun.to, init);
  if (!res.ok) throw new Error(`The film was not taken (${res.status}). ${(await res.text().catch(() => "")).slice(0, 200)}`);
}
export type State = { state: "waiting" | "done" | "failed"; note?: string; url?: string };
// Instagram works on the film first; once it is ready it still has to be told to show it.
export async function finish(place: Place, pass: Pass, id: string): Promise<State> {
  if (place === "tiktok") {
    const r = await call("https://open.tiktokapis.com/v2/post/publish/status/fetch/", { method: "POST", headers: { Authorization: `Bearer ${pass.access}`, "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify({ publish_id: id }) }), d = r.data as { status?: string; fail_reason?: string };
    return d.status === "FAILED" ? { state: "failed", note: d.fail_reason } : d.status === "SEND_TO_USER_INBOX" || d.status === "PUBLISH_COMPLETE" ? { state: "done" } : { state: "waiting" };
  }
  const at = await call(`${GRAPH}/${id}?${new URLSearchParams({ fields: "status_code,status", access_token: pass.access })}`), code = String(at.status_code ?? "");
  if (code === "ERROR" || code === "EXPIRED") return { state: "failed", note: String(at.status ?? "") };
  if (code !== "FINISHED") return { state: "waiting" };
  const out = await call(`${GRAPH}/${pass.user}/media_publish`, { method: "POST", headers: { Authorization: `Bearer ${pass.access}`, "Content-Type": "application/json" }, body: JSON.stringify({ creation_id: id }) });
  const link = await call(`${GRAPH}/${out.id}?${new URLSearchParams({ fields: "permalink", access_token: pass.access })}`).catch(() => null);
  return { state: "done", url: link?.permalink ? String(link.permalink) : undefined };
}
