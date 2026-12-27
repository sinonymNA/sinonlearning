// TikTok and Instagram from the page: the site passes the film on, piece by piece.
export type Social = "tiktok" | "instagram";
export type About = { teacher: boolean } & Record<Social, { ready: boolean; connected: boolean; name: string }>;
export const nothing: About = { teacher: false, tiktok: { ready: false, connected: false, name: "" }, instagram: { ready: false, connected: false, name: "" } };
const base = "/api/studio/social";
export const about = (): Promise<About> => fetch(base, { cache: "no-store" }).then((r) => (r.ok ? (r.json() as Promise<About>) : nothing), () => nothing);
// Their window comes back to us, tells this page, and closes itself.
export function connect(place: Social): Promise<void> {
  const w = window.open(`${base}/${place}/connect`, "studio-social", "popup,width=520,height=760");
  if (!w) return Promise.reject(new Error("This browser blocked the sign-in window. Allow pop-ups for this page and try again."));
  return new Promise((done) => {
    const end = () => { clearInterval(look); removeEventListener("message", heard); done(); };
    const heard = (e: MessageEvent) => { if (e.origin === location.origin && (e.data as { studio?: string })?.studio === "social") end(); };
    const look = setInterval(() => w.closed && end(), 700);
    addEventListener("message", heard);
  });
}
async function post<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, { method: "POST", ...init }), body = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !body) throw new Error(body?.error ?? `The site answered ${res.status}.`);
  return body;
}
export const leave = (place: Social) => post(`${base}/${place}/leave`, {});
export async function send(place: Social, file: Blob, words: string, { signal, onProgress, pause = 4000 }: { signal?: AbortSignal; onProgress?: (p: number) => void; pause?: number } = {}): Promise<{ url?: string }> {
  const { ticket, piece, count } = await post<{ ticket: string; piece: number; count: number }>(`${base}/${place}/begin`, { signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ size: file.size, words }) });
  for (let i = 0; i < count; i++) {
    const from = i * piece, to = i === count - 1 ? file.size : from + piece;
    await post(`${base}/${place}/piece`, { signal, headers: { "x-ticket": ticket, "x-from": String(from), "x-to": String(to), "Content-Type": file.type || "video/mp4" }, body: file.slice(from, to, file.type) });
    onProgress?.(to / file.size);
  }
  for (let i = 0; i < 90; i++) {
    const s = await post<{ state: string; note?: string; url?: string }>(`${base}/${place}/finish`, { signal, headers: { "x-ticket": ticket } });
    if (s.state === "done") return { url: s.url };
    if (s.state === "failed") throw new Error(`It was turned down${s.note ? `: ${s.note.replace(/_/g, " ")}` : ""}.`);
    await new Promise((ok) => setTimeout(ok, pause));
  }
  throw new Error("It is taking very long. Look in the app before you send it again.");
}
