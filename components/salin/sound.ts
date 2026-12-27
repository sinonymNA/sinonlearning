import { CLIPS } from "../../lib/salin/clips.mjs";
import { VOICES } from "../../lib/salin/course.mjs";

// Every sound in Salin. A recording made in the booth on this device always goes before the computer voices.
let ctx: AudioContext | null = null, now: { stop: () => void } | null = null;
const kept = new Map<string, Promise<AudioBuffer>>();
export const audio = () => { if (!ctx) { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) try { s.type = "playback"; } catch { /* older Safari: the silent switch wins */ } ctx = new AudioContext(); } return ctx; };
/** Call from a tap: phones stay silent until a person has asked for sound. */
export const wake = () => { const a = audio(); if (a.state !== "running") void a.resume().catch(() => {}); };

/* ---- the booth: a native speaker's recordings, kept in this browser */
export type Take = { id: string; type: string; data: ArrayBuffer };
let takes: Set<string> = new Set();
const db = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("salin", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const ask = async <T,>(mode: IDBTransactionMode, go: (s: IDBObjectStore) => IDBRequest<T>) => { const d = await db(); try { return await new Promise<T>((ok, no) => { const t = d.transaction("takes", mode), r = go(t.objectStore("takes")); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
export const loadTakes = async () => { try { takes = new Set((await ask("readonly", (s) => s.getAllKeys())) as string[]); } catch { takes = new Set(); } return new Set(takes); };
export const keepTake = async (t: Take) => { await ask("readwrite", (s) => s.put(t)); takes.add(t.id); kept.delete(`own:${t.id}`); };
export const dropTake = async (id: string) => { await ask("readwrite", (s) => s.delete(id)); takes.delete(id); kept.delete(`own:${id}`); };
export const allTakes = () => ask("readonly", (s) => s.getAll()) as Promise<Take[]>;
export const hasTake = (id: string) => takes.has(id);

/* ---- finding and playing */
export const voicesFor = (id: string) => Object.keys(VOICES).filter((v) => `${id}.${v}` in CLIPS);
const names = (id: string, voice?: string) => { const all = voicesFor(id), v = voice && all.includes(voice) ? voice : all[0]; return v ? `/salin/voice/${id}.${v}.mp3` : id.startsWith("r") ? `/salin/wild/${id}.mp3` : null; };
function buffer(id: string, voice?: string) {
  const own = takes.has(id), key = own ? `own:${id}` : names(id, voice); if (!key) return Promise.reject(new Error(`no sound for ${id}`));
  let b = kept.get(key);
  if (!b) { b = (own ? (ask("readonly", (s) => s.get(id)) as Promise<Take>).then((t) => t.data.slice(0)) : fetch(key).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); })).then((d) => audio().decodeAudioData(d)); kept.set(key, b); b.catch(() => kept.delete(key)); }
  return b;
}
export const sound = buffer;
export const ready = (list: [string, string?][]) => Promise.all(list.map(([id, v]) => buffer(id, v).catch(() => null)));
export const hush = () => { now?.stop(); now = null; };
/** Plays one thing and says when it is over. A new sound always cuts the old one short. `slow` stretches it without lowering the voice. */
export async function play(id: string, voice?: string, slow = 1): Promise<boolean> {
  hush(); let live = true, done: (v: boolean) => void = () => {}; const over = new Promise<boolean>((ok) => { done = ok; }), mine = { stop: () => { live = false; done(false); } }; now = mine;
  try { const b = await buffer(id, voice); if (!live) return false; return await run(b, slow, mine, done, over); } catch { done(false); return false; }
}
export async function playBuffer(b: AudioBuffer) { hush(); let done: (v: boolean) => void = () => {}; const over = new Promise<boolean>((ok) => { done = ok; }), mine = { stop: () => done(false) }; now = mine; return run(b, 1, mine, done, over); }
function run(b: AudioBuffer, slow: number, mine: { stop: () => void }, done: (v: boolean) => void, over: Promise<boolean>) {
  const a = audio(), s = a.createBufferSource(); s.buffer = slow === 1 ? b : stretch(a, b, 1 / slow); s.connect(a.destination);
  const quit = setTimeout(() => done(true), s.buffer.duration * 1000 + 900); // a page must never wait for a sound a phone refused to play
  s.onended = () => { clearTimeout(quit); done(true); }; mine.stop = () => { clearTimeout(quit); s.onended = null; try { s.stop(); } catch { /* it had not begun */ } done(false); }; s.start(); return over;
}
/** Longer without lower: short overlapping slices laid further apart, each moved to where it fits the last one best. */
function stretch(a: AudioContext, b: AudioBuffer, by: number) {
  const x = b.getChannelData(0), size = Math.round(b.sampleRate * 0.05), hop = size >> 1, seek = Math.round(b.sampleRate * 0.012), out = a.createBuffer(1, Math.ceil(x.length * by) + size, b.sampleRate), y = out.getChannelData(0); let last = 0;
  for (let o = 0; o + size < y.length; o += hop) {
    const want = Math.round(o / by); let at = want, best = -Infinity;
    if (o) for (let k = -seek; k <= seek; k += 4) { let s = 0; for (let i = 0; i < hop; i += 6) s += (x[last + hop + i] ?? 0) * (x[want + k + i] ?? 0); if (s > best) { best = s; at = want + k; } }
    for (let i = 0; i < size; i++) y[o + i] += (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size)); last = at;
  }
  return out;
}

/* ---- the microphone. Nothing recorded here ever leaves the device. */
export type Rec = { stop: () => Promise<{ data: ArrayBuffer; type: string }>; cancel: () => void };
export async function listen(level?: (v: number) => void): Promise<Rec> {
  hush(); const tape = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }), a = audio(); await a.resume().catch(() => {});
  const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "", rec = new MediaRecorder(tape, type ? { mimeType: type } : {}), bits: Blob[] = [];
  const src = a.createMediaStreamSource(tape), meter = a.createAnalyser(), wave = new Float32Array(512); meter.fftSize = 512; src.connect(meter); let on = true;
  const tick = () => { if (!on) return; meter.getFloatTimeDomainData(wave); level?.(Math.min(1, Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / 512) * 7)); requestAnimationFrame(tick); }; tick();
  const shut = () => { on = false; src.disconnect(); tape.getTracks().forEach((t) => t.stop()); };
  rec.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); }; rec.start();
  return { stop: () => new Promise((ok, no) => { rec.onstop = async () => { shut(); try { const b = new Blob(bits, { type: rec.mimeType }); ok({ data: await b.arrayBuffer(), type: b.type }); } catch (e) { no(e); } }; rec.stop(); }), cancel: () => { rec.onstop = null; if (rec.state !== "inactive") rec.stop(); shut(); } };
}
export const open = (d: ArrayBuffer) => audio().decodeAudioData(d.slice(0));
