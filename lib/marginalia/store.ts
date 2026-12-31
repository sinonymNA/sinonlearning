// Everything the writer owns, on this device first. A change is saved a moment after it is made; a copy goes to the account when the writer wants one. Writing is never thrown away: whatever loses when two devices meet is kept as an earlier version.
import { useSyncExternalStore } from "react";
import { keep } from "../../src/studio/keep";
import { cheers, cleanItem, dayOf, essayWords, lifeOf, mergeItem, newDay, newProfile, thin, wordsIn, type Any, type Cheer, type Day, type Essay, type Kind, type Life, type Node, type Profile, type Version } from "./model.ts";

type Row = { id: string; item: Any; met: number; dirty: boolean };
export type Settings = { device: string; account: boolean; me: string; rev: number; light: "auto" | "light" | "dark"; size: number; sound: string; volume: number; lastWrite: number };
export type Copy = "off" | "saving" | "saved" | "waiting" | "failed";
export type State = { ready: boolean; items: Map<string, Any>; set: Settings; error: string; copy: Copy; why: string; server: { account: boolean; user: boolean; me: string; editor: boolean } | null; cheer: Cheer | null; session: number };
const db = keep("marginalia", (d) => { d.createObjectStore("items", { keyPath: "id" }); d.createObjectStore("files", { keyPath: "id" }); }), KEY = "marginalia:v1";
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(14)), (n) => (n % 36).toString(36)).join("");
const START: Settings = { device: "", account: false, me: "", rev: 0, light: "auto", size: 1, sound: "", volume: 0.5, lastWrite: 0 };
let state: State = { ready: false, items: new Map(), set: START, error: "", copy: "off", why: "", server: null, cheer: null, session: 0 };
const meta = new Map<string, { met: number; dirty: boolean; at: number }>(), subs = new Set<() => void>(), put = (more: Partial<State>) => { state = { ...state, ...more }; subs.forEach((f) => f()); };
export const get = () => state, useStudy = () => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, get, get), now = () => Date.now(), today = () => dayOf(new Date());
export function settings(more: Partial<Settings>) { const set = { ...state.set, ...more }; try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* a private window */ } put({ set }); }

// ---- looking things up ----
export const all = <K extends Kind>(kind: K, items = state.items) => [...items.values()].filter((i): i is Extract<Any, { kind: K }> => i.kind === kind && !i.gone);
export const find = <K extends Kind>(kind: K, id: string, items = state.items) => { const i = items.get(id); return i && i.kind === kind && !i.gone ? (i as Extract<Any, { kind: K }>) : undefined; };
export const profile = (items = state.items): Profile => (items.get("profile") as Profile | undefined) ?? newProfile(0);
let lifeFor: { items: State["items"]; day: string; life: Life } | null = null;
export const life = (): Life => { const day = today(); if (lifeFor?.items !== state.items || lifeFor.day !== day) lifeFor = { items: state.items, day, life: lifeOf([...state.items.values()], day) }; return lifeFor.life; };

