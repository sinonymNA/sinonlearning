// A walk: it asks out loud, listens until you have finished, and asks the next thing. Hands free, so that a phone can stay in a hand or a pocket. The screen has to stay on: phones take the microphone away from a page that is not showing.
import { useSyncExternalStore } from "react";
import { nextAsk, planWalk } from "./ask.mjs";
import { lastLines } from "./book.mjs";
import { listener } from "./ear.mjs";
import { hold, writeDown } from "./hear";
import { add, change, edit, flush, get, keepSound, newId, settings } from "./store";
import { count, tidy } from "./tidy.mjs";
import type { Ask, Card, Kind } from "./types";
import { hush, prime, speak } from "./voice";

export type Phase = "off" | "starting" | "reading" | "asking" | "listening" | "typing" | "paused" | "done";
type Walk = { phase: Phase; ask: Ask | null; nudged: boolean; seconds: number; minutes: number; answers: number; heard: boolean; lines: string; scene: string | null; why: string; typed: boolean };
const OFF: Walk = { phase: "off", ask: null, nudged: false, seconds: 0, minutes: 0, answers: 0, heard: false, lines: "", scene: null, why: "", typed: false };
let state = OFF; const subs = new Set<() => void>(), put = (more: Partial<Walk>) => { state = { ...state, ...more }; subs.forEach((f) => f()); };
export const useWalk = () => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, () => state, () => OFF);
export const walkNow = () => state;
/** How loud it is right now, 0 to 1, for the ring: many times a second, so it stays out of React. */
export const loud = { level: 0 };

type Press = "next" | "skip" | "again" | "pause" | "go" | "finish" | "more" | "hush";
let pressed: Press | null = null, typedText = "", stream: MediaStream | null = null, ctx: AudioContext | null = null, eye: AnalyserNode | null = null, lock: { release(): Promise<void> } | null = null, clock: ReturnType<typeof setInterval> | null = null, floor = 0, run = 0;
export function press(p: Press) { pressed = p; if (p !== "next") hush(); }
export function say(text: string) { typedText = text; pressed = "next"; }
const take = () => { const p = pressed; pressed = null; return p; }, wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const tell = (t: string) => speak(t, { voice: get().set.voice, rate: get().set.rate });
function chime(up: boolean) { if (!ctx) return; const t = ctx.currentTime + 0.02; [up ? 520 : 660, up ? 780 : 440].forEach((f, i) => { const o = ctx!.createOscillator(), g = ctx!.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t + i * 0.11); g.gain.linearRampToValueAtTime(0.16, t + i * 0.11 + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.2); o.connect(g).connect(ctx!.destination); o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.24); }); }
const awake = async () => { try { lock = await (navigator as unknown as { wakeLock: { request(k: string): Promise<{ release(): Promise<void> }> } }).wakeLock.request("screen"); } catch { lock = null; } };
const seen = () => { if (document.visibilityState === "visible" && state.phase !== "off" && state.phase !== "done") { void awake(); void ctx?.resume(); } };
async function openMic() {
  stream?.getTracks().forEach((t) => t.stop()); stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  if (ctx!.state === "suspended") await ctx!.resume(); eye = ctx!.createAnalyser(); eye.fftSize = 2048; ctx!.createMediaStreamSource(stream).connect(eye);
}
const lost = () => !stream || stream.getAudioTracks().every((t) => t.readyState === "ended" || t.muted);
const refused = (e: unknown) => { const n = (e as Error)?.name; return n === "NotAllowedError" ? "The microphone is not allowed yet. Allow it for this page in your browser's settings, or type your answers for now." : n === "NotFoundError" ? "There is no microphone on this device. You can type your answers instead." : n === "NotReadableError" ? "Another app is using the microphone. Close it and try again." : "The microphone could not be opened. You can type your answers instead."; };

