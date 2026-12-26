// The book on this device. Every change is saved a moment later, recordings the moment they end, and a copy goes to the account when the writer wants one.
import { useSyncExternalStore } from "react";
import { keep } from "../../src/studio/keep";
import { cleanBook, emptyBook, merge } from "./book.mjs";
import type { Book, Settings } from "./types";

const db = keep("outloud", (d) => { d.createObjectStore("books", { keyPath: "id" }); d.createObjectStore("sounds", { keyPath: "id" }); }), KEY = "outloud:v1";
const START: Settings = { current: null, pause: 6, voice: "", rate: 1, before: true, asked: [], account: false, met: {} };
export type Account = "unknown" | "out" | "none" | "in";
type State = { ready: boolean; book: Book | null; shelf: { id: string; title: string }[]; set: Settings; error: string; account: Account; copy: "" | "saving" | "saved" | "waiting" | "failed"; why: string };
let state: State = { ready: false, book: null, shelf: [], set: START, error: "", account: "unknown", copy: "", why: "" };
const subs = new Set<() => void>(), put = (more: Partial<State>) => { state = { ...state, ...more }; subs.forEach((f) => f()); };
export const now = () => Date.now(), newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => (n % 36).toString(36)).join("");
export const get = () => state;
export const useOutLoud = () => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, get, get);
export function settings(more: Partial<Settings>) { const set = { ...state.set, ...more }; try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* a private window */ } put({ set }); }

let timer: ReturnType<typeof setTimeout> | null = null, kept = 0, running: Promise<void> = Promise.resolve();
const all = () => db.use<Book[]>("books", "readonly", (s) => s.getAll());
async function save() {
  const mine = state.book; if (!mine) return;
  try {
    const there = await db.use<Book | undefined>("books", "readonly", (s) => s.get(mine.id)); let book = mine;
    if (there && there.at > kept && there.at !== mine.at && kept) book = merge(mine, there, kept, newId) as Book; // another tab was writing too
    await db.use("books", "readwrite", (s) => s.put(book)); kept = book.at; if (book !== mine && state.book === mine) put({ book }); if (state.error) put({ error: "" });
    copySoon();
  } catch { put({ error: "This device could not save your last change. Save a copy of the book now, and free some space." }); }
}
export const flush = () => { if (timer) { clearTimeout(timer); timer = null; running = running.then(save); } return running; };
/** The one way to change the book. Items that changed carry their own time, so two devices can be put together. */
export function change(make: (b: Book) => Book) { if (!state.book) return; put({ book: { ...make(state.book), at: Math.max(now(), state.book.at + 1) } }); if (timer) clearTimeout(timer); timer = setTimeout(() => { timer = null; running = running.then(save); }, 350); }
type Lists = "chapters" | "scenes" | "cards" | "notes";
export const edit = <K extends Lists>(k: K, id: string, make: (x: Book[K][number]) => Partial<Book[K][number]>) => change((b) => ({ ...b, [k]: (b[k] as Book[K][number][]).map((x) => (x.id === id ? { ...x, ...make(x), at: now() } : x)) }));
export const add = <K extends Lists>(k: K, x: Omit<Book[K][number], "id" | "at"> & { id?: string }) => { const id = x.id ?? newId(); change((b) => ({ ...b, [k]: [...b[k], { ...x, id, at: now() }] })); return id; };
export const drop = (k: Lists, id: string) => { if (k === "scenes") for (const a of state.book?.scenes.find((s) => s.id === id)?.answers ?? []) void dropSound(a.id); change((b) => ({ ...b, gone: [...b.gone, id], [k]: (b[k] as { id: string }[]).filter((x) => x.id !== id) })); };