// ---- changing and saving ----
let waiting = new Set<string>(), timer: ReturnType<typeof setTimeout> | null = null, running: Promise<void> = Promise.resolve();
const tabs = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("marginalia");
function take(list: { item: Any; dirty: boolean; met?: number }[]) { const items = new Map(state.items); for (const { item, dirty, met } of list) { items.set(item.id, item); const m = meta.get(item.id); meta.set(item.id, { met: met ?? m?.met ?? 0, dirty, at: m?.at ?? 0 }); waiting.add(item.id); } put({ items }); if (timer) clearTimeout(timer); timer = setTimeout(() => { timer = null; void flush(); }, 400); }
/** The one way to write something down. */
export function write(...list: Any[]) { take(list.map((item) => ({ item: { ...item, at: Math.max(now(), (state.items.get(item.id)?.at ?? 0) + 1) } as Any, dirty: true }))); copySoon(); }
export function edit<K extends Kind>(kind: K, id: string, make: (x: Extract<Any, { kind: K }>) => Partial<Extract<Any, { kind: K }>>) { const x = find(kind, id); if (x) write({ ...x, ...make(x) } as Any); }
export function drop(id: string) { const x = state.items.get(id); if (!x) return; write({ ...x, gone: true } as Any); }
export const undrop = (id: string) => { const x = state.items.get(id); if (x) { const back = { ...x }; delete back.gone; write(back); } };
async function save() {
  const ids = [...waiting]; waiting = new Set(); if (!ids.length) return;
  try {
    for (const id of ids) {
      let item = state.items.get(id); if (!item) continue; const m = meta.get(id)!, there = await db.use<Row | undefined>("items", "readonly", (s) => s.get(id));
      if (there && there.item.at !== m.at && there.item.at !== item.at) { const r = mergeItem(item, there.item); item = r.item; if (r.lost.length) keepLost(id, r.lost, "Written in another tab"); if (item !== state.items.get(id)) { const items = new Map(state.items); items.set(id, item); m.dirty = true; put({ items }); } m.met = Math.max(m.met, there.met); }
      await db.use("items", "readwrite", (s) => s.put({ id, item, met: m.met, dirty: m.dirty } satisfies Row)); m.at = item.at;
    }
    if (state.error) put({ error: "" }); tabs?.postMessage(ids);
  } catch { ids.forEach((i) => waiting.add(i)); put({ error: "This device couldn’t save your last change. Save a copy of your work now from Settings, and free some space." }); }
}
export const flush = () => { if (timer) { clearTimeout(timer); timer = null; } running = running.then(save); return running; };
const keepLost = (essay: string, docs: { key: string; doc: Node }[], why: string) => { const v: Version = { id: newId(), kind: "version", at: now(), essay, why, words: docs.reduce((n, d) => n + wordsIn(d.doc), 0), docs }; write(v); };

