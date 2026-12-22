// The narrator's engine, seen from the page. It lives in a worker
// (public/studio-speech.js), is fetched the first time it is wanted, and is
// let go when it has been quiet for a while, because it is large.
import { useSyncExternalStore } from "react";
import { breathsOf, joined, mastered, talkOf, wavOf } from "../speak";
import { speechSpans } from "../voice";
import type { Reading } from "../readers";
import type { SayAs } from "../say";

export const SIZE = { small: "about 90 MB", best: "about 330 MB" };
const KEPT = "transformers-cache", FILES = { small: "/onnx/model_quantized.onnx", best: "/onnx/model.onnx" }, BEST = "storystudio:voice-best";
type State = {
  open: boolean;
  stored: boolean | null; // is the voice in this browser? null: not looked yet
  waking: boolean;
  loaded: number;
  total: number;
  // Scenes being read: which, how many are done, and how far into this one.
  error: string; // shown in the narrator's window
  job: { scene: string; done: number; all: number; part: number } | null;
};
let state: State = { open: false, stored: null, waking: false, loaded: 0, total: 0, error: "", job: null };
const watchers = new Set<() => void>();
export function set(more: Partial<State>) {
  state = { ...state, ...more };
  watchers.forEach((f) => f());
}
const subscribe = (f: () => void) => {
  watchers.add(f);
  return () => void watchers.delete(f);
};
export const useNarrator = () => useSyncExternalStore(subscribe, () => state, () => state);
export const openNarrator = (open = true) => {
  set({ open, error: "" });
  if (open) void look();
};

// The large voice needs a graphics card the browser can use.
export async function canBest(): Promise<boolean> {
  try {
    return !!(await (navigator as unknown as { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu?.requestAdapter());
  } catch {
    return false;
  }
}
export const wantsBest = () => {
  try {
    return localStorage.getItem(BEST) === "1";
  } catch {
    return false;
  }
};
export function wantBest(on: boolean) {
  try {
    localStorage.setItem(BEST, on ? "1" : "0");
  } catch {} // a private window: asked again next time
  letGo();
  void look();
}
export async function look(): Promise<boolean> {
  let stored = false;
  try {
    const file = wantsBest() ? FILES.best : FILES.small;
    stored = (await caches.has(KEPT)) && (await (await caches.open(KEPT)).keys()).some((r) => r.url.includes("Kokoro") && r.url.endsWith(file));
  } catch {}
  set({ stored });
  return stored;
}
export async function forget() {
  letGo();
  try {
    const cache = await caches.open(KEPT);
    for (const r of await cache.keys()) if (r.url.includes("Kokoro")) await cache.delete(r);
  } catch {}
  await look();
}

type Said = { samples: Float32Array; rate: number };
type Ask = { text: string; sounds: string[]; voices: [string, number][]; pace: number };
// Sentences do not depend on one another, so on a computer with room for it
// several are read at once, each by a reader of its own.
const crew = () => {
  const { hardwareConcurrency: cores = 2, deviceMemory: memory } = navigator as Navigator & { deviceMemory?: number };
  return wantsBest() || /iPhone|iPad|Android/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)) ? 1 : Math.max(1, Math.min(3, Math.floor(cores / 2), memory && memory < 8 ? 1 : 3));
};
type Reader = { worker: Worker; busy: boolean };
let readers: Reader[] = [], ready: Promise<void> | null = null, idle: ReturnType<typeof setTimeout> | undefined, count = 0;
let queue: { id: number; ask: Ask }[] = [];
const waiting = new Map<number, { ok: (s: Said) => void; no: (e: Error) => void }>();
let refuse: ((e: Error) => void) | null = null; // whoever is waiting for the voice to wake
const stopped = () => new DOMException("Stopped", "AbortError");
function letGo(why: Error = stopped()) {
  for (const r of readers) r.worker.terminate();
  readers = [];
  queue = [];
  ready = null;
  refuse?.(why);
  refuse = null;
  for (const w of waiting.values()) w.no(why);
  waiting.clear();
  set({ waking: false });
}
const plain = (message: string) =>
  /fetch|network|load failed/i.test(message) ? "The voice could not be fetched. Check the internet connection and try again. Some school networks block huggingface.co, where it is kept."
  : /memory|allocat/i.test(message) ? "There is not enough memory for the voice. Close some tabs and try again."
  : /quota|space/i.test(message) ? "This browser is out of space for the voice."
  : `The voice could not start: ${message}`;
function next() {
  for (const r of readers) {
    if (r.busy || !queue.length) continue;
    const { id, ask } = queue.shift()!;
    r.busy = true;
    r.worker.postMessage({ op: "say", id, ...ask });
  }
}
function hire(tell: boolean): Promise<Reader> {
  return new Promise((ok, no) => {
    const w = new Worker("/studio-speech.js", { type: "module" }), me: Reader = { worker: w, busy: false };
    w.onerror = (e) => {
      w.terminate();
      no(new Error(plain(e.message || "network")));
    };
    w.onmessage = ({ data }) => {
      if (data.op === "progress") return tell ? set({ loaded: data.loaded, total: Math.max(data.total, wantsBest() ? 326e6 : 92.4e6) }) : undefined;
      if (data.op === "ready") return ok(me);
      if (data.id === undefined) return no(new Error(plain(data.message)));
      const w = waiting.get(data.id);
      waiting.delete(data.id);
      me.busy = false;
      if (data.op === "said") w?.ok(data);
      else w?.no(new Error(plain(data.message)));
      next();
    };
    w.postMessage({ op: "load", best: wantsBest() });
  });
}
export function wake(): Promise<void> {
  clearTimeout(idle);
  return (ready ??= new Promise<void>((ok, no) => {
    refuse = no;
    set({ waking: true, loaded: 0, total: 0, error: "" });
    const mine = () => refuse === no;
    hire(true).then((first) => {
      if (!mine()) return first.worker.terminate();
      refuse = null;
      readers = [first];
      set({ waking: false });
      void look();
      ok();
      // The others find the file already here, and join in when they are up.
      const now = ready;
      for (let i = 1; i < crew(); i++)
        hire(false).then((r) => {
          if (ready !== now) return r.worker.terminate();
          readers.push(r);
          next();
        }, () => {}); // one reader is enough
    }, (e) => mine() && letGo(e));
  }));
}
export const stop = () => letGo();

export type Take = { blob: Blob; seconds: number; speech: [number, number][] };
// Reads a text aloud, breath by breath.
export async function readAloud(text: string, reading: Reading, sayAs: SayAs[], onPart: (part: number) => void = () => {}): Promise<Take> {
  const breaths = breathsOf(text, sayAs, reading.rest);
  if (!breaths.length) throw new Error("There is nothing to read.");
  await wake();
  let done = 0;
  const said = await Promise.all(breaths.map((b) => new Promise<Said>((ok, no) => {
    const id = ++count;
    waiting.set(id, { ok: (x) => { onPart(++done / breaths.length); ok(x); }, no });
    queue.push({ id, ask: { text: b.text, sounds: b.sounds, voices: reading.voices, pace: reading.pace } });
    next();
  })));
  const rate = said[0].rate, parts = said.map((x, i) => ({ samples: talkOf(x.samples, rate), pause: breaths[i].pause }));
  const sound = mastered(joined(parts, rate), rate);
  clearTimeout(idle);
  idle = setTimeout(() => !waiting.size && letGo(), 120000);
  return { blob: wavOf(sound, rate), seconds: sound.length / rate, speech: speechSpans(sound, rate) };
}
