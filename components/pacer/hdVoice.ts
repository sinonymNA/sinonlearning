// Loader for the HD voice (Piper running in the browser). The library and its WebAssembly are only fetched when someone turns the HD voice on.
// The voice file comes from huggingface.co; the runtime is served by this site (/pacer-hd). No reading text is ever sent anywhere: synthesis runs on the device.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { trimWav } from "../../lib/pacer/neural.mjs";
export const HD_VOICES = [
  { id: "supertonic-M3", label: "Low male voice (Supertonic M3)" },
  { id: "supertonic-F1", label: "Female voice (Supertonic F1)" },
] as const;
export const HD_SIZE = "100 to 400 MB";
export const VOICE_ID_RE = /^(supertonic-(F1|M3)|[a-z]{2}_[A-Z]{2}-[a-z0-9_]+-(x_low|low|medium|high))$/;
export const isSuper = (id: string) => id.startsWith("supertonic-");

const fake = (): any => (process.env.NODE_ENV !== "production" && typeof globalThis !== "undefined" ? (globalThis as any).__pacerHdFake : undefined); // test hook, never in production builds
let mod: any = null;
const lib = async () => (mod ??= await import("@mintplex-labs/piper-tts-web"));

export const hdSupported = () => !!fake() || (typeof navigator !== "undefined" && !!(navigator as any).storage?.getDirectory && typeof WebAssembly === "object");

// ---------- Supertonic (the HD voices offered in Pacer): runs on this device with onnxruntime-web through Transformers.js ----------
// The library is loaded from a CDN only when the HD voice is turned on (nothing is added to the site bundle); the model files come from huggingface.co and are kept
// by the browser's own cache, so one download serves every later visit. The voice style file (a few KB) is cached separately.
const TF_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2", ST_REPO = "onnx-community/Supertonic-TTS-ONNX", ST_FLAG = "pacer:supertonic:ready", ST_VOICE_CACHE = "pacer-supertonic";
let stLib: Promise<any> | null = null, stPipe: Promise<any> | null = null, stVoice: { id: string; emb: Float32Array } | null = null;
const tf = () => (stLib ??= (import(/* webpackIgnore: true */ /* turbopackIgnore: true */ TF_URL) as Promise<any>).catch((e) => { stLib = null; throw e; }));
function stPipeline(onProgress?: (f: number) => void): Promise<any> {
  stPipe ??= (async () => {
    const { pipeline } = await tf(), files = new Map<string, { l: number; t: number }>();
    const cb = (p: any) => { if (p && p.status === "progress" && p.total) { files.set(String(p.file), { l: p.loaded, t: p.total }); let l = 0, t = 0; files.forEach((v) => { l += v.l; t += v.t; }); onProgress?.(t ? Math.min(1, l / t) : 0); } };
    try { return await pipeline("text-to-speech", ST_REPO, { device: "wasm", dtype: "q8", progress_callback: cb }); }        // the smaller quantized files first
    catch { files.clear(); return await pipeline("text-to-speech", ST_REPO, { device: "wasm", progress_callback: cb }); }   // then the default files
  })().catch((e) => { stPipe = null; throw e; });
  return stPipe;
}
async function stEmbedding(id: string): Promise<Float32Array> {
  if (stVoice?.id === id) return stVoice.emb;
  const url = `https://huggingface.co/${ST_REPO}/resolve/main/voices/${id.slice("supertonic-".length)}.bin`; let res: Response | undefined;
  try { const c = await caches.open(ST_VOICE_CACHE); res = await c.match(url); if (!res) { const r = await fetch(url); if (!r.ok) throw new Error(`voice file ${r.status}`); await c.put(url, r.clone()); res = r; } }
  catch (e) { if (!res) { const r = await fetch(url); if (!r.ok) throw e; res = r; } }
  const emb = new Float32Array(await res.arrayBuffer()); stVoice = { id, emb }; return emb;
}
function wavBlob(a: any): Blob {
  if (a && typeof a.toBlob === "function") return a.toBlob();
  const x: Float32Array = a.audio ?? a.data, rate: number = a.sampling_rate ?? 44100, n = x.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  return new Blob([buf], { type: "audio/wav" });
}
const STEPS = 5; // quality steps per sentence: fewer is faster, more is smoother

