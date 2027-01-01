"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FRAME, playerOf, type Clip } from "@/lib/materials/clips.mjs";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";

type Props = { src: string; poster: string; name: string; count: number; lessons: { title: string; page: number }[]; part: string; keep: string; clips?: (Clip & { page: number })[] };
type Spot = { left: string; top: string; width: string; height: string; url: string };

const SPOT = { left: `${(FRAME.x / 1920) * 100}%`, top: `${(FRAME.y / 1080) * 100}%`, width: `${(FRAME.w / 1920) * 100}%`, height: `${(FRAME.h / 1080) * 100}%` };

/** The slides, one at a time, drawn from the PDF. Only the pages that are looked at are fetched. Arrow keys, a swipe or a tap on the sides turn the page; "Present" fills the screen. On a "Watch and Listen" slide the dark box becomes YouTube's own player, which starts and stops at the clip. */
export default function Slides({ src, poster, name, count, lessons, part, keep, clips }: Props) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), pdf = useRef<PDFDocumentProxy | null>(null), task = useRef<PDFDocumentLoadingTask | null>(null), made = useRef(new Map<string, HTMLCanvasElement>()), newest = useRef(0), from = useRef<number | null>(null);
  const [page, setPage] = useState(1), [state, setState] = useState<"wait" | "ready" | "failed">("wait"), [full, setFull] = useState(false), [links, setLinks] = useState<Spot[]>([]), [text, setText] = useState(""), [playing, setPlaying] = useState(0), clip = clips?.find((c) => c.page === page);
  // the page you are on is kept on this device, so the next class starts where this one stopped
  const go = useCallback((to: number) => { const n = Math.min(count, Math.max(1, to)); setPage(n); setPlaying(0); try { localStorage.setItem(keep, String(n)); } catch { /* private windows */ } }, [count, keep]);

  useEffect(() => { queueMicrotask(() => { try { const n = Number(localStorage.getItem(keep)); if (n > 1 && n <= count) setPage(n); } catch { /* private windows */ } }); }, [keep, count]);

  const draw = useCallback(async (n: number) => {
    const doc = pdf.current, el = box.current; if (!doc || !el || n < 1 || n > count) return null;
    const p = await doc.getPage(n), one = p.getViewport({ scale: 1 }), wide = Math.min(2560, Math.round(el.clientWidth * Math.min(2, devicePixelRatio || 1))), key = `${n}@${wide}`, had = made.current.get(key); if (had) return { c: had, p, one };
    const c = document.createElement("canvas"), view = p.getViewport({ scale: wide / one.width }); c.width = wide; c.height = Math.round(view.height); await p.render({ canvas: c, viewport: view }).promise;
    made.current.set(key, c); for (const k of made.current.keys()) { if (made.current.size <= 6) break; made.current.delete(k); } return { c, p, one };
  }, [count]);
  const show = useCallback(async (n: number) => {
    const mine = ++newest.current; try {
      const got = await draw(n), to = canvas.current; if (!got || !to || mine !== newest.current) return; to.width = got.c.width; to.height = got.c.height; to.getContext("2d")!.drawImage(got.c, 0, 0); setState("ready");
      const [marks, words] = await Promise.all([got.p.getAnnotations(), got.p.getTextContent()]); if (mine !== newest.current) return; const { width: w, height: h } = got.one, pc = (v: number) => `${(v * 100).toFixed(2)}%`;
      setLinks(marks.filter((a) => a.url).map((a) => ({ left: pc(a.rect[0] / w), top: pc(1 - a.rect[3] / h), width: pc((a.rect[2] - a.rect[0]) / w), height: pc((a.rect[3] - a.rect[1]) / h), url: a.url as string }))); setText(words.items.map((i) => ("str" in i ? i.str : "")).join(" "));
      void draw(n + 1).then(() => draw(n - 1)).catch(() => {});
    } catch { if (mine === newest.current) setState("failed"); }
  }, [draw]);
  const at = useRef(page); useEffect(() => { at.current = page; if (pdf.current) void show(page); }, [page, show]);
  const load = useCallback(async () => {
    try { const lib = await import("pdfjs-dist/legacy/build/pdf.mjs"); lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString(); if (!box.current) return; const mine = lib.getDocument({ url: src, disableAutoFetch: true, disableStream: true }); task.current = mine; const doc = await mine.promise; if (task.current !== mine) return; pdf.current = doc; void show(at.current); } catch { setState("failed"); }
  }, [src, show]);
  useEffect(() => { void load(); const kept = made.current, turn = newest; return () => { turn.current++; void task.current?.destroy(); task.current = null; pdf.current = null; kept.clear(); }; }, [load]);
  useEffect(() => { let t = 0; const eye = new ResizeObserver(() => { clearTimeout(t); t = window.setTimeout(() => { if (pdf.current) void show(at.current); }, 120); }); eye.observe(box.current!); return () => { clearTimeout(t); eye.disconnect(); }; }, [show]);

  const present = useCallback(async (on: boolean) => { const el = box.current!; if (on) { setFull(true); try { await el.requestFullscreen(); } catch { /* an iPhone has no full screen, so the slide covers the page */ } } else { setFull(false); if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); } el.focus(); }, []);
  useEffect(() => { const out = () => { if (!document.fullscreenElement) setFull(false); }; document.addEventListener("fullscreenchange", out); return () => document.removeEventListener("fullscreenchange", out); }, []);
  useEffect(() => { if (!full) return; const was = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = was; }; }, [full]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.("input,textarea,select")) return; const on = (e.target as HTMLElement).closest?.("button,a,summary"), near = full || box.current!.getBoundingClientRect().bottom > 80; if (!near) return;
      const to = ({ ArrowRight: at.current + 1, PageDown: full ? at.current + 1 : 0, ArrowLeft: at.current - 1, PageUp: full ? at.current - 1 : 0, Home: full ? 1 : 0, End: full ? count : 0, " ": full && !on ? at.current + 1 : 0 } as Record<string, number>)[e.key];
      if (to) { e.preventDefault(); go(to); } else if (e.key === "Escape" && full) void present(false); else if (e.key === "f") void present(!full); };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, [count, full, go, present]);

  const now = lessons.findLastIndex((l) => l.page <= page);
  return (
    <section className="slides" aria-label={`Slides: ${name}`}>
      <div className="show">
        <div ref={box} className={`stand${full ? " full" : ""}`} tabIndex={-1} onPointerDown={(e) => { from.current = e.clientX; }} onPointerUp={(e) => {
          const was = from.current; from.current = null; if (was === null || (e.target as HTMLElement).closest("a,button")) return; const d = e.clientX - was; if (Math.abs(d) > 40) return go(page + (d < 0 ? 1 : -1)); if (Math.abs(d) < 8) { const r = box.current!.getBoundingClientRect(); go(page + (e.clientX < r.left + r.width * 0.3 ? -1 : 1)); } }}>
          <div className="leaf">{state !== "ready" && <img src={poster} alt="" width={960} height={540} />}<canvas ref={canvas} hidden={state !== "ready"} role="img" aria-label={`Slide ${page}`} />
            {state === "ready" && clip && (playing === page ? <iframe className="clip" style={SPOT} src={playerOf(clip)} title={clip.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <button type="button" className="clip" style={SPOT} aria-label={`Play the clip: ${clip.title}`} onClick={() => setPlaying(page)} />)}
            {state === "ready" && links.filter((l) => !clip || parseFloat(l.height) < 30).map((l) => <a key={l.url + l.top} href={l.url} target="_blank" rel="noreferrer" aria-label={l.url} style={{ left: l.left, top: l.top, width: l.width, height: l.height }} />)}
            {state === "failed" && <p className="fail" role="alert">The slides didn’t load. <button type="button" onClick={() => { setState("wait"); if (pdf.current) void show(page); else void load(); }}>Try again</button></p>}</div>
          {full && <button type="button" className="leave" onClick={() => void present(false)}>Close</button>}</div>
        <p className="sr">{text}</p>
        <div className="keys"><button type="button" className="step" aria-label="Slide before" disabled={page === 1} onClick={() => go(page - 1)}><Arrow back /></button><button type="button" className="step" aria-label="Next slide" disabled={page === count} onClick={() => go(page + 1)}><Arrow /></button><output aria-live="polite">{page} <span>of {count}</span></output><button type="button" onClick={() => void present(true)}>Present</button></div>
      </div>
      <nav aria-label={`${part}s`}><ol>{lessons.map((l, i) => <li key={l.page}><button type="button" aria-current={i === now ? "true" : undefined} onClick={() => go(l.page)}><b>{/^(?:Unit )?(\d+(?:\.\d+)?)(?=[: ])/.exec(l.title)?.[1] ?? i + 1}</b><span>{l.title.replace(/^(?:Unit \d+: |\d+\.\d+ )/, "")}</span></button></li>)}</ol></nav>
    </section>
  );
}
const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={back ? { transform: "scaleX(-1)" } : undefined}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
