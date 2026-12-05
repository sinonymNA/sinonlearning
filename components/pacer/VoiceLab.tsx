"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import * as Piper from "./hdVoice";

// A private audition page: the same slow passage in several candidate voices, played on THIS device, with the numbers that decide whether a voice can keep up with Pacer
// (time to first sound, total waiting between sentences, how long synthesis takes compared with the audio). Models are fetched by your browser only when you press Play.
// The libraries come from a CDN at run time, so nothing here changes the site's own bundle.

type Engine = "piper" | "kokoro" | "supertonic" | "kitten";
type Cand = { key: string; engine: Engine; voice: string; label: string; note: string; size: string };
const SUPER = "https://huggingface.co/onnx-community/Supertonic-TTS-ONNX/resolve/main/voices";
const CANDS: Cand[] = [
  { key: "piper-ryan", engine: "piper", voice: "en_US-ryan-medium", label: "Piper: Ryan (what Pacer uses now)", note: "The baseline.", size: "63 MB" },
  { key: "piper-alan", engine: "piper", voice: "en_GB-alan-medium", label: "Piper: Alan (British male)", note: "Often a bit warmer than Ryan.", size: "63 MB" },
  { key: "kokoro-onyx", engine: "kokoro", voice: "am_onyx", label: "Kokoro: Onyx (US male)", note: "Described as deep and smooth.", size: "about 90 MB" },
  { key: "kokoro-george", engine: "kokoro", voice: "bm_george", label: "Kokoro: George (British male)", note: "Described as mature and steady.", size: "about 90 MB" },
  { key: "kokoro-lewis", engine: "kokoro", voice: "bm_lewis", label: "Kokoro: Lewis (British male)", note: "Another British male to compare.", size: "about 90 MB" },
  { key: "kokoro-nicole", engine: "kokoro", voice: "af_nicole", label: "Kokoro: Nicole (US female)", note: "The best-rated female voice; soft.", size: "about 90 MB" },
  { key: "super-m1", engine: "supertonic", voice: "M1", label: "Supertonic: M1 (male)", note: "Fast model; voice depth unknown until you hear it.", size: "about 100 to 400 MB" },
  { key: "super-m2", engine: "supertonic", voice: "M2", label: "Supertonic: M2 (male)", note: "", size: "same model" },
  { key: "super-m3", engine: "supertonic", voice: "M3", label: "Supertonic: M3 (male)", note: "If this voice file is missing you will see an error.", size: "same model" },
  { key: "super-f1", engine: "supertonic", voice: "F1", label: "Supertonic: F1 (female)", note: "", size: "same model" },
  { key: "kitten-bruno", engine: "kitten", voice: "Bruno", label: "Kitten: Bruno (male)", note: "Tiny model; may sound less natural.", size: "about 25 MB" },
  { key: "kitten-hugo", engine: "kitten", voice: "Hugo", label: "Kitten: Hugo (male)", note: "", size: "same model" },
  { key: "kitten-leo", engine: "kitten", voice: "Leo", label: "Kitten: Leo (male)", note: "", size: "same model" },
  { key: "kitten-luna", engine: "kitten", voice: "Luna", label: "Kitten: Luna (female)", note: "", size: "same model" },
];
const PASSAGE = "Breathe in slowly, and let your shoulders drop. Notice the weight of the book in your hands. Each word arrives, and each word passes. There is nothing to chase. Read gently, and let the story carry you.";

const cdn = (url: string): Promise<any> => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url);
const sentences = (t: string) => (t.match(/[^.!?]+[.!?]*/g) || [t]).map((s) => s.trim()).filter(Boolean);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

function toWavBlob(a: any): { blob: Blob; seconds: number } {
  if (a && typeof a.toBlob === "function") { const rate = a.sampling_rate ?? 24000, n = (a.audio ?? a.data)?.length ?? 0; return { blob: a.toBlob(), seconds: n / rate }; }
  const samples: Float32Array = a.audio ?? a.data, rate: number = a.sampling_rate ?? 24000, n = samples.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, clamp(samples[i], -1, 1) * 32767, true);
  return { blob: new Blob([buf], { type: "audio/wav" }), seconds: n / rate };
}