const HF = "https://huggingface.co/diffusionstudio/piper-voices/resolve/main";
/** "en_US-hfc_female-medium" -> "en/en_US/hfc_female/medium/en_US-hfc_female-medium.onnx" (the Piper voices repository layout). */
export function voicePath(id: string): string { const m = /^([a-z]{2})_([A-Z]{2})-(.+)-(x_low|low|medium|high)$/.exec(id); if (!m) throw new Error("bad voice id"); return `${m[1]}/${m[1]}_${m[2]}/${m[3]}/${m[4]}/${id}.onnx`; }
const names = (id: string) => [`${id}.onnx.json`, `${id}.onnx`]; // the small file first
const opfsDir = async (create: boolean) => (await (navigator as any).storage.getDirectory()).getDirectoryHandle("piper", { create });

// Writing to the on-device cache from a worker with a sync access handle works in every browser that has OPFS (Safari too), unlike createWritable on the main thread.
const WRITER = `let h, at = 0; onmessage = async (e) => { const m = e.data; try {
  if (m.op === "open") { const root = await navigator.storage.getDirectory(), dir = await root.getDirectoryHandle("piper", { create: true }), f = await dir.getFileHandle(m.name, { create: true }); h = await f.createSyncAccessHandle(); h.truncate(0); at = 0; postMessage({ op: "opened" }); }
  else if (m.op === "chunk") { const u = new Uint8Array(m.buf); h.write(u, { at }); at += u.byteLength; postMessage({ op: "ack" }); }
  else if (m.op === "close") { h.flush(); h.close(); postMessage({ op: "closed", size: at }); } } catch (err) { postMessage({ op: "error", message: String(err && err.message || err) }); } };`;
export type Writer = { write: (u8: Uint8Array) => Promise<void>; close: () => Promise<number>; abort: () => void };
export async function openWriter(name: string): Promise<Writer> {
  const url = URL.createObjectURL(new Blob([WRITER], { type: "text/javascript" })), w = new Worker(url); let pending: { ok: (m: any) => void; no: (e: Error) => void } | null = null;
  w.onmessage = (e) => { const m = e.data; if (m.op === "error") pending?.no(new Error(m.message)); else pending?.ok(m); pending = null; }; w.onerror = (e) => { pending?.no(new Error(e.message || "worker failed")); pending = null; };
  const call = (msg: any, transfer: Transferable[] = []) => new Promise<any>((ok, no) => { pending = { ok, no }; w.postMessage(msg, transfer); });
  const end = () => { w.terminate(); URL.revokeObjectURL(url); };
  try { await call({ op: "open", name }); } catch (e) { end(); throw e; }
  return { write: async (u8) => { const copy = u8.slice().buffer; await call({ op: "chunk", buf: copy }, [copy]); }, close: async () => { const m = await call({ op: "close" }); end(); return m.size as number; }, abort: end };
}
async function fetchToCache(url: string, name: string, onProgress?: (loaded: number, total: number) => void): Promise<void> {
  const res = await fetch(url); if (!res.ok || !res.body) throw new Error(`download failed (${res.status})`); const total = +(res.headers.get("Content-Length") || 0), reader = res.body.getReader(), out = await openWriter(name); let got = 0;
  try { for (;;) { const { done, value } = await reader.read(); if (done) break; await out.write(value); got += value.length; onProgress?.(got, total); } const size = await out.close(); if (size !== got || (total && got !== total)) throw new Error("the downloaded file is incomplete"); } catch (e) { out.abort(); throw e; }
}

