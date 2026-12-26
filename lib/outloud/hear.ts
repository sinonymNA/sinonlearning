// Turning recordings into words, one at a time, in a worker (public/outloud-ear.js). A recording is only a place in a queue until its words are saved, so closing the page loses nothing.
import { useSyncExternalStore } from "react";
import { RATE, pieces, real } from "./ear.mjs";
import { change, get, soundOf } from "./store";
import { count, paragraphs, tidy } from "./tidy.mjs";
import type { Answer } from "./types";

type State = { ear: "asleep" | "waking" | "awake" | "failed"; got: number; stored: boolean | null; busy: string | null; part: number; why: string };
let state: State = { ear: "asleep", got: 0, stored: null, busy: null, part: 0, why: "" };
const subs = new Set<() => void>(), put = (more: Partial<State>) => { state = { ...state, ...more }; subs.forEach((f) => f()); };
export const useEar = () => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, () => state, () => state);
export const SIZE = 80e6;
export async function look() { try { const keys = (await caches.has("transformers-cache")) ? await (await caches.open("transformers-cache")).keys() : []; put({ stored: keys.some((k) => /whisper-base\.en.*decoder/.test(k.url)) }); } catch { put({ stored: false }); } }

let worker: Worker | null = null, waking: Promise<void> | null = null, id = 0, idle: ReturnType<typeof setTimeout> | null = null; const waits = new Map<number, { ok: (t: string) => void; no: (e: Error) => void }>();
const plain = (m: string) => (/fetch|network|load failed|importScripts/i.test(m) ? "The part that turns talking into words could not be fetched. It needs the internet the first time, and some school networks block huggingface.co. Your recordings are safe here." : /memory|alloc/i.test(m) ? "There was not enough memory. Close other tabs and try again. Your recordings are safe here." : `Listening did not work: ${m}`);
function sleep(e?: Error) { worker?.terminate(); worker = null; waking = null; for (const w of waits.values()) w.no(e ?? new Error("stopped")); waits.clear(); put({ ear: e ? "failed" : "asleep", why: e?.message ?? "" }); }
export function wake(): Promise<void> {
  if (idle) clearTimeout(idle);
  return (waking ??= new Promise<void>((ok, no) => {
    put({ ear: "waking", got: 0, why: "" }); const w = (worker = new Worker("/outloud-ear.js", { type: "module" })), fail = (m: string) => { const e = new Error(plain(m)); no(e); if (worker === w) sleep(e); };
    w.onerror = (e) => fail(e.message || "network"); w.onmessage = ({ data }) => { if (data.op === "progress") return put({ got: data.loaded }); if (data.op === "ready") { put({ ear: "awake", stored: true }); return ok(); } const wait = waits.get(data.id); if (!wait) return fail(data.message); waits.delete(data.id); if (data.op === "heard") wait.ok(data.text); else wait.no(new Error(plain(data.message))); };
    w.postMessage({ op: "load" });
  }));
}
const hear = (samples: Float32Array) => new Promise<string>((ok, no) => { waits.set(++id, { ok, no }); worker!.postMessage({ op: "hear", id, samples }, [samples.buffer]); });
async function samplesOf(blob: Blob) { const buf = await new OfflineAudioContext(1, RATE, RATE).decodeAudioData(await blob.arrayBuffer()), out = buf.getChannelData(0).slice(); for (let c = 1; c < buf.numberOfChannels; c++) buf.getChannelData(c).forEach((v, i) => { out[i] += v; }); return out; }
/** The words in a recording, with a new paragraph after a long silence. */
export async function wordsOf(blob: Blob, onPart: (p: number) => void = () => {}): Promise<{ text: string; seconds: number }> {
  let x: Float32Array; try { x = await samplesOf(blob); } catch { throw new Error("unreadable"); }
  const list = pieces(x) as { from: number; to: number; gap: number }[]; if (!list.length) return { text: "", seconds: x.length / RATE }; await wake(); const parts: { text: string; gap: number }[] = [];
  for (const p of list) { parts.push({ text: real(await hear(x.slice(Math.floor(p.from * RATE), Math.ceil(p.to * RATE)))), gap: p.gap }); onPart(parts.length / list.length); }
  if (idle) clearTimeout(idle); idle = setTimeout(() => !waits.size && sleep(), 180000); return { text: paragraphs(parts) as string, seconds: x.length / RATE };
}

const setAnswer = (aid: string, more: Partial<Answer>) => change((b) => ({ ...b, scenes: b.scenes.map((s) => (s.answers.some((a) => a.id === aid) ? { ...s, at: Date.now(), answers: s.answers.map((a) => (a.id === aid ? { ...a, ...more } : a)) } : s)) }));
let going = false, held: string | null = null;
/** The answer still being spoken is left alone. */
export const hold = (aid: string | null) => { held = aid; };
export async function writeDown() {
  if (going) return; going = true; const skipped = new Set<string>();
  try {
    for (;;) {
      const next = get().book?.scenes.flatMap((s) => s.answers).find((a) => a.state === "wait" && a.id !== held && !skipped.has(a.id)); if (!next) break; put({ busy: next.id, part: 0 });
      const sound = await soundOf(next.id); if (!sound) { skipped.add(next.id); continue; } // said on another device: it is written down there
      try { const { text, seconds } = await wordsOf(sound.blob, (part) => put({ part })), t = tidy(text, get().book?.people ?? []) as string; setAnswer(next.id, { raw: text, text: t, seconds: Math.round(seconds), state: count(t) ? "done" : "none" }); }
      catch (e) { if ((e as Error).message !== "unreadable") break; setAnswer(next.id, { state: "none" }); }
    }
  } finally { going = false; put({ busy: null, part: 0 }); }
}