type Synth = (text: string) => Promise<{ url: string; seconds: number }>;
const engines: Record<string, any> = {};
async function loadEngine(c: Cand, webgpu: boolean, onProgress: (frac: number, text: string) => void): Promise<Synth> {
  const prog = (label: string) => (p: any) => { if (p && p.status === "progress" && p.total) onProgress(p.loaded / p.total, `${label}: ${p.file ? String(p.file).split("/").pop() : "model"}`); };
  if (c.engine === "piper") {
    if (!(await Piper.isStored(c.voice))) await Piper.download(c.voice, (f) => onProgress(f, "Downloading the voice"));
    await Piper.prepare(c.voice, (f) => onProgress(f, "Loading the voice"));
    return async (t) => { const url = await Piper.synthesize(t); const a = new Audio(url); const seconds = await new Promise<number>((res) => { a.onloadedmetadata = () => res(a.duration || 0); a.onerror = () => res(0); }); return { url, seconds }; };
  }
  if (c.engine === "kokoro") {
    const k = `kokoro-${webgpu}`; engines[k] ??= (async () => { const { KokoroTTS } = await cdn("https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1"); return KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: webgpu ? "fp32" : "q8", device: webgpu ? "webgpu" : "wasm", progress_callback: prog("Downloading Kokoro") }); })();
    const tts = await engines[k].catch((e: any) => { delete engines[k]; throw e; });
    return async (t) => { const { blob, seconds } = toWavBlob(await tts.generate(t, { voice: c.voice })); return { url: URL.createObjectURL(blob), seconds }; };
  }
  if (c.engine === "supertonic") {
    const k = `super-${webgpu}`; engines[k] ??= (async () => { const { pipeline } = await cdn("https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2"); const device = webgpu ? "webgpu" : "wasm";
      try { return await pipeline("text-to-speech", "onnx-community/Supertonic-TTS-ONNX", { device, dtype: "q8", progress_callback: prog("Downloading Supertonic") }); } catch { return pipeline("text-to-speech", "onnx-community/Supertonic-TTS-ONNX", { device, progress_callback: prog("Downloading Supertonic") }); } })();
    const syn = await engines[k].catch((e: any) => { delete engines[k]; throw e; });
    return async (t) => { const { blob, seconds } = toWavBlob(await syn(t, { speaker_embeddings: `${SUPER}/${c.voice}.bin`, num_inference_steps: 5, speed: 1 })); return { url: URL.createObjectURL(blob), seconds }; };
  }
  engines.kitten ??= (async () => { const { KittenTTS } = await cdn("https://esm.sh/kitten-tts-js@0.1.2"); return KittenTTS.from_pretrained("KittenML/kitten-tts-nano-0.8"); })();
  const tts = await engines.kitten.catch((e: any) => { delete engines.kitten; throw e; });
  return async (t) => { const { blob, seconds } = toWavBlob(await tts.generate(t, { voice: c.voice, speed: 1 })); return { url: URL.createObjectURL(blob), seconds }; };
}

type Stat = { loadMs: number; firstMs: number; waitMs: number; synthSec: number; audioSec: number; keeps: boolean };
const KEY = "pacer:voicelab:v1";