export async function isStored(id: string): Promise<boolean> {
  const f = fake(); if (f) return !!f.stored;
  if (isSuper(id)) { try { return localStorage.getItem(ST_FLAG) === "1"; } catch { return false; } }
  try { const d = await opfsDir(false); for (const n of names(id)) { const fh = await d.getFileHandle(n); if ((await fh.getFile()).size < 100) return false; } return true; } catch { return false; }
}
/** Download a voice into the on-device cache (awaited, size-checked, works on Safari). The library then finds the files and does not fetch them again. */
export async function download(id: string, onProgress: (frac: number) => void): Promise<void> {
  const f = fake(); if (f) { f.stored = true; onProgress(1); return; }
  if (isSuper(id)) { await stPipeline(onProgress); await stEmbedding(id); try { localStorage.setItem(ST_FLAG, "1"); } catch { /* private mode */ } onProgress(1); return; }
  const base = `${HF}/${voicePath(id)}`; if (!(await (navigator as any).storage.getDirectory())) throw new Error("no storage");
  try { await fetchToCache(`${base}.json`, `${id}.onnx.json`); await fetchToCache(base, `${id}.onnx`, (l, t) => onProgress(t ? Math.min(1, l / t) : 0)); } catch (e) { await removeVoice(id); throw e; }
}
export async function removeVoice(id: string): Promise<void> {
  session = null; const f = fake(); if (f) { f.stored = false; return; }
  if (isSuper(id)) { stPipe = null; stVoice = null; try { localStorage.removeItem(ST_FLAG); } catch { /* */ } try { const t = await tf(); await caches.delete(t.env?.cacheKey || "transformers-cache"); await caches.delete(ST_VOICE_CACHE); } catch { /* nothing cached */ } return; }
  try { const d = await opfsDir(false); for (const n of names(id)) { try { await d.removeEntry(n); } catch { /* already gone */ } } } catch { /* nothing stored */ }
}
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") (window as any).__pacerHdTools = { openWriter, voicePath }; // dev/test hook only

let session: { id: string; s: any } | null = null, stCurrent = "";
/** The runtime files are served by this site (copied into public/pacer-hd by scripts/copy-hd-assets.mjs), not fetched from cdnjs / jsdelivr. */
const SELF_HOSTED = { onnxWasm: "/pacer-hd/ort/", piperData: "/pacer-hd/piper_phonemize.data", piperWasm: "/pacer-hd/piper_phonemize.wasm" };
/** Load the voice into memory (a few seconds). Cheap to call again for the same voice. */
export async function prepare(id: string, onProgress?: (frac: number) => void): Promise<void> {
  if (fake()) return;
  if (isSuper(id)) { await stPipeline(onProgress); await stEmbedding(id); stCurrent = id; return; }
  if (session?.id === id) return; const t = await lib();
  session = { id, s: await t.TtsSession.create({ voiceId: id, wasmPaths: SELF_HOSTED, progress: (p: any) => onProgress?.(p?.total ? p.loaded / p.total : 0) }) };
}
const clean = (t: string) => t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, ", ").replace(/\s+/g, " ").trim();
/** Speak one segment: returns a blob URL for a WAV the audio element can play. The caller revokes it. */
export async function synthesize(text: string): Promise<string> {
  const f = fake(); if (f) return URL.createObjectURL(await trimmed(await f.synth(text)));
  if (stCurrent) { const pipe = await stPipeline(), emb = await stEmbedding(stCurrent), out = await pipe(clean(text), { speaker_embeddings: emb, num_inference_steps: STEPS, speed: 1 }); return URL.createObjectURL(await trimmed(wavBlob(out))); }
  if (!session) throw new Error("voice not ready"); const wav: Blob = await session.s.predict(clean(text)); return URL.createObjectURL(await trimmed(wav));
}
/** Cut the silence the voice model and Piper put at both ends of every clip, so sentences follow each other with a natural beat instead of half a second of nothing. */
const TRIM_KEY = "pacer:hdtrim";
/** Shortening the pauses is OFF unless the person turns it on (it was reported to coincide with skipped words, so it must be opt-in until proven safe). */
export const getTrim = (): boolean => { try { return localStorage.getItem(TRIM_KEY) === "1"; } catch { return false; } };
export const setTrim = (on: boolean) => { try { localStorage.setItem(TRIM_KEY, on ? "1" : "0"); } catch { /* private mode */ } };
async function trimmed(b: Blob): Promise<Blob> { if (!getTrim()) return b; try { const out = trimWav(new Uint8Array(await b.arrayBuffer())); return new Blob([out as BlobPart], { type: "audio/wav" }); } catch { return b; } }