/** Call inside the tap. Resolves false, with a reason in `why`, when there is no microphone. */
export async function start({ kind, minutes, who, card, type = false }: { kind: Kind; minutes: number; who: string; card?: Card | null; type?: boolean }): Promise<boolean> {
  if (state.phase !== "off" && state.phase !== "done") return true; const book = get().book; if (!book) return false; const mine = ++run; pressed = null; floor = 0; prime();
  try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = type ? "playback" : "play-and-record"; } catch { /* only iPhones have it */ }
  put({ ...OFF, phase: "starting", minutes, typed: type }); ctx ??= new AudioContext(); void ctx.resume();
  if (!type) try { await openMic(); } catch (e) { put({ phase: "off", why: refused(e) }); return false; }
  const plan = planWalk({ kind, minutes, who, own: card?.questions ?? [], asked: get().set.asked, rand: Math.random } as never) as { list: Ask[]; more: Ask[]; end: Ask | null };
  const day = new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }), scene = add("scenes", { title: card?.title || (kind === "scene" ? `Scene from ${day}` : kind === "talk" ? `A talk with ${who || "somebody"}, ${day}` : `What happens next, ${day}`), kind, who, made: Date.now(), text: null, placed: null, answers: [] });
  put({ scene }); void awake(); document.addEventListener("visibilitychange", seen); let last = performance.now(); clock = setInterval(() => { const t = performance.now(); if (!["paused", "starting", "reading"].includes(state.phase)) put({ seconds: state.seconds + Math.min(2, (t - last) / 1000) }); last = t; }, 500);
  void loop(plan, kind, mine, card); return true;
}
async function loop(plan: { list: Ask[]; more: Ask[]; end: Ask | null }, kind: Kind, mine: number, card?: Card | null) {
  const here = () => mine === run, written = get().book?.chapters.at(-1)?.text ?? ""; let done = 0, quiet = 0, before: Ask | null = null; const asked: string[] = [];
  if (kind === "scene" && get().set.before && written && state.minutes > 1) { const lines = lastLines(written); put({ phase: "reading", lines }); await tell(lines); if (take() === "finish") return end(); await wait(500); }
  while (here()) {
    const ask = nextAsk(plan as never, done, state.seconds, state.minutes) as Ask | null; if (!ask) break;
    asked.push(ask.q); let r = await round(ask, here); if (!here()) return; if (r === "finish") break;
    while (r === "more" && before) { r = await answer(before, here, 25); if (r !== "finish") r = await round(ask, here); } if (r === "finish") break;
    before = ask; done++; if (r === "silent") { if (++quiet >= 3) { quiet = 0; put({ phase: "paused", why: "I’ll wait here. Go on when you’re ready." }); void tell("I’ll wait here. Go on when you’re ready."); if ((await rest(here)) === "finish") break; } else await tell("Let’s try another one."); } else quiet = 0;
  }
  if (!here()) return; const used = new Set(asked); settings({ asked: [...get().set.asked.filter((q) => !used.has(q)), ...asked].slice(-60) });
  if (card) { const left = card.questions.filter((q) => !used.has(q.q)); if (left.length !== card.questions.length) { if (left.length) edit("cards", card.id, () => ({ questions: left })); else change((b) => ({ ...b, gone: [...b.gone, card.id], cards: b.cards.filter((c) => c.id !== card.id) })); } }
  end(true);
}
const rest = async (here: () => boolean) => { while (here()) { const p = take(); if (p === "go" || p === "finish" || p === "next") { put({ why: "" }); return p; } await wait(80); } return "finish"; };
async function round(ask: Ask, here: () => boolean): Promise<string> {
  for (;;) {
    put({ phase: "asking", ask, nudged: false, heard: false, why: "" }); await tell(ask.q); if (!here()) return "finish"; const p = take();
    if (p === "finish" || p === "more" || p === "skip") return p === "more" && !state.answers ? "skip" : p; if (p === "again") continue;
    if (p === "pause") { put({ phase: "paused" }); if ((await rest(here)) === "finish") return "finish"; continue; }
    const r = await answer(ask, here, 15); if (r === "again") continue; if (r !== "silent" || !ask.nudge || state.typed) return r;
    put({ phase: "asking", nudged: true }); await tell(ask.nudge); const q = take(); if (q === "finish" || q === "skip") return q; const s = await answer(ask, here, 22); if (s === "again") continue; return s;
  }
}
/** One answer. It is saved every few seconds while it is being said. */
async function answer(ask: Ask, here: () => boolean, patience: number): Promise<string> {
  const scene = state.scene!, id = newId();
  if (state.typed) {
    put({ phase: "typing" }); typedText = "";
    for (;;) { const p = take(); if (!here()) return "finish"; if (p === "next" && count(typedText)) { edit("scenes", scene, (s) => ({ answers: [...s.answers, { id, q: ask.q, raw: typedText, text: tidy(typedText, get().book?.people ?? []) as string, seconds: 0, state: "done" as const }] })); put({ answers: state.answers + 1 }); return "answered"; } if (p === "skip" || p === "again" || p === "finish") return p; await wait(80); }
  }
  if (lost()) { try { await openMic(); } catch (e) { put({ phase: "paused", why: refused(e) }); return (await rest(here)) === "finish" ? "finish" : "again"; } }
  put({ phase: "listening", heard: false }); chime(true); await wait(260);
  const kind = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((k) => MediaRecorder.isTypeSupported(k)), rec = new MediaRecorder(stream!, { ...(kind ? { mimeType: kind } : {}), audioBitsPerSecond: 48000 }), bits: Blob[] = [], whole = () => new Blob(bits, { type: rec.mimeType || kind }), data = new Float32Array(2048);
  let ear = listener(floor), t = 0, last = performance.now(), spoke = false, savedAt = 0, why = ""; rec.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); }; rec.start(2000); hold(id); take();
  const list = () => edit("scenes", scene, (s) => (s.answers.some((a) => a.id === id) ? {} : { answers: [...s.answers, { id, q: ask.q, raw: "", text: "", seconds: 0, state: "wait" as const }] }));
  while (!why) {
    await wait(50); const n = performance.now(); t += Math.min(1, (n - last) / 1000); last = n; if (!here()) { why = "finish"; break; }
    eye!.getFloatTimeDomainData(data); let sum = 0; for (const v of data) sum += v * v; const level = Math.sqrt(sum / data.length), s = ear.feed(level, t); floor = s.floor; loud.level = s.talking ? Math.min(1, level * 7) : 0;
    if (s.spoke && !spoke) { spoke = true; list(); put({ heard: true }); } if (spoke && t - savedAt > 10 && bits.length) { savedAt = t; void keepSound(id, whole()); }
    const p = take();
    if (p === "pause" || lost()) { try { rec.pause(); } catch { /* */ } loud.level = 0; if (spoke && bits.length) void keepSound(id, whole()); const gone = lost(); put({ phase: "paused", why: gone ? "The microphone stopped. What you said is saved." : "" }); const q = await rest(here); if (q === "finish") { why = "finish"; break; } if (gone) { why = spoke ? "answered" : "again"; break; } try { rec.resume(); } catch { /* */ } put({ phase: "listening" }); last = performance.now(); ear = listener(floor); t = 0; continue; }
    if (p === "next") why = spoke ? "answered" : "skip"; else if (p === "skip" || p === "again" || p === "finish") why = p; else if (spoke && s.quiet > get().set.pause) why = "answered"; else if (!spoke && s.quiet > patience) why = "silent"; else if (t > 600) why = "answered";
  }
  loud.level = 0; await new Promise<void>((ok) => { rec.onstop = () => ok(); setTimeout(ok, 1500); try { rec.stop(); } catch { ok(); } });
  if (why === "again" && spoke) { change((b) => ({ ...b, scenes: b.scenes.map((s) => (s.id === scene ? { ...s, answers: s.answers.filter((a) => a.id !== id) } : s)) })); hold(null); return why; }
  if (spoke) { await keepSound(id, whole()); hold(null); put({ answers: state.answers + 1 }); chime(false); void writeDown(); } else hold(null); return why;
}
function end(done = false) {
  run++; if (clock) clearInterval(clock); clock = null; hush(); document.removeEventListener("visibilitychange", seen); stream?.getTracks().forEach((t) => t.stop()); stream = null; void lock?.release().catch(() => {}); lock = null; void ctx?.close().catch(() => {}); ctx = null; hold(null); loud.level = 0;
  try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = "auto"; } catch { /* */ }
  const id = state.scene, s = get().book?.scenes.find((x) => x.id === id); if (s && !s.answers.length) change((b) => ({ ...b, gone: [...b.gone, s.id], scenes: b.scenes.filter((x) => x.id !== s.id) })); else if (s) change((b) => ({ ...b, log: [...b.log, { t: Date.now(), seconds: Math.round(state.seconds), words: 0 }] }));
  void flush(); void writeDown(); put({ ...state, phase: done || s?.answers.length ? "done" : "off", scene: s?.answers.length ? id : null });
}
/** Leaves at once, keeping everything said so far. */
export const stop = () => { if (state.phase !== "off" && state.phase !== "done") press("finish"); };
export const close = () => put(OFF);
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") (window as unknown as Record<string, unknown>).__walk = walkNow;