export default function VoiceLab() {
  const [text, setText] = useState(PASSAGE);
  const [rate, setRate] = useState(0.9);
  const [webgpu, setWebgpu] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<Record<string, string>>({});
  const [stats, setStats] = useState<Record<string, Stat>>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [stars, setStars] = useState<Record<string, number>>({});
  const [device, setDevice] = useState("");
  const [globalErr, setGlobalErr] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null), gen = useRef(0), rateRef = useRef(rate);
  rateRef.current = rate;
  useEffect(() => {
    try { setStars(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { /* none saved */ }
    const onErr = (e: any) => setGlobalErr(String(e?.reason?.message || e?.message || e?.reason || e).slice(0, 240));
    window.addEventListener("unhandledrejection", onErr); window.addEventListener("error", onErr);
    const gpu = typeof navigator !== "undefined" && "gpu" in navigator;
    setDevice(`${navigator.hardwareConcurrency || "?"} cores, WebGPU ${gpu ? "available" : "not available"}, ${/iPad|iPhone/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)) ? "iPad or iPhone" : "not an iPad or iPhone"}`);
  }, []);
  const rate1 = (k: string, n: number) => { const next = { ...stars, [k]: n }; setStars(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ } };
  const say = (k: string, t: string) => setStatus((s) => ({ ...s, [k]: t }));

  const stop = useCallback(() => { gen.current++; const a = audio.current; if (a) { a.pause(); a.onended = null; } setBusy(null); }, []);
  const play = useCallback(async (c: Cand) => {
    stop(); const g = ++gen.current; setBusy(c.key); setErrs((e) => ({ ...e, [c.key]: "" }));
    audio.current ??= new Audio(); const a = audio.current;
    say(c.key, "Starting… (the first press downloads the voice, which can take a minute)");
    // unlock audio inside this tap, but never wait for it: on iPad and iPhone this promise can stay pending and would freeze everything after it
    try { a.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA="; const u = a.play(); u && u.catch && u.catch(() => undefined); } catch { /* unlock attempt only */ }
    const began = performance.now(), beat = setInterval(() => { if (g === gen.current) setStatus((st) => (st[c.key] && /^(Starting|Downloading|Loading|Making)/.test(st[c.key]) ? { ...st, [c.key]: `${st[c.key].replace(/ \(\d+s\)$/, "")} (${Math.round((performance.now() - began) / 1000)}s)` } : st)); }, 1000);
    try {
      const t0 = performance.now();
      const synth = await loadEngine(c, webgpu, (f, label) => say(c.key, `${label} ${Math.round(clamp(f, 0, 1) * 100)}%`));
      if (g !== gen.current) return; const loadMs = performance.now() - t0; say(c.key, "Making the first sentence…");
      const parts = sentences(text).slice(0, 8); const tFirst = performance.now(); let synthSec = 0, audioSec = 0, waitMs = 0, firstMs = 0;
      // synthesis runs one sentence ahead of playback, like Pacer: the next sentence is made while the current one plays
      const made: Promise<{ url: string; seconds: number; took: number }>[] = []; let chain: Promise<unknown> = Promise.resolve();
      const make = (i: number) => { if (!made[i]) { made[i] = (chain = chain.then(async () => { const s = performance.now(); const r = await synth(parts[i]); return { ...r, took: (performance.now() - s) / 1000 }; })) as any; } return made[i]; };
      make(0); if (parts.length > 1) make(1);
      for (let i = 0; i < parts.length; i++) {
        const w0 = performance.now(); const r = await make(i); if (g !== gen.current) return;
        const waited = performance.now() - w0; if (i === 0) firstMs = performance.now() - tFirst; else waitMs += waited;
        synthSec += r.took; audioSec += r.seconds; if (i + 2 < parts.length) make(i + 2);
        say(c.key, `Playing sentence ${i + 1} of ${parts.length}`);
        a.src = r.url; a.playbackRate = rateRef.current; try { (a as any).preservesPitch = true; } catch { /* older browsers */ }
        await new Promise<void>((res, rej) => { a.onended = () => res(); a.onerror = () => rej(new Error("The audio could not play.")); a.play().catch(rej); });
      }
      const stat: Stat = { loadMs, firstMs, waitMs, synthSec, audioSec, keeps: waitMs < 1500 && synthSec <= audioSec * 1.2 };
      setStats((s) => ({ ...s, [c.key]: stat })); say(c.key, "Done");
    } catch (e: any) { if (g === gen.current) { setErrs((m) => ({ ...m, [c.key]: friendly(e) })); say(c.key, ""); } }
    finally { clearInterval(beat); if (g === gen.current) setBusy(null); }
  }, [stop, text, webgpu]);

  const summary = () => CANDS.map((c) => { const s = stats[c.key]; return `${c.label}: ${stars[c.key] ? `${stars[c.key]}/5 calm and low` : "not rated"}${s ? `; first sound ${(s.firstMs / 1000).toFixed(1)}s; waited ${(s.waitMs / 1000).toFixed(1)}s between sentences; made ${s.audioSec.toFixed(1)}s of speech in ${s.synthSec.toFixed(1)}s of work; ${s.keeps ? "keeps up" : "too slow"}` : ""}`; }).join("\n") + `\nDevice: ${device}; WebGPU ${webgpu ? "on" : "off"}`;
  const copy = async () => { try { await navigator.clipboard.writeText(summary()); say("_", "Copied. Paste it into the chat."); } catch { say("_", "Could not copy. Select the text below instead."); } };

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 text-navy-900">
      <p className="text-sm"><Link href="/pacer" className="underline">← Pacer</Link></p>
      <h1 className="mt-2 font-display text-3xl font-semibold">Voice audition</h1>
      <p className="mt-2 text-lg">Play the same slow passage in each voice, rate how calm and low it sounds, and watch whether it keeps up. Each voice downloads only when you press Play, and everything runs on this device. Use the headphones or speakers you read with, on the iPad or phone you will actually use.</p>
      <p className="mt-1 text-sm text-navy-700">This device: {device || "checking…"}</p>
      {globalErr ? <p role="alert" className="mt-2 rounded-md bg-rose-50 p-2 text-sm text-rose-900">Something went wrong: {globalErr}</p> : null}

      <section className="mt-4 rounded-xl border border-navy-900/15 bg-white p-4">
        <label htmlFor="vl-text" className="font-semibold">Passage (first 8 sentences are used)</label>
        <textarea id="vl-text" rows={4} value={text} onChange={(e) => setText(e.target.value.slice(0, 900))} className="mt-1 w-full rounded-md border-2 border-navy-900/25 p-2 text-base" />
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <label className="flex items-center gap-2">Speed <input type="range" min={0.7} max={1.3} step={0.05} value={rate} onChange={(e) => setRate(Number(e.target.value))} /> <b className="tabular-nums">{rate.toFixed(2)}x</b></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={webgpu} onChange={(e) => setWebgpu(e.target.checked)} className="h-5 w-5" /> Try WebGPU for Kokoro and Supertonic (faster on newer devices, bigger download; may fail)</label>
        </div>
        <button className="mt-3 min-h-11 rounded-md border-2 border-navy-900/30 px-4 font-semibold" onClick={stop} disabled={!busy}>Stop</button>
      </section>

      <ul className="mt-4 grid gap-3">
        {CANDS.map((c) => { const s = stats[c.key]; return (
          <li key={c.key} className="rounded-xl border border-navy-900/15 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h2 className="text-lg font-semibold">{c.label}</h2><p className="text-sm text-navy-700">{c.note} Download: {c.size}.</p></div>
              <button onClick={() => play(c)} disabled={!!busy && busy !== c.key} className="min-h-11 rounded-md bg-teal-700 px-5 font-semibold text-white disabled:opacity-50">{busy === c.key ? "Working…" : "Load and play"}</button>
            </div>
            {status[c.key] ? <p className="mt-2 text-sm" role="status">{status[c.key]}</p> : null}
            {errs[c.key] ? <p className="mt-2 rounded-md bg-rose-50 p-2 text-sm text-rose-900" role="alert">{errs[c.key]}</p> : null}
            {s ? <p className={`mt-2 rounded-md p-2 text-sm ${s.keeps ? "bg-emerald-50" : "bg-amber-50"}`}><b>{s.keeps ? "Keeps up." : "Too slow for smooth reading."}</b> Loaded in {(s.loadMs / 1000).toFixed(1)}s. First sound {(s.firstMs / 1000).toFixed(1)}s after load. Waited {(s.waitMs / 1000).toFixed(1)}s between sentences. Made {s.audioSec.toFixed(0)}s of speech in {s.synthSec.toFixed(0)}s.</p> : null}
            <div className="mt-2 flex items-center gap-1" role="group" aria-label={`Rate ${c.label}: how calm and low`}>
              <span className="mr-2 text-sm">Calm and low:</span>
              {[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => rate1(c.key, n)} aria-pressed={stars[c.key] === n} aria-label={`${n} of 5`} className={`h-10 w-10 rounded-md border-2 text-base font-semibold ${stars[c.key] >= n ? "border-amber-500 bg-amber-200" : "border-navy-900/20 bg-white"}`}>{n}</button>)}
            </div>
          </li>); })}
      </ul>

      <section className="mt-6 rounded-xl bg-cream-100 p-4">
        <h2 className="text-lg font-semibold">Your results</h2>
        <button onClick={copy} className="mt-2 min-h-11 rounded-md bg-navy-900 px-4 font-semibold text-white">Copy my results</button> {status._ ? <span role="status" className="ml-2 text-sm">{status._}</span> : null}
        <pre className="mt-2 whitespace-pre-wrap text-sm">{summary()}</pre>
      </section>
    </main>
  );
}

function friendly(e: any): string {
  const m = String(e?.message || e || "");
  if (/404|not found|Could not locate/i.test(m)) return "That file was not found on the model host (the voice or model may have been renamed). " + m.slice(0, 160);
  if (/fetch|network|Failed to load|Load failed/i.test(m)) return "The download failed. Check the connection and try again. " + m.slice(0, 160);
  if (/webgpu|adapter/i.test(m)) return "WebGPU did not work on this device. Untick the WebGPU box and try again. " + m.slice(0, 160);
  if (/memory|allocation|out of/i.test(m)) return "This device ran out of memory loading the model. " + m.slice(0, 160);
  return m.slice(0, 240) || "Something went wrong.";
}
