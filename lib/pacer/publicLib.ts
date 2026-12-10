// Talking to the public library (/api/pacer/public/*). Reading needs no account; adding and removing need a teacher account. Every call fails soft.
import type { Book } from "./extract";

export type PubMeta = { id: string; title: string; author: string | null; words: number; license: string; source: string; added: number; reported?: boolean; by?: string };
export type PubShelf = { enabled: boolean; teacher: boolean; books: PubMeta[]; licenses: Record<string, string> };

export async function fetchShelf(): Promise<PubShelf | null> {
  try { const r = await fetch("/api/pacer/public", { cache: "no-store", credentials: "same-origin" }); if (!r.ok) return null; return await r.json(); } catch { return null; }
}
export async function fetchPublicBook(id: string): Promise<Book | null> {
  try { const r = await fetch(`/api/pacer/public/${id}`, { credentials: "same-origin" }); if (!r.ok) return null; const j = await r.json(); return { id: j.id, title: j.title, author: j.author, chapters: j.chapters, words: j.words, added: j.added || Date.now() } as Book; } catch { return null; }
}
async function pack(text: string): Promise<{ body: BodyInit; type: string }> {
  if (typeof CompressionStream !== "undefined") { try { return { body: await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).blob(), type: "application/gzip" }; } catch { /* plain */ } }
  return { body: text, type: "application/json" };
}
export async function shareBook(b: Book, license: string, source: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { body, type } = await pack(JSON.stringify({ id: b.id, title: b.title, author: b.author, added: b.added, chapters: b.chapters }));
    const r = await fetch(`/api/pacer/public/${b.id}`, { method: "PUT", body, headers: { "Content-Type": type, "x-pacer-license": license, "x-pacer-source": encodeURIComponent(source), "x-pacer-attest": "yes" }, credentials: "same-origin" });
    if (r.ok) return { ok: true }; const j = await r.json().catch(() => ({})); return { ok: false, error: j.error || `The library refused the book (${r.status}).` };
  } catch { return { ok: false, error: "You seem to be offline." }; }
}
export async function removePublic(id: string): Promise<boolean> { try { return (await fetch(`/api/pacer/public/${id}`, { method: "DELETE", credentials: "same-origin" })).ok; } catch { return false; } }
export async function restorePublic(id: string): Promise<boolean> { try { return (await fetch(`/api/pacer/public/${id}`, { method: "PATCH", credentials: "same-origin" })).ok; } catch { return false; } }
export async function reportPublic(id: string): Promise<boolean> { try { return (await fetch(`/api/pacer/public/${id}/report`, { method: "POST", credentials: "same-origin" })).ok; } catch { return false; } }