export async function begin() {
  if (state.ready) return; let set = START; try { set = { ...START, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { /* first visit */ }
  try { const books = (await all()).map(cleanBook).filter(Boolean) as Book[], book = books.find((b) => b.id === set.current) ?? books.sort((a, b) => b.at - a.at)[0] ?? null; kept = book?.at ?? 0; put({ ready: true, set, book, shelf: books.map(({ id, title }) => ({ id, title })) }); }
  catch { put({ ready: true, set, error: "This browser is not letting the page save. A private window does that. Open the page in a normal window before you write." }); }
  addEventListener("pagehide", () => void flush()); document.addEventListener("visibilitychange", () => { if (document.hidden) void flush(); else if (state.set.account) void copy(); }); addEventListener("online", () => void copy()); if (state.set.account) void copy(); else void who();
}
export async function open(book: Book) { await flush(); kept = 0; put({ book, shelf: [...state.shelf.filter((s) => s.id !== book.id), { id: book.id, title: book.title }] }); settings({ current: book.id }); running = running.then(save); await running; void navigator.storage?.persist?.().catch(() => {}); }
export async function openId(id: string) { await flush(); const b = cleanBook(await db.use("books", "readonly", (s) => s.get(id))) as Book | null; if (b) { kept = b.at; put({ book: b }); settings({ current: id }); if (state.set.account) void copy(); } }
export const create = (title: string) => emptyBook(newId(), title, now()) as Book;
/** A saved copy of a book. The same book already here is put together with it, never written over. */
export async function bring(json: unknown) { const b = cleanBook(json) as Book | null; if (!b) throw new Error("That file is not a book saved from here."); const here = cleanBook(await db.use("books", "readonly", (s) => s.get(b.id)).catch(() => null)) as Book | null; await open(here ? (merge(here, b, 0, newId) as Book) : b); }
export async function forget() { const id = state.book?.id; if (!id) return; if (timer) clearTimeout(timer); timer = null; await running; for (const s of state.book!.scenes) for (const a of s.answers) await dropSound(a.id); await db.use("books", "readwrite", (s) => s.delete(id)); const shelf = state.shelf.filter((s) => s.id !== id); put({ book: null, shelf }); settings({ current: null }); if (shelf[0]) await openId(shelf[0].id); }

export type Sound = { id: string; blob: Blob; at: number };
export const keepSound = (id: string, blob: Blob) => db.use("sounds", "readwrite", (s) => s.put({ id, blob, at: now() })).then(() => true, () => { put({ error: "This device has no room for the recording. What you say now may be lost." }); return false; });
export const soundOf = (id: string) => db.use<Sound | undefined>("sounds", "readonly", (s) => s.get(id)).catch(() => undefined);
export const dropSound = (id: string) => db.use("sounds", "readwrite", (s) => s.delete(id)).catch(() => {});

// ---- the copy in the account ----
let copying: Promise<void> | null = null, again = false, later: ReturnType<typeof setTimeout> | null = null;
const copySoon = () => { if (!state.set.account) return; if (later) clearTimeout(later); if (state.copy !== "saving") put({ copy: "waiting" }); later = setTimeout(() => void copy(), 4000); };
export async function who(): Promise<Account> { try { const r = await fetch("/api/outloud", { cache: "no-store" }), j = await r.json(); const account: Account = !j.sync ? "none" : j.user ? "in" : "out"; put({ account }); return account; } catch { return state.account; } }
export async function accountBooks(): Promise<{ id: string; title: string; words: number }[]> { try { return (await (await fetch("/api/outloud", { cache: "no-store" })).json()).books ?? []; } catch { return []; } }
export async function fromAccount(id: string) { const r = await fetch(`/api/outloud/${id}`, { cache: "no-store" }); if (!r.ok) throw new Error("That book could not be fetched. Try again."); const j = await r.json(), b = cleanBook(j.book) as Book | null; if (!b) throw new Error("That book could not be read."); const here = cleanBook(await db.use("books", "readonly", (s) => s.get(id)).catch(() => null)) as Book | null; settings({ account: true, met: { ...state.set.met, [id]: { v: j.v, at: now() } } }); await open(here ? (merge(here, b, state.set.met[id]?.at ?? 0, newId) as Book) : b); }
export function copy(): Promise<void> { if (copying) { again = true; return copying; } copying = send().finally(() => { copying = null; if (again) { again = false; copySoon(); } }); return copying; }
async function send() {
  await flush(); const mine = state.book; if (!mine || !state.set.account) return; put({ copy: "saving", why: "" });
  try {
    for (let go = 0; go < 4; go++) {
      const book = state.book!, met = state.set.met[book.id], r = await fetch(`/api/outloud/${book.id}`, { method: "PUT", headers: { "Content-Type": "application/json", "x-met": String(met?.v ?? 0) }, body: JSON.stringify(book) }), j = await r.json().catch(() => ({}));
      if (r.ok) { settings({ met: { ...state.set.met, [book.id]: { v: j.v, at: book.at } } }); put({ copy: state.book?.at === book.at ? "saved" : "waiting", account: "in" }); return; }
      if (r.status !== 409) { if (r.status === 401) put({ account: "out" }); throw new Error(r.status === 401 ? "You are signed out." : j.error || "The account could not be reached."); }
      const there = cleanBook(j.book) as Book | null; if (!there) throw new Error("The copy in your account could not be read."); const cur = state.book!; if (cur.id !== book.id) return;
      const next = merge(cur, there, met?.at ?? 0, newId) as Book; settings({ met: { ...state.set.met, [book.id]: { v: j.v, at: met?.at ?? 0 } } }); put({ book: next }); await db.use("books", "readwrite", (s) => s.put(next)); kept = next.at;
      if (JSON.stringify(next) === JSON.stringify(there)) { settings({ met: { ...state.set.met, [book.id]: { v: j.v, at: next.at } } }); put({ copy: "saved", account: "in" }); return; }
    }
    throw new Error("Your other device is writing at the same moment. It will try again.");
  } catch (e) { const m = (e as Error).message; put({ copy: "failed", why: /fetch|network|load failed/i.test(m) ? "No internet right now. It will try again." : m }); }
}