export async function begin() {
  if (state.ready) return; let set = START; try { set = { ...START, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { /* first visit */ } if (!set.device) set = { ...set, device: newId().slice(0, 8) };
  try { const rows = await db.use<Row[]>("items", "readonly", (s) => s.getAll()), items = new Map<string, Any>(); for (const r of rows) { const item = cleanItem(r.item); if (item) { items.set(item.id, item); meta.set(item.id, { met: r.met ?? 0, dirty: r.dirty !== false, at: item.at }); } } if (state.ready) return; put({ ready: true, set, items, copy: set.account ? "waiting" : "off" }); settings({}); }
  catch { put({ ready: true, set, error: "This browser isn’t letting the page save. A private window does that. Open the page in a normal window before you write." }); }
  addEventListener("pagehide", () => void flush()); document.addEventListener("visibilitychange", () => { if (document.hidden) void flush(); else void copy(); }); addEventListener("online", () => void copy());
  tabs?.addEventListener("message", async ({ data }) => { for (const id of data as string[]) { const r = await db.use<Row | undefined>("items", "readonly", (s) => s.get(id)).catch(() => undefined), mine = state.items.get(id); if (!r || (mine && mine.at >= r.item.at)) continue; if (waiting.has(id)) continue; const items = new Map(state.items); items.set(id, r.item); meta.set(id, { met: r.met, dirty: r.dirty, at: r.item.at }); put({ items }); } });
  await who(); if (state.set.account) void copy();
}

// ---- counting what was written ----
const REST = 30 * 60e3; let lastKey = 0, met = new Set<string>(), before = 0;
/** Called with every change made by hand in an essay. `typed` is the growth in words, leaving out what was pasted. */
export function wrote(essay: string, typed: number) {
  const t = now(), fresh = t - state.set.lastWrite > REST; if (fresh) { met = new Set(); before = 0; put({ session: 0 }); } const id = `day:${today()}:${state.set.device}`, old = find("day", id) ?? newDay(today(), state.set.device, t), first = !met.has(essay); met.add(essay);
  if (first && (fresh || !state.set.lastWrite || t - (find("essay", essay)?.at ?? 0) > REST)) snapshot(essay);
  const d: Day = { ...old, words: { ...old.words, [essay]: (old.words[essay] ?? 0) + typed }, ms: old.ms + (lastKey && t - lastKey < 120e3 ? t - lastKey : 0), sessions: old.sessions + (fresh ? 1 : 0), bySession: first ? { ...old.bySession, [essay]: (old.bySession[essay] ?? 0) + (fresh || !old.bySession[essay] ? 1 : 0) } : old.bySession };
  lastKey = t; if (fresh || t - state.set.lastWrite > 20e3) settings({ lastWrite: t }); write(d); const session = state.session + typed; put({ session });
  const p = profile(), list = cheers(life(), before, session, today(), p.seen); before = Math.max(before, session); if (list.length) { write({ ...p, seen: [...p.seen, ...list.map((c) => c.id)].slice(-3000) }); put({ cheer: list[list.length - 1] }); }
}
export const hush = () => put({ cheer: null });
/** An earlier version, kept without asking: when a new sitting begins, every few hundred words, and whenever the writer says so. */
export function snapshot(essay: string, why = "") { const e = find("essay", essay); if (!e || !essayWords(e)) return; const old = all("version").filter((v) => v.essay === essay), docs = e.parts.map(({ key, doc }) => ({ key, doc })), last = [...old].sort((a, b) => b.at - a.at)[0]; if (last && JSON.stringify(last.docs) === JSON.stringify(docs)) return; const v: Version = { id: newId(), kind: "version", at: now(), essay, why, words: essayWords(e), docs }; write(v); thin([...old, v]).forEach((id) => { const x = state.items.get(id) as Version; write({ ...x, docs: [], gone: true }); }); }
export function setDoc(essay: string, key: string, doc: Node, typed: number) {
  const e = find("essay", essay); if (!e) return; const t = now(); wrote(essay, typed); edit("essay", essay, (x) => ({ parts: x.parts.map((p) => (p.key === key ? { ...p, doc, at: t } : p)) }));
  const n = essayWords(find("essay", essay)!), last = all("version").filter((v) => v.essay === essay).reduce<Version | null>((a, v) => (!a || v.at > a.at ? v : a), null); if (Math.abs(n - (last?.words ?? 0)) >= 300) snapshot(essay);
}
export function restore(v: Version) { const e = find("essay", v.essay); if (!e) return; snapshot(e.id, "Before going back"); const t = now(); edit("essay", e.id, (x) => ({ parts: x.parts.map((p) => { const d = v.docs.find((y) => y.key === p.key); return d ? { ...p, doc: d.doc, at: t } : p; }) })); }

// ---- files that stay on this device: recordings and PDFs ----
export type Kept = { id: string; blob: Blob; name: string };
export const keepFile = (f: Kept) => db.use("files", "readwrite", (s) => s.put(f)).then(() => true, () => { put({ error: "This device has no room for that file." }); return false; });
export const fileOf = (id: string) => db.use<Kept | undefined>("files", "readonly", (s) => s.get(id)).catch(() => undefined);
export const dropFile = (id: string) => db.use("files", "readwrite", (s) => s.delete(id)).catch(() => {});

// ---- a copy of everything, as a file ----
export const backup = () => JSON.stringify({ marginalia: 1, saved: new Date().toISOString(), items: [...state.items.values()].filter((i) => !i.gone) });
export function bring(text: string): number { let j: { marginalia?: unknown; items?: unknown }; try { j = JSON.parse(text); } catch { throw new Error("That file isn’t a copy saved from here."); } if (j?.marginalia !== 1 || !Array.isArray(j.items)) throw new Error("That file isn’t a copy saved from here."); const list = j.items.map(cleanItem).filter((i): i is Any => !!i); joinIn(list.map((item) => ({ item }))); return list.length; }
/** Puts items from elsewhere together with what is here. */
function joinIn(list: { item: Any; rev?: number }[]) {
  const out: { item: Any; dirty: boolean; met?: number }[] = []; for (const { item, rev } of list) { const mine = state.items.get(item.id), m = meta.get(item.id); if (rev !== undefined && m?.met === rev) continue; if (!mine || (rev !== undefined && !m?.dirty)) { out.push({ item, dirty: rev === undefined, met: rev }); continue; } const r = mergeItem(mine, item); if (r.lost.length) keepLost(item.id, r.lost, "Written on another device"); out.push({ item: r.item, dirty: rev === undefined || JSON.stringify(r.item) !== JSON.stringify(item), met: rev }); } if (out.length) take(out);
}

// ---- the copy in the account ----
let copying: Promise<void> | null = null, again = false, later: ReturnType<typeof setTimeout> | null = null;
const copySoon = (ms = 5000) => { if (!state.set.account) return; if (later) clearTimeout(later); if (state.copy !== "saving") put({ copy: "waiting" }); later = setTimeout(() => void copy(), ms); };
export async function who() { try { const r = await fetch("/api/marginalia/sync", { cache: "no-store" }); if (r.ok) put({ server: await r.json() }); } catch { /* no internet: the desk works without it */ } return state.server; }
export async function keepInAccount(on: boolean) { if (!on) return void (settings({ account: false }), put({ copy: "off", why: "" })); const s = state.server?.user ? state.server : await who(); if (!s?.user) return; if (state.set.me !== s.me) { for (const m of meta.values()) { m.met = 0; m.dirty = true; } for (const id of state.items.keys()) waiting.add(id); settings({ me: s.me, rev: 0 }); } settings({ account: true }); await copy(); }
export function copy(): Promise<void> { if (!state.set.account) return Promise.resolve(); if (copying) { again = true; return copying; } copying = send().finally(() => { copying = null; if (again) { again = false; copySoon(1500); } }); return copying; }
async function send() {
  put({ copy: "saving", why: "" });
  try {
    const s = await fetch("/api/marginalia/sync", { cache: "no-store" }).then((r) => r.json()) as NonNullable<State["server"]>; put({ server: s }); if (!s.user) throw new Error("You’re signed out. Sign in to keep the copy in your account going."); if (s.me !== state.set.me) throw new Error("Somebody else is signed in, so nothing is being copied. Open Settings to choose.");
    for (let more = true; more; ) { const r = await fetch(`/api/marginalia/sync?since=${state.set.rev}`, { cache: "no-store" }); if (!r.ok) throw new Error("Your account couldn’t be reached. It will try again."); const j = (await r.json()) as { rows: { rev: number; item: unknown }[]; more: boolean }; const rows = j.rows.flatMap((x) => { const item = cleanItem(x.item); return item ? [{ rev: x.rev, item }] : []; }); joinIn(rows); await flush(); if (j.rows.length) settings({ rev: j.rows[j.rows.length - 1].rev }); more = j.more; }
    for (let go = 0; go < 200; go++) {
      const batch: { item: Any; met: number }[] = []; let size = 0; for (const [id, m] of meta) { if (!m.dirty || batch.length >= 200) continue; const item = state.items.get(id); if (!item) continue; const n = JSON.stringify(item).length; if (batch.length && size + n > 2_000_000) break; batch.push({ item, met: m.met }); size += n; } if (!batch.length) break;
      const r = await fetch("/api/marginalia/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: batch }) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Your account couldn’t be reached. It will try again.");
      for (const { item } of batch) { const rev = j.saved?.[item.id], m = meta.get(item.id)!; if (rev) { m.met = rev; if (state.items.get(item.id) === item) m.dirty = false; waiting.add(item.id); } } joinIn(((j.clash ?? []) as { rev: number; item: unknown }[]).flatMap((x) => { const item = cleanItem(x.item); return item ? [{ rev: x.rev, item }] : []; })); await flush(); if (j.full) throw new Error("Your account is full. Everything is still safe on this device.");
    }
    put({ copy: [...meta.values()].some((m) => m.dirty) ? "waiting" : "saved" });
  } catch (e) { const m = (e as Error).message; put({ copy: "failed", why: /fetch|network|load failed|JSON/i.test(m) ? "No internet right now. It will try again." : m }); }
}
/** The essay asked for, or the one last worked on. */
export const current = (l: Life): Essay | undefined => l.open[0];
